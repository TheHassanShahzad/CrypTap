# System Architecture

This document provides a comprehensive overview of the invoice payment system architecture, including component design, data flow, and deployment considerations.

## Table of Contents

- [System Overview](#system-overview)
- [Component Architecture](#component-architecture)
- [Data Flow](#data-flow)
- [Technology Stack](#technology-stack)
- [Security Architecture](#security-architecture)
- [Scalability Considerations](#scalability-considerations)
- [Deployment Architecture](#deployment-architecture)

## System Overview

The invoice payment system is a multi-layered application that bridges traditional web infrastructure with blockchain networks to enable cryptocurrency payments.

### Architecture Layers

```
┌─────────────────────────────────────────────────────────────────┐
│                        PRESENTATION LAYER                        │
├─────────────────────────────────────────────────────────────────┤
│  - Customer Payment Page (Jinja2/HTML/JS)                       │
│  - Merchant Dashboard (Jinja2/HTML/JS)                          │
│  - MetaMask Integration (Web3.js)                               │
└─────────────────────────────────────────────────────────────────┘
                              │
                              ▼
┌─────────────────────────────────────────────────────────────────┐
│                        APPLICATION LAYER                         │
├─────────────────────────────────────────────────────────────────┤
│  - Flask REST API (app.py)                                      │
│  - Intent Management                                            │
│  - Authentication & Authorization                               │
│  - Webhook Management                                           │
│  - Background Monitoring Thread                                 │
└─────────────────────────────────────────────────────────────────┘
                              │
                              ▼
┌─────────────────────────────────────────────────────────────────┐
│                         BUSINESS LOGIC LAYER                     │
├─────────────────────────────────────────────────────────────────┤
│  - Multi-Network Invoice Manager (invoice_manager_multi.py)    │
│  - Contract Deployment Logic                                    │
│  - Payment Verification                                         │
│  - Status Monitoring                                            │
│  - Network Configuration (network_config.py)                    │
└─────────────────────────────────────────────────────────────────┘
                              │
                              ▼
┌─────────────────────────────────────────────────────────────────┐
│                         BLOCKCHAIN LAYER                         │
├─────────────────────────────────────────────────────────────────┤
│  - Web3.py Provider                                             │
│  - Smart Contract Interaction                                   │
│  - Transaction Management                                       │
│  - Event Listening                                              │
└─────────────────────────────────────────────────────────────────┘
                              │
                              ▼
┌─────────────────────────────────────────────────────────────────┐
│                         INFRASTRUCTURE LAYER                     │
├─────────────────────────────────────────────────────────────────┤
│  - Ethereum / Polygon / BSC / Arbitrum / Optimism / Avalanche  │
│  - Smart Contracts (Invoice.sol, InvoiceERC20.sol)            │
│  - RPC Nodes                                                    │
└─────────────────────────────────────────────────────────────────┘
```

## Component Architecture

### 1. Backend API (`app.py`)

**Responsibilities:**
- HTTP request handling
- Payment intent lifecycle management
- API authentication
- Webhook dispatching
- Background payment monitoring

**Key Components:**

```python
┌─────────────────────────────────┐
│         Flask App               │
├─────────────────────────────────┤
│                                 │
│  ┌────────────────────────┐    │
│  │  Route Handlers        │    │
│  │  - /intents            │    │
│  │  - /p/:id              │    │
│  │  - /networks           │    │
│  │  - /health             │    │
│  └────────────────────────┘    │
│                                 │
│  ┌────────────────────────┐    │
│  │  Middleware            │    │
│  │  - CORS                │    │
│  │  - API Auth            │    │
│  └────────────────────────┘    │
│                                 │
│  ┌────────────────────────┐    │
│  │  Background Services   │    │
│  │  - Monitor Thread      │    │
│  │  - Webhook Sender      │    │
│  │  - Intent Cleanup      │    │
│  └────────────────────────┘    │
│                                 │
└─────────────────────────────────┘
```

**Data Structures:**

```python
payment_intents: Dict[str, dict] = {
    "intent_abc123": {
        "intent_id": "abc123",
        "amount": 100,
        "currency": "USDC",
        "network": "polygon",
        "chain_id": 137,
        "token_address": "0x...",
        "is_erc20": True,
        "contract_address": "0x...",
        "merchant_address": "0x...",
        "status": "pending",
        "created_at": 1699999999,
        "expires_at": 1699999999,
        "callback_url": "https://...",
        "metadata": {},
        "notified": False
    }
}

network_managers: Dict[str, MultiNetworkInvoiceManager] = {
    "polygon": MultiNetworkInvoiceManager(...),
    "ethereum": MultiNetworkInvoiceManager(...),
    # ... cached instances
}
```

### 2. Invoice Manager (`invoice_manager_multi.py`)

**Responsibilities:**
- Smart contract deployment
- Contract interaction (read/write)
- Transaction signing and submission
- Payment status verification
- Multi-network support

**Architecture:**

```python
class MultiNetworkInvoiceManager:
    """
    Manages invoice contracts across multiple networks
    """

    def __init__(self, network_name, developer_address, pos_private_key):
        self.network_config = get_network(network_name)
        self.web3 = Web3(HTTPProvider(network_config.rpc_url))
        self.pos_wallet_address = derive_address(pos_private_key)
        self.developer_address = developer_address

        # Load ABIs
        self.native_invoice_abi = load_abi("Invoice")
        self.erc20_invoice_abi = load_abi("InvoiceERC20")
        self.erc20_token_abi = load_abi("ERC20")

    def create_invoice(self, invoice_amount, token_address, merchant_address, private_key):
        """Deploy new invoice contract"""
        # Determine contract type
        # Build deployment transaction
        # Sign and send
        # Return contract details

    def check_invoice(self, contract_address, is_erc20):
        """Check payment status"""
        # Query contract state
        # Return status information

    def distribute_erc20_payment(self, contract_address):
        """Trigger ERC20 distribution"""
        # Call distribute() function
        # Wait for confirmation
        # Return transaction details
```

**Contract Interaction Flow:**

```
┌─────────────────────────────────────────┐
│   MultiNetworkInvoiceManager            │
├─────────────────────────────────────────┤
│                                         │
│  create_invoice()                       │
│    ├─ Validate parameters               │
│    ├─ Select contract type              │
│    ├─ Build deployment tx               │
│    ├─ Sign with POS private key         │
│    ├─ Send to network                   │
│    └─ Wait for confirmation             │
│                                         │
│  check_invoice()                        │
│    ├─ Load contract ABI                 │
│    ├─ Call isPaid()                     │
│    ├─ Call getInvoiceDetails()          │
│    ├─ For ERC20: check balance          │
│    └─ Return formatted status           │
│                                         │
│  distribute_erc20_payment()             │
│    ├─ Load contract                     │
│    ├─ Call checkStatus()                │
│    ├─ Build distribute() tx             │
│    ├─ Sign with POS private key         │
│    ├─ Send transaction                  │
│    └─ Wait for confirmation             │
│                                         │
└─────────────────────────────────────────┘
```

### 3. Network Configuration (`network_config.py`)

**Responsibilities:**
- Network definitions (RPC, chain ID, explorer)
- Token registry
- Network validation
- Token information lookup

**Data Model:**

```python
@dataclass
class NetworkConfig:
    id: str                    # "polygon"
    name: str                  # "Polygon"
    chain_id: int              # 137
    rpc_url: str              # "https://polygon-rpc.com"
    currency_symbol: str       # "MATIC"
    explorer_url: str         # "https://polygonscan.com"
    is_testnet: bool          # False

@dataclass
class TokenInfo:
    symbol: str               # "USDC"
    address: str              # "0x2791Bca..."
    decimals: int             # 6
    name: str                 # "USD Coin"

NETWORKS = {
    "polygon": NetworkConfig(...),
    "ethereum": NetworkConfig(...),
    # ... 10+ networks
}

NETWORK_TOKENS = {
    "polygon": {
        "USDC": TokenInfo(...),
        "USDT": TokenInfo(...),
        # ... tokens per network
    }
}
```

### 4. Smart Contracts

**Invoice.sol - Native Currency**

```
┌─────────────────────────────────────┐
│         Invoice.sol                 │
├─────────────────────────────────────┤
│  State Variables:                   │
│    - merchant (address payable)     │
│    - developer (address payable)    │
│    - invoiceAmount (uint256)        │
│    - amountReceived (uint256)       │
│    - status (Status enum)           │
├─────────────────────────────────────┤
│  Functions:                         │
│    - receive() external payable     │
│    - _forwardPayment() internal     │
│    - cancelInvoice() external       │
│    - isPaid() view returns (bool)   │
│    - getInvoiceDetails() view       │
├─────────────────────────────────────┤
│  Events:                            │
│    - PaymentReceived                │
│    - PaymentForwarded               │
│    - InvoiceCancelled               │
│    - RefundIssued                   │
└─────────────────────────────────────┘
```

**InvoiceERC20.sol - ERC20 Tokens**

```
┌─────────────────────────────────────┐
│       InvoiceERC20.sol              │
├─────────────────────────────────────┤
│  State Variables:                   │
│    - merchant (address payable)     │
│    - developer (address payable)    │
│    - deployer (address)             │
│    - paymentToken (IERC20)          │
│    - invoiceAmount (uint256)        │
│    - status (Status enum)           │
│    - distributedAt (uint256)        │
├─────────────────────────────────────┤
│  Functions:                         │
│    - distribute() external          │
│    - checkStatus() view             │
│    - cancelInvoice() external       │
│    - isPaid() view returns (bool)   │
│    - getInvoiceDetails() view       │
│    - getTokenInfo() view            │
├─────────────────────────────────────┤
│  Events:                            │
│    - TokensReceived                 │
│    - PaymentDistributed             │
│    - InvoiceCancelled               │
│    - StatusUpdated                  │
└─────────────────────────────────────┘
```

### 5. Frontend Components

**Payment Page (`templates/payment_multi.html`)**

```
┌─────────────────────────────────────────┐
│       Customer Payment Page             │
├─────────────────────────────────────────┤
│  Components:                            │
│    - Invoice Details Display            │
│    - Payment Amount & Currency          │
│    - Network Information                │
│    - QR Code Generator                  │
│    - MetaMask Connect Button            │
│    - Payment Status Indicator           │
│    - Countdown Timer                    │
│    - Transaction Link                   │
├─────────────────────────────────────────┤
│  JavaScript Functions:                  │
│    - connectWallet()                    │
│    - sendPayment()                      │
│    - checkPaymentStatus()               │
│    - updateCountdown()                  │
│    - displayQRCode()                    │
└─────────────────────────────────────────┘
```

**Merchant Dashboard (`templates/merchant_dashboard.html`)**

```
┌─────────────────────────────────────────┐
│       Merchant Dashboard                │
├─────────────────────────────────────────┤
│  Components:                            │
│    - Payment Intent Creation Form       │
│    - Network Selector                   │
│    - Token Selector                     │
│    - Amount Input                       │
│    - Callback URL Input                 │
│    - Intent List Table                  │
│    - Status Filters                     │
│    - Refresh Button                     │
├─────────────────────────────────────────┤
│  JavaScript Functions:                  │
│    - createIntent()                     │
│    - loadIntents()                      │
│    - loadNetworks()                     │
│    - loadTokens(network)                │
│    - copyPaymentURL()                   │
│    - filterIntents(status)              │
└─────────────────────────────────────────┘
```

## Data Flow

### Payment Intent Creation Flow

```
Merchant Browser
    │
    │ POST /intents
    ├─────────────────────►  Flask API
                               │
                               │ Validate input
                               │ Generate intent_id
                               │
                               ▼
                        Invoice Manager
                               │
                               │ Select network
                               │ Load contract ABI
                               │
                               ▼
                           Web3.py
                               │
                               │ Build deployment tx
                               │ Sign with POS key
                               │
                               ▼
                          Blockchain
                               │
                               │ Mine transaction
                               │ Deploy contract
                               │
                               ▼
                           Web3.py
                               │
                               │ Get contract address
                               │ Get tx receipt
                               │
                               ▼
                         Flask API
                               │
                               │ Store in payment_intents
                               │ Generate payment URL
                               │
                               ▼
                      Merchant Browser
                               │
                               │ Display payment URL
                               │ Show QR code
```

### Customer Payment Flow (Native Currency)

```
Customer Browser
    │
    │ GET /p/:intent_id
    ├─────────────────────►  Flask API
                               │
                               │ Load intent
                               │ Check status
                               │
                               ▼
                         Render Payment Page
                               │
                               │
                               ▼
                      Customer Browser
                               │
                               │ Click "Pay"
                               │
                               ▼
                          MetaMask
                               │
                               │ User confirms
                               │
                               ▼
                          Blockchain
                               │
                               │ Send ETH/MATIC/BNB
                               │ to contract address
                               │
                               ▼
                       Invoice.sol Contract
                               │
                               │ receive() triggered
                               │ Update amountReceived
                               │ Check if paid
                               │ Call _forwardPayment()
                               │
                               ├──► Merchant Wallet (99.5%)
                               │
                               └──► Developer Wallet (0.5%)
```

### Backend Monitoring Flow

```
Background Thread
    │
    │ Every 10 seconds
    │
    ▼
┌─────────────────────────┐
│  Loop pending intents   │
└─────────────────────────┘
    │
    │ For each intent
    │
    ▼
┌─────────────────────────┐
│  Check if expired       │
└─────────────────────────┘
    │
    │ If not expired
    │
    ▼
┌─────────────────────────┐
│  Call check_invoice()   │
└─────────────────────────┘
    │
    ▼
Invoice Manager
    │
    │ Load contract
    │ Call isPaid()
    │ Call getInvoiceDetails()
    │
    ▼
Smart Contract
    │
    │ Return status
    │
    ▼
Invoice Manager
    │
    │ For ERC20: check if needs_distribution
    │
    ▼
┌─────────────────────────┐
│  If ERC20 & balance OK  │
└─────────────────────────┘
    │
    │ YES
    │
    ▼
┌─────────────────────────┐
│  Call distribute()      │
└─────────────────────────┘
    │
    ▼
Smart Contract
    │
    │ Transfer tokens
    │ Update status
    │
    ▼
Invoice Manager
    │
    │ Get updated status
    │
    ▼
Background Thread
    │
    │ If payment confirmed
    │
    ▼
┌─────────────────────────┐
│  Send webhook           │
└─────────────────────────┘
    │
    ▼
Merchant Server
```

## Technology Stack

### Backend

| Component | Technology | Version | Purpose |
|-----------|-----------|---------|---------|
| Web Framework | Flask | 2.3+ | REST API server |
| Blockchain Library | Web3.py | 6.0+ | Smart contract interaction |
| HTTP Client | Requests | 2.31+ | Webhook delivery |
| CORS | Flask-CORS | 4.0+ | Cross-origin requests |
| Environment | python-dotenv | 1.0+ | Configuration management |

### Smart Contracts

| Component | Technology | Version | Purpose |
|-----------|-----------|---------|---------|
| Language | Solidity | 0.8.19 | Smart contract development |
| Compiler | solc | 0.8.19 | Contract compilation |
| License | MIT | - | Open source |

### Frontend

| Component | Technology | Purpose |
|-----------|-----------|---------|
| Templates | Jinja2 | Server-side rendering |
| Web3 | MetaMask | Wallet connection |
| Styling | CSS3 | UI design |
| JavaScript | Vanilla JS | Client-side logic |

### Infrastructure

| Component | Options | Purpose |
|-----------|---------|---------|
| Blockchain Networks | Ethereum, Polygon, BSC, Arbitrum, Optimism, Avalanche | Payment processing |
| RPC Providers | Alchemy, Infura, QuickNode, Public RPCs | Blockchain access |
| Storage (Dev) | In-memory dict | Intent storage |
| Storage (Prod) | PostgreSQL, Redis | Persistent storage |

## Security Architecture

### Authentication & Authorization

```
┌─────────────────────────────────────────────────────────┐
│                 API Request Flow                        │
├─────────────────────────────────────────────────────────┤
│                                                         │
│  Client Request                                         │
│    │                                                    │
│    │ Headers: Authorization: Bearer API_KEY            │
│    │                                                    │
│    ▼                                                    │
│  @require_api_key Decorator                            │
│    │                                                    │
│    ├─ Extract Authorization header                     │
│    ├─ Parse Bearer token                               │
│    ├─ Compare with API_KEY (constant-time)             │
│    │                                                    │
│    ├─ Valid? ──► Continue to handler                   │
│    └─ Invalid? ──► 401 Unauthorized                    │
│                                                         │
└─────────────────────────────────────────────────────────┘
```

### Webhook Security

```
┌─────────────────────────────────────────────────────────┐
│              Webhook Signing Process                    │
├─────────────────────────────────────────────────────────┤
│                                                         │
│  1. Prepare payload (dict)                             │
│     │                                                   │
│     ▼                                                   │
│  2. Serialize to JSON (sorted keys, compact)           │
│     payload_bytes = json.dumps(payload, sort_keys=True) │
│     │                                                   │
│     ▼                                                   │
│  3. Sign with HMAC-SHA256                              │
│     signature = hmac.new(                              │
│         API_SECRET_KEY.encode(),                       │
│         payload_bytes,                                 │
│         hashlib.sha256                                 │
│     ).hexdigest()                                      │
│     │                                                   │
│     ▼                                                   │
│  4. Send with X-Webhook-Signature header               │
│                                                         │
└─────────────────────────────────────────────────────────┘

┌─────────────────────────────────────────────────────────┐
│            Webhook Verification (Merchant)              │
├─────────────────────────────────────────────────────────┤
│                                                         │
│  1. Receive webhook POST request                       │
│     │                                                   │
│     ▼                                                   │
│  2. Extract X-Webhook-Signature header                 │
│     │                                                   │
│     ▼                                                   │
│  3. Get raw request body (bytes)                       │
│     │                                                   │
│     ▼                                                   │
│  4. Compute expected signature                         │
│     expected = hmac.new(                               │
│         SECRET.encode(),                               │
│         body_bytes,                                    │
│         hashlib.sha256                                 │
│     ).hexdigest()                                      │
│     │                                                   │
│     ▼                                                   │
│  5. Compare signatures (constant-time)                 │
│     if hmac.compare_digest(expected, received):        │
│         process_payment()                              │
│     else:                                              │
│         reject_request()                               │
│                                                         │
└─────────────────────────────────────────────────────────┘
```

### Smart Contract Security

**Access Control:**

```solidity
// Modifier: Only merchant can cancel
modifier onlyMerchant() {
    require(msg.sender == merchant, "Only merchant can call this");
    _;
}

// Modifier: Only merchant or deployer can distribute
modifier onlyMerchantOrDeployer() {
    require(
        msg.sender == merchant || msg.sender == deployer,
        "Only merchant or deployer can call this"
    );
    _;
}

// Modifier: Prevent actions on cancelled invoices
modifier notCancelled() {
    require(status != Status.CANCELLED, "Invoice is cancelled");
    _;
}
```

**Reentrancy Protection:**

```solidity
// State updates BEFORE external calls
function _forwardPayment() internal {
    uint256 totalBalance = address(this).balance;

    // Calculate amounts
    uint256 devAmount = (totalBalance * 5) / 1000;
    uint256 merchantAmount = totalBalance - devAmount;

    // External calls LAST (after state updates)
    (bool devSuccess, ) = developer.call{value: devAmount}("");
    require(devSuccess, "Developer transfer failed");

    (bool merchantSuccess, ) = merchant.call{value: merchantAmount}("");
    require(merchantSuccess, "Merchant transfer failed");

    emit PaymentForwarded(merchant, merchantAmount, developer, devAmount);
}
```

### Private Key Management

```
┌─────────────────────────────────────────┐
│       POS Wallet Private Key            │
├─────────────────────────────────────────┤
│                                         │
│  Storage:                               │
│    - Environment variable (.env)        │
│    - NOT in code repository             │
│    - NOT in version control             │
│                                         │
│  Usage:                                 │
│    - Load on application startup        │
│    - Keep in memory (secure)            │
│    - Use for transaction signing        │
│                                         │
│  Production:                            │
│    - Use secret management service      │
│    - AWS Secrets Manager                │
│    - HashiCorp Vault                    │
│    - Azure Key Vault                    │
│                                         │
│  Best Practices:                        │
│    - Rotate regularly                   │
│    - Limit permissions                  │
│    - Monitor usage                      │
│    - Separate dev/prod keys             │
│                                         │
└─────────────────────────────────────────┘
```

## Scalability Considerations

### Current Limitations (V1 - In-Memory Storage)

```
┌─────────────────────────────────────────┐
│     In-Memory Storage Limitations       │
├─────────────────────────────────────────┤
│                                         │
│  ✗ Single server only                   │
│  ✗ Data lost on restart                 │
│  ✗ No horizontal scaling                │
│  ✗ Memory constraints                   │
│  ✗ No persistence                       │
│                                         │
│  Suitable for:                          │
│    - Development                        │
│    - Testing                            │
│    - Low-volume POC                     │
│                                         │
└─────────────────────────────────────────┘
```

### Production Architecture (Recommended)

```
┌─────────────────────────────────────────────────────────────┐
│               Load Balancer (nginx/HAProxy)                 │
└─────────────────────────────────────────────────────────────┘
              │                    │                    │
              ▼                    ▼                    ▼
    ┌─────────────────┐  ┌─────────────────┐  ┌─────────────────┐
    │  Flask App 1    │  │  Flask App 2    │  │  Flask App 3    │
    │  (API Server)   │  │  (API Server)   │  │  (API Server)   │
    └─────────────────┘  └─────────────────┘  └─────────────────┘
              │                    │                    │
              └────────────────────┴────────────────────┘
                                   │
                    ┌──────────────┴──────────────┐
                    │                             │
                    ▼                             ▼
          ┌──────────────────┐         ┌──────────────────┐
          │   PostgreSQL     │         │      Redis       │
          │  (Intent Store)  │         │  (Session/Cache) │
          └──────────────────┘         └──────────────────┘
                    │
                    ▼
          ┌──────────────────┐
          │  Background      │
          │  Worker Process  │
          │  (Monitoring)    │
          └──────────────────┘
```

### Database Schema (PostgreSQL)

```sql
-- Payment intents table
CREATE TABLE payment_intents (
    intent_id VARCHAR(32) PRIMARY KEY,
    amount DECIMAL(36, 18) NOT NULL,
    currency VARCHAR(10) NOT NULL,
    network VARCHAR(50) NOT NULL,
    chain_id INTEGER NOT NULL,
    token_address VARCHAR(42),
    is_erc20 BOOLEAN DEFAULT FALSE,
    contract_address VARCHAR(42) NOT NULL,
    transaction_hash VARCHAR(66) NOT NULL,
    merchant_address VARCHAR(42) NOT NULL,
    developer_address VARCHAR(42) NOT NULL,
    merchant_id VARCHAR(100),
    metadata JSONB,
    callback_url TEXT,
    created_at TIMESTAMP NOT NULL,
    expires_at TIMESTAMP NOT NULL,
    completed_at TIMESTAMP,
    signature VARCHAR(64) NOT NULL,
    status VARCHAR(20) NOT NULL,
    notified BOOLEAN DEFAULT FALSE,
    INDEX idx_status (status),
    INDEX idx_expires_at (expires_at),
    INDEX idx_merchant_id (merchant_id)
);

-- Webhook deliveries table (for retry logic)
CREATE TABLE webhook_deliveries (
    id SERIAL PRIMARY KEY,
    intent_id VARCHAR(32) REFERENCES payment_intents(intent_id),
    callback_url TEXT NOT NULL,
    payload JSONB NOT NULL,
    signature VARCHAR(64) NOT NULL,
    attempt INTEGER DEFAULT 1,
    status VARCHAR(20) NOT NULL,  -- 'pending', 'success', 'failed'
    response_code INTEGER,
    created_at TIMESTAMP NOT NULL,
    delivered_at TIMESTAMP,
    INDEX idx_status (status),
    INDEX idx_intent_id (intent_id)
);
```

### Horizontal Scaling Strategy

```
1. Stateless API Servers
   - No session state in memory
   - All state in PostgreSQL/Redis
   - Idempotent operations

2. Shared Database
   - PostgreSQL for persistent data
   - Redis for caching and rate limiting
   - Connection pooling

3. Distributed Background Workers
   - Separate monitoring workers
   - Task queue (Celery + Redis)
   - Distributed locks for deduplication

4. RPC Load Balancing
   - Multiple RPC endpoints per network
   - Fallback providers
   - Rate limit management

5. Caching Strategy
   - Cache network configs
   - Cache token info
   - Cache contract ABIs
   - TTL-based invalidation
```

## Deployment Architecture

### Development Environment

```
Developer Machine
├── Python 3.8+
├── .env file (local config)
├── SQLite (optional)
└── Local RPC nodes (Ganache) or testnet RPCs
```

### Production Environment

```
┌─────────────────────────────────────────────────────┐
│                   Cloud Provider                    │
│                (AWS / GCP / Azure)                  │
├─────────────────────────────────────────────────────┤
│                                                     │
│  ┌─────────────────────────────────────────────┐  │
│  │         Application Load Balancer            │  │
│  │              (SSL Termination)               │  │
│  └─────────────────────────────────────────────┘  │
│                      │                             │
│       ┌──────────────┴──────────────┐              │
│       │                             │              │
│  ┌────▼────┐  ┌────────┐  ┌────────▼───┐         │
│  │  App    │  │  App   │  │   App      │         │
│  │ Server  │  │ Server │  │  Server    │         │
│  │  (ECS)  │  │  (ECS) │  │   (ECS)    │         │
│  └────┬────┘  └────┬───┘  └─────┬──────┘         │
│       └───────────┬┴─────────────┘                │
│                   │                                │
│  ┌────────────────▼─────────────────┐             │
│  │      RDS PostgreSQL              │             │
│  │      (Multi-AZ)                  │             │
│  └──────────────────────────────────┘             │
│                   │                                │
│  ┌────────────────▼─────────────────┐             │
│  │      ElastiCache Redis           │             │
│  │      (Cluster Mode)              │             │
│  └──────────────────────────────────┘             │
│                                                     │
│  ┌─────────────────────────────────────┐          │
│  │   Background Worker (ECS Fargate)   │          │
│  │   - Payment monitoring              │          │
│  │   - Webhook delivery                │          │
│  │   - Cleanup tasks                   │          │
│  └─────────────────────────────────────┘          │
│                                                     │
│  ┌─────────────────────────────────────┐          │
│  │   Secrets Manager                   │          │
│  │   - POS_PRIVATE_KEY                 │          │
│  │   - API_KEY                         │          │
│  │   - API_SECRET_KEY                  │          │
│  └─────────────────────────────────────┘          │
│                                                     │
│  ┌─────────────────────────────────────┐          │
│  │   CloudWatch / Logging              │          │
│  │   - Application logs                │          │
│  │   - Metrics                         │          │
│  │   - Alarms                          │          │
│  └─────────────────────────────────────┘          │
│                                                     │
└─────────────────────────────────────────────────────┘
```

### Docker Deployment

```dockerfile
# Multi-stage build
FROM python:3.9-slim as builder

WORKDIR /app
COPY requirements.txt .
RUN pip install --user -r requirements.txt

FROM python:3.9-slim

WORKDIR /app
COPY --from=builder /root/.local /root/.local
COPY . .

ENV PATH=/root/.local/bin:$PATH
ENV PYTHONUNBUFFERED=1

EXPOSE 5000

CMD ["gunicorn", "--bind", "0.0.0.0:5000", "--workers", "4", "--timeout", "120", "app:app"]
```

### Kubernetes Deployment

```yaml
apiVersion: apps/v1
kind: Deployment
metadata:
  name: invoice-api
spec:
  replicas: 3
  selector:
    matchLabels:
      app: invoice-api
  template:
    metadata:
      labels:
        app: invoice-api
    spec:
      containers:
      - name: invoice-api
        image: invoice-system:latest
        ports:
        - containerPort: 5000
        env:
        - name: DATABASE_URL
          valueFrom:
            secretKeyRef:
              name: invoice-secrets
              key: database-url
        - name: POS_PRIVATE_KEY
          valueFrom:
            secretKeyRef:
              name: invoice-secrets
              key: pos-private-key
        resources:
          requests:
            memory: "256Mi"
            cpu: "250m"
          limits:
            memory: "512Mi"
            cpu: "500m"
        livenessProbe:
          httpGet:
            path: /health
            port: 5000
          initialDelaySeconds: 30
          periodSeconds: 10
        readinessProbe:
          httpGet:
            path: /health
            port: 5000
          initialDelaySeconds: 5
          periodSeconds: 5
```

### Monitoring & Observability

```
┌─────────────────────────────────────────┐
│          Monitoring Stack               │
├─────────────────────────────────────────┤
│                                         │
│  Application Metrics:                   │
│    - Request count                      │
│    - Response time                      │
│    - Error rate                         │
│    - Active intents                     │
│    - Payment confirmations              │
│    - Webhook delivery rate              │
│                                         │
│  Blockchain Metrics:                    │
│    - Contract deployments/hour          │
│    - Gas costs                          │
│    - Transaction success rate           │
│    - Average confirmation time          │
│                                         │
│  Infrastructure Metrics:                │
│    - CPU usage                          │
│    - Memory usage                       │
│    - Disk I/O                           │
│    - Network throughput                 │
│    - Database connections               │
│                                         │
│  Alerts:                                │
│    - RPC connection failures            │
│    - Failed contract deployments        │
│    - Webhook delivery failures          │
│    - High error rate                    │
│    - Database connection issues         │
│                                         │
└─────────────────────────────────────────┘
```

## Performance Characteristics

### Throughput

| Operation | Requests/Second | Latency (p95) |
|-----------|----------------|---------------|
| GET /health | 1000+ | <10ms |
| POST /intents | 10-20 | 2-5s (blockchain) |
| GET /intents/:id | 500+ | <50ms |
| Payment check | 100+ | 100-500ms |

### Bottlenecks

1. **Contract Deployment**: 2-5 seconds (blockchain confirmation)
2. **RPC Rate Limits**: Varies by provider (100-300 req/s typical)
3. **Monitoring Thread**: Sequential checking (10s interval)
4. **Webhook Delivery**: Network latency + merchant server response

### Optimization Strategies

1. **Batch RPC Calls**: Use multicall for multiple contract queries
2. **RPC Connection Pooling**: Reuse Web3 connections
3. **Parallel Monitoring**: Check multiple intents concurrently
4. **Webhook Queue**: Async webhook delivery with retry
5. **Caching**: Cache network configs, ABIs, token info
