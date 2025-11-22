# Multi-Network Invoice Payment System

A production-ready blockchain payment middleware that enables businesses to accept cryptocurrency payments across multiple EVM networks with support for both native currencies (ETH, MATIC, BNB) and ERC20 tokens (USDC, USDT, DAI).

## Table of Contents

- [Overview](#overview)
- [Key Features](#key-features)
- [Architecture](#architecture)
- [Supported Networks](#supported-networks)
- [Quick Start](#quick-start)
- [API Documentation](#api-documentation)
- [Payment Workflows](#payment-workflows)
- [Smart Contracts](#smart-contracts)
- [Configuration](#configuration)
- [Security](#security)
- [Deployment](#deployment)

## Overview

This invoice system provides a complete payment infrastructure for accepting cryptocurrency payments. It automatically deploys smart contracts for each payment intent, handles fund distribution, monitors payments in real-time, and sends webhook notifications.

### What Makes This Special

- **CEX-Compatible**: Works with direct withdrawals from Binance, Coinbase, and other exchanges
- **Auto-Distribution**: Automatic fund forwarding with configurable fee splitting (99.5% merchant / 0.5% developer)
- **Multi-Network**: Support for 10+ EVM networks including Ethereum, Polygon, BSC, Arbitrum, Optimism
- **Real-Time Monitoring**: Background polling with webhook notifications
- **Production-Ready**: HMAC signing, API key authentication, comprehensive error handling

## Key Features

### For Native Currency Payments (ETH, MATIC, BNB)
- ✅ Instant payment confirmation on transaction receipt
- ✅ Automatic fund forwarding via smart contract `receive()` function
- ✅ Zero backend interaction required after deployment
- ✅ Real-time status updates

### For ERC20 Token Payments (USDC, USDT, DAI)
- ✅ Simple token transfer (no approve needed - V3.0 architecture)
- ✅ Backend monitors contract balance every 10 seconds
- ✅ Automatic distribution when payment received
- ✅ Works with CEX direct withdrawals
- ✅ Support for overpayments

### Developer Experience
- 🔧 RESTful API with OpenAPI-style endpoints
- 🔧 Merchant dashboard for payment intent creation
- 🔧 Customer payment page with MetaMask integration
- 🔧 HMAC-SHA256 webhook signatures
- 🔧 Comprehensive error handling and logging

## Architecture

### System Components

```
┌─────────────────────────────────────────────────────────────┐
│                     INVOICE SYSTEM                          │
├─────────────────────────────────────────────────────────────┤
│                                                             │
│  ┌──────────────┐      ┌──────────────┐      ┌──────────┐ │
│  │   Frontend   │      │   Backend    │      │ Smart    │ │
│  │   (Jinja2)   │◄────►│   (Flask)    │◄────►│Contracts │ │
│  └──────────────┘      └──────────────┘      └──────────┘ │
│                                                             │
│  - payment_multi.html   - app.py              - Invoice.sol│
│  - merchant_dashboard   - invoice_manager     - InvoiceERC20│
│    .html                  _multi.py                        │
│                         - network_config.py                │
│                                                             │
└─────────────────────────────────────────────────────────────┘
         │                      │                      │
         │                      │                      │
         ▼                      ▼                      ▼
   ┌─────────┐          ┌────────────┐         ┌──────────┐
   │Customer │          │  Webhook   │         │Blockchain│
   │ Browser │          │   Server   │         │ Networks │
   └─────────┘          └────────────┘         └──────────┘
```

### Tech Stack

- **Backend**: Flask + Web3.py
- **Smart Contracts**: Solidity 0.8.19
- **Frontend**: Jinja2 templates, vanilla JavaScript
- **Blockchain**: Multi-chain EVM support
- **Storage**: In-memory (production should use Redis/PostgreSQL)

## Supported Networks

| Network | Chain ID | Native Currency | Tokens Supported |
|---------|----------|----------------|------------------|
| Ethereum Mainnet | 1 | ETH | USDC, USDT, DAI, WETH |
| Polygon | 137 | MATIC | USDC, USDT, DAI, WMATIC |
| BSC | 56 | BNB | USDC, USDT, BUSD |
| Arbitrum One | 42161 | ETH | USDC, USDT, DAI |
| Optimism | 10 | ETH | USDC, USDT, DAI |
| Avalanche C-Chain | 43114 | AVAX | USDC, USDT |
| AVES | 33333 | AVES | - |

**Testnets**: Sepolia, Polygon Amoy, BSC Testnet, Arbitrum Sepolia, Optimism Sepolia, Avalanche Fuji

## Quick Start

### Prerequisites

- Python 3.8+
- Node.js (for smart contract compilation)
- Access to RPC endpoints
- MetaMask or compatible Web3 wallet

### Installation

```bash
# Clone repository
git clone https://github.com/yourusername/invoice-system.git
cd invoice-system

# Install dependencies
pip install -r requirements.txt

# Create .env file
cp .env.example .env
```

### Configuration

Edit `.env`:

```bash
# Network
DEFAULT_NETWORK=polygon-amoy

# Addresses
DEVELOPER_ADDRESS=0xYourDeveloperAddress
MERCHANT_ADDRESS=0xYourMerchantAddress

# Private Key (for deploying contracts)
POS_PRIVATE_KEY=your_private_key_here

# API Authentication
API_KEY=your_secure_api_key
API_SECRET_KEY=your_secret_for_hmac_signing

# Monitoring
MONITORING_INTERVAL=10
INTENT_EXPIRY_SECONDS=900
```

### Running the Application

```bash
python app.py
```

The server will start on `http://localhost:5000`

### Creating Your First Payment

#### Option 1: Using the Merchant Dashboard

1. Navigate to `http://localhost:5000/merchant`
2. Fill in the payment details
3. Click "Create Payment Intent"
4. Share the payment URL with your customer

#### Option 2: Using the API

```bash
curl -X POST http://localhost:5000/intents \
  -H "Authorization: Bearer YOUR_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "amount": 10,
    "network": "polygon-amoy",
    "token_address": null,
    "callback_url": "https://yourserver.com/webhook"
  }'
```

Response:
```json
{
  "intent_id": "abc123...",
  "amount": 10,
  "currency": "MATIC",
  "network": "polygon-amoy",
  "contract_address": "0x...",
  "payment_url": "http://localhost:5000/p/abc123...",
  "expires_in_seconds": 900
}
```

## API Documentation

### Endpoints

#### `GET /health`
Health check endpoint

**Response:**
```json
{
  "status": "healthy",
  "active_intents": 5,
  "supported_networks": 13,
  "api_version": "2.0.0"
}
```

#### `GET /networks`
List all supported networks

**Response:**
```json
{
  "networks": [
    {
      "id": "polygon",
      "name": "Polygon",
      "chain_id": 137,
      "currency": "MATIC"
    }
  ]
}
```

#### `GET /networks/:network/tokens`
List supported tokens for a network

**Response:**
```json
{
  "network": "polygon",
  "tokens": [
    {
      "symbol": "USDC",
      "address": "0x...",
      "decimals": 6
    }
  ]
}
```

#### `POST /intents` 🔒
Create payment intent (requires API key)

**Headers:**
```
Authorization: Bearer YOUR_API_KEY
```

**Body:**
```json
{
  "amount": 100,
  "network": "polygon",
  "token_address": "0x...",  // null for native currency
  "merchant_id": "merchant_123",
  "callback_url": "https://yourserver.com/webhook",
  "metadata": {
    "order_id": "ORDER-123",
    "customer_email": "customer@example.com"
  }
}
```

#### `GET /intents/:intent_id`
Get payment intent status

**Response:**
```json
{
  "intent_id": "abc123",
  "amount": 100,
  "currency": "USDC",
  "contract_address": "0x...",
  "status": "pending",
  "time_remaining": 850
}
```

#### `GET /p/:intent_id`
Payment page for customers

Renders HTML payment page with MetaMask integration

### Webhook Notifications

When a payment is confirmed, a webhook is sent to your `callback_url`:

**Webhook Payload:**
```json
{
  "event": "payment.confirmed",
  "timestamp": 1699999999,
  "intent_id": "abc123",
  "contract_address": "0x...",
  "network": "polygon",
  "amount": 100,
  "amount_received": 100,
  "currency": "USDC",
  "merchant_address": "0x...",
  "metadata": {}
}
```

**Webhook Security:**

Every webhook includes an `X-Webhook-Signature` header with HMAC-SHA256 signature.

Verify signature:
```python
import hmac
import hashlib

def verify_webhook(payload_bytes, signature, secret):
    expected = hmac.new(
        secret.encode(),
        payload_bytes,
        hashlib.sha256
    ).hexdigest()
    return hmac.compare_digest(expected, signature)
```

## Payment Workflows

### Native Currency Payment Flow

```
1. Merchant creates payment intent via API
   ↓
2. System deploys Invoice.sol contract
   ↓
3. Customer visits payment page
   ↓
4. Customer sends native currency (ETH/MATIC/BNB) to contract
   ↓
5. Contract receive() function automatically:
   - Updates status
   - Forwards 99.5% to merchant
   - Forwards 0.5% to developer
   ↓
6. Backend detects payment
   ↓
7. Webhook sent to merchant
```

**Timeline**: ~15-30 seconds from payment to confirmation

### ERC20 Token Payment Flow (V3.0)

```
1. Merchant creates payment intent via API
   ↓
2. System deploys InvoiceERC20.sol contract
   ↓
3. Customer visits payment page
   ↓
4. Customer sends tokens directly to contract
   (Works from CEX, wallet, or any source)
   ↓
5. Background monitor checks contract balance every 10s
   ↓
6. When balance >= invoice amount:
   - Backend calls contract.distribute()
   - Contract forwards 99.5% to merchant
   - Contract forwards 0.5% to developer
   ↓
7. Webhook sent to merchant
```

**Timeline**: 10-20 seconds from payment to distribution

## Smart Contracts

### Invoice.sol (Native Currency)

**Purpose**: Handle native cryptocurrency payments (ETH, MATIC, BNB)

**Key Functions:**
- `receive()`: Automatically called when native currency is sent
- `_forwardPayment()`: Internal function that distributes funds
- `cancelInvoice()`: Cancel and refund (merchant only)
- `getInvoiceDetails()`: Get complete invoice state

**Auto-Distribution:**
- 99.5% to merchant
- 0.5% to developer

**Statuses:**
- `PENDING`: Waiting for payment
- `UNDERPAID`: Partial payment received
- `PAID`: Exact amount received
- `OVERPAID`: More than required received
- `CANCELLED`: Invoice cancelled

### InvoiceERC20.sol (ERC20 Tokens)

**Purpose**: Handle ERC20 token payments (USDC, USDT, DAI)

**Key Features:**
- No approve() required - just send tokens
- CEX-compatible (works with Binance/Coinbase withdrawals)
- Backend-triggered distribution

**Key Functions:**
- `distribute()`: Distribute tokens to merchant/developer (called by backend)
- `checkStatus()`: Get current balance and status
- `cancelInvoice()`: Cancel and refund tokens
- `getInvoiceDetails()`: Get complete invoice state

**V3.0 Architecture:**
1. Customer sends tokens to contract (1 transaction)
2. Backend monitors balance
3. Backend calls `distribute()` when paid
4. Contract forwards tokens automatically

**Statuses:**
- `PENDING`: Waiting for payment
- `UNDERPAID`: Partial payment
- `PAID`: Exact amount distributed
- `OVERPAID`: More than required distributed
- `DISTRIBUTED`: Funds distributed successfully
- `CANCELLED`: Invoice cancelled

## Configuration

### Network Configuration

Networks are defined in `network_config.py`:

```python
from dataclasses import dataclass

@dataclass
class NetworkConfig:
    id: str
    name: str
    chain_id: int
    rpc_url: str
    currency_symbol: str
    explorer_url: str
    is_testnet: bool
```

### Adding a New Network

```python
NETWORKS = {
    "your-network": NetworkConfig(
        id="your-network",
        name="Your Network",
        chain_id=12345,
        rpc_url="https://rpc.yournetwork.com",
        currency_symbol="YTK",
        explorer_url="https://explorer.yournetwork.com",
        is_testnet=False
    )
}
```

### Adding ERC20 Tokens

```python
NETWORK_TOKENS = {
    "your-network": {
        "USDC": TokenInfo(
            symbol="USDC",
            address="0x...",
            decimals=6,
            name="USD Coin"
        )
    }
}
```

## Security

### Authentication
- API key required for creating payment intents
- HMAC-SHA256 webhook signatures
- Bearer token authentication

### Smart Contract Security
- Reentrancy protection
- Input validation
- Access control modifiers
- Event logging for all critical actions

### Best Practices
1. Never commit private keys to version control
2. Use environment variables for sensitive data
3. Verify webhook signatures before processing
4. Use HTTPS for webhook endpoints
5. Implement rate limiting on API endpoints
6. Monitor for unusual transaction patterns

## Deployment

### Production Checklist

- [ ] Use PostgreSQL/Redis instead of in-memory storage
- [ ] Configure proper RPC endpoints with rate limiting
- [ ] Set up SSL/TLS certificates
- [ ] Configure firewall and security groups
- [ ] Enable application logging and monitoring
- [ ] Set up backup and disaster recovery
- [ ] Configure auto-scaling if needed
- [ ] Test webhook endpoint security
- [ ] Verify smart contracts on block explorers
- [ ] Set up alerting for failed transactions

### Environment Variables

Required for production:
```bash
DEFAULT_NETWORK=polygon
DEVELOPER_ADDRESS=0x...
MERCHANT_ADDRESS=0x...
POS_PRIVATE_KEY=your_private_key
API_KEY=secure_random_key
API_SECRET_KEY=secure_random_secret
MONITORING_INTERVAL=10
INTENT_EXPIRY_SECONDS=900
```

### Docker Deployment

```dockerfile
FROM python:3.9-slim

WORKDIR /app
COPY requirements.txt .
RUN pip install -r requirements.txt

COPY . .

EXPOSE 5000
CMD ["python", "app.py"]
```

```bash
docker build -t invoice-system .
docker run -p 5000:5000 --env-file .env invoice-system
```

## Troubleshooting

### Common Issues

**Issue**: "RPC connection failed"
- Check RPC URL in `network_config.py`
- Verify network connectivity
- Check if RPC provider is rate-limiting

**Issue**: "Contract deployment failed"
- Ensure POS wallet has sufficient balance
- Verify private key is correct
- Check gas price settings

**Issue**: "Token not supported"
- Verify token address in `network_config.py`
- Check if token exists on the network
- Confirm token address checksum

**Issue**: "Webhook not received"
- Verify callback URL is accessible
- Check webhook signature verification
- Review application logs

## Development

### Project Structure

```
invoice-system/
├── app.py                      # Flask API server
├── invoice_manager_multi.py    # Core contract management
├── network_config.py           # Network and token definitions
├── contract/
│   ├── Invoice.sol            # Native currency contract
│   ├── InvoiceERC20.sol       # ERC20 token contract
│   └── abi/                   # Compiled ABIs
├── templates/
│   ├── payment_multi.html     # Customer payment page
│   └── merchant_dashboard.html # Merchant dashboard
├── docs/                       # Additional documentation
└── tests/                      # Test files

```

### Running Tests

```bash
pytest tests/
```

### Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Add tests
5. Submit a pull request

## License

MIT License - see LICENSE file for details

## Support

For issues and questions:
- GitHub Issues: [Create an issue](https://github.com/yourusername/invoice-system/issues)
- Documentation: [Full docs](./docs/)

## Changelog

### V3.0 (Current)
- ABI-only architecture
- Removed legacy V2.0 code
- Simplified ERC20 payment flow
- CEX-compatible token transfers
- Enhanced error handling

### V2.0
- Multi-network support
- ERC20 token support
- Merchant dashboard

### V1.0
- Initial release
- Single network support
- Native currency only
# CrypTap
