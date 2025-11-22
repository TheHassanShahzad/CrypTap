// SPDX-License-Identifier: MIT
pragma solidity ^0.8.19;

/**
 * @title Invoice
 * @notice Smart contract for handling invoice payments with automatic fund distribution
 * @dev UPDATED: Constructor now accepts merchant address as parameter
 */
contract Invoice {
    // Payment status enum
    enum Status { PENDING, PAID, OVERPAID, UNDERPAID, CANCELLED }
    
    // Contract state variables
    address payable public merchant;      // Receives 99.5% of payments
    address payable public developer;     // Receives 0.5% of payments
    uint256 public invoiceAmount;         // Required payment amount
    uint256 public amountReceived;        // Total amount received
    Status public status;                 // Current payment status
    
    // Events
    event PaymentReceived(address indexed payer, uint256 amount, uint256 timestamp);
    event PaymentForwarded(address indexed merchant, uint256 merchantAmount, address indexed developer, uint256 devAmount);
    event InvoiceCancelled(uint256 timestamp);
    event RefundIssued(address indexed recipient, uint256 amount);
    
    // Modifiers
    modifier onlyMerchant() {
        require(msg.sender == merchant, "Only merchant can call this");
        _;
    }
    
    modifier notCancelled() {
        require(status != Status.CANCELLED, "Invoice is cancelled");
        _;
    }
    
    /**
     * @dev Constructor - Initialize invoice with amount and addresses
     * @param _invoiceAmount Amount to be paid in wei
     * @param _merchant Merchant address that will receive 99.5% (NEW PARAMETER!)
     * @param _developer Developer address for 0.5% fee
     * 
     * KEY CHANGE: Merchant address is now a parameter, not msg.sender
     * This allows contract deployer to be different from payment receiver
     */
    constructor(
        uint256 _invoiceAmount,
        address payable _merchant,
        address payable _developer
    ) {
        require(_invoiceAmount > 0, "Invoice amount must be greater than 0");
        require(_merchant != address(0), "Invalid merchant address");
        require(_developer != address(0), "Invalid developer address");
        
        merchant = _merchant;              // Set merchant from parameter
        developer = _developer;
        invoiceAmount = _invoiceAmount;
        amountReceived = 0;
        status = Status.PENDING;
    }
    
    /**
     * @dev Receive function - automatically called when ETH is sent to contract
     */
    receive() external payable notCancelled {
        require(msg.value > 0, "Payment must be greater than 0");
        
        amountReceived += msg.value;
        emit PaymentReceived(msg.sender, msg.value, block.timestamp);
        
        // Update status based on amount received
        if (amountReceived >= invoiceAmount) {
            if (amountReceived == invoiceAmount) {
                status = Status.PAID;
            } else {
                status = Status.OVERPAID;
            }
            
            // Automatically forward funds
            _forwardPayment();
        } else {
            status = Status.UNDERPAID;
        }
    }
    
    /**
     * @dev Internal function to forward payment to merchant and developer
     */
    function _forwardPayment() internal {
        uint256 totalBalance = address(this).balance;
        require(totalBalance > 0, "No balance to forward");
        
        // Calculate amounts: 99.5% to merchant, 0.5% to developer
        uint256 devAmount = (totalBalance * 5) / 1000;  // 0.5%
        uint256 merchantAmount = totalBalance - devAmount;
        
        // Transfer to developer
        (bool devSuccess, ) = developer.call{value: devAmount}("");
        require(devSuccess, "Developer transfer failed");
        
        // Transfer to merchant
        (bool merchantSuccess, ) = merchant.call{value: merchantAmount}("");
        require(merchantSuccess, "Merchant transfer failed");
        
        emit PaymentForwarded(merchant, merchantAmount, developer, devAmount);
    }
    
    /**
     * @dev Check if invoice is paid (exact or overpaid)
     * @return bool True if invoice is paid
     */
    function isPaid() external view returns (bool) {
        return status == Status.PAID || status == Status.OVERPAID;
    }
    
    /*
     * @dev Get comprehensive invoice details
     * @return All invoice details in a single call
     */
    function getInvoiceDetails() external view returns (
        address _merchant,
        address _developer,
        uint256 _invoiceAmount,
        uint256 _amountReceived,
        Status _status,
        uint256 _balance
    ) {
        return (
            merchant,
            developer,
            invoiceAmount,
            amountReceived,
            status,
            address(this).balance
        );
    }
    
    /**
     * @dev Cancel invoice and enable refunds (only merchant)
     * @notice Can only be called by merchant before payment is complete
     */
    function cancelInvoice() external onlyMerchant {
        require(status == Status.PENDING || status == Status.UNDERPAID, "Cannot cancel paid invoice");
        
        status = Status.CANCELLED;
        emit InvoiceCancelled(block.timestamp);
        
        // If there's any balance, refund it to merchant
        if (address(this).balance > 0) {
            uint256 refundAmount = address(this).balance;
            (bool success, ) = merchant.call{value: refundAmount}("");
            require(success, "Refund failed");
            emit RefundIssued(merchant, refundAmount);
        }
    }
    
    /**
     * @dev Get contract balance
     * @return Current contract balance in wei
     */
    function getBalance() external view returns (uint256) {
        return address(this).balance;
    }
    
    /**
     * @dev Get remaining amount to be paid
     * @return Remaining amount in wei (0 if fully paid)
     */
    function getRemainingAmount() external view returns (uint256) {
        if (amountReceived >= invoiceAmount) {
            return 0;
        }
        return invoiceAmount - amountReceived;
    }
}
