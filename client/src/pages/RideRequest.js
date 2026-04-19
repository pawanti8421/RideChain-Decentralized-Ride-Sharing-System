import React, { useState, useEffect, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import {
  MapContainer, TileLayer, Marker, Popup,
  Polyline, useMapEvents, useMap,
} from "react-leaflet";
import L from "leaflet";
import { useAuth } from "../context/AuthContext";
import { useWeb3 } from "../context/Web3Context";
import { api } from "../utils/api";
import { getDistanceKm, calculateFareEth } from "../utils/helpers";
import LocationSearch from "../components/LocationSearch";
import "./RideRequest.css";

// ── Fix Leaflet default icon (webpack issue) ──────────────────────────────────
delete L.Icon.Default.prototype._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: "https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-icon-2x.png",
  iconUrl:       "https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-icon.png",
  shadowUrl:     "https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-shadow.png",
});

// ── Coloured marker icons ─────────────────────────────────────────────────────
const BASE_CDN = "https://raw.githubusercontent.com/pointhi/leaflet-color-markers/master/img";
const SHADOW   = "https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-shadow.png";
const iconOpts = { iconSize: [25, 41], iconAnchor: [12, 41], popupAnchor: [1, -34], shadowUrl: SHADOW };

const pickupIcon  = new L.Icon({ iconUrl: `${BASE_CDN}/marker-icon-blue.png`,  ...iconOpts });
const dropIcon    = new L.Icon({ iconUrl: `${BASE_CDN}/marker-icon-red.png`,   ...iconOpts });
const currentIcon = new L.Icon({ iconUrl: `${BASE_CDN}/marker-icon-green.png`, ...iconOpts });

// ── Reverse-geocode a lat/lng to an address string using Nominatim ────────────
async function reverseGeocode(lat, lng) {
  try {
    const res  = await fetch(
      `https://nominatim.openstreetmap.org/reverse?lat=${lat}&lon=${lng}&format=json`
    );
    const data = await res.json();
    return data.display_name || `${lat.toFixed(5)}, ${lng.toFixed(5)}`;
  } catch {
    return `${lat.toFixed(5)}, ${lng.toFixed(5)}`;
  }
}

// ── Sub-component: handle map click events ────────────────────────────────────
function MapClickHandler({ step, onPickup, onDrop }) {
  useMapEvents({
    click(e) {
      const { lat, lng } = e.latlng;
      if (step === "pickup")    onPickup(lat, lng);
      else if (step === "drop") onDrop(lat, lng);
    },
  });
  return null;
}

// ── Sub-component: imperatively fly map to a target ───────────────────────────
// MapContainer's `center` prop is not reactive; we need useMap() to pan.
function MapFlyTo({ target }) {
  const map = useMap();
  useEffect(() => {
    if (target) map.flyTo([target.lat, target.lng], 15, { duration: 1 });
  }, [map, target]);
  return null;
}

const DEFAULT_CENTER = [19.076, 72.8777]; // Mumbai fallback

// ─────────────────────────────────────────────────────────────────────────────
export default function RideRequest() {
  const { token }                              = useAuth();
  const { account, connectWallet, createRideOnChain } = useWeb3();
  const navigate                               = useNavigate();

  // ── Location state ────────────────────────────────────────────────────────
  const [currentLocation, setCurrentLocation] = useState(null); // { lat, lng }
  const [pickup,  setPickup]  = useState(null);  // { lat, lng, address }
  const [drop,    setDrop]    = useState(null);

  // ── UI state ──────────────────────────────────────────────────────────────
  const [step,      setStep]      = useState("pickup");
  const [distance,  setDistance]  = useState(0);
  const [fareEth,   setFareEth]   = useState("0");
  const [loading,   setLoading]   = useState(false);
  const [error,     setError]     = useState("");
  const [geocoding, setGeocoding] = useState(false);
  const [geoError,  setGeoError]  = useState("");

  // flyTarget — change this to make the map fly somewhere
  const [flyTarget, setFlyTarget] = useState(null);

  // Controlled strings for the two search boxes
  const [pickupQuery, setPickupQuery] = useState("");
  const [dropQuery,   setDropQuery]   = useState("");

  // ── 1. Detect current location on mount ──────────────────────────────────
  useEffect(() => {
    if (!navigator.geolocation) {
      setGeoError("Geolocation not supported by your browser.");
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const loc = { lat: pos.coords.latitude, lng: pos.coords.longitude };
        setCurrentLocation(loc);
        setFlyTarget(loc); // centre map here
      },
      (err) => {
        console.warn("Geolocation denied:", err.message);
        setGeoError("Could not detect your location. Pick from the map or search.");
      },
      { enableHighAccuracy: true, timeout: 8000 }
    );
  }, []);

  // ── 2. Recalculate fare when both points are set ──────────────────────────
  useEffect(() => {
    if (pickup && drop) {
      const d = getDistanceKm(pickup.lat, pickup.lng, drop.lat, drop.lng);
      setDistance(d);
      setFareEth(calculateFareEth(d).toString());
    }
  }, [pickup, drop]);

  // ── Shared helper: apply pickup point (from map click OR search) ──────────
  const applyPickup = useCallback(async (lat, lng, knownAddress) => {
    setGeocoding(!knownAddress);
    const address = knownAddress || await reverseGeocode(lat, lng);
    setPickup({ lat, lng, address });
    setPickupQuery(address);
    setGeocoding(false);
    setFlyTarget({ lat, lng });
    // Only advance step if we're still on pickup
    setStep((prev) => prev === "pickup" ? "drop" : prev);
  }, []);

  // ── Shared helper: apply drop point ──────────────────────────────────────
  const applyDrop = useCallback(async (lat, lng, knownAddress) => {
    setGeocoding(!knownAddress);
    const address = knownAddress || await reverseGeocode(lat, lng);
    setDrop({ lat, lng, address });
    setDropQuery(address);
    setGeocoding(false);
    setFlyTarget({ lat, lng });
    setStep("confirm");
  }, []);

  // ── Map click handlers ────────────────────────────────────────────────────
  const handleMapPickup = (lat, lng) => applyPickup(lat, lng, null);
  const handleMapDrop   = (lat, lng) => applyDrop(lat, lng, null);

  // ── Search selection handlers ─────────────────────────────────────────────
  const handleSearchPickup = ({ lat, lng, address }) => applyPickup(lat, lng, address);
  const handleSearchDrop   = ({ lat, lng, address }) => applyDrop(lat, lng, address);

  // ── Reset ─────────────────────────────────────────────────────────────────
  const handleReset = () => {
    setPickup(null); setDrop(null);
    setPickupQuery(""); setDropQuery("");
    setStep("pickup"); setDistance(0); setFareEth("0");
    if (currentLocation) setFlyTarget({ ...currentLocation });
  };

  // ── Submit: off-chain → on-chain ──────────────────────────────────────────
  const handleSubmit = async () => {
    if (!account) {
      try { await connectWallet(); }
      catch { return; }
    }
    if (!pickup || !drop) {
      setError("Please select both pickup and drop-off locations.");
      return;
    }
    setLoading(true); setError("");
    try {
      // Step 1 — create MongoDB record
      const dbRes = await api.post("/rides/create", {
        pickupLocation: { address: pickup.address, lat: pickup.lat, lng: pickup.lng },
        dropLocation:   { address: drop.address,   lat: drop.lat,   lng: drop.lng },
        fareEth,
        fareWei: (parseFloat(fareEth) * 1e18).toFixed(0),
        distanceKm: parseFloat(distance.toFixed(2)),
      }, token);

      const rideDbId = dbRes.ride._id;

      // Step 2 — create on-chain (MetaMask popup opens here)
      const { txHash, contractRideId } = await createRideOnChain(
        pickup.address,
        drop.address,
        fareEth
      );

      // Step 3 — link contract ID back to DB
      await api.patch(`/rides/${rideDbId}/contract`, { contractRideId, txHash }, token);

      alert("✅ Ride created on blockchain! Waiting for a driver.");
      navigate("/rider");
    } catch (err) {
      setError("Failed to create ride: " + err.message);
    } finally {
      setLoading(false);
    }
  };

  // ── Step label on map overlay ─────────────────────────────────────────────
  const stepLabel = {
    pickup:  "📍 Search above — or click the map — to set PICKUP",
    drop:    "🔴 Now set your DROP-OFF location",
    confirm: "✅ Review the details and confirm your ride",
  }[step];

  const isDone = (s) => (s === "pickup" ? !!pickup : s === "drop" ? !!drop : false);

  // ─────────────────────────────────────────────────────────────────────────
  return (
    <div className="page">

      {/* Header */}
      <div className="ride-request-header">
        <div>
          <h1>Request a Ride</h1>
          <p className="text-muted">Search locations or click the map</p>
        </div>
        <button className="btn btn-ghost" onClick={() => navigate("/rider")}>← Back</button>
      </div>

      {/* Alerts */}
      {error    && <div className="alert alert-error">⚠️ {error}</div>}
      {geoError && <div className="alert alert-warning">📍 {geoError}</div>}
      {geocoding && <div className="alert alert-info">🔍 Getting address…</div>}

      {/* Step indicator */}
      <div className="step-indicator">
        {["pickup", "drop", "confirm"].map((s, i) => (
          <div key={s} className={`step-dot ${step === s ? "active" : isDone(s) ? "done" : ""}`}>
            <div className="step-num">{isDone(s) ? "✓" : i + 1}</div>
            <div className="step-name">
              {s === "pickup" ? "Pickup" : s === "drop" ? "Drop-off" : "Confirm"}
            </div>
          </div>
        ))}
      </div>

      {/* Body */}
      <div className="ride-request-body">

        {/* ── Map ─────────────────────────────────────────────── */}
        <div className="map-container">
          <div className="map-instruction">{stepLabel}</div>

          <MapContainer
            center={DEFAULT_CENTER}
            zoom={13}
            style={{ height: "100%", width: "100%" }}
          >
            <TileLayer
              attribution='&copy; <a href="https://www.openstreetmap.org/">OpenStreetMap</a>'
              url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
            />

            {/* Programmatic panning */}
            {flyTarget && <MapFlyTo target={flyTarget} />}

            {/* Click handler */}
            <MapClickHandler
              step={step}
              onPickup={handleMapPickup}
              onDrop={handleMapDrop}
            />

            {/* 🟢 Current location */}
            {currentLocation && (
              <Marker position={[currentLocation.lat, currentLocation.lng]} icon={currentIcon}>
                <Popup>🟢 You are here</Popup>
              </Marker>
            )}

            {/* 🔵 Pickup */}
            {pickup && (
              <Marker position={[pickup.lat, pickup.lng]} icon={pickupIcon}>
                <Popup>📍 Pickup<br /><small>{pickup.address}</small></Popup>
              </Marker>
            )}

            {/* 🔴 Drop */}
            {drop && (
              <Marker position={[drop.lat, drop.lng]} icon={dropIcon}>
                <Popup>🔴 Drop-off<br /><small>{drop.address}</small></Popup>
              </Marker>
            )}

            {/* Dashed route line */}
            {pickup && drop && (
              <Polyline
                positions={[[pickup.lat, pickup.lng], [drop.lat, drop.lng]]}
                color="#3b82f6"
                weight={3}
                dashArray="8 6"
                opacity={0.8}
              />
            )}
          </MapContainer>
        </div>

        {/* ── Sidebar ──────────────────────────────────────────── */}
        <div className="ride-sidebar">
          <div className="card">
            <div className="card-header"><h3>Ride Details</h3></div>

            {/* Search fields */}
            <div className="search-fields">
              <div className="form-group" style={{ marginBottom: "0.6rem" }}>
                <label>Pickup Location</label>
                <LocationSearch
                  placeholder="Search pickup address…"
                  value={pickupQuery}
                  onSelect={handleSearchPickup}
                  dotColor="blue"
                />
              </div>

              <div className="search-connector" />

              <div className="form-group" style={{ marginBottom: "0.75rem" }}>
                <label>Drop-off Location</label>
                <LocationSearch
                  placeholder="Search drop-off address…"
                  value={dropQuery}
                  onSelect={handleSearchDrop}
                  dotColor="red"
                  disabled={!pickup}
                />
              </div>
            </div>

            {/* "Or click map" divider */}
            <div className="or-divider"><span>or click on the map</span></div>

            {/* Selected locations summary */}
            <div className="location-display">
              <div className="loc-row">
                <span className="loc-dot blue">●</span>
                <div>
                  <div className="loc-label">Pickup</div>
                  <div className="loc-value">
                    {pickup ? pickup.address : <span className="text-muted">Not set</span>}
                  </div>
                </div>
              </div>
              <div className="loc-line" />
              <div className="loc-row">
                <span className="loc-dot red">●</span>
                <div>
                  <div className="loc-label">Drop-off</div>
                  <div className="loc-value">
                    {drop ? drop.address : <span className="text-muted">Not set</span>}
                  </div>
                </div>
              </div>
            </div>

            {/* Fare breakdown */}
            {distance > 0 && (
              <div className="fare-box">
                <div className="fare-row"><span>Distance</span><span>{distance.toFixed(2)} km</span></div>
                <div className="fare-row"><span>Base fare</span><span>0.001 ETH</span></div>
                <div className="fare-row"><span>Per km rate</span><span>0.0005 ETH</span></div>
                <hr className="divider" style={{ margin: "0.75rem 0" }} />
                <div className="fare-row fare-total">
                  <span>Total Fare</span>
                  <span className="fare-amount">{fareEth} ETH</span>
                </div>
                <p className="fare-note">
                  Locked in escrow — released to driver only when you confirm arrival.
                </p>
              </div>
            )}

            {/* Action buttons */}
            <div className="sidebar-actions">
              {(pickup || drop) && (
                <button className="btn btn-ghost btn-full" onClick={handleReset}>
                  🔄 Reset
                </button>
              )}
              {step === "confirm" && (
                <button
                  className="btn btn-primary btn-full"
                  onClick={handleSubmit}
                  disabled={loading}
                >
                  {loading
                    ? <><span className="spinner spinner-sm" /> Creating on Blockchain…</>
                    : "🚗 Confirm & Create Ride"}
                </button>
              )}
            </div>

            {!account && (
              <div className="alert alert-warning" style={{ marginTop: "1rem" }}>
                🦊 MetaMask will prompt when you confirm
              </div>
            )}

            {/* Map legend */}
            <div className="map-legend">
              <div className="legend-item">
                <span className="legend-dot" style={{ color: "#22c55e" }}>●</span> You are here
              </div>
              <div className="legend-item">
                <span className="legend-dot" style={{ color: "var(--primary)" }}>●</span> Pickup
              </div>
              <div className="legend-item">
                <span className="legend-dot" style={{ color: "var(--danger)" }}>●</span> Drop-off
              </div>
            </div>

          </div>
        </div>
      </div>
    </div>
  );
}
