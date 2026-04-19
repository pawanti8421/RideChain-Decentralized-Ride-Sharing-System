# 🚗 RideChain — Decentralized Ride-Sharing System

A full-stack blockchain-powered ride-sharing application built with **Solidity**, **Node.js**, **React**, and **MongoDB**. Payments are handled via a smart contract escrow system — no middlemen, no trust required.

---

## 📐 Architecture Overview

```
┌─────────────────────────────────────────────────────────┐
│                    FRONTEND (React)                      │
│  Home · Login/Register · Rider Dashboard · Driver        │
│  Dashboard · Ride Request (Map) · Active Ride            │
│              ↕ REST API          ↕ ethers.js             │
├──────────────────────┬──────────────────────────────────┤
│  BACKEND (Node/Express)│     BLOCKCHAIN (Solidity)       │
│  MongoDB off-chain     │  RideSharing.sol                │
│  storage for fast      │  - createRide()                 │
│  queries & user data   │  - acceptRide()                 │
│                        │  - depositFare() [escrow]       │
│                        │  - completeRide() [auto-pay]    │
│                        │  - cancelRide()                 │
│                        │  - rateDriver()                 │
└──────────────────────┴──────────────────────────────────┘
```

---

## 📂 Project Structure

```
ride-share/
├── blockchain/                 # Smart contracts (Hardhat)
│   ├── contracts/
│   │   └── RideSharing.sol     # Main escrow contract
│   ├── scripts/
│   │   └── deploy.js           # Deployment script
│   ├── hardhat.config.js
│   ├── package.json
│   └── .env.example
│
├── server/                     # Node.js + Express backend
│   ├── models/
│   │   ├── User.js             # User schema (rider/driver)
│   │   └── Ride.js             # Ride schema (off-chain)
│   ├── routes/
│   │   ├── auth.js             # /api/auth/*
│   │   └── rides.js            # /api/rides/*
│   ├── middleware/
│   │   └── auth.js             # JWT protection
│   ├── index.js                # Server entry point
│   ├── package.json
│   └── .env.example
│
└── client/                     # React frontend
    ├── public/
    │   └── index.html
    └── src/
        ├── context/
        │   ├── AuthContext.js  # Auth state (JWT)
        │   └── Web3Context.js  # MetaMask + contract calls
        ├── pages/
        │   ├── Home.js         # Landing page
        │   ├── Login.js        # Login form
        │   ├── Register.js     # Register form
        │   ├── RiderDashboard.js
        │   ├── DriverDashboard.js
        │   ├── RideRequest.js  # Map-based ride creation
        │   └── ActiveRide.js   # Live ride + actions
        ├── components/
        │   ├── Navbar.js       # Top navigation
        │   └── RideCard.js     # Ride list item
        ├── utils/
        │   ├── api.js          # HTTP client
        │   ├── helpers.js      # Fare calc, formatting
        │   └── contract.json   # ABI + address (auto-generated)
        ├── styles/
        │   └── global.css
        ├── App.js
        └── index.js
```

---

## ⚙️ Prerequisites

Make sure you have these installed:

| Tool        | Version  | Install                          |
|-------------|----------|----------------------------------|
| Node.js     | ≥ 18     | https://nodejs.org               |
| MongoDB     | ≥ 6      | https://www.mongodb.com/try/download/community |
| MetaMask    | Latest   | https://metamask.io              |
| Git         | Any      | https://git-scm.com              |

---

## 🚀 Step-by-Step Setup

### Step 1 — Clone & Install

```bash
git clone <your-repo-url>
cd ride-share
```

### Step 2 — Set Up Blockchain

```bash
cd blockchain

# Install dependencies
npm install

# Copy environment file
cp .env.example .env
# (Edit .env if deploying to testnet — for local dev, no changes needed)

# Compile contracts
npm run compile

# Start a local Ethereum node (keep this terminal open)
npm run node
```

**In a new terminal**, deploy the contract to your local node:

```bash
cd blockchain
npm run deploy:local
```

You'll see output like:
```
✅ RideSharing deployed to: 0x5FbDB2315678afecb367f032d93F642f64180aa3
📋 ABI copied to server/config/contract.json
📋 ABI copied to client/src/utils/contract.json
```

> The deploy script automatically copies the ABI and address to both the server and client.

### Step 3 — Set Up Backend

```bash
cd ../server

# Install dependencies
npm install

# Copy environment file
cp .env.example .env
```

Edit `server/.env`:
```env
PORT=5000
MONGO_URI=mongodb://localhost:27017/rideshare
JWT_SECRET=your_very_long_random_secret_key_here_change_this
CONTRACT_ADDRESS=<paste address from deploy output>
RPC_URL=http://127.0.0.1:8545
CLIENT_URL=http://localhost:3000
```

Start the server:
```bash
npm run dev
```

You should see:
```
✅ MongoDB connected
🚀 Server running on http://localhost:5000
```

### Step 4 — Set Up Frontend

```bash
cd ../client

# Install dependencies
npm install

# Copy environment file
cp .env.example .env
```

Edit `client/.env`:
```env
REACT_APP_API_URL=http://localhost:5000/api
REACT_APP_CONTRACT_ADDRESS=<paste same contract address>
```

Start the React app:
```bash
npm start
```

App opens at **http://localhost:3000** 🎉

### Step 5 — Configure MetaMask

1. Open MetaMask → Click the network dropdown → **Add Network manually**
2. Fill in:
   - **Network Name:** Hardhat Local
   - **RPC URL:** `http://127.0.0.1:8545`
   - **Chain ID:** `31337`
   - **Currency Symbol:** `ETH`
3. Import test accounts using the private keys printed when you ran `npm run node`
4. Each test account has **10,000 ETH** — use one for rider, one for driver

---

## 🎮 How to Use the App

### As a Rider:
1. Register with role **"Rider"**
2. Click **Connect Wallet** → Select your MetaMask account
3. Go to **Request a Ride**
4. Click the map to set your **pickup** location (blue pin)
5. Click the map again to set **drop-off** (red pin)
6. Review the fare and click **Confirm & Create Ride**
   - MetaMask will pop up to sign the `createRide()` transaction
7. Wait on your dashboard for a driver to accept
8. Once a driver accepts, click **Deposit Fare into Escrow**
   - MetaMask pops up again to send ETH to the contract
9. When you arrive, click **"I've Arrived — Release Payment"**
   - Smart contract automatically pays the driver
10. Rate your driver ⭐

### As a Driver:
1. Register with role **"Driver"** and add your vehicle details
2. Connect MetaMask (use a different account from the rider)
3. Go to **Driver Dashboard** → **Available Rides**
4. Click **Accept Ride** on any listing
   - MetaMask signs the `acceptRide()` transaction
5. Wait for the rider to deposit fare (you'll see the status update)
6. Once fare is deposited, drive the rider!
7. When the rider confirms arrival, ETH is automatically sent to your wallet

---

## 🌐 Deploying to Testnet (Polygon Mumbai)

### Get Testnet MATIC:
- Visit https://faucet.polygon.technology/
- Paste your wallet address, get free test MATIC

### Deploy:
```bash
cd blockchain

# Edit .env
PRIVATE_KEY=your_wallet_private_key
POLYGON_MUMBAI_RPC=https://rpc-mumbai.maticvigil.com
POLYGONSCAN_API_KEY=your_polygonscan_key  # optional, for verification

# Deploy
npm run deploy:mumbai
```

Update `client/.env` and `server/.env` with the new contract address and set:
```env
RPC_URL=https://rpc-mumbai.maticvigil.com
```

Switch MetaMask to **Polygon Mumbai testnet**.

---

## 🔌 API Reference

### Auth Routes (`/api/auth`)

| Method | Endpoint        | Description          | Auth |
|--------|----------------|----------------------|------|
| POST   | `/signup`       | Register user        | ❌   |
| POST   | `/login`        | Login, get JWT       | ❌   |
| GET    | `/me`           | Get current user     | ✅   |
| PATCH  | `/wallet`       | Link wallet address  | ✅   |

### Ride Routes (`/api/rides`)

| Method | Endpoint               | Description                     | Role   |
|--------|------------------------|---------------------------------|--------|
| POST   | `/create`              | Create ride (off-chain record)  | Rider  |
| GET    | `/`                    | Get available rides             | Any    |
| GET    | `/my`                  | Get my rides                    | Any    |
| GET    | `/:id`                 | Get single ride                 | Any    |
| POST   | `/:id/accept`          | Driver accepts ride             | Driver |
| POST   | `/:id/active`          | Mark ride active after deposit  | Rider  |
| POST   | `/:id/complete`        | Complete ride                   | Rider  |
| POST   | `/:id/cancel`          | Cancel ride                     | Any    |
| POST   | `/:id/rate`            | Rate driver                     | Rider  |
| PATCH  | `/:id/contract`        | Update contract ride ID         | Any    |

---

## 🔐 Smart Contract Functions

| Function          | Who Calls  | What It Does                              |
|-------------------|------------|-------------------------------------------|
| `createRide()`    | Rider      | Creates ride on-chain, returns `rideId`   |
| `acceptRide()`    | Driver     | Locks in the driver, prevents double-book |
| `depositFare()`   | Rider      | Sends ETH to contract (escrow)            |
| `completeRide()`  | Rider      | Releases escrowed ETH to driver           |
| `cancelRide()`    | Rider/Driver | Refunds if fare was deposited            |
| `rateDriver()`    | Rider      | Stores 1–5 star rating on-chain           |
| `getRide()`       | Anyone     | View ride details                         |

---

## 🧪 Running Tests

```bash
# Smart contract tests
cd blockchain
npx hardhat test

# Backend (add tests with Jest)
cd server
npm test
```

---

## 🔧 Troubleshooting

**MetaMask shows wrong network:**
→ Switch MetaMask to "Hardhat Local" (Chain ID 31337)

**"Contract does not exist" error:**
→ Make sure `npm run node` is still running and you ran `npm run deploy:local`

**MongoDB connection failed:**
→ Start MongoDB: `mongod` or `brew services start mongodb-community`

**Nonce error in MetaMask:**
→ MetaMask → Settings → Advanced → Reset Account (clears nonce)

**Map not showing:**
→ This is usually a Leaflet CSS import issue. Ensure `import "leaflet/dist/leaflet.css"` is in `index.js`

---

## 👥 Tech Stack Summary

| Layer       | Technology                        |
|-------------|-----------------------------------|
| Blockchain  | Solidity 0.8.19, Hardhat          |
| Web3        | ethers.js v6                      |
| Frontend    | React 18, React Router v6, Leaflet|
| Backend     | Node.js, Express, JWT             |
| Database    | MongoDB, Mongoose                 |
| Maps        | OpenStreetMap + Leaflet (free)    |

---

## 📄 License

MIT — Free to use for educational and final-year projects.

---

Built with ❤️ for Final Year Project — Decentralized Ride-Sharing using Blockchain
