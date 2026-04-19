const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");

/**
 * User Model
 * Stores off-chain user data. Wallet address links
 * a user to their on-chain identity.
 */
const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, "Name is required"],
      trim: true,
      minlength: 2,
      maxlength: 50,
    },

    email: {
      type: String,
      required: [true, "Email is required"],
      unique: true,
      lowercase: true,
      trim: true,
      match: [/^\S+@\S+\.\S+$/, "Please enter a valid email"],
    },

    password: {
      type: String,
      required: [true, "Password is required"],
      minlength: 6,
      select: false, // Never return password in queries by default
    },

    role: {
      type: String,
      enum: ["rider", "driver"],
      default: "rider",
    },

    walletAddress: {
      type: String,
      lowercase: true,
      default: null,
    },

    // Driver-specific fields
    vehicleInfo: {
      model: { type: String, default: "" },
      plateNumber: { type: String, default: "" },
    },

    // Rating (for drivers)
    totalRating: { type: Number, default: 0 },
    ratingCount: { type: Number, default: 0 },
    averageRating: {
      type: Number,
      default: 0,
      set: function () {
        return this.ratingCount > 0
          ? (this.totalRating / this.ratingCount).toFixed(1)
          : 0;
      },
    },

    isActive: { type: Boolean, default: true },
  },
  { timestamps: true },
);

// ─── Pre-save Hook: Hash password ────────────────────────────────────────────

userSchema.pre("save", async function (next) {
  // Only hash if password was modified
  if (!this.isModified("password")) return next();
  const salt = await bcrypt.genSalt(10);
  this.password = await bcrypt.hash(this.password, salt);
  next();
});

// ─── Methods ──────────────────────────────────────────────────────────────────

/**
 * Compare entered password with hashed password in DB
 */
userSchema.methods.comparePassword = async function (enteredPassword) {
  return bcrypt.compare(enteredPassword, this.password);
};

/**
 * Update driver's average rating
 */
userSchema.methods.addRating = function (newRating) {
  this.totalRating += newRating;
  this.ratingCount += 1;
  this.averageRating = (this.totalRating / this.ratingCount).toFixed(1);
};

module.exports = mongoose.model("RideUser", userSchema);
