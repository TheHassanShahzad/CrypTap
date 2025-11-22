# Native Currency Invoice Workflow

This document explains how native cryptocurrency payments (ETH, MATIC, BNB, etc.) work in the invoice system.

## Overview

Native currency invoices use the `Invoice.sol` smart contract which automatically distributes funds upon receipt. This provides instant payment confirmation with minimal blockchain interactions.

## High-Level Architecture

```mermaid
graph TB
    A[Merchant] -->|1. Creates Intent| B[Backend API]
    B -->|2. Deploys Contract| C[Invoice.sol]
    B -->|3. Returns Payment URL| A
    A -->|4. Shares URL| D[Customer]
    D -->|5. Opens Payment Page| E[Frontend]
    E -->|6. Connects Wallet| F[MetaMask]
    F -->|7. Sends Native Currency| C
    C -->|8. Auto-Forwards 99.5%| G[Merchant Wallet]
    C -->|8. Auto-Forwards 0.5%| H[Developer Wallet]
    B -->|9. Detects Payment| C
    B -->|10. Sends Webhook| I[Merchant Server]
```

## Detailed Payment Flow

### Phase 1: Intent Creation (Merchant Side)

```mermaid
sequenceDiagram
    participant M as Merchant
    participant API as Flask API
    participant DB as Payment Intents DB
    participant W3 as Web3.py
    participant BC as Blockchain

    M->>API: POST /intents<br/>{amount: 10, network: "polygon"}
    API->>API: Validate request
    API->>API: Generate intent_id
    API->>W3: Prepare contract deployment
    W3->>BC: Deploy Invoice.sol<br/>(amount, merchant_addr, dev_addr)
    BC-->>W3: Contract Address + TX Hash
    W3-->>API: Deployment successful
    API->>DB: Store payment intent
    API-->>M: {intent_id, contract_address, payment_url}
    M->>M: Share payment_url with customer
```

**Step-by-Step:**

1. **Merchant Request**: Merchant calls API with payment details
   - Amount in native currency (e.g., 10 MATIC)
   - Network selection (e.g., "polygon")
   - Optional callback URL for webhooks

2. **Intent Generation**: Backend generates unique intent ID
   ```python
   intent_id = secrets.token_urlsafe(16)  # Random secure ID
   ```

3. **Contract Deployment**: Backend deploys `Invoice.sol`
   - Constructor parameters: `(invoiceAmount, merchantAddress, developerAddress)`
   - POS wallet pays gas fees
   - Returns contract address

4. **Intent Storage**: Payment intent stored in database
   ```json
   {
     "intent_id": "abc123",
     "amount": 10,
     "currency": "MATIC",
     "contract_address": "0x...",
     "status": "pending",
     "expires_at": 1699999999
   }
   ```

5. **Response**: API returns payment URL
   - Format: `https://yoursite.com/p/{intent_id}`
   - Customer visits this URL to pay

### Phase 2: Customer Payment

```mermaid
sequenceDiagram
    participant C as Customer
    participant UI as Payment Page
    participant MM as MetaMask
    participant SC as Invoice.sol
    participant MW as Merchant Wallet
    participant DW as Developer Wallet

    C->>UI: Opens payment URL
    UI->>UI: Display amount & contract
    C->>UI: Click "Pay with Wallet"
    UI->>MM: Request wallet connection
    MM-->>UI: Connected (address)
    UI->>MM: Prepare transaction<br/>{to: contract, value: amount}
    MM->>C: Confirm transaction
    C->>MM: Approves
    MM->>SC: Send native currency

    Note over SC: receive() function triggered
    SC->>SC: amountReceived += msg.value
    SC->>SC: Check if paid<br/>(amount >= invoice)
    SC->>SC: Calculate splits<br/>(99.5% / 0.5%)
    SC->>MW: Transfer 99.5%
    SC->>DW: Transfer 0.5%
    SC->>SC: Emit PaymentForwarded event

    SC-->>MM: Transaction confirmed
    MM-->>UI: Success
    UI->>C: Show success message
```

**Step-by-Step:**

1. **Page Load**: Customer opens payment URL
   - Frontend displays amount, currency, contract address
   - Shows QR code for mobile wallets
   - Timer shows time remaining (15 min default)

2. **Wallet Connection**: Customer connects MetaMask
   ```javascript
   const accounts = await window.ethereum.request({
     method: 'eth_requestAccounts'
   });
   ```

3. **Transaction Preparation**: Frontend prepares transaction
   ```javascript
   const tx = {
     to: contractAddress,
     value: web3.utils.toWei(amount.toString(), 'ether'),
     from: accounts[0]
   };
   ```

4. **User Approval**: MetaMask shows confirmation dialog
   - Displays amount, gas fee, total cost
   - Customer confirms

5. **Blockchain Transaction**: Transaction sent to blockchain
   - Native currency transferred to contract address
   - Transaction enters mempool

6. **Contract Execution**: `receive()` function automatically executes
   ```solidity
   receive() external payable notCancelled {
       require(msg.value > 0, "Payment must be greater than 0");

       amountReceived += msg.value;
       emit PaymentReceived(msg.sender, msg.value, block.timestamp);

       if (amountReceived >= invoiceAmount) {
           status = Status.PAID;
           _forwardPayment();  // Auto-distribute
       }
   }
   ```

7. **Auto-Distribution**: Contract forwards funds
   ```solidity
   function _forwardPayment() internal {
       uint256 totalBalance = address(this).balance;

       uint256 devAmount = (totalBalance * 5) / 1000;  // 0.5%
       uint256 merchantAmount = totalBalance - devAmount;

       developer.call{value: devAmount}("");
       merchant.call{value: merchantAmount}("");
   }
   ```

### Phase 3: Backend Monitoring & Notification

```mermaid
sequenceDiagram
    participant BM as Background Monitor
    participant W3 as Web3.py
    participant SC as Invoice.sol
    participant DB as Payment Intents DB
    participant WH as Webhook Server

    loop Every 10 seconds
        BM->>DB: Get pending intents
        DB-->>BM: List of pending payments

        loop For each intent
            BM->>W3: Check invoice status
            W3->>SC: Call isPaid()
            SC-->>W3: true/false
            W3->>SC: Call getInvoiceDetails()
            SC-->>W3: {status, amountReceived, ...}
            W3-->>BM: Status data

            alt Payment confirmed
                BM->>DB: Update intent status
                BM->>BM: Generate webhook payload
                BM->>BM: Sign with HMAC-SHA256
                BM->>WH: POST webhook
                WH-->>BM: 200 OK
                BM->>DB: Mark as notified
            end
        end
    end
```

**Step-by-Step:**

1. **Background Thread**: Runs continuously
   ```python
   def background_monitor():
       while monitoring_active:
           check_pending_intents()
           time.sleep(MONITORING_INTERVAL)
   ```

2. **Status Check**: For each pending intent
   ```python
   status = manager.check_invoice(
       contract_address,
       is_erc20=False
   )
   ```

3. **Smart Contract Query**: Web3.py calls contract methods
   ```python
   is_paid = contract.functions.isPaid().call()
   details = contract.functions.getInvoiceDetails().call()
   ```

4. **Payment Detection**: If `is_paid == True`
   - Update intent status to "completed"
   - Mark as notified
   - Prepare webhook

5. **Webhook Dispatch**: Send notification to merchant
   ```python
   payload = {
       "event": "payment.confirmed",
       "intent_id": intent_id,
       "amount": amount,
       "contract_address": contract_address
   }

   signature = hmac.new(
       secret.encode(),
       json.dumps(payload).encode(),
       hashlib.sha256
   ).hexdigest()

   requests.post(
       callback_url,
       json=payload,
       headers={"X-Webhook-Signature": signature}
   )
   ```

## Smart Contract Details

### Invoice.sol State Variables

```solidity
address payable public merchant;      // 99.5% recipient
address payable public developer;     // 0.5% recipient
uint256 public invoiceAmount;         // Required payment
uint256 public amountReceived;        // Total received
Status public status;                 // Current status
```

### Status Enum

```solidity
enum Status {
    PENDING,    // Waiting for payment
    PAID,       // Exact amount received
    OVERPAID,   // More than required
    UNDERPAID,  // Partial payment
    CANCELLED   // Invoice cancelled
}
```

### Key Functions

#### `receive()`
Automatically called when native currency is sent to the contract.

```solidity
receive() external payable notCancelled {
    require(msg.value > 0, "Payment must be greater than 0");

    amountReceived += msg.value;
    emit PaymentReceived(msg.sender, msg.value, block.timestamp);

    if (amountReceived >= invoiceAmount) {
        if (amountReceived == invoiceAmount) {
            status = Status.PAID;
        } else {
            status = Status.OVERPAID;
        }
        _forwardPayment();
    } else {
        status = Status.UNDERPAID;
    }
}
```

#### `_forwardPayment()`
Internal function that distributes funds.

```solidity
function _forwardPayment() internal {
    uint256 totalBalance = address(this).balance;
    require(totalBalance > 0, "No balance to forward");

    uint256 devAmount = (totalBalance * 5) / 1000;  // 0.5%
    uint256 merchantAmount = totalBalance - devAmount;

    (bool devSuccess, ) = developer.call{value: devAmount}("");
    require(devSuccess, "Developer transfer failed");

    (bool merchantSuccess, ) = merchant.call{value: merchantAmount}("");
    require(merchantSuccess, "Merchant transfer failed");

    emit PaymentForwarded(merchant, merchantAmount, developer, devAmount);
}
```

#### `cancelInvoice()`
Cancel invoice and refund (merchant only).

```solidity
function cancelInvoice() external onlyMerchant {
    require(
        status == Status.PENDING || status == Status.UNDERPAID,
        "Cannot cancel paid invoice"
    );

    status = Status.CANCELLED;
    emit InvoiceCancelled(block.timestamp);

    if (address(this).balance > 0) {
        uint256 refundAmount = address(this).balance;
        (bool success, ) = merchant.call{value: refundAmount}("");
        require(success, "Refund failed");
        emit RefundIssued(merchant, refundAmount);
    }
}
```

## Timeline Example

Real-world example on Polygon network:

| Time | Event | Gas Cost |
|------|-------|----------|
| T+0s | Merchant creates intent | ~0.01 MATIC (backend) |
| T+2s | Contract deployed | - |
| T+5s | Customer opens payment page | - |
| T+30s | Customer sends 10 MATIC | ~0.001 MATIC |
| T+32s | Transaction confirmed (2 blocks) | - |
| T+32s | Contract auto-forwards funds | (included in tx) |
| T+40s | Backend detects payment | - |
| T+41s | Webhook sent to merchant | - |

**Total time**: ~40 seconds from intent creation to webhook

## Error Handling

### Common Issues

1. **Insufficient Payment**
   - Status: `UNDERPAID`
   - Contract holds funds
   - Customer can send additional payment
   - Funds distributed when total >= invoice amount

2. **Overpayment**
   - Status: `OVERPAID`
   - All funds still distributed
   - Merchant receives full amount (including overpayment)

3. **Network Congestion**
   - Transaction delayed in mempool
   - Status remains `PENDING`
   - No timeout on contract level
   - Intent expires after 15 minutes (configurable)

4. **Failed Transfer**
   - If merchant/developer address rejects payment
   - Transaction reverts
   - Customer's funds returned
   - Requires contract redeployment

### Security Considerations

1. **Reentrancy Protection**: Uses `.call{value: amount}("")` after state updates
2. **Access Control**: `onlyMerchant` modifier for sensitive functions
3. **Input Validation**: Checks for zero amounts and addresses
4. **Event Logging**: All critical actions emit events for transparency

## Integration Example

### Frontend Integration

```html
<script>
async function payInvoice(contractAddress, amountInEth) {
    // Connect wallet
    const accounts = await ethereum.request({
        method: 'eth_requestAccounts'
    });

    // Send transaction
    const tx = await ethereum.request({
        method: 'eth_sendTransaction',
        params: [{
            from: accounts[0],
            to: contractAddress,
            value: '0x' + (amountInEth * 1e18).toString(16)
        }]
    });

    // Wait for confirmation
    const receipt = await waitForReceipt(tx);
    return receipt;
}
</script>
```

### Backend Integration

```python
from flask import Flask, request
import hmac
import hashlib

app = Flask(__name__)

@app.route('/webhook', methods=['POST'])
def handle_webhook():
    # Get signature
    signature = request.headers.get('X-Webhook-Signature')

    # Verify signature
    payload = request.get_data()
    expected = hmac.new(
        SECRET_KEY.encode(),
        payload,
        hashlib.sha256
    ).hexdigest()

    if not hmac.compare_digest(signature, expected):
        return 'Invalid signature', 401

    # Process payment
    data = request.get_json()
    if data['event'] == 'payment.confirmed':
        order_id = data['metadata']['order_id']
        mark_order_as_paid(order_id)

    return 'OK', 200
```

## Advantages of Native Currency Invoices

1. **Instant Confirmation**: Funds distributed on transaction confirmation
2. **Zero Backend Dependency**: Contract handles everything automatically
3. **Low Gas Costs**: Single transaction covers both payment and distribution
4. **Simple UX**: Customer just sends currency to address
5. **No Token Approval**: No additional steps required

## Limitations

1. **No Refunds**: Auto-distribution means merchant must manually refund
2. **Fixed Addresses**: Merchant/developer addresses set at deployment
3. **No Distribution Control**: Distribution happens automatically (can't delay)

## Best Practices

1. **Test on Testnet**: Always test with testnet currencies first
2. **Monitor Gas Prices**: Deploy during low gas periods to save costs
3. **Verify Addresses**: Double-check merchant/developer addresses before deployment
4. **Handle Webhooks**: Implement proper webhook verification and processing
5. **Set Reasonable Expiry**: 15 minutes is usually sufficient for payment completion
