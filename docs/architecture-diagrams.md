# ClearCompliance Architecture Diagrams

## 1. System Overview

```mermaid
graph TB
    subgraph Frontend["Frontend (React + Vite)"]
        App[App.tsx Router]
        Auth[AuthContext]
        Period[PeriodContext]
        ApiClient[ApiClient]
    end

    subgraph Gateway["API Gateway (Fastify)"]
        MW[Middleware Chain]
        Routes[19 Route Files]
        Services[40+ Services]
    end

    subgraph Database["PostgreSQL"]
        Prisma[Prisma ORM]
        Models[25+ Models]
    end

    subgraph External["External Systems"]
        Banks[Bank APIs]
        Accounting[Accounting Software]
        Payroll[Payroll Systems]
        POS[POS Systems]
        ATO[ATO Portal]
        Claude[Claude AI API]
    end

    App --> Auth
    App --> Period
    Auth --> ApiClient
    ApiClient -->|HTTP/REST| MW
    MW --> Routes
    Routes --> Services
    Services --> Prisma
    Prisma --> Models
    Services -->|Connector Framework| Banks
    Services -->|Connector Framework| Accounting
    Services -->|Connector Framework| Payroll
    Services -->|Connector Framework| POS
    Services -->|Connector Framework| ATO
    Services -->|AI Features| Claude
```

## 2. Middleware Chain

```mermaid
flowchart LR
    Request([HTTP Request]) --> RID[Request ID]
    RID --> RL[Rate Limiter]
    RL --> AUTH[Auth Middleware]
    AUTH --> TC[Tenant Context]
    TC --> IDEM[Idempotency]
    IDEM --> ROUTE[Route Handler]
    ROUTE --> SEC[Security Headers]
    SEC --> LOG[Request Logger]
    LOG --> Response([HTTP Response])

    subgraph Prisma Middleware
        PM1[Immutability Guard] --> PM2[Soft Delete]
        PM2 --> PM3[Tenant Isolation]
    end

    ROUTE -.->|DB Queries| PM1
```

## 3. Authentication Flow

```mermaid
sequenceDiagram
    participant U as User Browser
    participant F as Frontend
    participant A as API Gateway
    participant DB as PostgreSQL

    Note over U,DB: Signup Flow
    U->>F: Fill signup form
    F->>A: POST /v1/auth/signup
    A->>DB: Create Organisation + User (bcrypt hash)
    A->>DB: Store RefreshToken (SHA-256)
    A-->>F: { accessToken, refreshToken, user, organisation }
    F->>F: Store tokens in localStorage
    F-->>U: Redirect to /wizard

    Note over U,DB: Login Flow
    U->>F: Enter email + password
    F->>A: POST /v1/auth/login
    A->>DB: Verify credentials
    A->>DB: Store RefreshToken
    A-->>F: { accessToken, refreshToken }
    F-->>U: Redirect to /dashboard

    Note over U,DB: Token Refresh
    F->>A: POST /v1/auth/refresh
    A->>DB: Verify refresh token hash
    A->>DB: Create new RefreshToken
    A-->>F: { accessToken, refreshToken }

    Note over U,DB: Protected Request
    F->>A: GET /v1/periods (Bearer token)
    A->>A: Verify JWT signature
    A->>A: Extract userId + orgId
    A->>DB: Query with tenant isolation
    A-->>F: { periods: [...] }
```

## 4. Period Lifecycle

```mermaid
stateDiagram-v2
    [*] --> OPEN: POST /periods
    OPEN --> LOCKED: POST /periods/:id/lock
    LOCKED --> OPEN: POST /periods/:id/reopen
    LOCKED --> ARCHIVED: POST /periods/:id/archive
    ARCHIVED --> [*]

    note right of OPEN
        - Ledger entries can be posted
        - Allocations can be executed
        - Reconciliation can run
    end note

    note right of LOCKED
        - Snapshot created (SHA-256 hash)
        - Evidence pack can be generated
        - BAS can be prepared
        - Read-only ledger
    end note

    note right of ARCHIVED
        - Fully immutable
        - Historical reference only
    end note
```

## 5. Ledger Entry Flow

```mermaid
flowchart TD
    A[POST /v1/ledger/entries] --> B{Idempotency Key?}
    B -->|Exists| C[Return cached response]
    B -->|New| D{Period OPEN?}
    D -->|No| E[422 Unprocessable]
    D -->|Yes| F{Designated Tax Account?}
    F -->|Yes| G{Entry type allowed?}
    G -->|No| H[400 Bad Request]
    G -->|Yes| I[Create LedgerEntry]
    F -->|No| I
    I --> J[Create AuditLog]
    J --> K[Store Idempotency Record]
    K --> L[Return 201 Created]
```

## 6. Tax Allocation Engine

```mermaid
flowchart TD
    A[POST /v1/allocations/calculate] --> B[Fetch period entries]
    B --> C[Filter PAYROLL_GROSS entries]
    B --> D[Filter GST_COLLECTED entries]

    C --> E[Calculate PAYGW via TaxService]
    C --> F[Calculate Super via TaxService]
    D --> G[Sum GST amounts]

    E --> H{PAYGW Account exists?}
    F --> I{Super Account exists?}
    G --> J{GST Account exists?}

    H -->|Yes| K[PAYGW Recommendation]
    I -->|Yes| L[Super Recommendation]
    J -->|Yes| M[GST Recommendation]

    K --> N[Return recommendations]
    L --> N
    M --> N

    N --> O[POST /v1/allocations/execute]
    O --> P[Create LedgerEntries per allocation]
    P --> Q[Audit log with hash]
    Q --> R[Return execution result]
```

## 7. Reconciliation & Lock Flow

```mermaid
flowchart TD
    A[POST /v1/reconciliation/reconcile] --> B[Calculate variances]
    B --> C{For each tax type}
    C --> D[Expected amount vs Actual amount]
    D --> E{Variance > threshold?}
    E -->|Yes| F[Status: OVER/UNDER]
    E -->|No| G[Status: MATCHED]

    F --> H[Store in AuditLog]
    G --> H

    I[GET /reconciliation/:periodId/can-lock] --> J{All variances within threshold?}
    J -->|Yes| K[canLock: true]
    J -->|No| L[canLock: false + reason]

    K --> M[POST /periods/:id/lock]
    M --> N[Create PeriodSnapshot]
    N --> O[Hash all entries SHA-256]
    O --> P[Update period status = LOCKED]
    P --> Q[Create AuditLog entry]
```

## 8. Evidence Pack Generation

```mermaid
flowchart TD
    A[GET /periods/:periodId/evidence] --> B{Period LOCKED?}
    B -->|No| C[400 Bad Request]
    B -->|Yes| D[EvidenceService.generate]

    D --> E[Collect period metadata]
    D --> F[Collect all ledger entries]
    D --> G[Collect audit logs]
    D --> H[Collect snapshots]

    E --> I[Hash each file SHA-256]
    F --> I
    G --> I
    H --> I

    I --> J[Create manifest.json]
    J --> K[Canonical JSON serialization]
    K --> L[Store EvidencePack in DB]

    L --> M{Format?}
    M -->|JSON| N[Return manifest + files]
    M -->|ZIP| O[Generate ZIP archive]

    P[POST /evidence/verify] --> Q[Re-hash all files]
    Q --> R{Hashes match?}
    R -->|Yes| S[integrity: valid]
    R -->|No| T[integrity: invalid + details]
```

## 9. BAS Lifecycle

```mermaid
stateDiagram-v2
    [*] --> DRAFT: POST /bas/prepare
    DRAFT --> LODGED: POST /bas/:id/lodge
    LODGED --> PAID: POST /bas/:id/lodge (auto-pay)

    note right of DRAFT
        Calculated from locked period:
        - 1A: GST on sales
        - 1B: GST on purchases
        - W1: Total gross payments
        - W2: PAYGW withheld
        - T8/T9: Net amounts
    end note

    note right of LODGED
        - Sent to ATO
        - Lodge date recorded
        - Immutable fields
    end note

    note right of PAID
        - Payment recorded
        - BAS_PAYMENT ledger entry created
        - Full audit trail
    end note
```

## 10. Connector Ecosystem

```mermaid
graph TB
    subgraph Registry["Connector Registry (16 Connectors)"]
        direction TB
        subgraph BankFeeds["Bank Feeds"]
            BASIQ[Basiq Aggregator]
            ANZ[ANZ]
            CBA[CBA]
            WBC[Westpac]
            NAB[NAB]
        end
        subgraph AccSW["Accounting Software"]
            XERO[Xero]
            MYOB[MYOB]
            QB[QuickBooks]
            RECKON[Reckon]
        end
        subgraph PayrollSys["Payroll Systems"]
            KP[KeyPay]
            EH[Employment Hero]
        end
        subgraph POSSys["POS Systems"]
            SQ[Square]
            LS[Lightspeed]
        end
        subgraph ATOSvc["ATO Services"]
            STP[STP]
            BAS_C[BAS]
        end
    end

    subgraph AuthMethods["Auth Methods"]
        OAuth[OAuth 2.0]
        APIKey[API Key]
        Machine[Machine Credential]
    end

    XERO --> OAuth
    MYOB --> OAuth
    QB --> OAuth
    EH --> OAuth
    SQ --> OAuth
    LS --> OAuth
    BASIQ --> APIKey
    ANZ --> APIKey
    CBA --> APIKey
    WBC --> APIKey
    NAB --> APIKey
    RECKON --> APIKey
    KP --> APIKey
    STP --> Machine
    BAS_C --> Machine
```

## 11. Connector Integration Flow

```mermaid
sequenceDiagram
    participant U as User
    participant FE as Frontend
    participant API as API Gateway
    participant REG as Connector Registry
    participant EXT as External System
    participant DB as Database

    U->>FE: Click "Connect" on connector
    FE->>FE: Show ConnectorConnectModal
    U->>FE: Enter credentials
    FE->>API: POST /connectors/integrations

    alt OAuth 2.0
        API->>DB: Create integration (PENDING_AUTHORIZATION)
        API-->>FE: { integration }
        FE->>API: POST /connectors/integrations/:id/authorize
        API->>REG: connector.connect()
        REG-->>API: { authorizationUrl, state }
        API->>DB: Store state in externalTenantId
        API-->>FE: { authorizationUrl }
        FE->>EXT: Redirect to OAuth consent
        EXT-->>API: GET /connectors/callback/:type?code=xxx&state=yyy
        API->>REG: connector.handleOAuthCallback(code, state)
        REG->>EXT: Exchange code for tokens
        EXT-->>REG: { access_token, refresh_token }
        API->>DB: Update integration (CONNECTED)
        API-->>U: Redirect to /integrations?success=true
    else API Key
        API->>DB: Create integration (CONNECTED)
        API-->>FE: { integration }
        FE-->>U: Show success toast
    else Machine Credential
        API->>DB: Store certificate + key encrypted
        API->>DB: Create integration (CONNECTED)
        API-->>FE: { integration }
    end

    Note over U,DB: Transaction Sync
    U->>FE: Click "Sync Now"
    FE->>API: POST /connectors/integrations/:id/sync
    API->>REG: connector.fetchTransactions()
    REG->>EXT: GET /transactions
    EXT-->>REG: { transactions: [...] }
    API->>DB: Upsert transactions as LedgerEntries
    API->>DB: Create ConnectorSyncLog
    API-->>FE: { syncResult }
```

## 12. AI Features Flow

```mermaid
flowchart TD
    subgraph Chatbot["Compliance Chatbot"]
        CH1[POST /ai/chat] --> CH2[Gather org context]
        CH2 --> CH3{ANTHROPIC_API_KEY?}
        CH3 -->|Yes| CH4[Claude API with context]
        CH3 -->|No| CH5[Rule-based fallback]
        CH4 --> CH6[Store AiChatMessage]
        CH5 --> CH6
    end

    subgraph Anomaly["Anomaly Detection"]
        AN1[POST /ai/anomalies/scan] --> AN2[Fetch locked periods]
        AN2 --> AN3{>= 6 periods?}
        AN3 -->|No| AN4[Insufficient data]
        AN3 -->|Yes| AN5[Calculate mean + std dev]
        AN5 --> AN6[Z-score per period]
        AN6 --> AN7{z > 2?}
        AN7 -->|Yes| AN8[Create AiAnomalyAlert]
        AN7 -->|No| AN9[Normal]
    end

    subgraph Forecast["BAS Forecasting"]
        FC1[GET /ai/forecast] --> FC2[Fetch historical locked periods]
        FC2 --> FC3[Linear regression]
        FC3 --> FC4[Predict next period amounts]
    end

    subgraph NLSearch["Natural Language Search"]
        NL1[POST /ai/search] --> NL2{ANTHROPIC_API_KEY?}
        NL2 -->|Yes| NL3[Claude extracts query intent]
        NL2 -->|No| NL4[Keyword fallback]
        NL3 --> NL5[Prisma query with filters]
        NL4 --> NL5
    end

    subgraph Categorize["Smart Categorization"]
        SC1[POST /ai/categorize] --> SC2{ANTHROPIC_API_KEY?}
        SC2 -->|Yes| SC3[Claude categorizes transaction]
        SC2 -->|No| SC4[Rule-based matching]
    end
```

## 13. RBAC & Authorization

```mermaid
graph TD
    subgraph Roles
        OWNER[OWNER - Full Access]
        ADMIN[ADMIN - Full Access]
        MEMBER[MEMBER - Limited]
        REG[REGULATOR_READONLY - Read Only]
        SYS[SYSTEM - Internal]
    end

    subgraph Actions
        WRITE[Write Operations]
        READ[Read Operations]
        ADMIN_OPS[Admin Operations]
        REG_OPS[Regulator Operations]
    end

    OWNER --> WRITE
    OWNER --> READ
    OWNER --> ADMIN_OPS
    ADMIN --> WRITE
    ADMIN --> READ
    ADMIN --> ADMIN_OPS
    MEMBER --> READ
    MEMBER --> WRITE
    REG --> REG_OPS
    SYS --> WRITE
    SYS --> READ
    SYS --> ADMIN_OPS

    subgraph Admin Only
        A1[Regulator Token Management]
        A2[Org Settings / Learn Toggle]
        A3[Demo Data Reset]
        A4[Connector Management]
    end

    ADMIN_OPS --> A1
    ADMIN_OPS --> A2
    ADMIN_OPS --> A3
    ADMIN_OPS --> A4
```

## 14. Frontend Route Map

```mermaid
graph TD
    subgraph Public["Public Routes"]
        LOGIN[/login - LoginPage]
        SIGNUP[/signup - SignupPage]
    end

    subgraph Protected["Protected Routes (with Layout)"]
        DASH[/ - Dashboard]
        PER[/periods - PeriodsPage]
        PERD[/periods/:id - PeriodDetailPage]
        LED[/ledger - LedgerPage]
        BAS_P[/bas - BasPage]
        TAX[/tax - TaxCalculatorPage]
        ACC[/accounts - AccountsPage]
        ALLOC[/allocations - AllocationsPage]
        RECON[/reconciliation - ReconciliationPage]
        EVID[/evidence - EvidencePage]
        INT[/integrations - IntegrationsPage]
        OBL[/obligations - ObligationsPage]
        ALR[/alerts - AlertsPage]
        INC[/incidents - IncidentsPage]
        AI[/ai - AiPage]
        LEARN[/learn - LearnPage]
        AUDIT[/audit - AuditPage]
        REGP[/regulator - RegulatorPortalPage]
        REGT[/regulator/tokens - RegulatorTokensPage]
        SET[/settings - SettingsPage]
        HELP[/help - HelpPage]
    end

    subgraph Wizard["Wizard (Protected, No Layout)"]
        WIZ[/wizard - StartupWizard]
    end

    LOGIN -->|Authenticated| DASH
    SIGNUP -->|Success| WIZ
    WIZ -->|Complete| DASH
```

## 15. Database Entity Relationships

```mermaid
erDiagram
    Organisation ||--o{ User : has
    Organisation ||--o{ Period : has
    Organisation ||--o{ Account : has
    Organisation ||--o{ AuditLog : has
    Organisation ||--o{ ConnectorIntegration : has
    Organisation ||--o{ EvidencePack : has
    Organisation ||--o{ BasReturn : has

    Period ||--o{ LedgerEntry : contains
    Period ||--o{ PeriodSnapshot : snapshots
    Period ||--o{ Obligation : generates
    Period ||--o{ Alert : triggers
    Period ||--o{ EvidencePack : produces

    Account ||--o{ LedgerEntry : records

    User ||--o{ LearnProgress : tracks
    User ||--o{ LearnCertificate : earns
    User ||--o{ AiChatMessage : sends
    User ||--o{ RefreshToken : has

    LearnCourse ||--o{ LearnLesson : contains
    LearnCourse ||--o{ LearnProgress : tracked_by
    LearnCourse ||--o{ LearnCertificate : awards

    ConnectorIntegration ||--o{ ConnectorSyncLog : logs
    ConnectorIntegration ||--o{ ConnectorAccountMapping : maps
    ConnectorIntegration }o--|| ConnectorCredential : uses

    Organisation {
        string id PK
        string name
        boolean learnModuleEnabled
        datetime wizardCompletedAt
    }

    User {
        string id PK
        string email
        string passwordHash
        enum role
    }

    Period {
        string id PK
        enum periodType
        enum status
        date startDate
        date endDate
    }

    LedgerEntry {
        string id PK
        enum entryType
        int amountCents
        string description
    }

    Account {
        string id PK
        string code
        string name
        enum accountType
        boolean isDesignatedTaxAccount
    }
```

## 16. Audit Chain Integrity

```mermaid
flowchart LR
    E1[AuditLog #1] -->|previousHash| E2[AuditLog #2]
    E2 -->|previousHash| E3[AuditLog #3]
    E3 -->|previousHash| E4[AuditLog #4]
    E4 -->|previousHash| E5[AuditLog #N]

    E1 --- H1["hash = SHA-256(action + entityType + entityId + metadata + previousHash)"]

    V[GET /audit/verify] --> CHECK{Walk chain}
    CHECK -->|All hashes match| VALID[Chain Valid]
    CHECK -->|Hash mismatch| TAMPER[Tampering Detected!]
```

## 17. Demo Data Infrastructure

```mermaid
flowchart TD
    A[POST /v1/demo/reset] --> B{Dataset?}
    B -->|starter| C[Minimal: org + users + accounts + 1 period]
    B -->|active-business| D[Running: payroll, sales, obligations, alerts]
    B -->|full-compliance| E[Complete: all features populated]

    C --> F[DemoResetService]
    D --> F
    E --> F

    F --> G[Clean all demo_ prefixed data]
    G --> H[Upsert Organisation]
    H --> I[Upsert Users: owner, admin, member]
    I --> J[Upsert Accounts]
    J --> K[Upsert Periods]
    K --> L{Dataset level}

    L -->|active+full| M[Create LedgerEntries]
    L -->|active+full| N[Create Obligations]
    L -->|active+full| O[Create Alerts]
    L -->|full| P[Create Incidents]
    L -->|full| Q[Create BAS Returns]
    L -->|full| R[Create AI Anomalies]
    L -->|full| S[Create Learn Courses]
    L -->|full| T[Create Connector Integrations]
```
