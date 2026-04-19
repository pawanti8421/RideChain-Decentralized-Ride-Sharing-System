const { ethers } = require("hardhat");
const fs = require("fs");
const path = require("path");

async function main() {
  console.log("🚀 Deploying RideSharing contract...\n");

  // Get deployer account
  const [deployer] = await ethers.getSigners();
  console.log("📦 Deploying with account:", deployer.address);
  console.log(
    "💰 Account balance:",
    ethers.formatEther(await ethers.provider.getBalance(deployer.address)),
    "ETH\n"
  );

  // Deploy contract
  const RideSharing = await ethers.getContractFactory("RideSharing");
  const rideSharing = await RideSharing.deploy();
  await rideSharing.waitForDeployment();

  const contractAddress = await rideSharing.getAddress();
  console.log("✅ RideSharing deployed to:", contractAddress);

  // Save deployment info for frontend and backend to use
  const deploymentInfo = {
    network: hre.network.name,
    contractAddress,
    deployedAt: new Date().toISOString(),
    deployer: deployer.address,
  };

  // Write to a shared deployment file
  const outputPath = path.join(__dirname, "../deployment.json");
  fs.writeFileSync(outputPath, JSON.stringify(deploymentInfo, null, 2));
  console.log("\n📄 Deployment info saved to blockchain/deployment.json");

  // Also copy ABI to server and client
  const artifactPath = path.join(
    __dirname,
    "../artifacts/contracts/RideSharing.sol/RideSharing.json"
  );

  if (fs.existsSync(artifactPath)) {
    const artifact = JSON.parse(fs.readFileSync(artifactPath, "utf8"));
    const abiOutput = {
      address: contractAddress,
      abi: artifact.abi,
    };

    // Copy to server
    const serverDir = path.join(__dirname, "../../server/config");
    if (!fs.existsSync(serverDir)) fs.mkdirSync(serverDir, { recursive: true });
    fs.writeFileSync(
      path.join(serverDir, "contract.json"),
      JSON.stringify(abiOutput, null, 2)
    );

    // Copy to client
    const clientDir = path.join(__dirname, "../../client/src/utils");
    if (!fs.existsSync(clientDir)) fs.mkdirSync(clientDir, { recursive: true });
    fs.writeFileSync(
      path.join(clientDir, "contract.json"),
      JSON.stringify(abiOutput, null, 2)
    );

    console.log("📋 ABI copied to server/config/contract.json");
    console.log("📋 ABI copied to client/src/utils/contract.json");
  }

  console.log("\n🎉 Deployment complete!");
  console.log("━".repeat(50));
  console.log("Contract Address:", contractAddress);
  console.log("Network:         ", hre.network.name);
  console.log("━".repeat(50));
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error("❌ Deployment failed:", error);
    process.exit(1);
  });
