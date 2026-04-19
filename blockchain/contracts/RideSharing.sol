// SPDX-License-Identifier: MIT
pragma solidity ^0.8.19;

/**
 * @title RideSharing
 * @dev Decentralized ride-sharing contract with escrow payment system
 * Riders create rides, drivers accept them, fare is locked in escrow,
 * and released to driver only after rider confirms completion.
 */
contract RideSharing {

    // ─── Enums ────────────────────────────────────────────────────────────────

    enum RideStatus {
        REQUESTED,   // 0 - Rider created ride, waiting for driver
        ACCEPTED,    // 1 - Driver accepted, waiting for fare deposit
        ACTIVE,      // 2 - Fare deposited, ride in progress
        COMPLETED,   // 3 - Rider confirmed completion, payment released
        CANCELLED    // 4 - Ride cancelled by rider or driver
    }

    // ─── Structs ──────────────────────────────────────────────────────────────

    struct Ride {
        uint256 rideId;
        address payable rider;
        address payable driver;
        uint256 fare;           // Fare in wei
        RideStatus status;
        string pickupLocation;
        string dropLocation;
        uint256 createdAt;
        uint256 completedAt;
        uint8 rating;           // 1-5 stars, 0 = not rated
    }

    // ─── State Variables ──────────────────────────────────────────────────────

    uint256 public rideCounter;                          // Auto-incrementing ride ID
    mapping(uint256 => Ride) public rides;               // rideId => Ride
    mapping(address => uint256[]) public riderRides;     // rider address => ride IDs
    mapping(address => uint256[]) public driverRides;    // driver address => ride IDs

    // ─── Events ───────────────────────────────────────────────────────────────

    event RideCreated(
        uint256 indexed rideId,
        address indexed rider,
        string pickupLocation,
        string dropLocation,
        uint256 fare
    );

    event RideAccepted(
        uint256 indexed rideId,
        address indexed driver
    );

    event FareDeposited(
        uint256 indexed rideId,
        address indexed rider,
        uint256 amount
    );

    event RideStarted(uint256 indexed rideId);

    event RideCompleted(
        uint256 indexed rideId,
        address indexed driver,
        uint256 amountPaid
    );

    event RideCancelled(
        uint256 indexed rideId,
        address indexed cancelledBy
    );

    event DriverRated(
        uint256 indexed rideId,
        address indexed driver,
        uint8 rating
    );

    // ─── Modifiers ────────────────────────────────────────────────────────────

    modifier rideExists(uint256 rideId) {
        require(rides[rideId].rider != address(0), "Ride does not exist");
        _;
    }

    modifier onlyRider(uint256 rideId) {
        require(msg.sender == rides[rideId].rider, "Only the rider can call this");
        _;
    }

    modifier onlyDriver(uint256 rideId) {
        require(msg.sender == rides[rideId].driver, "Only the driver can call this");
        _;
    }

    modifier inStatus(uint256 rideId, RideStatus expected) {
        require(rides[rideId].status == expected, "Invalid ride status for this action");
        _;
    }

    // ─── Core Functions ───────────────────────────────────────────────────────

    /**
     * @dev Rider creates a new ride request
     * @param _pickup Pickup location string (stored for event indexing)
     * @param _drop   Drop location string
     * @param _fare   Agreed fare amount in wei
     * @return newRideId The ID of the newly created ride
     */
    function createRide(
        string memory _pickup,
        string memory _drop,
        uint256 _fare
    ) external returns (uint256) {
        require(_fare > 0, "Fare must be greater than zero");
        require(bytes(_pickup).length > 0, "Pickup location required");
        require(bytes(_drop).length > 0, "Drop location required");

        rideCounter++;
        uint256 newRideId = rideCounter;

        rides[newRideId] = Ride({
            rideId:         newRideId,
            rider:          payable(msg.sender),
            driver:         payable(address(0)),
            fare:           _fare,
            status:         RideStatus.REQUESTED,
            pickupLocation: _pickup,
            dropLocation:   _drop,
            createdAt:      block.timestamp,
            completedAt:    0,
            rating:         0
        });

        riderRides[msg.sender].push(newRideId);

        emit RideCreated(newRideId, msg.sender, _pickup, _drop, _fare);
        return newRideId;
    }

    /**
     * @dev Driver accepts an available ride request
     * @param rideId The ID of the ride to accept
     */
    function acceptRide(uint256 rideId)
        external
        rideExists(rideId)
        inStatus(rideId, RideStatus.REQUESTED)
    {
        Ride storage ride = rides[rideId];
        require(msg.sender != ride.rider, "Rider cannot be their own driver");
        require(ride.driver == address(0), "Ride already has a driver");

        ride.driver = payable(msg.sender);
        ride.status = RideStatus.ACCEPTED;

        driverRides[msg.sender].push(rideId);

        emit RideAccepted(rideId, msg.sender);
    }

    /**
     * @dev Rider deposits the fare into the contract (escrow)
     * @param rideId The ID of the accepted ride
     */
    function depositFare(uint256 rideId)
        external
        payable
        rideExists(rideId)
        onlyRider(rideId)
        inStatus(rideId, RideStatus.ACCEPTED)
    {
        Ride storage ride = rides[rideId];
        require(msg.value == ride.fare, "Sent value must match agreed fare exactly");

        ride.status = RideStatus.ACTIVE;

        emit FareDeposited(rideId, msg.sender, msg.value);
        emit RideStarted(rideId);
    }

    /**
     * @dev Rider confirms ride completion — triggers automatic payment release
     * @param rideId The ID of the active ride
     */
    function completeRide(uint256 rideId)
        external
        rideExists(rideId)
        onlyRider(rideId)
        inStatus(rideId, RideStatus.ACTIVE)
    {
        Ride storage ride = rides[rideId];
        ride.status = RideStatus.COMPLETED;
        ride.completedAt = block.timestamp;

        uint256 amount = ride.fare;

        // Transfer the escrowed fare to the driver
        (bool success, ) = ride.driver.call{value: amount}("");
        require(success, "Payment transfer to driver failed");

        emit RideCompleted(rideId, ride.driver, amount);
    }

    /**
     * @dev Cancel a ride. Refunds fare if already in escrow.
     * Can be called by rider (any stage before ACTIVE) or driver (ACCEPTED only).
     * @param rideId The ID of the ride to cancel
     */
    function cancelRide(uint256 rideId) external rideExists(rideId) {
        Ride storage ride = rides[rideId];

        bool isRider  = msg.sender == ride.rider;
        bool isDriver = msg.sender == ride.driver;

        require(isRider || isDriver, "Only rider or driver can cancel");
        require(
            ride.status == RideStatus.REQUESTED ||
            ride.status == RideStatus.ACCEPTED  ||
            ride.status == RideStatus.ACTIVE,
            "Cannot cancel a completed or already cancelled ride"
        );

        // Drivers can only cancel at ACCEPTED stage (before fare deposit)
        if (isDriver) {
            require(ride.status == RideStatus.ACCEPTED, "Driver can only cancel before fare is deposited");
        }

        // If fare is in escrow (ACTIVE), refund the rider
        if (ride.status == RideStatus.ACTIVE) {
            (bool success, ) = ride.rider.call{value: ride.fare}("");
            require(success, "Refund to rider failed");
        }

        // Reset driver slot if driver cancels
        if (isDriver) {
            ride.driver = payable(address(0));
        }

        ride.status = RideStatus.CANCELLED;

        emit RideCancelled(rideId, msg.sender);
    }

    /**
     * @dev Rider rates the driver after ride completion (1–5 stars)
     * @param rideId The ID of the completed ride
     * @param _rating Star rating between 1 and 5
     */
    function rateDriver(uint256 rideId, uint8 _rating)
        external
        rideExists(rideId)
        onlyRider(rideId)
        inStatus(rideId, RideStatus.COMPLETED)
    {
        require(_rating >= 1 && _rating <= 5, "Rating must be between 1 and 5");
        require(rides[rideId].rating == 0, "Driver already rated for this ride");

        rides[rideId].rating = _rating;

        emit DriverRated(rideId, rides[rideId].driver, _rating);
    }

    // ─── View Functions ───────────────────────────────────────────────────────

    /**
     * @dev Returns full details of a single ride
     */
    function getRide(uint256 rideId)
        external
        view
        rideExists(rideId)
        returns (Ride memory)
    {
        return rides[rideId];
    }

    /**
     * @dev Returns all ride IDs for a rider address
     */
    function getRiderRides(address rider) external view returns (uint256[] memory) {
        return riderRides[rider];
    }

    /**
     * @dev Returns all ride IDs for a driver address
     */
    function getDriverRides(address driver) external view returns (uint256[] memory) {
        return driverRides[driver];
    }

    /**
     * @dev Returns the total number of rides created
     */
    function getTotalRides() external view returns (uint256) {
        return rideCounter;
    }

    /**
     * @dev Returns all REQUESTED rides (available for drivers to accept)
     * Capped at last 50 to avoid gas limit issues
     */
    function getAvailableRides() external view returns (uint256[] memory) {
        uint256 count = 0;
        uint256 start = rideCounter > 50 ? rideCounter - 50 : 1;

        // Count available rides
        for (uint256 i = start; i <= rideCounter; i++) {
            if (rides[i].status == RideStatus.REQUESTED) {
                count++;
            }
        }

        uint256[] memory available = new uint256[](count);
        uint256 idx = 0;

        for (uint256 i = start; i <= rideCounter; i++) {
            if (rides[i].status == RideStatus.REQUESTED) {
                available[idx] = i;
                idx++;
            }
        }

        return available;
    }
}
