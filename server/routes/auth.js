const express = require("express");
const jwt = require("jsonwebtoken");
const { body, validationResult } = require("express-validator");
const RideUser = require("../models/User");
const { protect } = require("../middleware/auth");

const router = express.Router();

// ─── Helper: Generate JWT ─────────────────────────────────────────────────────

const generateToken = (userId) => {
  return jwt.sign({ id: userId }, process.env.JWT_SECRET, {
    expiresIn: "7d",
  });
};

// ─── POST /api/auth/signup ────────────────────────────────────────────────────

router.post(
  "/signup",
  [
    body("name")
      .trim()
      .isLength({ min: 2 })
      .withMessage("Name must be at least 2 characters"),
    body("email")
      .isEmail()
      .normalizeEmail()
      .withMessage("Valid email required"),
    body("password")
      .isLength({ min: 6 })
      .withMessage("Password must be at least 6 characters"),
    body("role")
      .isIn(["rider", "driver"])
      .withMessage("Role must be rider or driver"),
  ],
  async (req, res) => {
    // Validate input
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const { name, email, password, role, vehicleInfo } = req.body;

    try {
      // Check if user already exists
      const existing = await RideUser.findOne({ email });
      if (existing) {
        return res.status(409).json({ error: "Email already registered" });
      }

      // Create user
      const user = await RideUser.create({
        name,
        email,
        password,
        role,
        vehicleInfo: role === "driver" ? vehicleInfo : undefined,
      });

      const token = generateToken(user._id);

      res.status(201).json({
        message: "Account created successfully",
        token,
        user: {
          id: user._id,
          name: user.name,
          email: user.email,
          role: user.role,
          walletAddress: user.walletAddress,
          vehicleInfo: user.vehicleInfo,
          averageRating: user.averageRating,
        },
      });
    } catch (err) {
      console.error("Signup error:", err);
      res.status(500).json({ error: "Failed to create account" });
    }
  },
);

// ─── POST /api/auth/login ─────────────────────────────────────────────────────

router.post(
  "/login",
  [
    body("email")
      .isEmail()
      .normalizeEmail()
      .withMessage("Valid email required"),
    body("password").notEmpty().withMessage("Password required"),
  ],
  async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const { email, password } = req.body;

    try {
      // Include password field for comparison
      const user = await RideUser.findOne({ email }).select("+password");
      if (!user) {
        return res.status(401).json({ error: "Invalid email or password" });
      }

      const isMatch = await user.comparePassword(password);
      if (!isMatch) {
        return res.status(401).json({ error: "Invalid email or password" });
      }

      const token = generateToken(user._id);

      res.json({
        message: "Login successful",
        token,
        user: {
          id: user._id,
          name: user.name,
          email: user.email,
          role: user.role,
          walletAddress: user.walletAddress,
          vehicleInfo: user.vehicleInfo,
          averageRating: user.averageRating,
        },
      });
    } catch (err) {
      console.error("Login error:", err);
      res.status(500).json({ error: "Login failed" });
    }
  },
);

// ─── GET /api/auth/me ─────────────────────────────────────────────────────────

router.get("/me", protect, async (req, res) => {
  res.json({ user: req.user });
});

// ─── PATCH /api/auth/wallet ───────────────────────────────────────────────────
// Link MetaMask wallet address to user account

router.patch("/wallet", protect, async (req, res) => {
  const { walletAddress } = req.body;

  if (!walletAddress) {
    return res.status(400).json({ error: "Wallet address required" });
  }

  try {
    req.user.walletAddress = walletAddress.toLowerCase();
    await req.user.save();

    res.json({
      message: "Wallet linked successfully",
      walletAddress: req.user.walletAddress,
    });
  } catch (err) {
    res.status(500).json({ error: "Failed to link wallet" });
  }
});

module.exports = router;
