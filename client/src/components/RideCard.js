import React from "react";
import { shortAddress, formatEth } from "../utils/helpers";
import "./RideCard.css";

const STATUS_LABEL = {
  REQUESTED: "Searching",
  ACCEPTED:  "Driver En Route",
  ACTIVE:    "In Progress",
  COMPLETED: "Completed",
  CANCELLED: "Cancelled",
};

export default function RideCard({ ride, actions }) {
  const statusClass = ride.status.toLowerCase();

  return (
    <div className={`ride-card ride-card--${statusClass}`}>
      {/* Header */}
      <div className="ride-card-header">
        <div className="ride-card-id">
          <span className="mono">#{ride.contractRideId || "pending"}</span>
          <span className={`badge badge-${statusClass}`}>
            {STATUS_LABEL[ride.status] || ride.status}
          </span>
        </div>
        <div className="ride-card-fare">{formatEth(ride.fareEth)}</div>
      </div>

      {/* Route */}
      <div className="ride-card-route">
        <div className="route-point">
          <span className="route-dot pickup-dot">●</span>
          <div>
            <div className="route-label">Pickup</div>
            <div className="route-address">{ride.pickupLocation.address}</div>
          </div>
        </div>
        <div className="route-line" />
        <div className="route-point">
          <span className="route-dot drop-dot">●</span>
          <div>
            <div className="route-label">Drop-off</div>
            <div className="route-address">{ride.dropLocation.address}</div>
          </div>
        </div>
      </div>

      {/* Meta */}
      <div className="ride-card-meta">
        {ride.distanceKm > 0 && (
          <span className="meta-item">📍 {ride.distanceKm.toFixed(1)} km</span>
        )}
        <span className="meta-item">
          🕐 {new Date(ride.createdAt).toLocaleDateString()}
        </span>
        {ride.rider && (
          <span className="meta-item">
            👤 {ride.rider.name || shortAddress(ride.riderWallet)}
          </span>
        )}
        {ride.driver && (
          <span className="meta-item">
            🚗 {ride.driver.name || shortAddress(ride.driverWallet)}
          </span>
        )}
        {ride.rating && (
          <span className="meta-item">
            {"★".repeat(ride.rating)}{"☆".repeat(5 - ride.rating)}
          </span>
        )}
      </div>

      {/* Action Buttons */}
      {actions && <div className="ride-card-actions">{actions}</div>}
    </div>
  );
}
