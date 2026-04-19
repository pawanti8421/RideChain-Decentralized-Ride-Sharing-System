import React, { createContext, useContext, useState, useCallback, useEffect } from "react";
import { ethers } from "ethers";
import contractData from "../utils/contract.json";

const Web3Context = createContext(null);

export function Web3Provider({ children }) {
  const [account,        setAccount]        = useState(null);
  const [provider,       setProvider]       = useState(null);
  const [signer,         setSigner]         = useState(null);
  const [contract,       setContract]       = useState(null);
  const [chainId,        setChainId]        = useState(null);
  const [connecting,     setConnecting]     = useState(false);
  // True while we silently check for an existing session on app load
  const [autoConnecting, setAutoConnecting] = useState(true);

  // ── Internal helper: build provider/signer/contract from an account ───────

  const _initSession = useCallback(async (address) => {
    const web3Provider = new ethers.BrowserProvider(window.ethereum);
    const web3Signer   = await web3Provider.getSigner();
    const network      = await web3Provider.getNetwork();

    const rideContract = new ethers.Contract(
      contractData.address,
      contractData.abi,
      web3Signer
    );

    setProvider(web3Provider);
    setSigner(web3Signer);
    setContract(rideContract);
    setAccount(address);
    setChainId(Number(network.chainId));
  }, []);

  // ── Auto-reconnect on app load ────────────────────────────────────────────
  // Uses eth_accounts (no popup) — only restores if user already approved

  useEffect(() => {
    const tryAutoConnect = async () => {
      if (!window.ethereum) {
        setAutoConnecting(false);
        return;
      }

      try {
        // eth_accounts returns already-authorised accounts without a popup
        const accounts = await window.ethereum.request({ method: "eth_accounts" });

        if (accounts.length > 0) {
          // Wallet was previously connected — restore silently
          await _initSession(accounts[0]);
        }
      } catch (err) {
        // Silent fail — user will see the "Connect Wallet" button
        console.warn("Auto-connect failed:", err.message);
      } finally {
        setAutoConnecting(false);
      }
    };

    tryAutoConnect();

    // Listen for account / chain changes (attach once globally)
    if (window.ethereum) {
      const onAccountsChanged = (accs) => {
        if (accs.length === 0) {
          // User disconnected in MetaMask
          setAccount(null); setProvider(null);
          setSigner(null);  setContract(null);
        } else {
          _initSession(accs[0]);
        }
      };
      const onChainChanged = () => window.location.reload();

      window.ethereum.on("accountsChanged", onAccountsChanged);
      window.ethereum.on("chainChanged",    onChainChanged);

      // Cleanup on unmount
      return () => {
        window.ethereum.removeListener("accountsChanged", onAccountsChanged);
        window.ethereum.removeListener("chainChanged",    onChainChanged);
      };
    }
  }, [_initSession]);

  // ── Connect MetaMask (explicit user action) ───────────────────────────────

  const connectWallet = useCallback(async () => {
    if (!window.ethereum) {
      alert("MetaMask is not installed. Please install it from metamask.io");
      return null;
    }

    setConnecting(true);
    try {
      // eth_requestAccounts WILL show the MetaMask popup
      const accounts = await window.ethereum.request({
        method: "eth_requestAccounts",
      });

      await _initSession(accounts[0]);
      return accounts[0];
    } catch (err) {
      console.error("Wallet connection error:", err);
      throw err;
    } finally {
      setConnecting(false);
    }
  }, [_initSession]);

  const disconnect = useCallback(() => {
    setAccount(null); setProvider(null); setSigner(null);
    setContract(null); setChainId(null);
  }, []);

  // ── Contract Calls ────────────────────────────────────────────────────────

  /**
   * Create a ride on-chain
   */
  const createRideOnChain = useCallback(async (pickup, drop, fareEth) => {
    if (!contract) throw new Error("Wallet not connected");
    const fareWei = ethers.parseEther(fareEth.toString());
    const tx = await contract.createRide(pickup, drop, fareWei);
    const receipt = await tx.wait();

    // Parse RideCreated event to get rideId
    const event = receipt.logs
      .map((log) => { try { return contract.interface.parseLog(log); } catch { return null; } })
      .find((e) => e?.name === "RideCreated");

    return {
      txHash:        receipt.hash,
      contractRideId: event ? Number(event.args.rideId) : null,
    };
  }, [contract]);

  /**
   * Accept a ride on-chain (driver)
   */
  const acceptRideOnChain = useCallback(async (contractRideId) => {
    if (!contract) throw new Error("Wallet not connected");
    const tx      = await contract.acceptRide(contractRideId);
    const receipt = await tx.wait();
    return receipt.hash;
  }, [contract]);

  /**
   * Deposit fare into escrow (rider)
   */
  const depositFareOnChain = useCallback(async (contractRideId, fareWei) => {
    if (!contract) throw new Error("Wallet not connected");
    const tx = await contract.depositFare(contractRideId, {
      value: BigInt(fareWei),
    });
    const receipt = await tx.wait();
    return receipt.hash;
  }, [contract]);

  /**
   * Complete ride and release payment (rider)
   */
  const completeRideOnChain = useCallback(async (contractRideId) => {
    if (!contract) throw new Error("Wallet not connected");
    const tx      = await contract.completeRide(contractRideId);
    const receipt = await tx.wait();
    return receipt.hash;
  }, [contract]);

  /**
   * Cancel ride on-chain
   */
  const cancelRideOnChain = useCallback(async (contractRideId) => {
    if (!contract) throw new Error("Wallet not connected");
    const tx      = await contract.cancelRide(contractRideId);
    const receipt = await tx.wait();
    return receipt.hash;
  }, [contract]);

  /**
   * Rate driver on-chain
   */
  const rateDriverOnChain = useCallback(async (contractRideId, rating) => {
    if (!contract) throw new Error("Wallet not connected");
    const tx      = await contract.rateDriver(contractRideId, rating);
    const receipt = await tx.wait();
    return receipt.hash;
  }, [contract]);

  /**
   * Get ride from chain
   */
  const getRideFromChain = useCallback(async (contractRideId) => {
    if (!contract) throw new Error("Wallet not connected");
    return contract.getRide(contractRideId);
  }, [contract]);

  return (
    <Web3Context.Provider value={{
      account, provider, signer, contract, chainId, connecting, autoConnecting,
      connectWallet, disconnect,
      createRideOnChain, acceptRideOnChain, depositFareOnChain,
      completeRideOnChain, cancelRideOnChain, rateDriverOnChain, getRideFromChain,
    }}>
      {children}
    </Web3Context.Provider>
  );
}

export const useWeb3 = () => {
  const ctx = useContext(Web3Context);
  if (!ctx) throw new Error("useWeb3 must be used within Web3Provider");
  return ctx;
};
