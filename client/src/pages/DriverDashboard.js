import React, { useState, useEffect, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { useWeb3 } from "../context/Web3Context";
import { api } from "../utils/api";
import { formatEth, shortAddress } from "../utils/helpers";
import RideCard from "../components/RideCard";
import "./Dashboard.css";

export default function DriverDashboard() {
  const { user, token, linkWallet } = useAuth();
  const { account, connectWallet, connecting, acceptRideOnChain } = useWeb3();
  const navigate = useNavigate();

  const [availableRides, setAvailableRides] = useState([]);
  const [myRides,        setMyRides]        = useState([]);
  const [loading,        setLoading]        = useState(true);
  const [accepting,      setAccepting]      = useState(null); // rideId being accepted
  const [tab,            setTab]            = useState("available");

  const fetchData = useCallback(async () => {
    try {
      const [available, myRes] = await Promise.all([
        api.get("/rides",    token),
        api.get("/rides/my", token),
      ]);
      setAvailableRides(available.rides);
      setMyRides(myRes.rides);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => { fetchData(); }, [fetchData]);

  // Connect & link wallet
  const handleConnectWallet = async () => {
    try {
      const addr = await connectWallet();
      if (addr && !user.walletAddress) await linkWallet(addr);
    } catch (err) {
      alert("Wallet connection failed: " + err.message);
    }
  };

  // Accept ride: call smart contract then update DB
  const handleAccept = async (ride) => {
    if (!account) {
      alert("Please connect your MetaMask wallet first.");
      return;
    }

    if (!ride.contractRideId) {
      alert("This ride doesn't have a contract ID yet. Please wait.");
      return;
    }

    setAccepting(ride._id);
    try {
      // 1. Accept on-chain
      await acceptRideOnChain(ride.contractRideId);

      // 2. Update DB
      await api.post(`/rides/${ride._id}/accept`, {}, token);

      alert("✅ Ride accepted! The rider will now deposit the fare.");
      fetchData();
      navigate(`/driver/ride/${ride._id}`);
    } catch (err) {
      alert("Failed to accept ride: " + err.message);
    } finally {
      setAccepting(null);
    }
  };

  const activeRides   = myRides.filter((r) => ["ACCEPTED","ACTIVE"].includes(r.status));
  const historyRides  = myRides.filter((r) => ["COMPLETED","CANCELLED"].includes(r.status));
  const totalEarned   = myRides
    .filter((r) => r.status === "COMPLETED")
    .reduce((sum, r) => sum + parseFloat(r.fareEth || 0), 0);

  return (
    <div className="page">
      <div className="dash-header">
        <div>
          <h1>Driver Dashboard</h1>
          <p className="text-muted">Welcome, {user.name.split(" ")[0]}! Find your next ride.</p>
        </div>
        <div className="flex-gap">
          {user.vehicleInfo?.model && (
            <span className="vehicle-badge">🚗 {user.vehicleInfo.model}</span>
          )}
        </div>
      </div>

      {/* Wallet Banner */}
      {!account && (
        <div className="wallet-banner">
          <div>
            <strong>🦊 Connect MetaMask to accept rides</strong>
            <p className="text-sm text-muted" style={{ marginTop: "0.25rem" }}>
              Your wallet is needed to interact with the smart contract.
            </p>
          </div>
          <button className="btn btn-primary" onClick={handleConnectWallet} disabled={connecting}>
            {connecting ? "Connecting..." : "Connect Wallet"}
          </button>
        </div>
      )}

      {account && (
        <div className="alert alert-success" style={{ marginBottom: "1.5rem" }}>
          ✅ Wallet connected: <span className="mono">{shortAddress(account)}</span>
        </div>
      )}

      {/* Stats */}
      <div className="grid-3" style={{ marginBottom: "2rem" }}>
        <div className="stat-box">
          <div className="stat-value">{myRides.filter((r) => r.status === "COMPLETED").length}</div>
          <div className="stat-label">Rides Completed</div>
        </div>
        <div className="stat-box">
          <div className="stat-value" style={{ color: "var(--accent)" }}>
            {formatEth(totalEarned.toFixed(6))}
          </div>
          <div className="stat-label">Total Earned</div>
        </div>
        <div className="stat-box">
          <div className="stat-value">{user.averageRating || "—"}</div>
          <div className="stat-label">Avg Rating ⭐</div>
        </div>
      </div>

      {/* Tabs */}
      <div className="tab-row">
        <button className={`tab-btn ${tab === "available" ? "active" : ""}`} onClick={() => setTab("available")}>
          Available Rides
          {availableRides.length > 0 && <span className="tab-badge">{availableRides.length}</span>}
        </button>
        <button className={`tab-btn ${tab === "active" ? "active" : ""}`} onClick={() => setTab("active")}>
          My Active Rides
          {activeRides.length > 0 && <span className="tab-badge">{activeRides.length}</span>}
        </button>
        <button className={`tab-btn ${tab === "history" ? "active" : ""}`} onClick={() => setTab("history")}>
          History
        </button>
      </div>

      {/* Content */}
      {loading ? (
        <div className="loading-screen"><div className="spinner" /></div>
      ) : (
        <>
          {/* Available Rides */}
          {tab === "available" && (
            availableRides.length === 0 ? (
              <div className="empty-state">
                <div className="empty-icon">🔍</div>
                <h3>No available rides</h3>
                <p className="text-muted">New ride requests will appear here. Refresh to check.</p>
                <button className="btn btn-ghost" style={{ marginTop: "1rem" }} onClick={fetchData}>
                  🔄 Refresh
                </button>
              </div>
            ) : (
              <div className="rides-list">
                {availableRides.map((ride) => (
                  <RideCard
                    key={ride._id}
                    ride={ride}
                    actions={
                      <button
                        className="btn btn-success btn-sm"
                        onClick={() => handleAccept(ride)}
                        disabled={accepting === ride._id || !account}
                      >
                        {accepting === ride._id
                          ? <><span className="spinner spinner-sm" /> Accepting...</>
                          : "✅ Accept Ride"}
                      </button>
                    }
                  />
                ))}
              </div>
            )
          )}

          {/* Active Rides */}
          {tab === "active" && (
            activeRides.length === 0 ? (
              <div className="empty-state">
                <div className="empty-icon">🚗</div>
                <h3>No active rides</h3>
                <p className="text-muted">Accept a ride from the Available tab.</p>
              </div>
            ) : (
              <div className="rides-list">
                {activeRides.map((ride) => (
                  <RideCard
                    key={ride._id}
                    ride={ride}
                    actions={
                      <button
                        className="btn btn-primary btn-sm"
                        onClick={() => navigate(`/driver/ride/${ride._id}`)}
                      >
                        View Ride →
                      </button>
                    }
                  />
                ))}
              </div>
            )
          )}

          {/* History */}
          {tab === "history" && (
            historyRides.length === 0 ? (
              <div className="empty-state">
                <div className="empty-icon">📋</div>
                <h3>No history yet</h3>
                <p className="text-muted">Completed rides will appear here.</p>
              </div>
            ) : (
              <div className="rides-list">
                {historyRides.map((ride) => (
                  <RideCard key={ride._id} ride={ride} />
                ))}
              </div>
            )
          )}
        </>
      )}
    </div>
  );
}
