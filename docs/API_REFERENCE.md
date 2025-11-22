# API Reference

Complete API reference for the Multi-Network Invoice Payment System.

## Table of Contents

- [Authentication](#authentication)
- [Endpoints](#endpoints)
- [Data Models](#data-models)
- [Error Handling](#error-handling)
- [Rate Limiting](#rate-limiting)
- [Webhooks](#webhooks)
- [Code Examples](#code-examples)

## Base URL

```
Production: https://api.yourcompany.com
Development: http://localhost:5000
```

## Authentication

### API Key Authentication

Protected endpoints require API key authentication using the Bearer token scheme.

**Header Format:**
```
Authorization: Bearer YOUR_API_KEY
```

**Example:**
```bash
curl -H "Authorization: Bearer sk_live_abc123..." \
     https://api.yourcompany.com/intents
```

**Protected Endpoints:**
- `POST /intents`

### Obtaining API Keys

API keys must be generated and configured in your `.env` file:

```bash
API_KEY=sk_live_your_secure_random_key_here
```

**Security Best Practices:**
- Never commit API keys to version control
- Rotate keys regularly
- Use different keys for development and production
- Store keys securely (e.g., AWS Secrets Manager)

## Endpoints

### Health Check

#### `GET /health`

Check API health and get system information.

**Authentication:** None required

**Response:**
```json
{
  "status": "healthy",
  "active_intents": 5,
  "supported_networks": 13,
  "default_network": "polygon",
  "api_version": "2.0.0",
  "features": [
    "multi-network",
    "erc20-support",
    "merchant-dashboard"
  ],
  "timestamp": 1699999999
}
```

**Status Codes:**
- `200 OK`: Service is healthy
- `503 Service Unavailable`: Service is unhealthy

**Example:**
```bash
curl https://api.yourcompany.com/health
```

---

### List Networks

#### `GET /networks`

Get list of all supported blockchain networks.

**Authentication:** None required

**Response:**
```json
{
  "networks": [
    {
      "id": "polygon",
      "name": "Polygon",
      "chain_id": 137,
      "currency": "MATIC",
      "is_testnet": false,
      "explorer_url": "https://polygonscan.com"
    },
    {
      "id": "ethereum",
      "name": "Ethereum Mainnet",
      "chain_id": 1,
      "currency": "ETH",
      "is_testnet": false,
      "explorer_url": "https://etherscan.io"
    }
  ],
  "count": 13
}
```

**Example:**
```bash
curl https://api.yourcompany.com/networks
```

**Response Fields:**
- `id` (string): Network identifier for API calls
- `name` (string): Human-readable network name
- `chain_id` (integer): EVM chain ID
- `currency` (string): Native currency symbol
- `is_testnet` (boolean): Whether this is a test network
- `explorer_url` (string): Block explorer URL

---

### List Network Tokens

#### `GET /networks/:network/tokens`

Get list of supported ERC20 tokens for a specific network.

**Authentication:** None required

**Path Parameters:**
- `network` (string, required): Network ID (e.g., "polygon", "ethereum")

**Response:**
```json
{
  "network": "polygon",
  "tokens": [
    {
      "symbol": "USDC",
      "address": "0x2791Bca1f2de4661ED88A30C99A7a9449Aa84174",
      "decimals": 6,
      "name": "USD Coin"
    },
    {
      "symbol": "USDT",
      "address": "0xc2132D05D31c914a87C6611C10748AEb04B58e8F",
      "decimals": 6,
      "name": "Tether USD"
    },
    {
      "symbol": "DAI",
      "address": "0x8f3Cf7ad23Cd3CaDbD9735AFf958023239c6A063",
      "decimals": 18,
      "name": "Dai Stablecoin"
    }
  ],
  "count": 3
}
```

**Example:**
```bash
curl https://api.yourcompany.com/networks/polygon/tokens
```

**Error Response:**
```json
{
  "error": "Network 'invalid-network' not found"
}
```

**Status Codes:**
- `200 OK`: Success
- `404 Not Found`: Network not found

---

### Create Payment Intent

#### `POST /intents`

Create a new payment intent and deploy invoice contract.

**Authentication:** Required (API Key)

**Headers:**
```
Authorization: Bearer YOUR_API_KEY
Content-Type: application/json
```

**Request Body:**
```json
{
  "amount": 100,
  "network": "polygon",
  "token_address": "0x2791Bca1f2de4661ED88A30C99A7a9449Aa84174",
  "merchant_id": "merchant_123",
  "callback_url": "https://yourserver.com/webhook",
  "metadata": {
    "order_id": "ORDER-12345",
    "customer_email": "customer@example.com",
    "product": "Premium Subscription"
  }
}
```

**Request Fields:**
- `amount` (number, required): Payment amount in currency units
  - For native currency: Amount in whole units (e.g., 1.5 = 1.5 MATIC)
  - For ERC20: Amount in token units (e.g., 100 = 100 USDC)
- `network` (string, optional): Network ID (defaults to `DEFAULT_NETWORK`)
- `token_address` (string, optional): ERC20 token contract address
  - Omit or set to `null` for native currency payments
  - Must be a supported token on the specified network
- `merchant_id` (string, optional): Your internal merchant identifier
- `callback_url` (string, optional): HTTPS URL for webhook notifications
- `metadata` (object, optional): Custom key-value pairs (max 10 fields)

**Response:**
```json
{
  "intent_id": "abc123def456",
  "amount": 100,
  "currency": "USDC",
  "network": "polygon",
  "chain_id": 137,
  "token_address": "0x2791Bca1f2de4661ED88A30C99A7a9449Aa84174",
  "is_erc20": true,
  "contract_address": "0x9876543210abcdef9876543210abcdef98765432",
  "payment_url": "https://api.yourcompany.com/p/abc123def456",
  "merchant_address": "0x1111111111111111111111111111111111111111",
  "expires_at": 1700000899,
  "expires_in_seconds": 900,
  "signature": "a1b2c3d4e5f6...",
  "timestamp": 1699999999,
  "transaction_hash": "0xabcdef1234567890abcdef1234567890abcdef1234567890abcdef1234567890",
  "explorer_url": "https://polygonscan.com/tx/0xabcdef..."
}
```

**Response Fields:**
- `intent_id` (string): Unique payment intent identifier
- `amount` (number): Payment amount
- `currency` (string): Currency symbol (MATIC, USDC, etc.)
- `network` (string): Network ID
- `chain_id` (integer): EVM chain ID
- `token_address` (string|null): Token contract address (null for native)
- `is_erc20` (boolean): Whether this is an ERC20 payment
- `contract_address` (string): Deployed invoice contract address
- `payment_url` (string): Customer payment page URL
- `merchant_address` (string): Merchant receiving address
- `expires_at` (integer): Unix timestamp when intent expires
- `expires_in_seconds` (integer): Seconds until expiration
- `signature` (string): HMAC signature for verification
- `timestamp` (integer): Creation timestamp
- `transaction_hash` (string): Contract deployment transaction hash
- `explorer_url` (string): Block explorer link

**Examples:**

Native Currency Payment (MATIC):
```bash
curl -X POST https://api.yourcompany.com/intents \
  -H "Authorization: Bearer sk_live_abc123" \
  -H "Content-Type: application/json" \
  -d '{
    "amount": 10,
    "network": "polygon",
    "callback_url": "https://yourserver.com/webhook"
  }'
```

ERC20 Token Payment (USDC):
```bash
curl -X POST https://api.yourcompany.com/intents \
  -H "Authorization: Bearer sk_live_abc123" \
  -H "Content-Type: application/json" \
  -d '{
    "amount": 100,
    "network": "polygon",
    "token_address": "0x2791Bca1f2de4661ED88A30C99A7a9449Aa84174",
    "callback_url": "https://yourserver.com/webhook"
  }'
```

**Error Responses:**

Missing API Key:
```json
{
  "error": "Missing Authorization header"
}
```

Invalid API Key:
```json
{
  "error": "Invalid API key"
}
```

Invalid Amount:
```json
{
  "error": "Amount must be greater than 0"
}
```

Unsupported Network:
```json
{
  "error": "Unsupported network: invalid-network"
}
```

Unsupported Token:
```json
{
  "error": "Token not supported on polygon"
}
```

**Status Codes:**
- `201 Created`: Intent created successfully
- `400 Bad Request`: Invalid input
- `401 Unauthorized`: Missing or invalid API key
- `500 Internal Server Error`: Contract deployment failed

---

### Get Payment Intent

#### `GET /intents/:intent_id`

Get current status and details of a payment intent.

**Authentication:** None required

**Path Parameters:**
- `intent_id` (string, required): Payment intent ID

**Response:**
```json
{
  "intent_id": "abc123def456",
  "amount": 100,
  "currency": "USDC",
  "network": "polygon",
  "chain_id": 137,
  "token_address": "0x2791Bca1f2de4661ED88A30C99A7a9449Aa84174",
  "is_erc20": true,
  "contract_address": "0x9876543210abcdef9876543210abcdef98765432",
  "merchant_address": "0x1111111111111111111111111111111111111111",
  "status": "pending",
  "invoice_status": {
    "status": "PENDING",
    "is_paid": false,
    "contract_balance": 0,
    "invoice_amount": 100000000,
    "amount_received": 0,
    "currency": "USDC",
    "chain_id": 137,
    "needs_distribution": false
  },
  "created_at": 1699999999,
  "expires_at": 1700000899,
  "time_remaining": 850,
  "is_expired": false,
  "metadata": {
    "order_id": "ORDER-12345"
  }
}
```

**Response Fields:**
- `status` (string): Intent status ("pending", "completed", "expired")
- `invoice_status` (object): Real-time blockchain status
  - `status` (string): Contract status enum
  - `is_paid` (boolean): Whether payment is complete
  - `contract_balance` (number): Current contract balance
  - `invoice_amount` (number): Required payment amount
  - `amount_received` (number): Amount received so far
  - `needs_distribution` (boolean): ERC20 only - needs distribute() call
- `time_remaining` (integer): Seconds until expiration (0 if expired)
- `is_expired` (boolean): Whether intent has expired

**Example:**
```bash
curl https://api.yourcompany.com/intents/abc123def456
```

**Error Response:**
```json
{
  "error": "Payment intent not found"
}
```

**Status Codes:**
- `200 OK`: Success
- `404 Not Found`: Intent not found

---

### Payment Page

#### `GET /p/:intent_id`

Render customer payment page.

**Authentication:** None required

**Path Parameters:**
- `intent_id` (string, required): Payment intent ID

**Response:** HTML page with:
- Payment amount and currency
- Invoice contract address
- QR code for mobile payments
- MetaMask integration
- Payment instructions
- Status updates
- Countdown timer

**Example:**
```
https://api.yourcompany.com/p/abc123def456
```

**Status Codes:**
- `200 OK`: Payment page rendered
- `404 Not Found`: Intent not found
- `410 Gone`: Intent expired

---

### Merchant Dashboard

#### `GET /merchant`

Render merchant dashboard for creating payment intents.

**Authentication:** None required (should be protected in production)

**Response:** HTML dashboard with:
- Payment intent creation form
- Network selector
- Token selector
- Recent intents list
- Intent status monitoring

**Example:**
```
https://api.yourcompany.com/merchant
```

---

### List Merchant Intents

#### `GET /merchant/intents`

Get list of recent payment intents for merchant dashboard.

**Authentication:** None required (should be protected in production)

**Response:**
```json
{
  "intents": [
    {
      "intent_id": "abc123",
      "amount": 100,
      "currency": "USDC",
      "network": "polygon",
      "status": "completed",
      "created_at": 1699999999
    }
  ],
  "count": 1,
  "total": 50
}
```

**Notes:**
- Returns last 50 intents
- Sorted by creation date (newest first)
- Includes all status types

---

## Data Models

### Network Object

```typescript
{
  id: string;              // "polygon"
  name: string;            // "Polygon"
  chain_id: number;        // 137
  currency: string;        // "MATIC"
  is_testnet: boolean;     // false
  explorer_url: string;    // "https://polygonscan.com"
}
```

### Token Object

```typescript
{
  symbol: string;      // "USDC"
  address: string;     // "0x2791Bca..."
  decimals: number;    // 6
  name: string;        // "USD Coin"
}
```

### Payment Intent Object

```typescript
{
  intent_id: string;
  amount: number;
  currency: string;
  network: string;
  chain_id: number;
  token_address: string | null;
  is_erc20: boolean;
  contract_address: string;
  merchant_address: string;
  developer_address: string;
  merchant_id?: string;
  metadata?: object;
  callback_url?: string;
  created_at: number;       // Unix timestamp
  expires_at: number;       // Unix timestamp
  signature: string;
  status: "pending" | "completed" | "expired";
  notified: boolean;
}
```

### Invoice Status Object

```typescript
{
  status: "PENDING" | "PAID" | "OVERPAID" | "UNDERPAID" | "CANCELLED" | "DISTRIBUTED";
  is_paid: boolean;
  contract_balance: number;
  invoice_amount: number;
  amount_received: number;
  currency: string;
  chain_id: number;
  needs_distribution?: boolean;  // ERC20 only
}
```

## Error Handling

### Error Response Format

All errors follow a consistent format:

```json
{
  "error": "Human-readable error message",
  "details": "Optional additional details"
}
```

### Common Error Codes

| Status Code | Meaning | Common Causes |
|-------------|---------|---------------|
| 400 | Bad Request | Invalid input, missing required fields |
| 401 | Unauthorized | Missing or invalid API key |
| 404 | Not Found | Intent not found, network not found |
| 410 | Gone | Intent expired |
| 500 | Internal Server Error | Contract deployment failed, RPC error |
| 503 | Service Unavailable | Service is unhealthy |

### Error Examples

**Invalid Request:**
```json
{
  "error": "Missing required field: amount"
}
```

**Network Error:**
```json
{
  "error": "Failed to create payment intent",
  "details": "RPC connection timeout"
}
```

**Resource Not Found:**
```json
{
  "error": "Payment intent not found"
}
```

## Rate Limiting

### Current Limits

No rate limiting is currently enforced in the development version. Production deployments should implement:

- API key-based rate limits
- IP-based rate limits for public endpoints
- Graduated limits based on subscription tier

### Recommended Production Limits

| Endpoint | Rate Limit | Window |
|----------|-----------|--------|
| POST /intents | 10 requests | 1 minute |
| GET /intents/:id | 100 requests | 1 minute |
| GET /networks | 1000 requests | 1 minute |
| GET /health | Unlimited | - |

### Rate Limit Headers

```
X-RateLimit-Limit: 10
X-RateLimit-Remaining: 7
X-RateLimit-Reset: 1699999999
```

### Rate Limit Exceeded Response

```json
{
  "error": "Rate limit exceeded",
  "retry_after": 60
}
```

**Status Code:** `429 Too Many Requests`

## Webhooks

### Overview

Webhooks notify your server when payment events occur. Configure webhook URLs when creating payment intents.

### Webhook Events

#### `payment.confirmed`

Triggered when a payment is successfully completed and distributed.

**Payload:**
```json
{
  "event": "payment.confirmed",
  "timestamp": 1699999999,
  "intent_id": "abc123def456",
  "contract_address": "0x9876543210abcdef9876543210abcdef98765432",
  "network": "polygon",
  "chain_id": 137,
  "amount": 100,
  "amount_received": 100,
  "currency": "USDC",
  "token_address": "0x2791Bca1f2de4661ED88A30C99A7a9449Aa84174",
  "merchant_address": "0x1111111111111111111111111111111111111111",
  "transaction_status": "DISTRIBUTED",
  "metadata": {
    "order_id": "ORDER-12345"
  }
}
```

### Webhook Security

#### Signature Verification

Every webhook includes an `X-Webhook-Signature` header with HMAC-SHA256 signature.

**Verification Steps:**

1. Get the raw request body (bytes)
2. Calculate expected signature:
   ```python
   import hmac
   import hashlib

   expected_signature = hmac.new(
       API_SECRET_KEY.encode(),
       request_body_bytes,
       hashlib.sha256
   ).hexdigest()
   ```

3. Compare signatures using constant-time comparison:
   ```python
   import hmac

   is_valid = hmac.compare_digest(
       expected_signature,
       received_signature
   )
   ```

**Example Verification (Python):**

```python
from flask import Flask, request
import hmac
import hashlib

app = Flask(__name__)
API_SECRET_KEY = "your_secret_key"

@app.route('/webhook', methods=['POST'])
def handle_webhook():
    # Get signature from header
    signature = request.headers.get('X-Webhook-Signature')
    if not signature:
        return 'Missing signature', 401

    # Get raw body
    body = request.get_data()

    # Calculate expected signature
    expected = hmac.new(
        API_SECRET_KEY.encode(),
        body,
        hashlib.sha256
    ).hexdigest()

    # Verify signature
    if not hmac.compare_digest(expected, signature):
        return 'Invalid signature', 401

    # Process webhook
    data = request.get_json()
    if data['event'] == 'payment.confirmed':
        process_payment(data)

    return 'OK', 200
```

**Example Verification (Node.js):**

```javascript
const express = require('express');
const crypto = require('crypto');

const app = express();
const API_SECRET_KEY = 'your_secret_key';

app.post('/webhook', express.raw({type: 'application/json'}), (req, res) => {
    const signature = req.headers['x-webhook-signature'];
    if (!signature) {
        return res.status(401).send('Missing signature');
    }

    // Calculate expected signature
    const expectedSignature = crypto
        .createHmac('sha256', API_SECRET_KEY)
        .update(req.body)
        .digest('hex');

    // Verify signature
    if (!crypto.timingSafeEqual(
        Buffer.from(signature),
        Buffer.from(expectedSignature)
    )) {
        return res.status(401).send('Invalid signature');
    }

    // Process webhook
    const data = JSON.parse(req.body);
    if (data.event === 'payment.confirmed') {
        processPayment(data);
    }

    res.status(200).send('OK');
});
```

### Webhook Retry Policy

Current implementation:
- Single delivery attempt
- No automatic retries
- Failures logged to console

**Production Recommendations:**
- Implement exponential backoff retry (3-5 attempts)
- Queue failed webhooks for later retry
- Provide webhook delivery dashboard
- Send alerts on repeated failures

### Webhook Best Practices

1. **Verify Signatures**: Always verify webhook signatures
2. **Use HTTPS**: Only accept webhooks over HTTPS
3. **Respond Quickly**: Return 200 OK within 5 seconds
4. **Process Async**: Process webhook payload asynchronously
5. **Idempotency**: Handle duplicate webhooks gracefully
6. **Log Everything**: Log all webhook deliveries for debugging

## Code Examples

### Complete Integration Example (Python)

```python
import requests
import hmac
import hashlib
from flask import Flask, request, jsonify

# Configuration
API_URL = "https://api.yourcompany.com"
API_KEY = "sk_live_your_api_key"
API_SECRET_KEY = "your_secret_key"

# Create payment intent
def create_payment(amount, currency="USDC"):
    """Create a payment intent"""

    headers = {
        "Authorization": f"Bearer {API_KEY}",
        "Content-Type": "application/json"
    }

    # For USDC on Polygon
    payload = {
        "amount": amount,
        "network": "polygon",
        "token_address": "0x2791Bca1f2de4661ED88A30C99A7a9449Aa84174",
        "callback_url": "https://yourserver.com/webhook",
        "metadata": {
            "order_id": "ORDER-123",
            "customer_email": "customer@example.com"
        }
    }

    response = requests.post(
        f"{API_URL}/intents",
        json=payload,
        headers=headers
    )

    if response.status_code == 201:
        data = response.json()
        print(f"Payment URL: {data['payment_url']}")
        print(f"Contract: {data['contract_address']}")
        return data
    else:
        print(f"Error: {response.json()}")
        return None

# Check payment status
def check_payment(intent_id):
    """Check payment status"""

    response = requests.get(f"{API_URL}/intents/{intent_id}")

    if response.status_code == 200:
        data = response.json()
        print(f"Status: {data['status']}")
        print(f"Paid: {data['invoice_status']['is_paid']}")
        return data
    else:
        print(f"Error: {response.json()}")
        return None

# Webhook handler
app = Flask(__name__)

@app.route('/webhook', methods=['POST'])
def webhook_handler():
    """Handle payment confirmation webhook"""

    # Verify signature
    signature = request.headers.get('X-Webhook-Signature')
    body = request.get_data()

    expected = hmac.new(
        API_SECRET_KEY.encode(),
        body,
        hashlib.sha256
    ).hexdigest()

    if not hmac.compare_digest(expected, signature):
        return jsonify({"error": "Invalid signature"}), 401

    # Process payment
    data = request.get_json()

    if data['event'] == 'payment.confirmed':
        order_id = data['metadata']['order_id']
        amount = data['amount']
        currency = data['currency']

        print(f"Payment received: {amount} {currency} for order {order_id}")

        # Mark order as paid in your database
        mark_order_paid(order_id)

        # Send confirmation email
        send_confirmation_email(data['metadata']['customer_email'])

    return jsonify({"status": "ok"}), 200

def mark_order_paid(order_id):
    """Mark order as paid in database"""
    # Your database logic here
    pass

def send_confirmation_email(email):
    """Send confirmation email to customer"""
    # Your email logic here
    pass

# Example usage
if __name__ == '__main__':
    # Create payment
    intent = create_payment(100)

    # Check status
    if intent:
        status = check_payment(intent['intent_id'])

    # Run webhook server
    app.run(port=8000)
```

### Complete Integration Example (Node.js)

```javascript
const axios = require('axios');
const express = require('express');
const crypto = require('crypto');

// Configuration
const API_URL = 'https://api.yourcompany.com';
const API_KEY = 'sk_live_your_api_key';
const API_SECRET_KEY = 'your_secret_key';

// Create payment intent
async function createPayment(amount, currency = 'USDC') {
    try {
        const response = await axios.post(
            `${API_URL}/intents`,
            {
                amount: amount,
                network: 'polygon',
                token_address: '0x2791Bca1f2de4661ED88A30C99A7a9449Aa84174',
                callback_url: 'https://yourserver.com/webhook',
                metadata: {
                    order_id: 'ORDER-123',
                    customer_email: 'customer@example.com'
                }
            },
            {
                headers: {
                    'Authorization': `Bearer ${API_KEY}`,
                    'Content-Type': 'application/json'
                }
            }
        );

        console.log(`Payment URL: ${response.data.payment_url}`);
        console.log(`Contract: ${response.data.contract_address}`);
        return response.data;

    } catch (error) {
        console.error('Error:', error.response.data);
        return null;
    }
}

// Check payment status
async function checkPayment(intentId) {
    try {
        const response = await axios.get(`${API_URL}/intents/${intentId}`);

        console.log(`Status: ${response.data.status}`);
        console.log(`Paid: ${response.data.invoice_status.is_paid}`);
        return response.data;

    } catch (error) {
        console.error('Error:', error.response.data);
        return null;
    }
}

// Webhook handler
const app = express();

app.post('/webhook', express.raw({type: 'application/json'}), (req, res) => {
    // Verify signature
    const signature = req.headers['x-webhook-signature'];

    const expectedSignature = crypto
        .createHmac('sha256', API_SECRET_KEY)
        .update(req.body)
        .digest('hex');

    if (!crypto.timingSafeEqual(
        Buffer.from(signature),
        Buffer.from(expectedSignature)
    )) {
        return res.status(401).json({error: 'Invalid signature'});
    }

    // Process payment
    const data = JSON.parse(req.body);

    if (data.event === 'payment.confirmed') {
        const orderId = data.metadata.order_id;
        const amount = data.amount;
        const currency = data.currency;

        console.log(`Payment received: ${amount} ${currency} for order ${orderId}`);

        // Mark order as paid
        markOrderPaid(orderId);

        // Send confirmation email
        sendConfirmationEmail(data.metadata.customer_email);
    }

    res.status(200).json({status: 'ok'});
});

function markOrderPaid(orderId) {
    // Your database logic here
}

function sendConfirmationEmail(email) {
    // Your email logic here
}

// Example usage
(async () => {
    // Create payment
    const intent = await createPayment(100);

    // Check status
    if (intent) {
        await checkPayment(intent.intent_id);
    }

    // Run webhook server
    app.listen(8000, () => {
        console.log('Webhook server running on port 8000');
    });
})();
```

### Frontend Integration Example

```html
<!DOCTYPE html>
<html>
<head>
    <title>Payment Example</title>
    <script src="https://cdn.jsdelivr.net/npm/web3@1.8.0/dist/web3.min.js"></script>
</head>
<body>
    <h1>Pay with Crypto</h1>

    <div id="payment-info">
        <p>Amount: <span id="amount"></span> <span id="currency"></span></p>
        <p>Contract: <span id="contract"></span></p>
        <button id="pay-button">Pay with MetaMask</button>
    </div>

    <div id="status"></div>

    <script>
        // Get intent_id from URL
        const urlParams = new URLSearchParams(window.location.search);
        const intentId = urlParams.get('intent_id');

        // Load payment details
        async function loadPaymentDetails() {
            const response = await fetch(`/intents/${intentId}`);
            const data = await response.json();

            document.getElementById('amount').textContent = data.amount;
            document.getElementById('currency').textContent = data.currency;
            document.getElementById('contract').textContent = data.contract_address;

            return data;
        }

        // Pay with MetaMask
        async function payWithMetaMask(paymentData) {
            if (typeof window.ethereum === 'undefined') {
                alert('Please install MetaMask');
                return;
            }

            const web3 = new Web3(window.ethereum);

            // Request account access
            const accounts = await ethereum.request({
                method: 'eth_requestAccounts'
            });

            if (paymentData.is_erc20) {
                // ERC20 payment
                const tokenContract = new web3.eth.Contract(
                    ERC20_ABI,
                    paymentData.token_address
                );

                const amount = web3.utils.toBN(
                    paymentData.amount * Math.pow(10, 6) // USDC has 6 decimals
                );

                await tokenContract.methods.transfer(
                    paymentData.contract_address,
                    amount.toString()
                ).send({from: accounts[0]});

            } else {
                // Native currency payment
                await ethereum.request({
                    method: 'eth_sendTransaction',
                    params: [{
                        from: accounts[0],
                        to: paymentData.contract_address,
                        value: web3.utils.toHex(
                            web3.utils.toWei(paymentData.amount.toString(), 'ether')
                        )
                    }]
                });
            }

            document.getElementById('status').textContent = 'Payment sent! Waiting for confirmation...';

            // Poll for confirmation
            pollPaymentStatus();
        }

        // Poll payment status
        async function pollPaymentStatus() {
            const interval = setInterval(async () => {
                const response = await fetch(`/intents/${intentId}`);
                const data = await response.json();

                if (data.invoice_status.is_paid) {
                    clearInterval(interval);
                    document.getElementById('status').textContent = 'Payment confirmed!';
                }
            }, 5000); // Check every 5 seconds
        }

        // Initialize
        loadPaymentDetails().then(data => {
            document.getElementById('pay-button').addEventListener('click', () => {
                payWithMetaMask(data);
            });
        });
    </script>
</body>
</html>
```

## Summary

This API provides:
- Simple payment intent creation
- Support for multiple networks and tokens
- Real-time payment monitoring
- Webhook notifications
- Secure HMAC signatures

For implementation assistance:
- See [README.md](../README.md) for quick start
- See [NATIVE_INVOICE_WORKFLOW.md](./NATIVE_INVOICE_WORKFLOW.md) for native payments
- See [ERC20_INVOICE_WORKFLOW.md](./ERC20_INVOICE_WORKFLOW.md) for token payments
