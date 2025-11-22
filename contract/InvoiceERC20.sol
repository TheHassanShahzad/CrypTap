// SPDX-License-Identifier: MIT
pragma solidity ^0.8.19;

/**
 * @title IERC20
 * @notice Minimal ERC20 interface for token payments
 */
interface IERC20 {
    function transfer(address to, uint256 amount) external returns (bool);
    function balanceOf(address account) external view returns (uint256);
    function decimals() external view returns (uint8);
    function symbol() external view returns (string memory);
}

/**
 * @title InvoiceERC20
 * @notice Simplified invoice contract for ERC20 token payments
 * @dev V3.0 - CEX-Compatible Architecture
 *
 * KEY FEATURES:
 * - Users simply SEND tokens to this contract address (1 transaction)
 * - Works with CEX withdrawals (Binance, Coinbase, etc.)
 * - No approve() needed - just a simple token transfer
 * - Backend (POS wallet) calls distribute() to forward funds
 * - POS wallet pays all gas fees for distribution
 *
 * PAYMENT FLOW:
 * 1. User sends tokens to contract address (simple transfer)
 * 2. Backend monitors contract balance
 * 3. When balance >= invoice amount, backend calls distribute()
 * 4. Contract forwards 99.5% to merchant, 0.5% to developer
 */
contract InvoiceERC20 {
    // Payment status enum
    enum Status { PENDING, PAID, OVERPAID, UNDERPAID, CANCELLED, DISTRIBUTED }

    // Contract state variables
    address payable public merchant;      // Receives 99.5% of payments
    address payable public developer;     // Receives 0.5% of payments
    address public deployer;              // POS wallet that can trigger distribution
    IERC20 public paymentToken;           // ERC20 token for payments
    uint256 public invoiceAmount;         // Required payment amount in token units
    Status public status;                 // Current payment status
    uint256 public distributedAt;         // Timestamp when funds were distributed

    // Events
    event TokensReceived(uint256 contractBalance, uint256 invoiceAmount, uint256 timestamp);
    event PaymentDistributed(
        address indexed merchant,
        uint256 merchantAmount,
        address indexed developer,
        uint256 devAmount,
        uint256 timestamp
    );
    event InvoiceCancelled(uint256 refundAmount, uint256 timestamp);
    event StatusUpdated(Status oldStatus, Status newStatus, uint256 timestamp);

    // Modifiers
    modifier onlyMerchantOrDeployer() {
        require(
            msg.sender == merchant || msg.sender == deployer,
            "Only merchant or deployer can call this"
        );
        _;
    }

    modifier notCancelled() {
        require(status != Status.CANCELLED, "Invoice is cancelled");
        _;
    }

    modifier notDistributed() {
        require(status != Status.DISTRIBUTED, "Already distributed");
        _;
    }

    /**
     * @dev Constructor - Initialize invoice
     * @param _invoiceAmount Amount to be paid in token units (e.g., 1000000 for 1 USDC with 6 decimals)
     * @param _merchant Merchant address that will receive 99.5%
     * @param _developer Developer address for 0.5% fee
     * @param _tokenAddress ERC20 token contract address
     */
    constructor(
        uint256 _invoiceAmount,
        address payable _merchant,
        address payable _developer,
        address _tokenAddress
    ) {
        require(_invoiceAmount > 0, "Invoice amount must be greater than 0");
        require(_merchant != address(0), "Invalid merchant address");
        require(_developer != address(0), "Invalid developer address");
        require(_tokenAddress != address(0), "Invalid token address");

        merchant = _merchant;
        developer = _developer;
        deployer = msg.sender;  // POS wallet that deploys the contract
        paymentToken = IERC20(_tokenAddress);
        invoiceAmount = _invoiceAmount;
        status = Status.PENDING;
        distributedAt = 0;
    }

    /**
     * @dev Distribute received tokens to merchant and developer
     * @notice Can only be called by merchant or deployer (POS wallet)
     * @notice Distributes ALL tokens in contract (supports overpayment)
     *
     * This function is called by the backend POS wallet after detecting
     * that sufficient tokens have been sent to the contract.
     */
    function distribute() external onlyMerchantOrDeployer notCancelled notDistributed {
        uint256 contractBalance = paymentToken.balanceOf(address(this));
        require(contractBalance > 0, "No tokens to distribute");
        require(contractBalance >= invoiceAmount, "Insufficient payment received");

        // Update status based on amount
        Status oldStatus = status;
        if (contractBalance == invoiceAmount) {
            status = Status.PAID;
        } else if (contractBalance > invoiceAmount) {
            status = Status.OVERPAID;
        }

        // Calculate distribution amounts: 99.5% merchant, 0.5% developer
        uint256 devAmount = (contractBalance * 5) / 1000;  // 0.5%
        uint256 merchantAmount = contractBalance - devAmount;

        // Transfer to developer first (smaller amount)
        bool devSuccess = paymentToken.transfer(developer, devAmount);
        require(devSuccess, "Developer transfer failed");

        // Transfer to merchant
        bool merchantSuccess = paymentToken.transfer(merchant, merchantAmount);
        require(merchantSuccess, "Merchant transfer failed");

        // Mark as distributed
        status = Status.DISTRIBUTED;
        distributedAt = block.timestamp;

        emit PaymentDistributed(merchant, merchantAmount, developer, devAmount, block.timestamp);
        emit StatusUpdated(oldStatus, status, block.timestamp);
    }

    /**
     * @dev Check current payment status based on contract balance
     * @return Current status of the invoice
     *
     * This is called by the backend to monitor payment progress.
     * When balance >= invoiceAmount and status != DISTRIBUTED, backend calls distribute()
     */
    function checkStatus() external view returns (Status, uint256, uint256) {
        uint256 balance = paymentToken.balanceOf(address(this));
        return (status, balance, invoiceAmount);
    }

    /**
     * @dev Check if invoice is paid and distributed
     * @return bool True if funds have been distributed
     */
    function isPaid() external view returns (bool) {
        return status == Status.DISTRIBUTED;
    }

    /**
     * @dev Get comprehensive invoice details
     * @return _merchant Merchant address
     * @return _developer Developer address
     * @return _deployer Deployer address
     * @return _tokenAddress Payment token address
     * @return _invoiceAmount Invoice amount in token units
     * @return _contractBalance Current contract balance
     * @return _status Current payment status
     * @return _distributedAt Distribution timestamp
     */
    function getInvoiceDetails() external view returns (
        address _merchant,
        address _developer,
        address _deployer,
        address _tokenAddress,
        uint256 _invoiceAmount,
        uint256 _contractBalance,
        Status _status,
        uint256 _distributedAt
    ) {
        return (
            merchant,
            developer,
            deployer,
            address(paymentToken),
            invoiceAmount,
            paymentToken.balanceOf(address(this)),
            status,
            distributedAt
        );
    }

    /**
     * @dev Cancel invoice and refund any tokens (only merchant or deployer)
     * @notice Can only be called before distribution
     */
    function cancelInvoice() external onlyMerchantOrDeployer notDistributed {
        uint256 balance = paymentToken.balanceOf(address(this));

        status = Status.CANCELLED;

        // Refund any tokens to merchant
        if (balance > 0) {
            bool success = paymentToken.transfer(merchant, balance);
            require(success, "Refund failed");
        }

        emit InvoiceCancelled(balance, block.timestamp);
        emit StatusUpdated(Status.PENDING, Status.CANCELLED, block.timestamp);
    }

    /**
     * @dev Get contract token balance
     * @return Current contract balance in token units
     */
    function getBalance() external view returns (uint256) {
        return paymentToken.balanceOf(address(this));
    }

    /**
     * @dev Get remaining amount needed
     * @return Remaining amount in token units (0 if sufficient funds received)
     */
    function getRemainingAmount() external view returns (uint256) {
        uint256 balance = paymentToken.balanceOf(address(this));
        if (balance >= invoiceAmount) {
            return 0;
        }
        return invoiceAmount - balance;
    }

    /**
     * @dev Get token information
     * @return tokenAddress Payment token address
     * @return tokenSymbol Token symbol
     * @return tokenDecimals Token decimals
     */
    function getTokenInfo() external view returns (
        address tokenAddress,
        string memory tokenSymbol,
        uint8 tokenDecimals
    ) {
        return (
            address(paymentToken),
            paymentToken.symbol(),
            paymentToken.decimals()
        );
    }

    /**
     * @dev Fallback function to emit event when tokens are received
     * @notice This won't catch regular ERC20 transfers, but helps with debugging
     */
    receive() external payable {
        // Revert native currency sends - this contract only accepts ERC20 tokens
        revert("This contract only accepts ERC20 tokens. Send tokens directly using token transfer.");
    }
}
