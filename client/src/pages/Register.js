import React, { useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import "./Auth.css";

export default function Register() {
  const [params]  = useSearchParams();
  const [form, setForm] = useState({
    name:        "",
    email:       "",
    password:    "",
    role:        params.get("role") || "rider",
    vehicleModel: "",
    plateNumber:  "",
  });
  const [error,   setError]   = useState("");
  const [loading, setLoading] = useState(false);
  const { register } = useAuth();
  const navigate      = useNavigate();

  const handleChange = (e) =>
    setForm((f) => ({ ...f, [e.target.name]: e.target.value }));

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError(""); setLoading(true);

    const payload = {
      name:     form.name,
      email:    form.email,
      password: form.password,
      role:     form.role,
      ...(form.role === "driver" && {
        vehicleInfo: {
          model:       form.vehicleModel,
          plateNumber: form.plateNumber,
        },
      }),
    };

    try {
      const user = await register(payload);
      navigate(user.role === "rider" ? "/rider" : "/driver");
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-page">
      <div className="auth-card">
        <div className="auth-header">
          <div className="auth-logo">🚗</div>
          <h1>Create account</h1>
          <p>Join RideChain as a rider or driver</p>
        </div>

        {error && <div className="alert alert-error">⚠️ {error}</div>}

        <form onSubmit={handleSubmit}>
          {/* Role Selector */}
          <div className="role-toggle">
            <button
              type="button"
              className={`role-btn ${form.role === "rider" ? "active" : ""}`}
              onClick={() => setForm((f) => ({ ...f, role: "rider" }))}
            >
              🙋 I'm a Rider
            </button>
            <button
              type="button"
              className={`role-btn ${form.role === "driver" ? "active" : ""}`}
              onClick={() => setForm((f) => ({ ...f, role: "driver" }))}
            >
              🚗 I'm a Driver
            </button>
          </div>

          <div className="form-group">
            <label>Full Name</label>
            <input
              type="text"
              name="name"
              placeholder="Your name"
              value={form.name}
              onChange={handleChange}
              required
              minLength={2}
            />
          </div>

          <div className="form-group">
            <label>Email</label>
            <input
              type="email"
              name="email"
              placeholder="you@example.com"
              value={form.email}
              onChange={handleChange}
              required
            />
          </div>

          <div className="form-group">
            <label>Password</label>
            <input
              type="password"
              name="password"
              placeholder="Min. 6 characters"
              value={form.password}
              onChange={handleChange}
              required
              minLength={6}
            />
          </div>

          {/* Driver-only fields */}
          {form.role === "driver" && (
            <div className="driver-fields">
              <div className="driver-fields-label">Vehicle Information</div>
              <div className="grid-2">
                <div className="form-group">
                  <label>Car Model</label>
                  <input
                    type="text"
                    name="vehicleModel"
                    placeholder="e.g. Honda City"
                    value={form.vehicleModel}
                    onChange={handleChange}
                  />
                </div>
                <div className="form-group">
                  <label>Plate Number</label>
                  <input
                    type="text"
                    name="plateNumber"
                    placeholder="e.g. MH12AB1234"
                    value={form.plateNumber}
                    onChange={handleChange}
                  />
                </div>
              </div>
            </div>
          )}

          <button
            type="submit"
            className="btn btn-primary btn-full"
            disabled={loading}
          >
            {loading
              ? <><span className="spinner spinner-sm" /> Creating account...</>
              : "Create Account"}
          </button>
        </form>

        <p className="auth-footer">
          Already have an account?{" "}
          <Link to="/login">Sign in →</Link>
        </p>
      </div>
    </div>
  );
}
