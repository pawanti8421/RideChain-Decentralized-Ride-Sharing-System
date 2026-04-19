const mongoose = require("mongoose");

/**
 * Ride Model
 * Off-chain storage for ride data.
 * contractRideId links each MongoDB document to the on-chain ride.
 * This gives us fast querying, search, and history while
 * the blockchain handles payments and trust.
 */
const rideSchema = new mongoose.Schema(
  {
    // ── Blockchain reference ──────────────────────────────────────────────────
    contractRideId: {
      type:    Number,
      default: null, // Set after on-chain tx confirms
    },

    txHash: {
      type:    String,
      default: null, // Transaction hash of the createRide tx
    },

    // ── Participants ──────────────────────────────────────────────────────────
    rider: {
      type:     mongoose.Schema.Types.ObjectId,
      ref:      "RideUser",
      required: true,
    },

    driver: {
      type:    mongoose.Schema.Types.ObjectId,
      ref:     "RideUser",
      default: null,
    },

    // ── Wallet addresses (for blockchain calls) ───────────────────────────────
    riderWallet: {
      type:      String,
      lowercase: true,
      required:  true,
    },

    driverWallet: {
      type:      String,
      lowercase: true,
      default:   null,
    },

    // ── Location ──────────────────────────────────────────────────────────────
    pickupLocation: {
      address: { type: String, required: true },
      lat:     { type: Number, required: true },
      lng:     { type: Number, required: true },
    },

    dropLocation: {
      address: { type: String, required: true },
      lat:     { type: Number, required: true },
      lng:     { type: Number, required: true },
    },

    // ── Fare ──────────────────────────────────────────────────────────────────
    fareEth:  { type: String, required: true }, // Fare in ETH (string for precision)
    fareWei:  { type: String, required: true }, // Fare in wei (string for large numbers)
    distanceKm: { type: Number, default: 0 },

    // ── Status (mirrors on-chain status) ─────────────────────────────────────
    status: {
      type:    String,
      enum:    ["REQUESTED", "ACCEPTED", "ACTIVE", "COMPLETED", "CANCELLED"],
      default: "REQUESTED",
    },

    // ── Rating ────────────────────────────────────────────────────────────────
    rating: {
      type:    Number,
      min:     1,
      max:     5,
      default: null,
    },

    // ── Timestamps ────────────────────────────────────────────────────────────
    acceptedAt:  { type: Date, default: null },
    startedAt:   { type: Date, default: null },
    completedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

// ─── Indexes for fast querying ────────────────────────────────────────────────
rideSchema.index({ rider: 1 });
rideSchema.index({ driver: 1 });
rideSchema.index({ status: 1 });
rideSchema.index({ contractRideId: 1 });

module.exports = mongoose.model("Ride", rideSchema);
