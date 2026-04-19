import React, { useState, useEffect, useCallback } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { useWeb3 } from "../context/Web3Context";
import { api } from "../utils/api";
import { formatEth, shortAddress } from "../utils/helpers";
import RideCard from "../components/RideCard";
import "./Dashboard.css";

export default function RiderDashboard() {
  const { user, token, linkWallet } = useAuth();
  const { account, connectWallet, connecting } = useWeb3();
  const navigate = useNavigate();

  const [rides,   setRides]   = useState([]);
  const [loading, setLoading] = useState(true);
  const [tab,     setTab]     = useState("active"); // "active" | "history"

  // Fetch rides
  const fetchRides = useCallback(async () => {
    try {
      const res = await api.get("/rides/my", token);
      setRides(res.rides);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => { fetchRides(); }, [fetchRides]);

  // Connect & link wallet
  const handleConnectWallet = async () => {
    try {
      const addr = await connectWallet();
      if (addr && !user.walletAddress) {
        await linkWallet(addr);
      }
    } catch (err) {
      alert("Wallet connection failed: " + err.message);
    }
  };

  // Split rides
  const activeRides  = rides.filter((r) => ["REQUESTED","ACCEPTED","ACTIVE"].includes(r.status));
  const historyRides = rides.filter((r) => ["COMPLETED","CANCELLED"].includes(r.status));
  const totalSpent   = rides
    .filter((r) => r.status === "COMPLETED")
    .reduce((sum, r) => sum + parseFloat(r.fareEth || 0), 0);

  const shownRides = tab === "active" ? activeRides : historyRides;

  return (
    <div className="page">
      {/* Page Header */}
      <div className="dash-header">
        <div>
          <h1>Rider Dashboard</h1>
          <p className="text-muted">Welcome back, {user.name.split(" ")[0]}!</p>
        </div>
        <Link to="/rider/request" className="btn btn-primary">
          + Request a Ride
        </Link>
      </div>

      {/* Wallet Banner */}
      {!account && (
        <div className="wallet-banner">
          <div>
            <strong>🦊 Connect your MetaMask wallet</strong>
            <p className="text-sm text-muted" style={{ marginTop: "0.25rem" }}>
              You need a connected wallet to request rides and make payments.
            </p>
          </div>
          <button
            className="btn btn-primary"
            onClick={handleConnectWallet}
            disabled={connecting}
          >
            {connecting ? "Connecting..." : "Connect Wallet"}
          </button>
        </div>
      )}

      {account && !user.walletAddress && (
        <div className="alert alert-info">
          ℹ️ Wallet connected. Linking <span className="mono">{shortAddress(account)}</span> to your account...
        </div>
      )}

      {/* Stats */}
      <div className="grid-3" style={{ marginBottom: "2rem" }}>
        <div className="stat-box">
          <div className="stat-value">{rides.length}</div>
          <div className="stat-label">Total Rides</div>
        </div>
        <div className="stat-box">
          <div className="stat-value">{rides.filter((r) => r.status === "COMPLETED").length}</div>
          <div className="stat-label">Completed</div>
        </div>
        <div className="stat-box">
          <div className="stat-value">{formatEth(totalSpent.toFixed(6))}</div>
          <div className="stat-label">Total Spent</div>
        </div>
      </div>

      {/* Tabs */}
      <div className="tab-row">
        <button
          className={`tab-btn ${tab === "active" ? "active" : ""}`}
          onClick={() => setTab("active")}
        >
          Active Rides {activeRides.length > 0 && <span className="tab-badge">{activeRides.length}</span>}
        </button>
        <button
          className={`tab-btn ${tab === "history" ? "active" : ""}`}
          onClick={() => setTab("history")}
        >
          History
        </button>
      </div>

      {/* Rides List */}
      {loading ? (
        <div className="loading-screen"><div className="spinner" /></div>
      ) : shownRides.length === 0 ? (
        <div className="empty-state">
          <div className="empty-icon">{tab === "active" ? "🚗" : "📋"}</div>
          <h3>{tab === "active" ? "No active rides" : "No ride history"}</h3>
          <p className="text-muted">
            {tab === "active"
              ? "Request your first ride to get started."
              : "Your completed rides will appear here."}
          </p>
          {tab === "active" && (
            <Link to="/rider/request" className="btn btn-primary" style={{ marginTop: "1rem" }}>
              Request a Ride
            </Link>
          )}
        </div>
      ) : (
        <div className="rides-list">
          {shownRides.map((ride) => (
            <RideCard
              key={ride._id}
              ride={ride}
              actions={
                ["REQUESTED","ACCEPTED","ACTIVE"].includes(ride.status) && (
                  <button
                    className="btn btn-primary btn-sm"
                    onClick={() => navigate(`/rider/ride/${ride._id}`)}
                  >
                    View Ride →
                  </button>
                )
              }
            />
          ))}
        </div>
      )}
    </div>
  );
}
