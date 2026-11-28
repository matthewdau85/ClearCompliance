# Trial Deploy Checklist — Oracle VM + Xero Sandbox

> **FROZEN — 2026-11-29 (ADR-0013: One Deploy Path).** The Oracle-VM trial
> steps in this checklist are frozen (`scripts/deploy-oracle.sh` refuses
> to run). The single deploy path is Terraform staging +
> `.github/workflows/deploy-aws.yml` (see `docs/operations/deployment.md`
> §0). Kept as a record of how the trial was run.

**Date:** 2026-06-13
Companion to `ORACLE_FREE_VM_TRIAL_GUIDE.md` (full steps) and
`XERO_SANDBOX_CONNECTOR_SCOPE.md` (connector detail). This is the short, do-this-in-order list,
plus the new automation assets.

---

## New assets added to the repo

| File | What it does | Run where |
|---|---|---|
| `scripts/deploy-oracle.sh` | One-command bootstrap: Docker check → generate `.env` secrets → build → migrate → start → seed 4 personas → print URLs. Idempotent. | On the VM |
| `docker-compose.caddy.yml` | HTTPS overlay (Caddy + Let's Encrypt) | On the VM |
| `Caddyfile` | TLS reverse proxy to the webapp | On the VM |
| `scripts/xero-sandbox-walkthrough.ts` (`pnpm xero:walkthrough`) | Drives the live Xero connect + sync; you only click "Allow access" | Local or VM |
| `scripts/demo-seed-personas.ts` (`pnpm demo:seed:personas`) | Seeds the 4 demo businesses with a quarter of activity | Local or VM |

---

## Part 1 — Local smoke test first (do this before the VM)

1. `Copy-Item .env.example .env` and fill secrets (see the Oracle guide §1.2), or just run the
   bootstrap later which generates them.
2. `docker compose build`
3. `docker compose --profile migrate up migrate`
4. `docker compose up -d`
5. Seed the personas. The runtime images don't bundle the seed script, so run it from the
   builder-based `migrate` image with `scripts/` + `fixtures/` mounted (works even without Node on
   the host). In **PowerShell**:
   ```powershell
   docker compose run --rm `
     -v "${PWD}/scripts:/app/scripts:ro" `
     -v "${PWD}/fixtures:/app/fixtures:ro" `
     migrate pnpm exec tsx scripts/demo-seed-personas.ts
   ```
   (If you do have Node + pnpm and a local `DATABASE_URL`, `pnpm demo:seed:personas` from the host
   also works.)
6. Verify: `curl.exe http://localhost:3000/health` and open `http://localhost`.
7. Log in as `owner@cafe.demo.clearcompliance.local` / `Demo123!` and confirm the persona data shows.

✅ Exit: app healthy locally with all 4 personas visible.

---

## Part 2 — Oracle VM (free, onshore)

1. Oracle account → **Home region Sydney or Melbourne** (permanent choice; keeps data in Australia).
2. Launch **VM.Standard.A1.Flex**, 2 OCPU / 12 GB, Ubuntu 22.04, assign public IP, add SSH key.
3. Open ingress **80/443** in the VCN Security List AND the instance iptables (Oracle guide §2.4).
4. SSH in, install Docker (`curl -fsSL https://get.docker.com | sudo sh` then add your user).
5. Get the repo onto the VM (git clone, or scp the tarball — Oracle guide §2.7).
6. **Bootstrap:**
   ```bash
   bash scripts/deploy-oracle.sh
   ```
   Then edit `.env` → set `CORS_ORIGIN=http://<public-ip>` and re-run `docker compose up -d`.
7. Verify: `http://<public-ip>:3000/health` and `http://<public-ip>/`.

✅ Exit: app reachable on the VM with personas seeded.

### Optional — HTTPS with a domain
1. Point a DNS **A record** at the VM's public IP.
2. In `.env` set `TRIAL_DOMAIN=trial.yourdomain.com.au` and `CORS_ORIGIN=https://trial.yourdomain.com.au`.
3. `bash scripts/deploy-oracle.sh --with-caddy`
4. Visit `https://trial.yourdomain.com.au` (Caddy auto-provisions the cert).

---

## Part 3 — Live Xero sandbox (optional, the "it really connects" demo)

1. `developer.xero.com` → create app → note **Client ID / Secret**.
2. Register the **Redirect URI EXACTLY** — note the path differs by environment:
   - **Local test:** `http://localhost:3000/v1/connectors/callback/xero`
   - **VM behind Caddy/nginx:** `https://<TRIAL_DOMAIN>/api/v1/connectors/callback/xero`
     (the `/api` prefix is required — nginx strips it before the API; see `Caddyfile`).
3. Put `XERO_CLIENT_ID` / `XERO_CLIENT_SECRET` in `.env`, restart: `docker compose up -d`.
4. Run the walkthrough (locally is simplest):
   ```powershell
   $env:XERO_CLIENT_ID="..."; $env:XERO_CLIENT_SECRET="..."
   pnpm xero:walkthrough
   ```
   It logs in, stores the credential, creates the integration, prints the consent URL → you click
   **Allow access** and pick **Demo Company** → press Enter → it syncs.
5. Open the webapp → the imported Xero Demo Company transactions appear in the dashboard / Buffer Tracker.

> Expect 1–2 small fixes the first time real Xero data flows (a field name, a date format). That's
> the point — it converts "untested against real API" into "proven live."

---

## Guardrails (unchanged, important)
- `SIMULATION_MODE=true` and `AI_ENABLED=false` stay set — no real lodgment, payments, or US AI calls.
- **Demo data only.** No real TFNs or client data on the trial box.
- Don't charge testers until the TASA/TPB legal opinion clears.
- Keep the VM in an **Australian** Oracle region.
- Set an Oracle **$0.01 budget alarm** so you're emailed if anything ever bills.
