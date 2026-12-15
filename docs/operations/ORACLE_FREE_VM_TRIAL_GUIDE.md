# ClearCompliance APGMS — Zero-Budget Trial Guide (Windows + Oracle Cloud Free)

> **FROZEN — 2026-11-29 (ADR-0013: One Deploy Path).** The Oracle free-VM
> trial path in this guide is frozen: `scripts/deploy-oracle.sh` refuses
> to run, and the single deploy path is Terraform staging +
> `.github/workflows/deploy-aws.yml` (see `docs/operations/deployment.md`
> §0). The trial design this guide served is superseded by the $0 closed
> technical trial framework (PR #125). This guide is kept as a record of
> how the trial was run, not as a procedure to follow. A running VM is
> unaffected — only re-running the bootstrap is blocked.

**Purpose:** Stand up the full APGMS stack for a real trial at **$0**, first locally on your
Windows machine, then on an internet-facing **Oracle Cloud Always Free** ARM VM that never expires.

**Why not AWS:** Your Terraform/AWS plan is solid but the NAT Gateway (~$33/mo), ALB and Fargate
are never free. AWS now gives only ~$200 credit / 6-month plan for new accounts. Use AWS later,
when funded. For a free trial, the same Docker containers run fine elsewhere.

> **Compliance note:** Use demo/synthetic data for the trial (`pnpm demo:seed`). Do not put real
> client TFN/tax data on a free-tier box. This is education/ops guidance, not tax/legal advice.

---

## Part 0 — ARM compatibility verdict (why Oracle's free ARM VM will run this)

I statically analysed the API image (Docker isn't buildable in this environment, so this is a
dependency/engine analysis rather than a live build):

| Check | Result | ARM64 safe? |
|---|---|---|
| Base images: `node:20-alpine`, `nginx:alpine`, `postgres:15-alpine`, `redis:7-alpine` | All official **multi-arch** | ✅ |
| Password hashing | `bcryptjs` (pure JavaScript, no native compile) | ✅ |
| Native compiled modules (bcrypt, sharp, argon2, better-sqlite3, canvas…) | **None found** | ✅ |
| Prisma `binaryTargets` | `["native", "linux-musl-openssl-3.0.x", "windows"]` | ⚠️ see below |

**The one thing to know:** the explicit musl target listed is the **x64** one. The ARM target
(`linux-musl-arm64-openssl-3.0.x`) is **not** listed — but `"native"` resolves to it automatically
**as long as you build the image ON the ARM VM** (which is what this guide does). `prisma generate`
runs inside the ARM container and pulls the correct ARM engine.

**Only risk:** if you ever cross-build the image on an x64 machine (your PC, x64 CI) and run it on
ARM, `"native"` would be x64 and Prisma would crash at runtime. To be bulletproof, add the ARM
target (optional, one line):

```prisma
// infra/prisma/schema.prisma
generator client {
  provider      = "prisma-client-js"
  binaryTargets = ["native", "linux-musl-openssl-3.0.x", "linux-musl-arm64-openssl-3.0.x", "windows"]
}
```

**Verdict: builds and runs on Oracle's free ARM tier. Build on the VM and you don't even need the edit.**

---

## Part 1 — Test locally on Windows first (PowerShell)

Prove the stack works on your own machine before touching any cloud. Costs nothing.

### 1.1 Install Docker Desktop (one-time)
- Install **Docker Desktop for Windows** and ensure the **WSL 2 backend** is enabled
  (Settings → General → "Use the WSL 2 based engine").
- Reboot if prompted, then confirm in PowerShell:

```powershell
docker --version
docker compose version
```

### 1.2 Create a local `.env`
From the repo root in **PowerShell**:

```powershell
cd C:\Users\matth\Dev\ClearCompliance

# Copy the template
Copy-Item .env.example .env

# Generate strong local secrets (32-byte hex / base64) and show them
node -e "console.log('JWT_SECRET=' + require('crypto').randomBytes(48).toString('hex'))"
node -e "console.log('ENCRYPTION_KEY=' + require('crypto').randomBytes(32).toString('base64'))"
node -e "console.log('CONNECTOR_SECRET_KEY=' + require('crypto').randomBytes(32).toString('hex'))"
node -e "console.log('POSTGRES_PASSWORD=' + require('crypto').randomBytes(16).toString('hex'))"
```

Open `.env` in your editor and paste those four values in. (The compose file has dev fallbacks,
but set real ones so local mirrors production behaviour.)

```powershell
notepad .env
```

### 1.3 Build and run the whole stack

```powershell
# Build the API + webapp images (first build pulls base images; a few minutes)
docker compose build

# Run migrations once, then start everything detached
docker compose --profile migrate up migrate
docker compose up -d

# Watch it come up
docker compose ps
docker compose logs -f api
```

### 1.4 Verify

```powershell
# API health
curl.exe http://localhost:3000/health

# Webapp (open in browser)
Start-Process "http://localhost"
```

Optionally seed demo data so you have something to click through:

```powershell
docker compose exec api pnpm demo:seed
```

### 1.5 Tear down

```powershell
docker compose down           # stop, keep data
docker compose down -v        # stop and wipe db/redis volumes
```

If 1.1–1.4 pass, **your trial already works** — Part 2 just puts it on the internet for free.

---

## Part 2 — Oracle Cloud Always Free ARM VM (shareable trial URL)

Free forever: up to 4 ARM (Ampere A1) cores, 24 GB RAM, 200 GB storage. We'll use ~2 cores / 12 GB.

### 2.1 Create the account
1. Go to **https://www.oracle.com/cloud/free/** → "Start for free".
2. Sign up. A **credit card is required for identity verification** but Always Free resources are
   not charged. Choose your **Home Region** carefully (e.g. *Australia Southeast (Melbourne)* or
   *Australia East (Sydney)*) — you can't change it later, and Always Free capacity lives there.

> ARM (Ampere A1) free capacity is popular and sometimes shows "out of capacity". If so, retry at
> off-peak hours, or try the other AU region. Persistence usually wins within a day or two.

### 2.2 Generate an SSH key on Windows (PowerShell)

```powershell
# Creates id_ed25519 / id_ed25519.pub in C:\Users\matth\.ssh
ssh-keygen -t ed25519 -C "clearcompliance-oracle" -f $env:USERPROFILE\.ssh\id_ed25519

# Copy the PUBLIC key to your clipboard to paste into Oracle
Get-Content $env:USERPROFILE\.ssh\id_ed25519.pub | Set-Clipboard
```

### 2.3 Launch the instance
1. Console → **Compute → Instances → Create instance**.
2. **Image:** Canonical **Ubuntu 22.04** (or 24.04).
3. **Shape:** Change shape → **Ampere** → `VM.Standard.A1.Flex` → set **2 OCPU / 12 GB** (stays in free allowance).
4. **Networking:** let it create a new VCN with a public subnet; ensure **"Assign a public IPv4 address" = Yes**.
5. **SSH keys:** paste the public key from your clipboard.
6. Create. Note the **public IP** when it's running.

### 2.4 Open the firewall (two layers)
**(a) Security List (Oracle VCN):** Networking → your VCN → public subnet → Security List →
**Add Ingress Rules**:
- Source `0.0.0.0/0`, TCP **80** (HTTP)
- Source `0.0.0.0/0`, TCP **443** (HTTPS)
(Port 22 is already open.)

**(b) The instance's own iptables** (Oracle Ubuntu images ship with a restrictive firewall) — do
this after you SSH in (next step):

```bash
sudo iptables -I INPUT 6 -m state --state NEW -p tcp --dport 80 -j ACCEPT
sudo iptables -I INPUT 6 -m state --state NEW -p tcp --dport 443 -j ACCEPT
sudo netfilter-persistent save
```

### 2.5 SSH in from Windows (PowerShell)

```powershell
ssh -i $env:USERPROFILE\.ssh\id_ed25519 ubuntu@<PUBLIC_IP>
```

### 2.6 Install Docker on the VM (run on the VM)

```bash
sudo apt-get update && sudo apt-get upgrade -y
curl -fsSL https://get.docker.com | sudo sh
sudo usermod -aG docker ubuntu
newgrp docker          # apply group without logging out
docker --version
docker compose version
```

### 2.7 Get the code onto the VM
**Option A — git (cleanest):**
```bash
sudo apt-get install -y git
git clone <your-repo-url> ClearCompliance
cd ClearCompliance
```

**Option B — copy from your PC** (run in **PowerShell**, excludes the huge `node_modules`):
```powershell
# Quick: tar up the repo without node_modules and scp it
cd C:\Users\matth\Dev
tar --exclude=node_modules --exclude=.git -czf clearcompliance.tgz ClearCompliance
scp -i $env:USERPROFILE\.ssh\id_ed25519 clearcompliance.tgz ubuntu@<PUBLIC_IP>:~
# then on the VM:  tar -xzf clearcompliance.tgz && cd ClearCompliance
```

### 2.8 Create production `.env` on the VM
```bash
cp .env.example .env
# generate fresh secrets (Docker image has node, or install nodejs):
openssl rand -hex 48     # -> JWT_SECRET
openssl rand -base64 32  # -> ENCRYPTION_KEY
openssl rand -hex 32     # -> CONNECTOR_SECRET_KEY
openssl rand -hex 16     # -> POSTGRES_PASSWORD
nano .env                # paste values; set NODE_ENV=production and CORS_ORIGIN=http://<PUBLIC_IP>
```

### 2.9 Build and launch (build happens ON ARM → Prisma "native" = ARM, all good)
```bash
docker compose build
docker compose --profile migrate up migrate
docker compose up -d
docker compose ps
docker compose logs -f api
```

### 2.10 Verify from your PC
```powershell
curl.exe http://<PUBLIC_IP>/health
Start-Process "http://<PUBLIC_IP>"
```

You now have a free, internet-reachable trial. Seed demo data if you want a populated walkthrough:
```bash
docker compose exec api pnpm demo:seed
```

---

## Part 3 — Optional: real domain + free HTTPS

The app handles tax data, so for anything beyond a private demo you want TLS.

1. Point a domain/subdomain's **A record** at the VM's public IP (any registrar; Cloudflare DNS is free).
2. Put **Caddy** in front for automatic Let's Encrypt certificates — add to `docker-compose.yml`:

```yaml
  caddy:
    image: caddy:2-alpine
    restart: unless-stopped
    ports: ["80:80", "443:443"]
    volumes:
      - ./Caddyfile:/etc/caddy/Caddyfile
      - caddy_data:/data
    depends_on: [webapp]
# add to top-level volumes:
#   caddy_data:
```

`Caddyfile`:
```
trial.yourdomain.com.au {
    reverse_proxy webapp:80
}
```
Then remove the `ports: ["80:80"]` from the `webapp` service so Caddy owns 80/443, and
`docker compose up -d`. Caddy fetches and renews certs automatically.

---

## Part 4 — Keep it free & safe

- **Stay in Always Free limits:** ≤4 ARM OCPUs / 24 GB RAM total, ≤200 GB block storage, 1 VM is plenty.
- **Set a $0.01 budget alarm** (Billing → Budgets) so you're emailed if anything ever bills.
- **Demo data only** on the public box; keep real client data for the funded AWS deployment.
- **Updates:** `cd ClearCompliance && git pull && docker compose build && docker compose --profile migrate up migrate && docker compose up -d`
- **When funded**, your existing `./scripts/deploy-aws.sh --env staging` path is ready to go — nothing here throws that away.

---

### Quick command reference (PowerShell, local)
```powershell
cd C:\Users\matth\Dev\ClearCompliance
docker compose build
docker compose --profile migrate up migrate
docker compose up -d
docker compose logs -f api
curl.exe http://localhost:3000/health
docker compose down
```
