# APGMS Progression Guide

## Current Status: Clean Structure ✅

### Figma Make Webapp (This Repository)
- ✅ **Authoritative UI:** `src/app/*` contains all product pages, components, store, types
- ✅ **No Duplicate Prototype Code:** No `src/prototype/*` folder with duplicate pages/store/mockdata
- ✅ **No Legacy UI:** No `apps/figma-ui` or `phase1-demo` folders
- ✅ **Typecheck Clean:** Webapp passes TypeScript validation
- ✅ **Branding Integrated:** ClearCompliance logo and branding fully integrated

### Backend (Separate Repository)
- 🔴 **Blocker:** `services/api-gateway` fails `tsc`
- 🟡 **Architecture:** Backend exists with Fastify routes, environment gating, domain logic
- 🟡 **Prototype Layers:** API has prototype paths + in-memory DB switches

---

## The ONE Blocker: Fix `services/api-gateway` TypeScript Errors

### What You Need to Do:

1. **Navigate to backend repository** (separate from this Figma Make webapp)
2. **Run TypeScript compiler:**
   ```bash
   cd services/api-gateway
   pnpm tsc --noEmit
   ```
3. **Fix all TypeScript errors** in api-gateway
4. **Verify clean build:**
   ```bash
   pnpm typecheck  # or npm run typecheck
   ```

### Common TypeScript Errors to Check:

**1. Missing Type Definitions**
```typescript
// ❌ Bad: Implicit 'any' types
fastify.post('/lodgments/bas', async (request, reply) => {
  const { basData } = request.body  // Error: 'request.body' is 'unknown'
})

// ✅ Good: Explicit types
interface BASLodgmentRequest {
  basData: {
    period: string;
    amounts: Record<string, number>;
  };
}

fastify.post<{ Body: BASLodgmentRequest }>(
  '/lodgments/bas',
  async (request, reply) => {
    const { basData } = request.body  // Now typed!
  }
)
```

**2. Fastify Route Type Safety**
```typescript
// ❌ Bad: No route schema
fastify.get('/health', async (request, reply) => {
  return { status: 'healthy' }
})

// ✅ Good: Typed reply
fastify.get<{ Reply: { status: string; timestamp: string } }>(
  '/health',
  async (request, reply) => {
    return {
      status: 'healthy',
      timestamp: new Date().toISOString()
    }
  }
)
```

**3. Domain Function Imports**
```typescript
// ❌ Bad: Import path doesn't resolve
import { computeRiskBand } from '../domain/compliance'  // Error: Cannot find module

// ✅ Good: Correct relative path
import { computeRiskBand } from '../../domain/compliance/risk'
```

**4. Environment Variable Types**
```typescript
// ❌ Bad: process.env is string | undefined
const port = process.env.PORT || 3000  // Error: Type 'string | number' mismatch

// ✅ Good: Parse and type
const port = parseInt(process.env.PORT || '3000', 10)
```

**5. Async/Await Type Inference**
```typescript
// ❌ Bad: Promise type not inferred
const pack = await getEvidencePack(packId)  // Error: Type unknown

// ✅ Good: Explicit return type in function
async function getEvidencePack(packId: string): Promise<EvidencePack> {
  // ...
}
```

---

## Authoritative Structure Decision (Already Done ✅)

### What "Authoritative" Means:

**Rule:** `webapp/src/app/*` is the **product UI** (single source of truth)

### What This Looks Like:

```
webapp/
├── src/
│   ├── app/                    ← AUTHORITATIVE (product code)
│   │   ├── App.tsx             ← Main app entrypoint
│   │   ├── pages/              ← All product pages
│   │   │   ├── Dashboard.tsx
│   │   │   ├── Obligations.tsx
│   │   │   ├── BAS.tsx
│   │   │   ├── Reconciliation.tsx
│   │   │   ├── EvidencePacks.tsx
│   │   │   ├── Connectors.tsx
│   │   │   ├── AIAssistant.tsx
│   │   │   ├── Settings.tsx
│   │   │   └── ...
│   │   ├── components/         ← All product components
│   │   │   ├── Layout.tsx
│   │   │   ├── StatusChip.tsx
│   │   │   ├── GlobalSearch.tsx
│   │   │   ├── HelpDrawer.tsx
│   │   │   └── ui/             ← shadcn/ui components
│   │   ├── store/              ← Zustand store (app state)
│   │   │   └── appStore.ts
│   │   ├── context/            ← React contexts
│   │   │   ├── AppContext.tsx
│   │   │   └── AuthContext.tsx
│   │   ├── lib/                ← Utilities, helpers
│   │   │   ├── mockData.ts     ← Demo data (OK for prototype)
│   │   │   ├── atoReferences.ts
│   │   │   └── download.ts
│   │   └── types/              ← TypeScript types
│   │       └── index.ts
│   │
│   ├── prototype/              ← THIN DEMO SHELL (if exists)
│   │   ├── PrototypeApp.tsx    ← Renders pages from ../app/pages/* with mocks
│   │   └── ProtoConsole.tsx    ← Admin-only dev tool (optional)
│   │
│   └── styles/                 ← Global styles
│       ├── tailwind.css
│       ├── theme.css
│       └── fonts.css
│
└── package.json
```

### What You Should NOT Have:

❌ **Duplicate pages folder:**
```
src/prototype/pages/*           ← DELETE if exists
src/pages/*                     ← DELETE if exists (use src/app/pages/*)
```

❌ **Duplicate store/mockdata:**
```
src/prototype/store/*           ← DELETE if exists
src/prototype/lib/mockData.ts   ← DELETE if exists (use src/app/lib/mockData.ts)
```

❌ **Legacy UI exports:**
```
apps/figma-ui/*                 ← DELETE or mark as deprecated
apps/phase1-demo/*              ← DELETE or mark as deprecated
```

### Current Status: ✅ **CLEAN**

Your Figma Make webapp already follows this structure:
- ✅ `src/app/*` is authoritative
- ✅ No duplicate `src/prototype/pages/*`
- ✅ No legacy UI folders

---

## Multiple "Prototype Layers" (Normal in Monorepo)

### Layer 1: UI Prototype Harness
**Location:** Webapp (this Figma Make environment)  
**Purpose:** Demo/prototype entry points for testing UI without backend  
**Implementation:**
- Mock data in `src/app/lib/mockData.ts`
- Local state in `src/app/store/appStore.ts`
- Simulated API responses in components

**Example:**
```typescript
// src/app/pages/BAS.tsx
const handleLodge = async () => {
  // Prototype mode: simulate API call
  if (process.env.NODE_ENV === 'development') {
    toast.success('BAS lodged successfully (DEMO)')
    return
  }
  
  // Production mode: real API call
  const response = await api.lodgeBAS(basData)
  if (response.success) {
    toast.success('BAS lodged successfully')
  }
}
```

### Layer 2: API Prototype Mode
**Location:** `services/api-gateway` (backend repository)  
**Purpose:** Demo/prototype routes that return mock data  
**Implementation:**
- Prototype paths (`/prototype/*`)
- In-memory DB switches
- Environment gating (disabled in production)

**Example:**
```typescript
// services/api-gateway/routes/lodgments.ts
fastify.post('/lodgments/bas', async (request, reply) => {
  // Production gating
  if (process.env.NODE_ENV === 'production' && request.url.includes('/prototype/')) {
    return reply.code(404).send({ error: 'Not found in production' })
  }
  
  // Prototype mode: return mock receipt
  if (process.env.PROTOTYPE_MODE === 'true') {
    return {
      status: 'accepted_mock',
      receiptId: `MOCK-${Date.now()}`,
      lodgmentDate: new Date().toISOString()
    }
  }
  
  // Production mode: real SBR integration
  const sbrResponse = await sbrClient.lodgeBAS(request.body)
  return sbrResponse
})
```

### Layer 3: Design Playground
**Location:** `apps/figma-ui` or `phase1-demo` (if exists)  
**Purpose:** Static design explorations, UI component testing  
**Decision:**
- **Option A:** Keep as design playground (don't evolve)
- **Option B:** Deprecate and delete

**Recommendation:** If not actively used, **delete** to avoid confusion.

---

## Clean Progression Path

### Phase 1: Fix Backend TypeScript Errors (CURRENT BLOCKER)

**Goal:** Get `services/api-gateway` passing `tsc`

**Steps:**
1. Navigate to backend repo: `cd services/api-gateway`
2. Run typecheck: `pnpm tsc --noEmit`
3. Fix all errors (see "Common TypeScript Errors" above)
4. Verify: `pnpm typecheck` should pass

**Success Criteria:**
- ✅ `services/api-gateway` compiles with no errors
- ✅ Can run `pnpm build` successfully

---

### Phase 2: De-Stub Critical Endpoints

**Goal:** Replace demo stubs with real implementations

**Priority Endpoints:**

**1. BAS Lodgment** (P0 - Make or break)
```typescript
// services/api-gateway/routes/lodgments.ts
fastify.post('/lodgments/bas', async (request, reply) => {
  // ❌ Current: Mock
  return { status: 'accepted_mock', receiptId: `MOCK-${Date.now()}` }
  
  // ✅ Target: Real SBR integration
  const sbrClient = new SBRGatewayClient({
    certificate: process.env.ATO_CERT_PATH,
    password: process.env.ATO_CERT_PASSWORD
  })
  
  const basXML = generateBASXML(request.body.basData)
  const response = await sbrClient.lodge(basXML)
  
  return {
    status: 'accepted',
    receiptId: response.receiptId,
    lodgmentDate: response.timestamp
  }
})
```

**2. Evidence Pack Generation** (P0 - Core differentiator)
```typescript
// services/api-gateway/routes/evidence-pack.ts
fastify.post('/evidence-pack/generate', async (request, reply) => {
  // ❌ Current: Mock hashes
  return {
    packId,
    files: {
      manifest: { hash: 'mock-sha256-manifest' }
    }
  }
  
  // ✅ Target: Real PDF/ZIP generation
  const pack = await generateEvidencePack(packId)
  
  const manifest = await generateManifestPDF(pack)
  const controls = await generateControlsPDF(pack)
  const ledger = await generateLedgerPDF(pack)
  
  const zipPath = await createZipArchive([manifest, controls, ledger])
  const manifestHash = await computeSHA256(zipPath)
  
  await uploadToS3(zipPath, `evidence-packs/${packId}.zip`)
  
  return {
    packId,
    files: {
      manifest: { hash: manifestHash, path: zipPath }
    }
  }
})
```

**3. Authentication** (P0 - Security)
```typescript
// services/api-gateway/routes/auth.ts
fastify.post('/auth/login', async (request, reply) => {
  // ❌ Current: localStorage token
  localStorage.setItem('authToken', 'mock-token')
  
  // ✅ Target: OAuth/SSO provider
  const auth0 = new Auth0Client({
    domain: process.env.AUTH0_DOMAIN,
    clientId: process.env.AUTH0_CLIENT_ID
  })
  
  const { accessToken, idToken } = await auth0.loginWithCredentials({
    username: request.body.username,
    password: request.body.password
  })
  
  return {
    accessToken,
    idToken,
    expiresAt: new Date(Date.now() + 3600000).toISOString()
  }
})
```

**4. Payment Execution** (P1 - Core workflow)
```typescript
// services/api-gateway/routes/payments.ts
fastify.post('/payments/execute', async (request, reply) => {
  // ❌ Current: Simulated status
  return { status: 'approved', paymentId: 'MOCK-123' }
  
  // ✅ Target: Real bank API or ABA file generation
  const abaFile = generateABAFile({
    bsb: request.body.bsb,
    accountNumber: request.body.accountNumber,
    amount: request.body.amount,
    reference: request.body.reference
  })
  
  const uploadResult = await uploadToBankSFTP(abaFile)
  
  return {
    status: 'submitted',
    paymentId: uploadResult.batchId,
    settlementDate: uploadResult.expectedSettlement
  }
})
```

---

### Phase 3: Complete Regulator Portal UI

**Goal:** Build frontend view for Regulator role

**Backend:** ✅ Already exists
- `GET /regulator/compliance/evidence-pack/:packId`
- `GET /regulator/compliance/summary`
- `POST /regulator/session`

**Frontend:** ❌ Missing

**Steps:**

**1. Create Regulator Portal Page:**
```typescript
// webapp/src/app/pages/RegulatorPortal.tsx
export default function RegulatorPortal() {
  const [summary, setSummary] = useState(null)
  const [packs, setPacks] = useState([])
  
  useEffect(() => {
    // Call real backend endpoint
    fetch('/api/regulator/compliance/summary')
      .then(res => res.json())
      .then(data => setSummary(data))
    
    fetch('/api/regulator/compliance/evidence-packs')
      .then(res => res.json())
      .then(data => setPacks(data))
  }, [])
  
  return (
    <div>
      <h1>Regulator Compliance Dashboard</h1>
      
      {/* Cross-organization summary */}
      <Card>
        <CardHeader>Compliance Overview</CardHeader>
        <CardContent>
          <div className="grid grid-cols-4 gap-4">
            <MetricCard
              label="Total Organizations"
              value={summary?.totalOrganizations}
            />
            <MetricCard
              label="Compliant"
              value={summary?.compliantOrganizations}
              variant="success"
            />
            <MetricCard
              label="Overdue Obligations"
              value={summary?.overdueObligations}
              variant="warning"
            />
            <MetricCard
              label="Critical Incidents"
              value={summary?.criticalIncidents}
              variant="danger"
            />
          </div>
        </CardContent>
      </Card>
      
      {/* Evidence pack review queue */}
      <Card>
        <CardHeader>Evidence Pack Review Queue</CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Pack ID</TableHead>
                <TableHead>Organization</TableHead>
                <TableHead>Risk Band</TableHead>
                <TableHead>Coverage Ratio</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {packs.map(pack => (
                <TableRow key={pack.packId}>
                  <TableCell>{pack.packId}</TableCell>
                  <TableCell>{pack.organization}</TableCell>
                  <TableCell>
                    <StatusChip status={pack.riskBand} />
                  </TableCell>
                  <TableCell>{(pack.coverageRatio * 100).toFixed(1)}%</TableCell>
                  <TableCell>
                    <StatusChip status={pack.complianceStatus} />
                  </TableCell>
                  <TableCell>
                    <Button onClick={() => viewPack(pack.packId)}>
                      Review
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  )
}
```

**2. Add to Navigation (RBAC-gated):**
```typescript
// webapp/src/app/components/Layout.tsx
const navigationItems = [
  // ... existing items
  
  // Only show for Regulator role
  ...(user?.role === 'regulator' ? [{
    id: 'regulator-portal',
    label: 'Regulator Portal',
    icon: Shield,
    path: '/regulator-portal'
  }] : [])
]
```

**3. Add Route:**
```typescript
// webapp/src/app/App.tsx
<Route path="/regulator-portal" element={<RegulatorPortal />} />
```

---

### Phase 4: Wire Smart Reconciliation

**Goal:** Connect AI Assistant's ML capabilities to Reconciliation page

**Current State:**
- ✅ AI Assistant mentions "ML-powered reconciliation"
- ❌ Reconciliation page only has manual matching

**Steps:**

**1. Add Auto-Match Button:**
```typescript
// webapp/src/app/pages/Reconciliation.tsx
const handleAutoMatch = async () => {
  setLoading(true)
  
  // Call backend ML endpoint
  const response = await fetch('/api/reconciliation/auto-match', {
    method: 'POST',
    body: JSON.stringify({
      unmatched: unmatchedTransactions
    })
  })
  
  const { matches, confidenceScores } = await response.json()
  
  // Show matches with confidence scores for review
  setProposedMatches(matches.map((match, i) => ({
    ...match,
    confidence: confidenceScores[i]
  })))
  
  setLoading(false)
}

return (
  <div>
    <Button onClick={handleAutoMatch} disabled={loading}>
      {loading ? 'Running ML Match...' : 'Auto-Match Transactions'}
    </Button>
    
    {proposedMatches.length > 0 && (
      <Card>
        <CardHeader>Proposed Matches (Review & Approve)</CardHeader>
        <CardContent>
          {proposedMatches.map(match => (
            <div key={match.id} className="flex items-center gap-4">
              <span>{match.description}</span>
              <span className="text-muted-foreground">
                {(match.confidence * 100).toFixed(1)}% confidence
              </span>
              <Button
                variant={match.confidence > 0.9 ? 'default' : 'outline'}
                onClick={() => approveMatch(match.id)}
              >
                Approve
              </Button>
              <Button variant="ghost" onClick={() => rejectMatch(match.id)}>
                Reject
              </Button>
            </div>
          ))}
        </CardContent>
      </Card>
    )}
  </div>
)
```

**2. Backend ML Endpoint:**
```typescript
// services/api-gateway/routes/reconciliation.ts
fastify.post('/reconciliation/auto-match', async (request, reply) => {
  const { unmatched } = request.body
  
  // Simple ML matching algorithm (or call external ML service)
  const matches = []
  const confidenceScores = []
  
  for (const transaction of unmatched) {
    // Fuzzy match on amount + date + description
    const candidates = await findCandidates(transaction)
    
    if (candidates.length > 0) {
      const bestMatch = candidates[0]
      const confidence = calculateConfidence(transaction, bestMatch)
      
      if (confidence > 0.7) {  // Only propose if >70% confident
        matches.push({
          transactionId: transaction.id,
          matchId: bestMatch.id,
          reason: `Amount match: ${transaction.amount}, Date match: ${transaction.date}`
        })
        confidenceScores.push(confidence)
      }
    }
  }
  
  return { matches, confidenceScores }
})
```

---

### Phase 5: Production Hardening

**Goal:** Security, performance, monitoring

**Checklist:**

**1. Security:**
- [ ] Migrate from localStorage auth to OAuth/SSO (Auth0, Clerk, Supabase Auth)
- [ ] Add MFA enforcement for sensitive actions (BAS lodgment, payment execution)
- [ ] Implement audit logging to immutable store (Postgres with append-only audit table)
- [ ] Add rate limiting (fastify-rate-limit)
- [ ] Add CORS configuration
- [ ] Add helmet.js for HTTP headers
- [ ] Implement certificate management for ATO integration

**2. Performance:**
- [ ] Add pagination to large tables (Obligations, Transactions)
- [ ] Implement lazy loading for charts/data-heavy components
- [ ] Add Redis caching for frequently accessed data
- [ ] Database indexing on common queries
- [ ] CDN for static assets

**3. Monitoring:**
- [ ] Add error tracking (Sentry, Rollbar)
- [ ] Add performance monitoring (Datadog, New Relic)
- [ ] Add uptime monitoring (Pingdom, StatusCake)
- [ ] Add logging aggregation (Logtail, Papertrail)
- [ ] Add health check endpoints (already exists ✅)

**4. Testing:**
- [ ] Unit tests for domain logic (risk band, coverage ratio)
- [ ] Integration tests for API endpoints
- [ ] E2E tests for critical workflows (BAS lodgment, reconciliation)
- [ ] Load testing for scalability

**5. Documentation:**
- [ ] API documentation (OpenAPI/Swagger)
- [ ] Deployment guide
- [ ] User manual
- [ ] Security documentation (for enterprise sales)

---

## Success Metrics

### Phase 1 Complete: ✅ Backend Compiles
- `services/api-gateway` passes `tsc` with no errors
- Can run `pnpm build` successfully

### Phase 2 Complete: ✅ Core Endpoints De-Stubbed
- BAS lodgment calls real SBR gateway
- Evidence pack generates real PDF/ZIP files
- Auth uses OAuth/SSO provider
- Payment execution creates real ABA files or calls bank API

### Phase 3 Complete: ✅ Regulator Portal Live
- Regulator Portal UI exists and is accessible
- Cross-org compliance summary shows real aggregations
- Evidence pack review queue is functional

### Phase 4 Complete: ✅ AI Reconciliation Wired
- Reconciliation page has "Auto-Match" button
- ML endpoint returns confidence scores
- Users can review and approve/reject proposed matches

### Phase 5 Complete: ✅ Production-Ready
- Security audit passed
- Performance benchmarks met (< 2s page load, < 500ms API response)
- Monitoring in place
- Tests passing (>80% coverage)
- Documentation complete

---

## Timeline & Effort Estimate

| Phase | Effort | Timeline | Priority |
|-------|--------|----------|----------|
| **Phase 1: Fix TypeScript** | 2-5 days | Week 1 | **P0** |
| **Phase 2: De-Stub Endpoints** | 4-8 weeks | Weeks 2-9 | **P0** |
| **Phase 3: Regulator Portal** | 1-2 weeks | Weeks 10-11 | **P1** |
| **Phase 4: AI Reconciliation** | 2-3 weeks | Weeks 12-14 | **P1** |
| **Phase 5: Production Hardening** | 4-6 weeks | Weeks 15-20 | **P0** |

**Total: 4-6 months to production MVP**

---

## Next Action: Fix services/api-gateway TypeScript Errors

**Step 1:** Navigate to your backend repository
```bash
cd /path/to/apgms-backend  # or wherever your backend lives
cd services/api-gateway
```

**Step 2:** Run TypeScript compiler
```bash
pnpm tsc --noEmit
# or
npm run typecheck
```

**Step 3:** Fix all errors (see "Common TypeScript Errors" section above)

**Step 4:** Verify clean build
```bash
pnpm build
```

**Step 5:** Report back when complete, and we'll move to Phase 2

---

## Questions to Answer

1. **Backend repository location:** Where is `services/api-gateway` located?
2. **TypeScript errors:** What specific errors are you seeing? (Copy/paste `tsc` output)
3. **Legacy UI decision:** Do you have `apps/figma-ui` or `phase1-demo` folders? Keep or delete?
4. **Monorepo structure:** Are you using a monorepo tool (Turborepo, Nx, pnpm workspaces)?
5. **Priority:** Which endpoints should be de-stubbed first? (Recommend: BAS lodgment)

---

## Final Note

Your Figma Make webapp is **already clean and authoritative** (✅):
- No duplicate prototype code
- No legacy UI folders
- Clean structure with `src/app/*` as product code

**The only blocker is fixing TypeScript errors in the backend.** Once that's done, you can proceed to Phase 2 (de-stubbing endpoints) and beyond.

Ready to help once you have the `tsc` error output! 🚀