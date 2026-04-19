import React from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import "./Home.css";

export default function Home() {
  const { user } = useAuth();

  return (
    <div className="home">
      {/* Hero */}
      <section className="hero">
        <div className="hero-bg">
          <div className="hero-grid" />
          <div className="hero-glow" />
        </div>
        <div className="hero-content">
          <div className="hero-badge">⛓️ Powered by Blockchain</div>
          <h1 className="hero-title">
            Ride-Sharing<br />
            <span className="hero-highlight">Without Middlemen</span>
          </h1>
          <p className="hero-sub">
            A decentralized platform where riders and drivers transact directly
            through smart contracts. No hidden fees. No central authority.
            Payments locked in escrow and released automatically.
          </p>
          <div className="hero-cta">
            {user ? (
              <Link
                to={user.role === "rider" ? "/rider" : "/driver"}
                className="btn btn-primary btn-lg"
              >
                Go to Dashboard →
              </Link>
            ) : (
              <>
                <Link to="/register" className="btn btn-primary btn-lg">
                  Get Started Free
                </Link>
                <Link to="/login" className="btn btn-ghost btn-lg">
                  Sign In
                </Link>
              </>
            )}
          </div>
        </div>
      </section>

      {/* How It Works */}
      <section className="section how-it-works">
        <div className="container">
          <h2 className="section-title">How It Works</h2>
          <p className="section-sub">Four simple steps, fully trustless</p>

          <div className="steps">
            {[
              { n: "01", icon: "🦊", title: "Connect Wallet",      desc: "Link your MetaMask wallet. Your wallet is your identity — no passwords needed on-chain." },
              { n: "02", icon: "📍", title: "Request a Ride",      desc: "Enter pickup & drop locations. The fare is calculated and a smart contract ride is created." },
              { n: "03", icon: "🔒", title: "Escrow Payment",      desc: "Rider deposits fare into the smart contract. Funds are locked until the ride is complete." },
              { n: "04", icon: "✅", title: "Confirm & Pay",       desc: "After arrival, rider confirms completion. Contract automatically releases payment to driver." },
            ].map((step) => (
              <div className="step-card" key={step.n}>
                <div className="step-number">{step.n}</div>
                <div className="step-icon">{step.icon}</div>
                <h3>{step.title}</h3>
                <p>{step.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Features */}
      <section className="section features">
        <div className="container">
          <h2 className="section-title">Why RideChain?</h2>
          <div className="grid-3">
            {[
              { icon: "🛡️", title: "Trustless Escrow",    desc: "Payments are held by the smart contract — not us. Drivers always get paid, riders always get refunded." },
              { icon: "⚡", title: "Instant Settlement",   desc: "No waiting periods. Payment releases the moment the rider confirms arrival." },
              { icon: "🌍", title: "Censorship Resistant", desc: "No central entity can block a ride or freeze funds. The blockchain is always on." },
              { icon: "💸", title: "Zero Platform Fee",    desc: "100% of the fare goes to the driver. No Uber, no Lyft, no 25% commission cut." },
              { icon: "🔑", title: "Self-Sovereign",       desc: "You own your data and your funds. Connect your wallet, no personal data required on-chain." },
              { icon: "📊", title: "On-Chain History",     desc: "Every ride and payment is permanently recorded on the blockchain — full transparency." },
            ].map((f) => (
              <div className="feature-card" key={f.title}>
                <span className="feature-icon">{f.icon}</span>
                <h3>{f.title}</h3>
                <p>{f.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* CTA Banner */}
      <section className="cta-banner">
        <div className="container">
          <h2>Ready to ride the future?</h2>
          <p>Join riders and drivers on the most transparent ride platform ever built.</p>
          {!user && (
            <div className="flex-gap" style={{ justifyContent: "center", marginTop: "1.5rem" }}>
              <Link to="/register?role=rider"  className="btn btn-primary btn-lg">I'm a Rider</Link>
              <Link to="/register?role=driver" className="btn btn-outline btn-lg">I'm a Driver</Link>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
