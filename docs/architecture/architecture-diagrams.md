# ClearCompliance Architecture Diagrams

> Updated for v1.42.0 — includes MFA, WebAuthn, PayTo, agent access,
> desktop app, JWT rotation, RLS, optimistic locking, and verification CLIs.

---

## 1. System Architecture Overview

```mermaid
graph TB
    subgraph Desktop["Desktop App (Electron)"]
        MAIN[main.js]
        PG_EMB["Embedded PostgreSQL<br/>(port 5499+)"]
        API_EMB["Bundled API<br/>(port 3210+)"]
        WEB_EMB["Bundled Webapp"]
    end

    subgraph Frontend["Webapp (React 19 + Vite)"]
        APP[App.tsx Router]
        AUTH_CTX[AuthContext]
        PERIOD_CTX[PeriodContext]
        API_CL[ApiClient / DemoApiClient]
        PAGES["24 Pages"]
    end

    subgraph Gateway["API Gateway (Fastify)"]
        MW["11-Layer Middleware"]
        ROUTES["24 Route Files<br/>119 HTTP Endpoints"]
        SVC["40+ Services"]
    end

    subgraph Data["PostgreSQL + Prisma"]
        PRISMA[Prisma ORM]
        PMW["3 Prisma Middlewares"]
        RLS["Row-Level Security<br/>(24 tables)"]
        MODELS["30+ Models"]
    end

    subgraph External["External Integrations"]
        BANKS["Bank APIs<br/>(ANZ, CBA, WBC, NAB)"]
        ACCT["Accounting<br/>(Xero, MYOB, QB, Reckon)"]
        PAYROLL["Payroll<br/>(KeyPay, Employment Hero)"]
        ATO["ATO Portal<br/>(STP, BAS)"]
        PAYTO_GW["PayTo Gateway"]
        CLAUDE["Claude AI API"]
    end

    MAIN --> PG_EMB
    MAIN --> API_EMB
    MAIN --> WEB_EMB

    APP --> AUTH_CTX
    APP --> PERIOD_CTX
    AUTH_CTX --> API_CL
    API_CL -->|"HTTP/REST"| MW
    MW --> ROUTES
    ROUTES --> SVC
    SVC --> PRISMA
    PRISMA --> PMW
    PMW --> RLS
    RLS --> MODELS
    SVC -->|Connector Framework| BANKS
    SVC -->|Connector Framework| ACCT
    SVC -->|Connector Framework| PAYROLL
    SVC -->|Connector Framework| ATO
    SVC -->|PayTo| PAYTO_GW
    SVC -->|AI Features| CLAUDE
```

---

## 2. Full Request Lifecycle

```mermaid
flowchart LR
    REQ([HTTP Request]) --> RID["1. Request ID<br/>(X-Request-Id)"]
    RID --> RL["2. Rate Limiter"]
    RL --> SEC["3. Security Headers<br/>(HSTS, CSP, X-Frame)"]
    SEC --> CORS["4. CORS"]
    CORS --> AUTH["5. Auth Middleware<br/>(JWT / X-Headers)"]
    AUTH --> TENANT["6. Tenant Context<br/>(AsyncLocalStorage)"]
    TENANT --> IDEM["7. Idempotency<br/>(POST/PUT/PATCH)"]
    IDEM --> ROUTE["8. Route Handler"]
    ROUTE --> ERR["9. Error Handler<br/>(P2002, 404, 500)"]
    ERR --> LOG["10. Request Logger"]
    LOG --> RES([HTTP Response])

    ROUTE -.->|"DB Query"| PM1

    subgraph PrismaStack["Prisma Middleware Stack"]
        PM1["1. Immutability Guard<br/>(LedgerEntry, AuditLog)"]
        PM1 --> PM2["2. Soft Delete<br/>(Account, Obligation,<br/>Alert, Incident)"]
        PM2 --> PM3["3. Tenant Isolation<br/>(34 models auto-inject<br/>organisationId)"]
        PM3 --> DB[(PostgreSQL<br/>+ RLS Policies)]
    end
```

---

## 3. Authentication Flow (Signup + Login + MFA)

```mermaid
sequenceDiagram
    participant U as Browser
    participant F as Frontend
    participant A as API Gateway
    participant DB as PostgreSQL

    Note over U,DB: Signup
    U->>F: Fill signup form
    F->>A: POST /v1/auth/signup
    A->>DB: Create Organisation + User (bcrypt)
    A->>DB: Store RefreshToken (SHA-256 hash)
    A-->>F: { tokens, user, organisation }
    F->>F: localStorage.set(access + refresh)
    F-->>U: Redirect to /wizard

    Note over U,DB: Login (MFA via TOTP/WebAuthn)
    U->>F: Email + password
    F->>A: POST /v1/auth/login
    A->>A: validateCredentials()
    A->>DB: SELECT user WHERE email, bcrypt.compare
    A->>A: user.mfaEnabled = false
    A->>A: generateAuthResult()
    A->>DB: Store RefreshToken
    A-->>F: { tokens, user, organisation }
    F-->>U: Redirect to /dashboard

    Note over U,DB: Login (with MFA)
    U->>F: Email + password
    F->>A: POST /v1/auth/login
    A->>A: validateCredentials()
    A->>DB: SELECT user, mfaEnabled=true, mfaMethod=TOTP
    A->>A: generateMfaSessionToken(5min TTL)
    A-->>F: { requiresMfa: true, mfaSessionToken, mfaMethod }
    F->>F: Set mfaPending state
    F-->>U: Redirect to /mfa-verify

    alt TOTP Verification
        U->>F: Enter 6-digit code
        F->>A: POST /v1/auth/mfa/verify {mfaSessionToken, code}
        A->>A: Verify JWT (purpose=mfa)
        A->>DB: Decrypt TOTP secret (AES-256-GCM)
        A->>A: otplib.verifySync({token, secret})
        A->>A: generateAuthResult()
        A-->>F: { tokens, user, organisation }
    else WebAuthn Verification
        F->>A: POST /v1/auth/mfa/challenge {mfaSessionToken}
        A->>DB: Fetch WebAuthn credentials
        A->>A: generateAuthenticationOptions()
        A-->>F: { challengeData, mfaMethod: WEBAUTHN }
        F->>U: Browser prompt (security key / biometric)
        U-->>F: Authenticator assertion
        F->>A: POST /v1/auth/mfa/verify {mfaSessionToken, webauthnResponse}
        A->>A: verifyAuthenticationResponse()
        A->>DB: Update credential counter
        A->>A: generateAuthResult()
        A-->>F: { tokens, user, organisation }
    else Recovery Code
        U->>F: Enter recovery code
        F->>A: POST /v1/auth/mfa/recovery {mfaSessionToken, recoveryCode}
        A->>DB: Fetch hashed recovery codes
        A->>A: bcrypt.compare each code
        A->>DB: Mark code as used (usedAt)
        A->>A: generateAuthResult()
        A-->>F: { tokens, user, organisation }
    end

    F->>F: localStorage.set(tokens)
    F-->>U: Redirect to /dashboard

    Note over U,DB: Token Refresh
    F->>A: POST /v1/auth/refresh {refreshToken}
    A->>DB: Verify SHA-256(refreshToken) exists
    A->>DB: Delete old, store new RefreshToken
    A-->>F: { accessToken, refreshToken }

    Note over U,DB: JWT Secret Rotation (dual-key)
    Note right of A: JWT_SECRET = new key<br/>JWT_SECRET_PREVIOUS = old key
    A->>A: Sign new tokens with JWT_SECRET
    A->>A: Verify: try JWT_SECRET first,<br/>fall back to JWT_SECRET_PREVIOUS
    Note right of A: After 15min (token TTL),<br/>remove JWT_SECRET_PREVIOUS
```

---

## 4. MFA Setup Flows

```mermaid
sequenceDiagram
    participant U as User
    participant F as Settings Page
    participant A as API Gateway
    participant DB as PostgreSQL

    Note over U,DB: TOTP Setup
    U->>F: Click "Enable TOTP"
    F->>A: POST /v1/auth/mfa/totp/setup
    A->>A: otplib.generateSecret()
    A->>A: Encrypt with AES-256-GCM (MFA_ENCRYPTION_KEY)
    A->>DB: Store MfaSecret (encrypted, verified=false)
    A->>A: otplib.generateURI({issuer, label, secret})
    A->>A: qrcode.toDataURL(uri)
    A-->>F: { qrCodeDataUrl, secret }
    F-->>U: Display QR code + manual secret

    U->>F: Enter 6-digit code from authenticator
    F->>A: POST /v1/auth/mfa/totp/verify-setup {code}
    A->>DB: Fetch MfaSecret, decrypt
    A->>A: otplib.verifySync({token: code, secret})
    A->>DB: Set MfaSecret.verified = true
    A->>DB: Set User.mfaEnabled = true, mfaMethod = TOTP
    A->>A: Generate 8 recovery codes (10-char hex)
    A->>A: bcrypt.hash each code
    A->>DB: Store MfaRecoveryCodes (hashed)
    A-->>F: { recoveryCodes: [...] }
    F-->>U: Display recovery codes (save them!)

    Note over U,DB: WebAuthn Registration
    U->>F: Click "Register Security Key"
    F->>A: POST /v1/auth/mfa/webauthn/register-options
    A->>A: generateRegistrationOptions()
    A->>A: Store challenge in memory (5min TTL)
    A-->>F: { registrationOptions }
    F->>U: Browser prompt (touch key / scan finger)
    U-->>F: Authenticator attestation
    F->>A: POST /v1/auth/mfa/webauthn/register-verify {attestation}
    A->>A: verifyRegistrationResponse()
    A->>DB: Store WebAuthnCredential
    A->>DB: Set User.mfaEnabled = true, mfaMethod = WEBAUTHN
    A->>A: Generate 8 recovery codes
    A->>DB: Store MfaRecoveryCodes
    A-->>F: { recoveryCodes: [...] }

    Note over U,DB: Disable MFA
    U->>F: Click "Disable MFA", enter password
    F->>A: DELETE /v1/auth/mfa {password}
    A->>A: bcrypt.compare password
    A->>DB: Delete MfaSecret / WebAuthnCredentials
    A->>DB: Delete MfaRecoveryCodes
    A->>DB: Set User.mfaEnabled = false, mfaMethod = null
    A-->>F: { success: true }
```

---

## 5. Agent / Multi-Organisation Access

```mermaid
sequenceDiagram
    participant AGENT as Tax Agent User
    participant F as Frontend
    participant A as API Gateway
    participant DB as PostgreSQL

    Note over AGENT,DB: Agent org grants access to client
    AGENT->>F: View client list
    F->>A: GET /v1/agent/clients
    A->>DB: SELECT AgentClientAccess WHERE agentOrganisationId
    A-->>F: { clients: [...] }

    Note over AGENT,DB: Switch to client organisation
    AGENT->>F: Click client row
    F->>A: POST /v1/auth/switch-organisation {targetOrgId}
    A->>DB: Verify AgentClientAccess exists
    A->>A: Generate new JWT with {sub: agentUserId, org: clientOrgId, role: AGENT}
    A-->>F: { accessToken }
    F->>F: Store new token, update AuthContext
    F-->>AGENT: Now viewing client's data

    Note over AGENT,DB: All queries now scoped to client org
    F->>A: GET /v1/periods (Bearer: clientOrgToken)
    A->>A: Extract org = clientOrgId from JWT
    A->>A: setTenantContext(clientOrgId)
    A->>DB: SELECT periods WHERE organisationId = clientOrgId
    A-->>F: Client's periods

    Note over AGENT,DB: Switch back to home org
    AGENT->>F: Click "Return to home"
    F->>A: POST /v1/auth/switch-organisation {targetOrgId: homeOrgId}
    A->>A: Generate JWT with original org context
    A-->>F: { accessToken }
```

---

## 6. Data Ingestion Pipeline

```mermaid
flowchart TD
    subgraph Sources["Data Sources"]
        BANK["Bank Feed<br/>(ANZ, CBA, WBC, NAB, Basiq)"]
        ACCT["Accounting SW<br/>(Xero, MYOB, QB, Reckon)"]
        PAY["Payroll<br/>(KeyPay, Employment Hero)"]
    end

    BANK --> SYNC["POST /v1/connectors/integrations/:id/sync"]
    ACCT --> SYNC
    PAY --> SYNC

    SYNC --> FETCH["connector.fetchTransactions()"]
    FETCH --> MAP["ConnectorAccountMapping<br/>(external account → CC account)"]
    MAP --> UPSERT["Upsert as LedgerEntries<br/>(idempotent via externalId)"]
    UPSERT --> LOG["ConnectorSyncLog<br/>(itemsSynced, errors)"]

    subgraph AutoIngest["Auto-Ingest (Scheduler)"]
        CRON["Every 6 hours"] --> SWEEP["IngestSweepService"]
        SWEEP --> ACTIVE["Fetch CONNECTED integrations"]
        ACTIVE --> SYNC2["Sync each integration"]
        SYNC2 --> SWEEP_LOG["IngestSweepLog<br/>(synced, failed, skipped)"]
    end

    subgraph Manual["Manual Entry"]
        USER["POST /v1/ledger/entries"] --> IDEM{"Idempotency key?"}
        IDEM -->|"Exists"| CACHE["Return cached"]
        IDEM -->|"New"| OPEN{"Period OPEN?"}
        OPEN -->|"Yes"| CREATE["Create LedgerEntry"]
        OPEN -->|"No"| REJECT["422 Reject"]
        CREATE --> AUDIT["AuditLog + hash chain"]
    end
```

---

## 7. BAS Lifecycle

```mermaid
stateDiagram-v2
    [*] --> DRAFT: POST /v1/bas/prepare
    DRAFT --> DRAFT: PATCH /v1/bas/:id/adjustments
    DRAFT --> LODGED: POST /v1/bas/:id/lodge
    LODGED --> PAID: POST /v1/bas/:id/pay

    state DRAFT {
        [*] --> Calculated
        Calculated: Auto-calculated from locked period
        Calculated: G1 GST on sales, G11 GST on purchases
        Calculated: W1 Gross payments, W2 PAYGW withheld
        Calculated: 14 manual override fields available
        Calculated: (G2-G4, G7, G9-G10, G13, G15, G18, 5A/5B/6A/6B, 7C)
    }

    state LODGED {
        [*] --> Submitted
        Submitted: Sent to ATO via connector
        Submitted: Lodge date + reference recorded
        Submitted: Fields become immutable
    }

    state PAID {
        [*] --> Settled
        Settled: Payment via PayTo or manual
        Settled: BAS_PAYMENT ledger entry created
        Settled: Full audit trail
    }
```

---

## 8. Tenant Isolation Architecture

```mermaid
flowchart TD
    subgraph Layer1["Layer 1: HTTP Middleware"]
        REQ([Request]) --> JWT["JWT Decode<br/>Extract organisationId"]
        JWT --> ALS["AsyncLocalStorage<br/>setTenantContext(orgId)"]
    end

    subgraph Layer2["Layer 2: Prisma Middleware"]
        QUERY["Any Prisma Query"] --> CHECK{"Model in 32-model list?"}
        CHECK -->|"Yes"| INJECT["Auto-inject<br/>WHERE organisationId = ctx.orgId<br/>ON CREATE set organisationId"]
        CHECK -->|"No"| PASS["Pass through"]
    end

    subgraph Layer3["Layer 3: PostgreSQL RLS"]
        SQL["SQL Query"] --> RLS_CHECK{"RLS Policy"}
        RLS_CHECK --> POLICY["organisationId = current_setting('app.current_org')"]
        POLICY -->|"Match"| ALLOW["Return rows"]
        POLICY -->|"No match"| DENY["Filter out"]
    end

    ALS -.-> QUERY
    INJECT --> SQL
    PASS --> SQL

    subgraph Models["27 Tenant-Isolated Models"]
        M1["Period, LedgerEntry, Account"]
        M2["AuditLog, User, Obligation"]
        M3["Alert, Incident, EvidencePack"]
        M4["BasReturn, Allocation, ReconciliationRun"]
        M5["ConnectorIntegration, ConnectorCredential"]
        M6["ConnectorSyncLog, ConnectorAccountMapping"]
        M7["RegulatorToken, IdempotencyRecord"]
        M8["LearnProgress, LearnCertificate"]
        M9["AiAnomalyAlert, AiChatMessage"]
        M10["PayToAgreement, PayToPayment"]
        M11["IngestSweepLog, AgentClientAccess"]
        M12["MfaSecret, MfaRecoveryCode, WebAuthnCredential"]
    end

    subgraph Special["Special Case"]
        ACA["AgentClientAccess:<br/>RLS allows if EITHER<br/>agentOrganisationId OR<br/>clientOrganisationId matches"]
    end
```

---

## 9. Audit Trail & Hash Chain

```mermaid
flowchart LR
    subgraph Chain["Immutable Hash Chain"]
        E1["AuditLog #1<br/>hash: abc123<br/>prevHash: null"]
        E1 -->|previousHash| E2["AuditLog #2<br/>hash: def456<br/>prevHash: abc123"]
        E2 -->|previousHash| E3["AuditLog #3<br/>hash: ghi789<br/>prevHash: def456"]
        E3 -->|previousHash| EN["AuditLog #N<br/>hash: ...<br/>prevHash: ..."]
    end

    subgraph HashCalc["Hash Calculation"]
        CANON["canonicalJson({<br/>  action,<br/>  entityType,<br/>  entityId,<br/>  metadata,<br/>  previousHash<br/>})"]
        CANON --> SHA["SHA-256"]
        SHA --> HASH["hash field"]
    end

    subgraph Verification["Verification Tools"]
        API_V["GET /v1/audit/verify<br/>(in-process)"]
        CLI_V["scripts/verify-hash-chain.ts<br/>(standalone CLI)"]
        CLI_V --> REPORT["JSON Report:<br/>{ valid, totalEvents,<br/>verifiedEvents, brokenAt? }"]
    end

    subgraph Immutability["Immutability Guarantees"]
        G1["Prisma middleware blocks<br/>UPDATE/DELETE on AuditLog"]
        G2["Prisma middleware blocks<br/>UPDATE/DELETE on LedgerEntry"]
    end
```

---

## 10. Period Snapshot & Evidence Integrity

```mermaid
flowchart TD
    subgraph Lock["Period Lock"]
        LOCK["POST /v1/periods/:id/lock"]
        LOCK --> SNAP["Create PeriodSnapshot"]
        SNAP --> MANIFEST["Build manifest:<br/>periodId, status, entries,<br/>accountBalances, obligations"]
        MANIFEST --> CHASH["SHA-256(canonicalJson(manifest))"]
        CHASH --> STORE["Store rootHash in PeriodSnapshot"]
    end

    subgraph Evidence["Evidence Pack"]
        EVID["GET /v1/periods/:id/evidence"]
        EVID --> COLLECT["Collect: period, entries,<br/>audit logs, snapshots"]
        COLLECT --> FILEHASH["SHA-256 each file"]
        FILEHASH --> EMANIFEST["manifest.json"]
        EMANIFEST --> ZIP["ZIP archive"]
    end

    subgraph Verify["Verification"]
        V_API["POST /v1/evidence/verify<br/>(re-hash uploaded pack)"]
        V_CLI["scripts/verify-snapshots.ts<br/>(recalculate from live DB)"]
        V_CLI --> V_REPORT["JSON Report:<br/>{ valid, totalSnapshots,<br/>verified, mismatches[] }"]
    end

    STORE -.-> V_CLI
    ZIP -.-> V_API
```

---

## 11. PayTo & Trust Accounts

```mermaid
stateDiagram-v2
    state Agreement {
        [*] --> PENDING: Create agreement
        PENDING --> ACTIVE: Debtor authorises
        ACTIVE --> SUSPENDED: Temporary hold
        SUSPENDED --> ACTIVE: Reactivate
        ACTIVE --> REVOKED: Cancel
        REVOKED --> [*]
    }

    state Payment {
        [*] --> PAY_PENDING: Initiate payment
        PAY_PENDING --> SUBMITTED: Submit to gateway
        SUBMITTED --> SETTLED: Gateway confirms
        SUBMITTED --> FAILED: Gateway rejects
        SETTLED --> REVERSED: Reversal
        FAILED --> [*]
        REVERSED --> [*]
        SETTLED --> [*]
    }
```

```mermaid
flowchart TD
    subgraph TrustAccount["Trust Account"]
        TRUST["Organisation trust account<br/>(BSB + Account No + Name)"]
        FUND["POST /v1/payto/trust-accounts/fund"]
        SUMMARY["GET /v1/payto/trust-accounts/summary"]
    end

    subgraph Flow["Payment Flow"]
        CREATE["POST /v1/payto/agreements"]
        CREATE --> AGREE["PayToAgreement (PENDING)"]
        AGREE --> ACTIVATE["Auto-activate (mock mode)"]
        ACTIVATE --> PAY["POST /v1/payto/agreements/:id/pay"]
        PAY --> PAYMENT["PayToPayment (SUBMITTED)"]
        PAYMENT --> SETTLE["Auto-settle (mock mode)"]
        SETTLE --> LEDGER["Create BAS_PAYMENT LedgerEntry"]
    end
```

---

## 12. Tax Allocation Engine

```mermaid
flowchart TD
    CALC["POST /v1/allocations/calculate"] --> FETCH["Fetch period entries"]
    FETCH --> PAYROLL["Filter PAYROLL_GROSS"]
    FETCH --> GST["Filter GST_COLLECTED"]

    PAYROLL --> PAYGW["TaxService: PAYGW calculation<br/>(NAT 1004 Schedule 1 coefficients)"]
    PAYROLL --> SUPER["TaxService: Super guarantee<br/>(11.5% rate)"]
    GST --> GSTCALC["Sum GST amounts"]

    PAYGW --> REC1["PAYGW Recommendation"]
    SUPER --> REC2["Super Recommendation"]
    GSTCALC --> REC3["GST Recommendation"]

    REC1 --> EXEC["POST /v1/allocations/execute"]
    REC2 --> EXEC
    REC3 --> EXEC

    EXEC --> ENTRIES["Create allocation LedgerEntries<br/>(one per tax type)"]
    ENTRIES --> AUDIT["AuditLog with hash"]
```

---

## 13. RBAC & Capability Map

```mermaid
graph TD
    subgraph Roles["User Roles"]
        OWNER["OWNER<br/>(Full access + org settings)"]
        ADMIN["ADMIN<br/>(Full access)"]
        MEMBER["MEMBER<br/>(Read + limited write)"]
        AGENT["AGENT<br/>(Full access to client orgs)"]
        REG["REGULATOR_READONLY<br/>(Read-only)"]
        SYS["SYSTEM<br/>(Internal operations)"]
    end

    subgraph Capabilities["Capabilities"]
        ALL["All Actions"]
        READ["Read: periods, ledger,<br/>evidence, audit"]
        WRITE["Write: ledger entries,<br/>allocations"]
        BAS_OPS["BAS: prepare, lodge, read"]
        PAYTO_OPS["PayTo: manage, read"]
        MFA_OPS["MFA: manage own"]
        ORG_SETTINGS["Org Settings<br/>(OWNER only)"]
        MFA_REQUIRE["MFA Enforcement<br/>(OWNER only)"]
    end

    OWNER --> ALL
    ADMIN --> ALL
    MEMBER --> READ
    MEMBER --> WRITE
    AGENT --> ALL
    REG --> READ
    SYS --> ALL

    ALL --> BAS_OPS
    ALL --> PAYTO_OPS
    ALL --> MFA_OPS
    OWNER --> ORG_SETTINGS
    OWNER --> MFA_REQUIRE
```

---

## 14. Connector Ecosystem

```mermaid
graph TB
    subgraph Registry["16 Connectors"]
        subgraph BankFeeds["Bank Feeds (5)"]
            BASIQ["Basiq Aggregator"]
            ANZ["ANZ"]
            CBA["CommBank"]
            WBC["Westpac"]
            NAB["NAB"]
        end
        subgraph Accounting["Accounting (4)"]
            XERO["Xero"]
            MYOB["MYOB"]
            QB["QuickBooks"]
            RECKON["Reckon"]
        end
        subgraph Payroll["Payroll (2)"]
            KP["KeyPay"]
            EH["Employment Hero"]
        end
        subgraph ATO_Svc["ATO (2)"]
            STP["STP"]
            BAS_C["BAS"]
        end
        subgraph Payment["Payment (1)"]
            PAYTO["PayTo Gateway"]
        end
        subgraph POS_Svc["POS (2)"]
            SQ["Square"]
            LS["Lightspeed"]
        end
    end

    subgraph Auth["Auth Methods"]
        OAUTH["OAuth 2.0"]
        APIKEY["API Key"]
        MACHINE["Machine Credential"]
    end

    XERO --> OAUTH
    MYOB --> OAUTH
    QB --> OAUTH
    EH --> OAUTH
    SQ --> OAUTH
    LS --> OAUTH
    BASIQ --> APIKEY
    ANZ --> APIKEY
    CBA --> APIKEY
    WBC --> APIKEY
    NAB --> APIKEY
    RECKON --> APIKEY
    KP --> APIKEY
    STP --> MACHINE
    BAS_C --> MACHINE
    PAYTO --> APIKEY
```

---

## 15. Database Entity Relationships

```mermaid
erDiagram
    Organisation ||--o{ User : has
    Organisation ||--o{ Period : has
    Organisation ||--o{ Account : has
    Organisation ||--o{ AuditLog : has
    Organisation ||--o{ ConnectorIntegration : has
    Organisation ||--o{ BasReturn : has
    Organisation ||--o{ PayToAgreement : has

    User ||--o| MfaSecret : "has (0-1)"
    User ||--o{ MfaRecoveryCode : has
    User ||--o{ WebAuthnCredential : has
    User ||--o{ RefreshToken : has
    User ||--o{ LearnProgress : tracks
    User ||--o{ LearnCertificate : earns
    User ||--o{ AiChatMessage : sends

    Period ||--o{ LedgerEntry : contains
    Period ||--o{ PeriodSnapshot : snapshots
    Period ||--o{ Obligation : generates
    Period ||--o{ Alert : triggers
    Period ||--o{ EvidencePack : produces
    Period ||--o{ Allocation : has

    Account ||--o{ LedgerEntry : records

    ConnectorIntegration ||--o{ ConnectorSyncLog : logs
    ConnectorIntegration ||--o{ ConnectorAccountMapping : maps
    ConnectorIntegration }o--|| ConnectorCredential : uses

    PayToAgreement ||--o{ PayToPayment : payments

    LearnCourse ||--o{ LearnLesson : contains
    LearnCourse ||--o{ LearnProgress : tracked_by

    Organisation {
        string id PK
        string name
        string abn
        boolean mfaRequired
        boolean learnModuleEnabled
        boolean payToEnabled
    }

    User {
        string id PK
        string email
        string passwordHash
        enum role
        boolean mfaEnabled
        string mfaMethod
        int version
    }

    Period {
        string id PK
        enum periodType
        enum status
        date startDate
        date endDate
        int version
    }

    Account {
        string id PK
        string code
        string name
        enum accountType
        boolean isDesignatedTaxAccount
        int version
    }

    Obligation {
        string id PK
        enum obligationType
        int amountCents
        date dueDate
        int version
    }

    MfaSecret {
        string id PK
        string userId UK
        string encryptedSecret
        string iv
        string authTag
        boolean verified
    }

    WebAuthnCredential {
        string id PK
        string userId
        string credentialId UK
        string credentialPublicKey
        int counter
    }

    PayToAgreement {
        string id PK
        string debtorName
        enum status
        int maxAmountCents
    }
```

---

## 16. Webapp Route Map

```mermaid
graph TD
    subgraph Public["Public Routes"]
        LOGIN["/login"]
        SIGNUP["/signup"]
        MFA_V["/mfa-verify"]
    end

    subgraph Wizard["Wizard (no layout)"]
        WIZ["/wizard<br/>(6 steps)"]
    end

    subgraph Protected["Protected Routes (MainLayout)"]
        DASH["/ Dashboard"]
        PER["/periods"]
        PERD["/periods/:id"]
        LED["/ledger"]
        BAS_P["/bas"]
        TAX["/tax"]
        ACC["/accounts"]
        ALLOC["/allocations"]
        RECON["/reconciliation"]
        EVID["/evidence"]
        INT["/integrations"]
        OBL["/obligations"]
        ALR["/alerts"]
        INC["/incidents"]
        AI["/ai"]
        LEARN["/learn"]
        AUDIT["/audit"]
        REGP["/regulator"]
        REGT["/regulator/tokens"]
        PAYTO["/payto"]
        SET["/settings<br/>(includes MFA setup)"]
        HELP["/help"]
        AGENT_C["/agent/clients"]
    end

    LOGIN -->|Auth success| DASH
    LOGIN -->|MFA required| MFA_V
    MFA_V -->|Verified| DASH
    SIGNUP -->|Success| WIZ
    WIZ -->|Complete| DASH
```

---

## 17. Desktop App Architecture

```mermaid
flowchart TD
    subgraph Electron["Electron Main Process"]
        MAIN["main.js"]
        MAIN --> SPLASH["splash.html<br/>(loading screen)"]

        MAIN --> PG_START["Start Embedded PostgreSQL"]
        PG_START --> PORT_PG["Probe port 5499<br/>Fallback: +1..+9"]
        PORT_PG --> PG_READY["PostgreSQL ready"]

        PG_READY --> MIGRATE["Run Prisma migrations<br/>(prisma migrate deploy)"]
        MIGRATE --> SEED["Seed initial data"]

        SEED --> API_START["Start Fastify API"]
        API_START --> PORT_API["Probe port 3210<br/>Fallback: +1..+9"]
        PORT_API --> API_READY["API ready"]

        API_READY --> LOAD_WEB["Load webapp-dist<br/>into BrowserWindow"]
        LOAD_WEB --> READY["App ready"]
    end

    subgraph Build["Build Process (scripts/build.js)"]
        B1["1. Build packages/shared<br/>(tsc -b)"]
        B2["2. Build apps/api-gateway<br/>(tsc -b)"]
        B3["3. Build apps/webapp<br/>(vite build)"]
        B4["4. Copy webapp-dist"]
        B5["5. Copy Prisma schema + migrations"]
        B6["6. Copy API dist"]
        B7["7. npm install (production)"]
        B8["8. Copy workspace packages"]
        B9["9. Validate structure"]

        B1 --> B2 --> B3 --> B4 --> B5 --> B6 --> B7 --> B8 --> B9
    end

    subgraph Package["Packaging (electron-builder)"]
        PKG_WIN["npm run package:win<br/>→ NSIS installer (.exe)"]
        PKG_MAC["npm run package:mac<br/>→ DMG + ZIP"]
        PKG_LINUX["npm run package:linux<br/>→ AppImage + .deb"]
    end

    B9 --> PKG_WIN
    B9 --> PKG_MAC
    B9 --> PKG_LINUX

    subgraph ASAR["ASAR Handling"]
        ASAR_NOTE["after-pack.js:<br/>Rewrites app.asar → app.asar.unpacked<br/>for child_process.spawn (PostgreSQL)<br/>and fs.chmod operations"]
    end
```

---

## 18. AI Features

```mermaid
flowchart TD
    subgraph Chatbot["Compliance Chatbot"]
        CH1["POST /v1/ai/chat"] --> CH2["Gather org context<br/>(periods, obligations, alerts)"]
        CH2 --> CH3{"ANTHROPIC_API_KEY?"}
        CH3 -->|Yes| CH4["Claude API with context<br/>+ conversation history"]
        CH3 -->|No| CH5["Rule-based fallback"]
        CH4 --> CH6["Store AiChatMessage"]
        CH5 --> CH6
    end

    subgraph Anomaly["Anomaly Detection"]
        AN1["POST /v1/ai/anomalies/scan"] --> AN2["Fetch locked periods"]
        AN2 --> AN3{">= 3 periods?"}
        AN3 -->|No| AN4["Insufficient data"]
        AN3 -->|Yes| AN5["Z-score analysis<br/>(PAYGW rates + GST amounts)"]
        AN5 --> AN6{"z > 2?"}
        AN6 -->|Yes| AN7["Create AiAnomalyAlert"]
        AN6 -->|No| AN8["Normal"]
    end

    subgraph Forecast["BAS Forecasting"]
        FC1["GET /v1/ai/forecast"] --> FC2["Historical locked periods"]
        FC2 --> FC3["Linear regression"]
        FC3 --> FC4["Predict next period"]
    end

    subgraph NLSearch["Natural Language Search"]
        NL1["POST /v1/ai/search"] --> NL2{"ANTHROPIC_API_KEY?"}
        NL2 -->|Yes| NL3["Claude extracts intent"]
        NL2 -->|No| NL4["Keyword fallback"]
    end

    subgraph Categorize["Smart Categorization"]
        SC1["POST /v1/ai/categorize"] --> SC2{"ANTHROPIC_API_KEY?"}
        SC2 -->|Yes| SC3["Claude categorizes"]
        SC2 -->|No| SC4["Rule-based matching"]
    end
```

---

## 19. Optimistic Locking

```mermaid
sequenceDiagram
    participant C1 as Client A
    participant C2 as Client B
    participant API as API Gateway
    participant DB as PostgreSQL

    C1->>API: GET /v1/accounts/acc_1
    API-->>C1: { id: "acc_1", name: "Old", version: 3 }

    C2->>API: GET /v1/accounts/acc_1
    API-->>C2: { id: "acc_1", name: "Old", version: 3 }

    C1->>API: PUT /v1/accounts/acc_1 {name: "New A", version: 3}
    API->>DB: UPDATE accounts SET name='New A', version=4<br/>WHERE id='acc_1' AND version=3
    DB-->>API: count: 1 (success)
    API-->>C1: 200 OK { version: 4 }

    C2->>API: PUT /v1/accounts/acc_1 {name: "New B", version: 3}
    API->>DB: UPDATE accounts SET name='New B', version=4<br/>WHERE id='acc_1' AND version=3
    DB-->>API: count: 0 (stale!)
    API-->>C2: 409 Conflict "Resource was modified"

    Note over C2: Client B must re-fetch and retry
```

---

## 20. ClearLearn Education Module

```mermaid
flowchart TD
    subgraph Courses["5 Built-in Courses"]
        C1["PAYGW Fundamentals"]
        C2["GST Compliance"]
        C3["Super Guarantee"]
        C4["Evidence Packs"]
        C5["FBT Overview"]
    end

    C1 --> LESSONS["Each: 4-6 Lessons"]
    C2 --> LESSONS
    C3 --> LESSONS
    C4 --> LESSONS
    C5 --> LESSONS

    LESSONS --> PROGRESS["LearnProgress<br/>(per user per lesson)"]
    PROGRESS --> CERT{"All lessons complete?"}
    CERT -->|Yes| CERTIFICATE["LearnCertificate<br/>(issued with date)"]
    CERT -->|No| CONTINUE["Continue learning"]

    SEED["POST /v1/learn/seed"] --> COURSES_DB["Seed courses + lessons"]
    TOGGLE["Org Setting:<br/>learnModuleEnabled"] --> GATE{"Enabled?"}
    GATE -->|Yes| ACCESS["Full access"]
    GATE -->|No| HIDDEN["Module hidden"]
```
