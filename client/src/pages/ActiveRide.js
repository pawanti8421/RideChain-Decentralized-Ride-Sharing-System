import React, { useState, useEffect, useCallback } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { MapContainer, TileLayer, Marker, Popup, Polyline } from "react-leaflet";
import L from "leaflet";
import { useAuth } from "../context/AuthContext";
import { useWeb3 } from "../context/Web3Context";
import { api } from "../utils/api";
import { formatEth, shortAddress, formatStatus } from "../utils/helpers";
import { ethers } from "ethers";
import "./ActiveRide.css";

// Fix Leaflet icons
delete L.Icon.Default.prototype._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: "https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-icon-2x.png",
  iconUrl:       "https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-icon.png",
  shadowUrl:     "https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-shadow.png",
});

const pickupIcon = new L.Icon({
  iconUrl: "https://raw.githubusercontent.com/pointhi/leaflet-color-markers/master/img/marker-icon-blue.png",
  shadowUrl: "https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-shadow.png",
  iconSize: [25, 41], iconAnchor: [12, 41],
});
const dropIcon = new L.Icon({
  iconUrl: "https://raw.githubusercontent.com/pointhi/leaflet-color-markers/master/img/marker-icon-red.png",
  shadowUrl: "https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-shadow.png",
  iconSize: [25, 41], iconAnchor: [12, 41],
});

// Star Rating component
function StarRating({ value, onChange }) {
  const [hover, setHover] = useState(0);
  return (
    <div className="stars">
      {[1,2,3,4,5].map((n) => (
        <span
          key={n}
          className={`star ${n <= (hover || value) ? "filled" : "empty"}`}
          onClick={() => onChange(n)}
          onMouseEnter={() => setHover(n)}
          onMouseLeave={() => setHover(0)}
        >
          ★
        </span>
      ))}
    </div>
  );
}

export default function ActiveRide() {
  const { id } = useParams();
  const { user, token } = useAuth();
  const {
    account, connectWallet,
    depositFareOnChain, completeRideOnChain, cancelRideOnChain, rateDriverOnChain,
  } = useWeb3();
  const navigate = useNavigate();

  const [ride,     setRide]    = useState(null);
  const [loading,  setLoading] = useState(true);
  const [txLoading, setTxLoading] = useState("");
  const [error,    setError]   = useState("");
  const [rating,   setRating]  = useState(0);
  const [rated,    setRated]   = useState(false);

  const isRider  = user?.role === "rider";
  const isDriver = user?.role === "driver";

  const fetchRide = useCallback(async () => {
    try {
      const res = await api.get(`/rides/${id}`, token);
      setRide(res.ride);
    } catch (err) {
      setError("Ride not found");
    } finally {
      setLoading(false);
    }
  }, [id, token]);

  useEffect(() => {
    fetchRide();
    // Poll every 10s to pick up status changes
    const interval = setInterval(fetchRide, 10000);
    return () => clearInterval(interval);
  }, [fetchRide]);

  // ── Actions ──────────────────────────────────────────────────────────────

  const ensureWallet = async () => {
    if (!account) {
      await connectWallet();
    }
  };

  // Rider deposits fare
  const handleDepositFare = async () => {
    await ensureWallet();
    if (!ride.contractRideId) {
      setError("No contract ride ID. Please wait for the transaction to confirm.");
      return;
    }
    setTxLoading("deposit"); setError("");
    try {
      await depositFareOnChain(ride.contractRideId, ride.fareWei);
      await api.post(`/rides/${id}/active`, {}, token);
      await fetchRide();
    } catch (err) {
      setError("Deposit failed: " + err.message);
    } finally {
      setTxLoading("");
    }
  };

  // Rider confirms ride complete
  const handleComplete = async () => {
    if (!window.confirm("Confirm that you have arrived at your destination? This will release payment to the driver.")) return;
    await ensureWallet();
    setTxLoading("complete"); setError("");
    try {
      await completeRideOnChain(ride.contractRideId);
      await api.post(`/rides/${id}/complete`, {}, token);
      await fetchRide();
    } catch (err) {
      setError("Completion failed: " + err.message);
    } finally {
      setTxLoading("");
    }
  };

  // Cancel ride
  const handleCancel = async () => {
    if (!window.confirm("Cancel this ride?")) return;
    await ensureWallet();
    setTxLoading("cancel"); setError("");
    try {
      if (ride.contractRideId) {
        await cancelRideOnChain(ride.contractRideId);
      }
      await api.post(`/rides/${id}/cancel`, {}, token);
      await fetchRide();
    } catch (err) {
      setError("Cancel failed: " + err.message);
    } finally {
      setTxLoading("");
    }
  };

  // Rate driver (on-chain + off-chain)
  const handleRate = async () => {
    if (!rating) { setError("Please select a star rating."); return; }
    setTxLoading("rate"); setError("");
    try {
      if (ride.contractRideId) {
        await rateDriverOnChain(ride.contractRideId, rating);
      }
      await api.post(`/rides/${id}/rate`, { rating }, token);
      setRated(true);
      await fetchRide();
    } catch (err) {
      setError("Rating failed: " + err.message);
    } finally {
      setTxLoading("");
    }
  };

  // ── Render ────────────────────────────────────────────────────────────────

  if (loading) return <div className="loading-screen"><div className="spinner" /></div>;
  if (error && !ride) return <div className="page"><div className="alert alert-error">{error}</div></div>;

  const mapCenter = ride
    ? [ride.pickupLocation.lat, ride.pickupLocation.lng]
    : [19.076, 72.8777];

  const routeLine = ride ? [
    [ride.pickupLocation.lat, ride.pickupLocation.lng],
    [ride.dropLocation.lat,   ride.dropLocation.lng],
  ] : [];

  const statusClass = ride?.status?.toLowerCase();

  return (
    <div className="page">
      {/* Header */}
      <div className="active-ride-header">
        <div>
          <h1>
            {formatStatus(ride.status)}
          </h1>
          <p className="text-muted mono">
            Ride #{ride.contractRideId || "pending"} •{" "}
            {new Date(ride.createdAt).toLocaleString()}
          </p>
        </div>
        <button
          className="btn btn-ghost"
          onClick={() => navigate(isRider ? "/rider" : "/driver")}
        >
          ← Dashboard
        </button>
      </div>

      {error && <div className="alert alert-error">⚠️ {error}</div>}

      <div className="active-ride-body">
        {/* Left: Map + Details */}
        <div className="active-ride-left">
          {/* Map */}
          <div className="map-container" style={{ height: "340px", marginBottom: "1.25rem" }}>
            <MapContainer center={mapCenter} zoom={13} style={{ height: "100%", width: "100%" }}>
              <TileLayer
                attribution='&copy; <a href="https://www.openstreetmap.org/">OpenStreetMap</a>'
                url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
              />
              <Marker position={[ride.pickupLocation.lat, ride.pickupLocation.lng]} icon={pickupIcon}>
                <Popup>📍 Pickup: {ride.pickupLocation.address}</Popup>
              </Marker>
              <Marker position={[ride.dropLocation.lat, ride.dropLocation.lng]} icon={dropIcon}>
                <Popup>🔴 Drop-off: {ride.dropLocation.address}</Popup>
              </Marker>
              {routeLine.length === 2 && (
                <Polyline positions={routeLine} color="#3b82f6" weight={3} dashArray="6,6" />
              )}
            </MapContainer>
          </div>

          {/* Route */}
          <div className="card" style={{ marginBottom: "1rem" }}>
            <div className="loc-item">
              <span style={{ color: "var(--primary)", fontSize: "1.1rem" }}>●</span>
              <div>
                <div style={{ fontSize: "0.72rem", textTransform: "uppercase", letterSpacing: "0.05em", color: "var(--text-dim)", fontWeight: 600 }}>Pickup</div>
                <div>{ride.pickupLocation.address}</div>
              </div>
            </div>
            <div style={{ borderLeft: "2px dashed var(--border-light)", height: "20px", margin: "4px 0 4px 0.52rem" }} />
            <div className="loc-item">
              <span style={{ color: "var(--danger)", fontSize: "1.1rem" }}>●</span>
              <div>
                <div style={{ fontSize: "0.72rem", textTransform: "uppercase", letterSpacing: "0.05em", color: "var(--text-dim)", fontWeight: 600 }}>Drop-off</div>
                <div>{ride.dropLocation.address}</div>
              </div>
            </div>
          </div>

          {/* Blockchain info */}
          {ride.txHash && (
            <div className="card">
              <div className="card-header"><h3>🔗 Blockchain Info</h3></div>
              <div style={{ fontSize: "0.85rem", display: "flex", flexDirection: "column", gap: "0.5rem" }}>
                <div className="flex-between">
                  <span className="text-muted">Contract Ride ID</span>
                  <span className="mono">#{ride.contractRideId}</span>
                </div>
                <div className="flex-between">
                  <span className="text-muted">Tx Hash</span>
                  <span className="mono">{shortAddress(ride.txHash)}</span>
                </div>
                <div className="flex-between">
                  <span className="text-muted">Status</span>
                  <span className={`badge badge-${statusClass}`}>{ride.status}</span>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Right: Actions Panel */}
        <div className="active-ride-right">

          {/* Fare Card */}
          <div className="card" style={{ marginBottom: "1rem" }}>
            <div className="card-header"><h3>💰 Payment</h3></div>
            <div className="fare-display">
              <span className="fare-big">{formatEth(ride.fareEth)}</span>
              <span className="fare-sub">
                {ride.status === "ACTIVE" ? "Locked in escrow" :
                 ride.status === "COMPLETED" ? "Paid to driver" : "Agreed fare"}
              </span>
            </div>
            <div style={{ fontSize: "0.85rem", display: "flex", flexDirection: "column", gap: "0.5rem", marginTop: "0.75rem" }}>
              {ride.distanceKm > 0 && (
                <div className="flex-between">
                  <span className="text-muted">Distance</span>
                  <span>{ride.distanceKm.toFixed(2)} km</span>
                </div>
              )}
              <div className="flex-between">
                <span className="text-muted">Rider</span>
                <span className="mono">{ride.rider?.name || shortAddress(ride.riderWallet)}</span>
              </div>
              {ride.driver && (
                <div className="flex-between">
                  <span className="text-muted">Driver</span>
                  <span className="mono">{ride.driver?.name || shortAddress(ride.driverWallet)}</span>
                </div>
              )}
              {ride.driver?.vehicleInfo?.model && (
                <div className="flex-between">
                  <span className="text-muted">Vehicle</span>
                  <span>{ride.driver.vehicleInfo.model} · {ride.driver.vehicleInfo.plateNumber}</span>
                </div>
              )}
            </div>
          </div>

          {/* Actions */}
          <div className="card actions-card">
            <div className="card-header"><h3>Actions</h3></div>

            {/* ─ RIDER ACTIONS ─ */}
            {isRider && (
              <>
                {/* Accepted: deposit fare */}
                {ride.status === "ACCEPTED" && (
                  <div className="action-block">
                    <p className="action-desc">
                      Your driver <strong>{ride.driver?.name}</strong> has accepted the ride.
                      Lock the fare in the smart contract escrow to start the ride.
                    </p>
                    <button
                      className="btn btn-primary btn-full"
                      onClick={handleDepositFare}
                      disabled={!!txLoading}
                    >
                      {txLoading === "deposit"
                        ? <><span className="spinner spinner-sm" /> Depositing...</>
                        : `🔒 Deposit ${formatEth(ride.fareEth)} into Escrow`}
                    </button>
                  </div>
                )}

                {/* Active: complete ride */}
                {ride.status === "ACTIVE" && (
                  <div className="action-block">
                    <div className="alert alert-success">
                      ✅ Fare locked. Your ride is in progress!
                    </div>
                    <p className="action-desc">
                      Confirm when you've safely arrived at your destination.
                      This releases the payment to your driver.
                    </p>
                    <button
                      className="btn btn-success btn-full"
                      onClick={handleComplete}
                      disabled={!!txLoading}
                    >
                      {txLoading === "complete"
                        ? <><span className="spinner spinner-sm" /> Processing...</>
                        : "🎉 I've Arrived — Release Payment"}
                    </button>
                  </div>
                )}

                {/* Completed: rate driver */}
                {ride.status === "COMPLETED" && !ride.rating && !rated && (
                  <div className="action-block">
                    <div className="alert alert-success">🎉 Ride complete! Payment released to driver.</div>
                    <p className="action-desc">How was your experience? Rate your driver:</p>
                    <StarRating value={rating} onChange={setRating} />
                    <button
                      className="btn btn-primary btn-full"
                      onClick={handleRate}
                      disabled={!!txLoading || !rating}
                      style={{ marginTop: "0.75rem" }}
                    >
                      {txLoading === "rate"
                        ? <><span className="spinner spinner-sm" /> Submitting...</>
                        : "Submit Rating"}
                    </button>
                  </div>
                )}

                {(ride.status === "COMPLETED" && (ride.rating || rated)) && (
                  <div className="alert alert-success">
                    ⭐ You rated this ride {ride.rating || rating}/5. Thank you!
                  </div>
                )}

                {ride.status === "REQUESTED" && (
                  <div className="action-block">
                    <div className="alert alert-warning">🔍 Looking for a driver near you...</div>
                    <p className="action-desc text-muted text-sm">
                      Drivers can see your request and will accept shortly.
                    </p>
                  </div>
                )}

                {/* Cancel button */}
                {["REQUESTED","ACCEPTED"].includes(ride.status) && (
                  <button
                    className="btn btn-danger btn-full"
                    onClick={handleCancel}
                    disabled={!!txLoading}
                    style={{ marginTop: "0.75rem" }}
                  >
                    {txLoading === "cancel" ? "Cancelling..." : "❌ Cancel Ride"}
                  </button>
                )}
              </>
            )}

            {/* ─ DRIVER ACTIONS ─ */}
            {isDriver && (
              <>
                {ride.status === "ACCEPTED" && (
                  <div className="action-block">
                    <div className="alert alert-info">
                      ✅ You've accepted this ride. Waiting for rider to deposit fare.
                    </div>
                    <p className="action-desc text-sm text-muted">
                      The rider needs to deposit <strong>{formatEth(ride.fareEth)}</strong> into escrow before the ride starts.
                    </p>
                  </div>
                )}

                {ride.status === "ACTIVE" && (
                  <div className="action-block">
                    <div className="alert alert-success">
                      🚗 Fare of <strong>{formatEth(ride.fareEth)}</strong> is locked in escrow. Drive safely!
                    </div>
                    <p className="action-desc text-sm text-muted">
                      Payment will be automatically released to your wallet when the rider confirms arrival.
                    </p>
                  </div>
                )}

                {ride.status === "COMPLETED" && (
                  <div className="alert alert-success">
                    🎉 Ride completed! <strong>{formatEth(ride.fareEth)}</strong> has been sent to your wallet.
                    {ride.rating && ` Rider rated you ${ride.rating}/5 ⭐`}
                  </div>
                )}

                {ride.status === "ACCEPTED" && (
                  <button
                    className="btn btn-danger btn-full"
                    onClick={handleCancel}
                    disabled={!!txLoading}
                    style={{ marginTop: "0.75rem" }}
                  >
                    {txLoading === "cancel" ? "Cancelling..." : "❌ Cancel Acceptance"}
                  </button>
                )}
              </>
            )}

            {ride.status === "CANCELLED" && (
              <div className="alert alert-error">❌ This ride has been cancelled.</div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
