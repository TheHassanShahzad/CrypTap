# System Diagrams

This document contains visual diagrams for the invoice payment system. All diagrams use Mermaid syntax and can be rendered in GitHub, GitLab, or any Mermaid-compatible viewer.

## Table of Contents

- [System Overview Diagram](#system-overview-diagram)
- [Native Currency Payment Flow](#native-currency-payment-flow)
- [ERC20 Token Payment Flow](#erc20-token-payment-flow)
- [Component Architecture](#component-architecture)
- [State Diagrams](#state-diagrams)
- [Deployment Architecture](#deployment-architecture)

## System Overview Diagram

### High-Level System Architecture

```mermaid
graph TB
    subgraph "Client Layer"
        M[Merchant Dashboard]
        C[Customer Payment Page]
    end

    subgraph "Application Layer"
        API[Flask API Server]
        BG[Background Monitor]
        WH[Webhook Sender]
    end

    subgraph "Business Logic"
        IM[Invoice Manager]
        NC[Network Config]
    end

    subgraph "Blockchain Layer"
        W3[Web3.py]
        RPC1[Ethereum RPC]
        RPC2[Polygon RPC]
        RPC3[BSC RPC]
        RPC4[Other Networks]
    end

    subgraph "Smart Contracts"
        SC1[Invoice.sol]
        SC2[InvoiceERC20.sol]
        ERC20[ERC20 Tokens]
    end

    subgraph "External Systems"
        MW[Merchant Wallet]
        DW[Developer Wallet]
        MS[Merchant Server]
    end

    M -->|Create Intent| API
    C -->|Check Status| API
    API --> IM
    API --> BG
    BG --> WH
    IM --> NC
    IM --> W3
    W3 --> RPC1
    W3 --> RPC2
    W3 --> RPC3
    W3 --> RPC4
    RPC1 --> SC1
    RPC2 --> SC1
    RPC1 --> SC2
    RPC2 --> SC2
    SC2 --> ERC20
    SC1 -.->|99.5%| MW
    SC1 -.->|0.5%| DW
    SC2 -.->|99.5%| MW
    SC2 -.->|0.5%| DW
    WH -->|Notify| MS

    style M fill:#e1f5ff
    style C fill:#e1f5ff
    style API fill:#fff4e1
    style SC1 fill:#e8f5e9
    style SC2 fill:#e8f5e9
    style MW fill:#f3e5f5
    style DW fill:#f3e5f5
```

## Native Currency Payment Flow

### Complete Payment Lifecycle

```mermaid
sequenceDiagram
    participant M as Merchant
    participant API as Flask API
    participant IM as Invoice Manager
    participant BC as Blockchain
    participant C as Customer
    participant SC as Invoice.sol
    participant MW as Merchant Wallet
    participant DW as Developer Wallet
    participant BG as Background Monitor
    participant MS as Merchant Server

    Note over M,API: Phase 1: Intent Creation
    M->>API: POST /intents {amount: 10 MATIC}
    API->>API: Generate intent_id
    API->>IM: create_invoice()
    IM->>BC: Deploy Invoice.sol
    BC-->>IM: Contract address
    IM-->>API: Deployment success
    API->>API: Store intent
    API-->>M: Payment URL

    Note over C,SC: Phase 2: Customer Payment
    C->>API: GET /p/:intent_id
    API-->>C: Payment page
    C->>SC: Send 10 MATIC
    Note over SC: receive() triggered
    SC->>SC: amountReceived += 10
    SC->>SC: Check if paid
    SC->>SC: Calculate splits
    SC->>MW: Transfer 9.95 MATIC (99.5%)
    SC->>DW: Transfer 0.05 MATIC (0.5%)
    SC->>SC: Emit PaymentForwarded

    Note over BG,MS: Phase 3: Monitoring & Notification
    BG->>IM: Check payment status
    IM->>SC: isPaid()
    SC-->>IM: true
    IM-->>BG: Payment confirmed
    BG->>BG: Generate webhook
    BG->>BG: Sign with HMAC
    BG->>MS: POST /webhook
    MS-->>BG: 200 OK
    BG->>API: Mark as notified
```

### Native Invoice State Machine

```mermaid
stateDiagram-v2
    [*] --> PENDING: Contract Deployed

    PENDING --> UNDERPAID: Partial Payment
    PENDING --> PAID: Exact Payment
    PENDING --> OVERPAID: Excess Payment
    PENDING --> CANCELLED: Merchant Cancels

    UNDERPAID --> PAID: Additional Payment
    UNDERPAID --> OVERPAID: Excess Additional Payment
    UNDERPAID --> CANCELLED: Merchant Cancels

    PAID --> [*]: Funds Distributed
    OVERPAID --> [*]: Funds Distributed
    CANCELLED --> [*]: Refunded

    note right of PENDING
        Waiting for payment
        Contract balance = 0
    end note

    note right of UNDERPAID
        Partial payment received
        Contract holds funds
        Awaiting more
    end note

    note right of PAID
        Exact amount received
        Auto-distributed
        99.5% to merchant
        0.5% to developer
    end note

    note right of OVERPAID
        Excess amount received
        All distributed
        Merchant gets excess
    end note
```

## ERC20 Token Payment Flow

### Complete ERC20 Payment Lifecycle

```mermaid
sequenceDiagram
    participant M as Merchant
    participant API as Flask API
    participant IM as Invoice Manager
    participant BC as Blockchain
    participant C as Customer
    participant SC as InvoiceERC20.sol
    participant TK as USDC Token Contract
    participant MW as Merchant Wallet
    participant DW as Developer Wallet
    participant BG as Background Monitor
    participant MS as Merchant Server

    Note over M,API: Phase 1: Intent Creation
    M->>API: POST /intents {amount: 100, token: USDC}
    API->>API: Validate token
    API->>API: Generate intent_id
    API->>IM: create_invoice()
    IM->>BC: Deploy InvoiceERC20.sol
    BC-->>IM: Contract address
    IM-->>API: Deployment success
    API->>API: Store intent (is_erc20: true)
    API-->>M: Payment URL

    Note over C,TK: Phase 2: Customer Payment
    C->>API: GET /p/:intent_id
    API-->>C: Payment page
    C->>TK: transfer(contract, 100 USDC)
    TK->>TK: Update balances
    TK->>SC: 100 USDC transferred
    TK->>TK: Emit Transfer event
    TK-->>C: Transaction confirmed

    Note over BG,MS: Phase 3: Monitoring & Distribution
    loop Every 10 seconds
        BG->>IM: Check ERC20 invoice
        IM->>SC: checkStatus()
        SC->>TK: balanceOf(this)
        TK-->>SC: 100 USDC
        SC-->>IM: {balance: 100, invoice: 100}
        IM-->>BG: Needs distribution
    end

    BG->>IM: distribute_erc20_payment()
    IM->>BC: Call distribute()
    BC->>SC: Execute distribute()
    SC->>SC: Calculate splits
    SC->>TK: transfer(developer, 0.5 USDC)
    TK->>DW: 0.5 USDC
    SC->>TK: transfer(merchant, 99.5 USDC)
    TK->>MW: 99.5 USDC
    SC->>SC: status = DISTRIBUTED
    SC->>SC: Emit PaymentDistributed
    SC-->>IM: Success
    IM-->>BG: Distribution complete

    BG->>BG: Generate webhook
    BG->>BG: Sign with HMAC
    BG->>MS: POST /webhook
    MS-->>BG: 200 OK
    BG->>API: Mark as notified
```

### ERC20 Invoice State Machine

```mermaid
stateDiagram-v2
    [*] --> PENDING: Contract Deployed

    PENDING --> UNDERPAID: Partial Tokens Sent
    PENDING --> PAID: Exact Tokens + distribute()
    PENDING --> OVERPAID: Excess Tokens + distribute()
    PENDING --> CANCELLED: Merchant Cancels

    UNDERPAID --> PAID: More Tokens + distribute()
    UNDERPAID --> OVERPAID: Excess Tokens + distribute()
    UNDERPAID --> CANCELLED: Merchant Cancels

    PAID --> DISTRIBUTED: Distribution Complete
    OVERPAID --> DISTRIBUTED: Distribution Complete

    DISTRIBUTED --> [*]: Finalized
    CANCELLED --> [*]: Refunded

    note right of PENDING
        Waiting for tokens
        Contract balance = 0
        Status checked every 10s
    end note

    note right of UNDERPAID
        Partial tokens received
        Backend monitors
        Awaiting full amount
    end note

    note right of PAID
        Exact tokens received
        Backend calls distribute()
        99.5% to merchant
        0.5% to developer
    end note

    note right of DISTRIBUTED
        Tokens distributed
        Cannot be reversed
        Final state
    end note
```

## Component Architecture

### Flask API Internal Structure

```mermaid
graph TB
    subgraph "Flask Application"
        RT[Route Handlers]
        MW[Middleware]
        BG[Background Thread]

        subgraph "Routes"
            R1[POST /intents]
            R2[GET /p/:id]
            R3[GET /intents/:id]
            R4[GET /networks]
            R5[GET /health]
            R6[GET /merchant]
        end

        subgraph "Services"
            AUTH[API Authentication]
            INTENT[Intent Management]
            MON[Payment Monitoring]
            HOOK[Webhook Sender]
            CLEAN[Cleanup Service]
        end

        subgraph "Storage"
            CACHE[payment_intents Dict]
            MGR[network_managers Dict]
        end
    end

    RT --> R1
    RT --> R2
    RT --> R3
    RT --> R4
    RT --> R5
    RT --> R6

    R1 --> AUTH
    R1 --> INTENT
    R2 --> INTENT
    R3 --> INTENT

    INTENT --> CACHE
    INTENT --> MGR

    BG --> MON
    MON --> CACHE
    MON --> MGR
    MON --> HOOK

    BG --> CLEAN
    CLEAN --> CACHE

    style RT fill:#fff4e1
    style BG fill:#e8f5e9
    style CACHE fill:#f3e5f5
```

### Invoice Manager Architecture

```mermaid
graph TB
    subgraph "MultiNetworkInvoiceManager"
        INIT[__init__]

        subgraph "Contract Operations"
            CREATE[create_invoice]
            CHECK[check_invoice]
            DIST[distribute_erc20_payment]
        end

        subgraph "Internal Components"
            W3[Web3 Instance]
            ABI1[Native Invoice ABI]
            ABI2[ERC20 Invoice ABI]
            ABI3[ERC20 Token ABI]
            POS[POS Wallet]
        end

        subgraph "Network Data"
            NET[Network Config]
            RPC[RPC URL]
            CHAIN[Chain ID]
        end
    end

    INIT --> W3
    INIT --> ABI1
    INIT --> ABI2
    INIT --> ABI3
    INIT --> POS
    INIT --> NET

    CREATE --> W3
    CREATE --> ABI1
    CREATE --> ABI2
    CREATE --> POS

    CHECK --> W3
    CHECK --> ABI1
    CHECK --> ABI2

    DIST --> W3
    DIST --> ABI2
    DIST --> POS

    W3 --> RPC
    NET --> RPC
    NET --> CHAIN

    style CREATE fill:#e1f5ff
    style CHECK fill:#fff4e1
    style DIST fill:#e8f5e9
```

## State Diagrams

### Payment Intent Lifecycle

```mermaid
stateDiagram-v2
    [*] --> Creating: POST /intents

    Creating --> Deploying: Contract deployment started
    Deploying --> Pending: Deployment confirmed
    Deploying --> Failed: Deployment failed

    Pending --> Monitoring: Background thread starts
    Monitoring --> Monitoring: Check every 10s
    Monitoring --> Distributing: ERC20 balance OK
    Monitoring --> Completed: Native payment detected
    Monitoring --> Expired: Time limit reached

    Distributing --> Completed: Distribution success
    Distributing --> Failed: Distribution failed

    Completed --> Notified: Webhook sent
    Notified --> [*]: Final state

    Expired --> [*]: Cleanup
    Failed --> [*]: Error logged

    note right of Pending
        Status: pending
        Awaiting payment
        15 min expiry
    end note

    note right of Monitoring
        Background thread
        Polls contract
        ERC20: checks balance
        Native: checks isPaid
    end note

    note right of Distributing
        ERC20 only
        Backend calls distribute()
        Transfers tokens
    end note

    note right of Completed
        Payment confirmed
        Funds distributed
        Ready for webhook
    end note

    note right of Notified
        Webhook delivered
        Merchant notified
        Intent archived
    end note
```

### Background Monitor Flow

```mermaid
flowchart TD
    Start([Monitor Thread Start]) --> Loop{Is Active?}
    Loop -->|Yes| GetPending[Get Pending Intents]
    Loop -->|No| Stop([Thread Stop])

    GetPending --> HasIntents{Any Pending?}
    HasIntents -->|No| Sleep[Sleep 10s]
    HasIntents -->|Yes| NextIntent[Get Next Intent]

    NextIntent --> CheckExpiry{Expired?}
    CheckExpiry -->|Yes| MarkExpired[Mark as Expired]
    CheckExpiry -->|No| CheckType{ERC20 or Native?}

    MarkExpired --> MoreIntents{More Intents?}

    CheckType -->|Native| CheckNative[Query Invoice.sol]
    CheckType -->|ERC20| CheckERC20[Query InvoiceERC20.sol]

    CheckNative --> NativePaid{isPaid?}
    NativePaid -->|Yes| SendWebhook[Generate & Send Webhook]
    NativePaid -->|No| MoreIntents

    CheckERC20 --> CheckBalance[Get Contract Balance]
    CheckBalance --> BalanceOK{Balance >= Invoice?}
    BalanceOK -->|Yes| CallDistribute[Call distribute()]
    BalanceOK -->|No| MoreIntents

    CallDistribute --> DistSuccess{Success?}
    DistSuccess -->|Yes| SendWebhook
    DistSuccess -->|No| LogError[Log Error]

    SendWebhook --> MarkNotified[Mark as Notified]
    MarkNotified --> MoreIntents

    LogError --> MoreIntents

    MoreIntents -->|Yes| NextIntent
    MoreIntents -->|No| Cleanup[Cleanup Expired]
    Cleanup --> Sleep
    Sleep --> Loop

    style Start fill:#e8f5e9
    style Stop fill:#ffebee
    style SendWebhook fill:#e1f5ff
    style CallDistribute fill:#fff4e1
```

## Deployment Architecture

### Production Deployment (AWS)

```mermaid
graph TB
    subgraph "Internet"
        USER[Users]
        MERCH[Merchants]
    end

    subgraph "AWS Cloud"
        subgraph "VPC"
            subgraph "Public Subnet"
                ALB[Application Load Balancer]
            end

            subgraph "Private Subnet 1"
                APP1[ECS Task: API Server 1]
                APP2[ECS Task: API Server 2]
                WORK1[ECS Task: Background Worker]
            end

            subgraph "Private Subnet 2"
                APP3[ECS Task: API Server 3]
                WORK2[ECS Task: Background Worker]
            end

            subgraph "Data Layer"
                RDS[(RDS PostgreSQL<br/>Multi-AZ)]
                REDIS[(ElastiCache Redis<br/>Cluster)]
            end

            subgraph "Security"
                SEC[Secrets Manager<br/>- POS_PRIVATE_KEY<br/>- API_KEY<br/>- DB_PASSWORD]
            end
        end

        subgraph "Monitoring"
            CW[CloudWatch<br/>Logs & Metrics]
            ALARM[CloudWatch Alarms]
        end

        subgraph "Storage"
            S3[S3 Bucket<br/>Static Assets]
        end
    end

    subgraph "External Services"
        RPC1[Alchemy RPC]
        RPC2[Infura RPC]
        RPC3[QuickNode RPC]
    end

    USER --> ALB
    MERCH --> ALB
    ALB --> APP1
    ALB --> APP2
    ALB --> APP3

    APP1 --> RDS
    APP2 --> RDS
    APP3 --> RDS
    WORK1 --> RDS
    WORK2 --> RDS

    APP1 --> REDIS
    APP2 --> REDIS
    APP3 --> REDIS

    APP1 --> SEC
    APP2 --> SEC
    APP3 --> SEC
    WORK1 --> SEC
    WORK2 --> SEC

    APP1 --> RPC1
    APP2 --> RPC2
    APP3 --> RPC3
    WORK1 --> RPC1
    WORK2 --> RPC2

    APP1 --> CW
    APP2 --> CW
    APP3 --> CW
    WORK1 --> CW
    WORK2 --> CW

    CW --> ALARM

    style ALB fill:#ff9800
    style RDS fill:#4caf50
    style REDIS fill:#f44336
    style SEC fill:#9c27b0
    style CW fill:#2196f3
```

### Container Architecture

```mermaid
graph TB
    subgraph "Docker Host"
        subgraph "Invoice API Container"
            FLASK[Flask App]
            GUNICORN[Gunicorn Workers]
            MONITOR[Background Monitor Thread]
        end

        subgraph "Volumes"
            LOGS[/var/log/invoice]
        end

        subgraph "Network"
            BRIDGE[Bridge Network]
        end
    end

    subgraph "External"
        DB[(PostgreSQL)]
        CACHE[(Redis)]
        RPC[RPC Endpoints]
    end

    GUNICORN --> FLASK
    FLASK --> MONITOR
    FLASK --> LOGS

    FLASK --> BRIDGE
    BRIDGE --> DB
    BRIDGE --> CACHE
    BRIDGE --> RPC

    style FLASK fill:#fff4e1
    style MONITOR fill:#e8f5e9
    style DB fill:#e1f5ff
```

### Multi-Region Architecture (Advanced)

```mermaid
graph TB
    subgraph "Global"
        R53[Route 53<br/>DNS + Health Checks]
        CF[CloudFront CDN]
    end

    subgraph "US-EAST-1"
        ALB1[ALB]
        APP1A[API Server]
        APP1B[API Server]
        WORK1[Worker]
        RDS1[(Primary DB)]
        REDIS1[(Redis)]
    end

    subgraph "EU-WEST-1"
        ALB2[ALB]
        APP2A[API Server]
        APP2B[API Server]
        WORK2[Worker]
        RDS2[(Replica DB)]
        REDIS2[(Redis)]
    end

    subgraph "AP-SOUTHEAST-1"
        ALB3[ALB]
        APP3A[API Server]
        APP3B[API Server]
        WORK3[Worker]
        RDS3[(Replica DB)]
        REDIS3[(Redis)]
    end

    R53 --> CF
    CF --> ALB1
    CF --> ALB2
    CF --> ALB3

    ALB1 --> APP1A
    ALB1 --> APP1B
    ALB2 --> APP2A
    ALB2 --> APP2B
    ALB3 --> APP3A
    ALB3 --> APP3B

    APP1A --> RDS1
    APP1B --> RDS1
    WORK1 --> RDS1

    APP2A --> RDS2
    APP2B --> RDS2
    WORK2 --> RDS2

    APP3A --> RDS3
    APP3B --> RDS3
    WORK3 --> RDS3

    RDS1 -.->|Replication| RDS2
    RDS1 -.->|Replication| RDS3

    style R53 fill:#ff9800
    style RDS1 fill:#4caf50
    style RDS2 fill:#81c784
    style RDS3 fill:#81c784
```

## Network & Data Flow

### Request Flow for Payment Intent Creation

```mermaid
flowchart LR
    subgraph "Client"
        M[Merchant]
    end

    subgraph "API Layer"
        LB[Load Balancer]
        AUTH{Auth Check}
        HANDLER[Intent Handler]
    end

    subgraph "Business Logic"
        VALIDATE{Validate Input}
        GENID[Generate Intent ID]
        MANAGER[Invoice Manager]
    end

    subgraph "Blockchain"
        BUILD[Build TX]
        SIGN[Sign TX]
        SEND[Send TX]
        CONFIRM[Wait Confirmation]
    end

    subgraph "Storage"
        STORE[Store Intent]
    end

    M -->|POST /intents<br/>+ API Key| LB
    LB --> AUTH
    AUTH -->|Valid| HANDLER
    AUTH -->|Invalid| M
    HANDLER --> VALIDATE
    VALIDATE -->|Invalid| M
    VALIDATE -->|Valid| GENID
    GENID --> MANAGER
    MANAGER --> BUILD
    BUILD --> SIGN
    SIGN --> SEND
    SEND --> CONFIRM
    CONFIRM --> STORE
    STORE -->|Payment URL| M

    style AUTH fill:#ff9800
    style VALIDATE fill:#ff9800
    style SIGN fill:#4caf50
    style CONFIRM fill:#2196f3
```

### Webhook Delivery Flow

```mermaid
sequenceDiagram
    participant BG as Background Monitor
    participant INTENT as Intent Store
    participant SIGN as HMAC Signer
    participant Q as Webhook Queue
    participant HTTP as HTTP Client
    participant MS as Merchant Server
    participant LOG as Audit Log

    BG->>INTENT: Get completed intent
    INTENT-->>BG: Intent data

    BG->>BG: Check if already notified
    BG->>SIGN: Generate payload
    SIGN->>SIGN: Serialize JSON
    SIGN->>SIGN: Calculate HMAC-SHA256
    SIGN-->>BG: Signed payload

    BG->>Q: Enqueue webhook
    Q->>HTTP: Send POST request

    HTTP->>MS: POST /webhook<br/>X-Webhook-Signature

    alt Success (200 OK)
        MS-->>HTTP: 200 OK
        HTTP-->>Q: Success
        Q->>INTENT: Mark as notified
        Q->>LOG: Log success
    else Failure (4xx/5xx)
        MS-->>HTTP: Error
        HTTP-->>Q: Failure
        Q->>Q: Schedule retry
        Q->>LOG: Log failure
    else Timeout
        HTTP-->>Q: Timeout
        Q->>Q: Schedule retry
        Q->>LOG: Log timeout
    end
```

## Summary

These diagrams provide comprehensive visual documentation of the invoice payment system:

1. **System Overview**: High-level architecture and component relationships
2. **Payment Flows**: Detailed sequence diagrams for both native and ERC20 payments
3. **State Machines**: Invoice lifecycle and status transitions
4. **Component Architecture**: Internal structure of key components
5. **Deployment**: Production deployment patterns and scaling strategies

All diagrams are in Mermaid format and can be:
- Rendered automatically on GitHub/GitLab
- Exported as PNG/SVG using Mermaid CLI
- Embedded in documentation sites
- Used for presentations and design discussions

For more details on specific components, refer to:
- [ARCHITECTURE.md](./ARCHITECTURE.md) - Detailed architecture documentation
- [NATIVE_INVOICE_WORKFLOW.md](./NATIVE_INVOICE_WORKFLOW.md) - Native currency payment flow
- [ERC20_INVOICE_WORKFLOW.md](./ERC20_INVOICE_WORKFLOW.md) - ERC20 token payment flow
