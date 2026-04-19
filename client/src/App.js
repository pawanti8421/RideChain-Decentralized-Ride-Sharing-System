import React from "react";
import { Routes, Route, Navigate } from "react-router-dom";
import { useAuth } from "./context/AuthContext";

import Navbar          from "./components/Navbar";
import Home            from "./pages/Home";
import Login           from "./pages/Login";
import Register        from "./pages/Register";
import RiderDashboard  from "./pages/RiderDashboard";
import DriverDashboard from "./pages/DriverDashboard";
import RideRequest     from "./pages/RideRequest";
import ActiveRide      from "./pages/ActiveRide";

// ─── Protected Route Wrapper ─────────────────────────────────────────────────

function ProtectedRoute({ children, role }) {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div className="loading-screen">
        <div className="spinner" />
        <p>Loading...</p>
      </div>
    );
  }

  if (!user) return <Navigate to="/login" replace />;
  if (role && user.role !== role) {
    return <Navigate to={user.role === "rider" ? "/rider" : "/driver"} replace />;
  }

  return children;
}

// ─── App ─────────────────────────────────────────────────────────────────────

export default function App() {
  const { user } = useAuth();

  return (
    <div className="app">
      <Navbar />
      <main className="main-content">
        <Routes>
          {/* Public routes */}
          <Route path="/"         element={<Home />} />
          <Route path="/login"    element={user ? <Navigate to={user.role === "rider" ? "/rider" : "/driver"} /> : <Login />} />
          <Route path="/register" element={user ? <Navigate to={user.role === "rider" ? "/rider" : "/driver"} /> : <Register />} />

          {/* Rider routes */}
          <Route path="/rider" element={
            <ProtectedRoute role="rider">
              <RiderDashboard />
            </ProtectedRoute>
          } />
          <Route path="/rider/request" element={
            <ProtectedRoute role="rider">
              <RideRequest />
            </ProtectedRoute>
          } />
          <Route path="/rider/ride/:id" element={
            <ProtectedRoute role="rider">
              <ActiveRide />
            </ProtectedRoute>
          } />

          {/* Driver routes */}
          <Route path="/driver" element={
            <ProtectedRoute role="driver">
              <DriverDashboard />
            </ProtectedRoute>
          } />
          <Route path="/driver/ride/:id" element={
            <ProtectedRoute role="driver">
              <ActiveRide />
            </ProtectedRoute>
          } />

          {/* Catch-all */}
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </main>
    </div>
  );
}
