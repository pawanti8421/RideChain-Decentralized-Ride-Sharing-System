import React, { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { useWeb3 } from "../context/Web3Context";
import { shortAddress } from "../utils/helpers";
import "./Navbar.css";

export default function Navbar() {
  const { user, logout } = useAuth();
  const { account, connectWallet, connecting, autoConnecting, disconnect } = useWeb3();
  const navigate = useNavigate();
  const [menuOpen, setMenuOpen] = useState(false);

  const handleLogout = () => {
    logout();
    disconnect();
    navigate("/");
    setMenuOpen(false);
  };

  const handleWallet = async () => {
    if (account) return; // Already connected
    try {
      await connectWallet();
    } catch (err) {
      alert("Failed to connect wallet: " + err.message);
    }
  };

  return (
    <nav className="navbar">
      <div className="navbar-inner">
        {/* Logo */}
        <Link to="/" className="nav-logo">
          <span className="logo-icon">🚗</span>
          <span className="logo-text">RideChain</span>
        </Link>

        {/* Desktop Nav */}
        <div className="nav-links">
          {user ? (
            <>
              <Link
                to={user.role === "rider" ? "/rider" : "/driver"}
                className="nav-link"
              >
                Dashboard
              </Link>

              {/* Wallet Button */}
              <button
                className={`wallet-btn ${account ? "connected" : ""}`}
                onClick={handleWallet}
                disabled={connecting || autoConnecting}
              >
                {autoConnecting ? (
                  <><span className="spinner spinner-sm" /> Restoring…</>
                ) : connecting ? (
                  <><span className="spinner spinner-sm" /> Connecting…</>
                ) : account ? (
                  <><span className="wallet-dot" />{shortAddress(account)}</>
                ) : (
                  "🦊 Connect Wallet"
                )}
              </button>

              {/* User Menu */}
              <div className="user-menu" onClick={() => setMenuOpen(!menuOpen)}>
                <div className="user-avatar">
                  {user.name.charAt(0).toUpperCase()}
                </div>
                <span className="user-name">{user.name.split(" ")[0]}</span>
                <span className="chevron">{menuOpen ? "▲" : "▼"}</span>

                {menuOpen && (
                  <div className="dropdown">
                    <div className="dropdown-info">
                      <span className="dropdown-name">{user.name}</span>
                      <span className="dropdown-email">{user.email}</span>
                      <span className="dropdown-role">{user.role}</span>
                    </div>
                    <hr className="dropdown-divider" />
                    <button className="dropdown-item danger" onClick={handleLogout}>
                      Sign Out
                    </button>
                  </div>
                )}
              </div>
            </>
          ) : (
            <>
              <Link to="/login"    className="nav-link">Login</Link>
              <Link to="/register" className="btn btn-primary btn-sm">Get Started</Link>
            </>
          )}
        </div>
      </div>
    </nav>
  );
}
