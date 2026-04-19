const express = require("express");
const { body, validationResult } = require("express-validator");
const Ride = require("../models/Ride");
const RideUser = require("../models/User");
const { protect, restrictTo } = require("../middleware/auth");

const router = express.Router();

// All ride routes require authentication
router.use(protect);

// ─── POST /api/rides/create ───────────────────────────────────────────────────
// Rider creates a ride request (off-chain record, on-chain done from frontend)

router.post(
  "/create",
  restrictTo("rider"),
  [
    body("pickupLocation.address")
      .notEmpty()
      .withMessage("Pickup address required"),
    body("pickupLocation.lat")
      .isFloat()
      .withMessage("Pickup latitude required"),
    body("pickupLocation.lng")
      .isFloat()
      .withMessage("Pickup longitude required"),
    body("dropLocation.address")
      .notEmpty()
      .withMessage("Drop address required"),
    body("dropLocation.lat").isFloat().withMessage("Drop latitude required"),
    body("dropLocation.lng").isFloat().withMessage("Drop longitude required"),
    body("fareEth").notEmpty().withMessage("Fare (ETH) required"),
    body("fareWei").notEmpty().withMessage("Fare (Wei) required"),
  ],
  async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const {
      pickupLocation,
      dropLocation,
      fareEth,
      fareWei,
      distanceKm,
      contractRideId,
      txHash,
    } = req.body;

    try {
      const ride = await Ride.create({
        rider: req.user._id,
        riderWallet: req.user.walletAddress,
        pickupLocation,
        dropLocation,
        fareEth,
        fareWei,
        distanceKm: distanceKm || 0,
        contractRideId: contractRideId || null,
        txHash: txHash || null,
        status: "REQUESTED",
      });

      await ride.populate("rider", "name email walletAddress");

      res.status(201).json({
        message: "Ride created successfully",
        ride,
      });
    } catch (err) {
      console.error("Create ride error:", err);
      res.status(500).json({ error: "Failed to create ride" });
    }
  },
);

// ─── GET /api/rides ───────────────────────────────────────────────────────────
// Get all available (REQUESTED) rides — for drivers to browse

router.get("/", async (req, res) => {
  try {
    const rides = await Ride.find({ status: "REQUESTED" })
      .populate("rider", "name walletAddress")
      .sort({ createdAt: -1 })
      .limit(50);

    res.json({ rides });
  } catch (err) {
    res.status(500).json({ error: "Failed to fetch rides" });
  }
});

// ─── GET /api/rides/my ────────────────────────────────────────────────────────
// Get all rides for the current user (rider or driver)

router.get("/my", async (req, res) => {
  try {
    const query =
      req.user.role === "rider"
        ? { rider: req.user._id }
        : { driver: req.user._id };

    const rides = await Ride.find(query)
      .populate("rider", "name email walletAddress")
      .populate("driver", "name email walletAddress vehicleInfo")
      .sort({ createdAt: -1 });

    res.json({ rides });
  } catch (err) {
    res.status(500).json({ error: "Failed to fetch your rides" });
  }
});

// ─── GET /api/rides/:id ───────────────────────────────────────────────────────

router.get("/:id", async (req, res) => {
  try {
    const ride = await Ride.findById(req.params.id)
      .populate("rider", "name email walletAddress")
      .populate("driver", "name email walletAddress vehicleInfo averageRating");

    if (!ride) return res.status(404).json({ error: "Ride not found" });

    res.json({ ride });
  } catch (err) {
    res.status(500).json({ error: "Failed to fetch ride" });
  }
});

// ─── POST /api/rides/:id/accept ───────────────────────────────────────────────
// Driver accepts a ride — updates off-chain record

router.post("/:id/accept", restrictTo("driver"), async (req, res) => {
  try {
    const ride = await Ride.findById(req.params.id);
    if (!ride) return res.status(404).json({ error: "Ride not found" });

    if (ride.status !== "REQUESTED") {
      return res.status(400).json({ error: "Ride is no longer available" });
    }

    ride.driver = req.user._id;
    ride.driverWallet = req.user.walletAddress;
    ride.status = "ACCEPTED";
    ride.acceptedAt = new Date();
    await ride.save();

    await ride.populate([
      { path: "rider", select: "name email walletAddress" },
      { path: "driver", select: "name email walletAddress vehicleInfo" },
    ]);

    res.json({ message: "Ride accepted", ride });
  } catch (err) {
    res.status(500).json({ error: "Failed to accept ride" });
  }
});

// ─── POST /api/rides/:id/active ───────────────────────────────────────────────
// Called when rider deposits fare on-chain — mark as ACTIVE in DB

router.post("/:id/active", restrictTo("rider"), async (req, res) => {
  try {
    const ride = await Ride.findById(req.params.id);
    if (!ride) return res.status(404).json({ error: "Ride not found" });

    if (ride.status !== "ACCEPTED") {
      return res
        .status(400)
        .json({ error: "Ride must be accepted before going active" });
    }

    ride.status = "ACTIVE";
    ride.startedAt = new Date();
    if (req.body.txHash) ride.txHash = req.body.txHash;
    await ride.save();

    res.json({ message: "Ride is now active", ride });
  } catch (err) {
    res.status(500).json({ error: "Failed to update ride status" });
  }
});

// ─── POST /api/rides/:id/complete ─────────────────────────────────────────────
// Rider confirms completion — updates DB after on-chain completion

router.post("/:id/complete", restrictTo("rider"), async (req, res) => {
  try {
    const ride = await Ride.findById(req.params.id);
    if (!ride) return res.status(404).json({ error: "Ride not found" });

    if (ride.status !== "ACTIVE") {
      return res.status(400).json({ error: "Ride is not active" });
    }

    ride.status = "COMPLETED";
    ride.completedAt = new Date();
    await ride.save();

    res.json({ message: "Ride completed and payment released", ride });
  } catch (err) {
    res.status(500).json({ error: "Failed to complete ride" });
  }
});

// ─── POST /api/rides/:id/cancel ───────────────────────────────────────────────

router.post("/:id/cancel", async (req, res) => {
  try {
    const ride = await Ride.findById(req.params.id);
    if (!ride) return res.status(404).json({ error: "Ride not found" });

    const isRider = ride.rider.toString() === req.user._id.toString();
    const isDriver = ride.driver?.toString() === req.user._id.toString();

    if (!isRider && !isDriver) {
      return res
        .status(403)
        .json({ error: "Not authorized to cancel this ride" });
    }

    if (!["REQUESTED", "ACCEPTED", "ACTIVE"].includes(ride.status)) {
      return res.status(400).json({ error: "Cannot cancel a completed ride" });
    }

    ride.status = "CANCELLED";
    await ride.save();

    res.json({ message: "Ride cancelled", ride });
  } catch (err) {
    res.status(500).json({ error: "Failed to cancel ride" });
  }
});

// ─── POST /api/rides/:id/rate ─────────────────────────────────────────────────
// Rider rates the driver after ride completion

router.post("/:id/rate", restrictTo("rider"), async (req, res) => {
  const { rating } = req.body;

  if (!rating || rating < 1 || rating > 5) {
    return res.status(400).json({ error: "Rating must be between 1 and 5" });
  }

  try {
    const ride = await Ride.findById(req.params.id).populate("driver");
    if (!ride) return res.status(404).json({ error: "Ride not found" });

    if (ride.status !== "COMPLETED") {
      return res.status(400).json({ error: "Can only rate completed rides" });
    }

    if (ride.rating) {
      return res.status(400).json({ error: "Ride already rated" });
    }

    // Update ride rating
    ride.rating = rating;
    await ride.save();

    // Update driver's average rating
    if (ride.driver) {
      const driver = await RideUser.findById(ride.driver._id);
      driver.addRating(rating);
      await driver.save();
    }

    res.json({ message: "Rating submitted", rating });
  } catch (err) {
    res.status(500).json({ error: "Failed to submit rating" });
  }
});

// ─── PATCH /api/rides/:id/contract ───────────────────────────────────────────
// Update contract ride ID after on-chain creation

router.patch("/:id/contract", protect, async (req, res) => {
  const { contractRideId, txHash } = req.body;

  try {
    const ride = await Ride.findByIdAndUpdate(
      req.params.id,
      { contractRideId, txHash },
      { new: true },
    );
    res.json({ ride });
  } catch (err) {
    res.status(500).json({ error: "Failed to update contract info" });
  }
});

module.exports = router;
