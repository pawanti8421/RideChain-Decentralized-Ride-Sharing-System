/**
 * Fare Calculation Utilities
 */

const BASE_FARE_ETH      = 0.001;  // Base fare (ETH)
const PER_KM_RATE_ETH    = 0.0005; // Per km rate (ETH)

/**
 * Haversine formula — distance between two lat/lng points in km
 */
export function getDistanceKm(lat1, lng1, lat2, lng2) {
  const R    = 6371; // Earth radius km
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

function toRad(deg) { return (deg * Math.PI) / 180; }

/**
 * Calculate fare in ETH based on distance
 */
export function calculateFareEth(distanceKm) {
  const fare = BASE_FARE_ETH + distanceKm * PER_KM_RATE_ETH;
  return parseFloat(fare.toFixed(6));
}

/**
 * Format wallet address for display: 0x1234...5678
 */
export function shortAddress(address) {
  if (!address) return "";
  return `${address.slice(0, 6)}...${address.slice(-4)}`;
}

/**
 * Format a ride status string nicely
 */
export function formatStatus(status) {
  const map = {
    REQUESTED: "🔍 Looking for driver",
    ACCEPTED:  "✅ Driver assigned",
    ACTIVE:    "🚗 Ride in progress",
    COMPLETED: "🎉 Completed",
    CANCELLED: "❌ Cancelled",
  };
  return map[status] || status;
}

/**
 * Format ETH amount nicely
 */
export function formatEth(eth) {
  return `${parseFloat(eth).toFixed(6)} ETH`;
}
