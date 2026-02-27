# AWS Transition Guide — Desktop and Mobile

**Version:** 1.0
**Date:** 2026-02-16
**Audience:** Solo developer / small team deploying APGMS to AWS

---

## Overview

APGMS currently runs in two modes:

| Mode | How it works |
|------|-------------|
| **Desktop (standalone)** | Electron embeds PostgreSQL + Fastify API + React webapp locally |
| **Web (demo)** | React SPA with mock data, no backend required |

This guide describes how to transition to a **cloud-backed architecture** where:

- **AWS hosts the API and database** (ECS Fargate + RDS PostgreSQL)
- **Desktop app connects to the remote API** instead of running an embedded server
- **Mobile app (iOS + Android) connects to the same remote API** via Capacitor
- **Web app is served from CloudFront/S3** and also connects to the remote API

```
┌─────────────┐    ┌─────────────┐    ┌─────────────┐
│  Desktop    │    │  Mobile     │    │  Web        │
│  (Electron) │    │  (Capacitor)│    │  (Browser)  │
└──────┬──────┘    └──────┬──────┘    └──────┬──────┘
       │                  │                  │
       └──────────────────┼──────────────────┘
                          │
                   ┌──────▼──────┐
                   │   AWS ALB   │
                   │  (HTTPS)    │
                   └──────┬──────┘
                          │
                   ┌──────▼──────┐
                   │ ECS Fargate │
                   │ (Fastify)   │
                   └──────┬──────┘
                          │
              ┌───────────┼───────────┐
              │           │           │
         ┌────▼───┐  ┌───▼────┐  ┌──▼───────┐
         │  RDS   │  │ Redis  │  │ Secrets  │
         │ PG 15  │  │ Cache  │  │ Manager  │
         └────────┘  └────────┘  └──────────┘
```

---

## 1. Prerequisites

Before starting, ensure you have:

- [ ] AWS account with admin access
- [ ] AWS CLI v2 configured (`aws configure --region ap-southeast-2`)
- [ ] Domain name (e.g., `clearcompliance.com.au`) with DNS managed in Route 53
- [ ] SSL certificate via ACM for `api.clearcompliance.com.au` and `app.clearcompliance.com.au`
- [ ] Docker installed (for building container images)
- [ ] The AWS infrastructure deployed per `docs/operations/AWS_DEPLOYMENT_AND_ARCHITECTURE.md`

---

## 2. Server-Side Deployment

Follow the existing `AWS_DEPLOYMENT_AND_ARCHITECTURE.md` to deploy:

1. **VPC** — 3-tier subnets in `ap-southeast-2`
2. **RDS PostgreSQL 15** — Multi-AZ in production
3. **ElastiCache Redis 7** — For rate limiting and caching
4. **ECS Fargate** — Running the Fastify API container
5. **ALB** — HTTPS load balancer with health checks
6. **S3 + CloudFront** — Hosting the React webapp
7. **Secrets Manager** — DATABASE_URL, ENCRYPTION_KEY, JWT_SECRET

### API Endpoints After Deployment

| Endpoint | URL |
|----------|-----|
| API | `https://api.clearcompliance.com.au` |
| Webapp | `https://app.clearcompliance.com.au` |
| Health | `https://api.clearcompliance.com.au/health` |

### Required Environment Variables (Production)

```env
NODE_ENV=production
DATABASE_URL=<from Secrets Manager>
JWT_SECRET=<from Secrets Manager>
ENCRYPTION_KEY=<from Secrets Manager>
CONNECTOR_SECRET_KEY=<from Secrets Manager>
CORS_ORIGIN=https://app.clearcompliance.com.au
DEMO_MODE=false
CACHE_ENABLED=true
REDIS_HOST=<ElastiCache endpoint>
```

---

## 3. Desktop App — Cloud Mode

The desktop app currently embeds PostgreSQL and runs the API locally. For cloud mode, the desktop app becomes a **thin client** that connects to the remote AWS API.

### 3.1 Architecture Change

| Component | Standalone Mode | Cloud Mode |
|-----------|----------------|------------|
| PostgreSQL | Embedded (port 5499) | AWS RDS |
| API server | Local Fastify (port 3210) | AWS ECS via ALB |
| Webapp | Local files via `app://` protocol | Local files, API calls to AWS |
| Auth | Local JWT (random secret) | AWS-managed JWT (shared secret) |

### 3.2 Configuration

The desktop app determines the API URL through its preload script. In cloud mode, override the API URL:

**Option A: Build-time configuration**

Set `VITE_API_URL` when building the webapp for the desktop:

```bash
VITE_API_URL=https://api.clearcompliance.com.au \
  pnpm --filter webapp build
```

The built webapp will use the remote API URL. The desktop app still serves the static files locally but all API calls go to AWS.

**Option B: Runtime configuration (recommended)**

Create a config file at `%APPDATA%/apgms-desktop/config.json`:

```json
{
  "apiUrl": "https://api.clearcompliance.com.au",
  "mode": "cloud"
}
```

The desktop `main.js` reads this config and passes it to the preload script. When `mode: "cloud"`:

- Skip embedded PostgreSQL startup
- Skip Prisma migrations
- Skip local API server startup
- Set `window.desktop.apiUrl` to the remote URL
- Show "Connected to Cloud" in the splash screen

### 3.3 Implementation Steps

1. Add `mode` check to `desktop-app/main.js`:

```javascript
const configPath = path.join(USER_DATA, 'config.json');
let appMode = 'standalone'; // default
let remoteApiUrl = null;

try {
  const config = JSON.parse(fs.readFileSync(configPath, 'utf8'));
  if (config.mode === 'cloud' && config.apiUrl) {
    appMode = 'cloud';
    remoteApiUrl = config.apiUrl;
  }
} catch {
  // No config file — use standalone mode
}
```

2. In the startup sequence, skip local services when in cloud mode:

```javascript
if (appMode === 'cloud') {
  updateSplashStatus(30, 'Connecting to cloud');
  // Verify remote API is reachable
  await waitForRemoteApi(remoteApiUrl);
  API_PORT = 0; // Not used
} else {
  // Existing standalone startup (PG + API)
  await startPostgres();
  await runMigrations();
  startApi();
  await waitForApi();
}
```

3. Update the preload to use the remote URL:

```javascript
contextBridge.exposeInMainWorld('desktop', {
  isDesktop: true,
  platform: process.platform,
  version,
  displayVersion,
  apiPort: appMode === 'cloud' ? 0 : Number(apiPort),
  apiUrl: appMode === 'cloud' ? remoteApiUrl : `http://localhost:${apiPort}`,
  mode: appMode,
});
```

### 3.4 Desktop Cloud Mode Build

```bash
# Build the webapp with production API URL
cd /home/matth/src/ClearCompliance
VITE_API_URL=https://api.clearcompliance.com.au pnpm --filter webapp build

# Build the desktop app
cd desktop-app
node scripts/build.js

# Package for Windows
npm run package:win
```

The resulting installer creates a desktop app that:
- Shows the APGMS splash screen (Version 1.0)
- Connects to the AWS API at startup
- Authenticates via JWT (login/signup pages)
- Works offline for cached data viewing

### 3.5 Distribution

| Platform | Output | Size |
|----------|--------|------|
| Windows | `APGMS Setup 1.0.exe` | ~40 MB (no embedded PG) |
| macOS | `APGMS-1.0.dmg` | ~35 MB |
| Linux | `APGMS-1.0.AppImage` | ~35 MB |

Cloud mode installers are much smaller because they don't bundle PostgreSQL binaries.

---

## 4. Mobile App — iOS and Android

The mobile app is built with Capacitor, wrapping the same React webapp in a native shell.

### 4.1 Architecture

```
┌─────────────────────────┐
│      Mobile Device      │
│  ┌───────────────────┐  │
│  │  Capacitor Shell  │  │
│  │  ┌─────────────┐  │  │
│  │  │ React Webapp│  │  │
│  │  │ (HashRouter)│  │  │
│  │  └──────┬──────┘  │  │
│  └─────────┼─────────┘  │
└────────────┼────────────┘
             │ HTTPS
      ┌──────▼──────┐
      │  AWS ALB    │
      │  (API)      │
      └─────────────┘
```

- **No embedded server** — all API calls go to AWS
- **HashRouter** — used instead of BrowserRouter for Capacitor's file:// protocol
- **JWT auth** — same login/signup flow as web and desktop
- **Native splash screen** — Capacitor plugin shows splash on launch
- **Safe area padding** — CSS variables for iOS notch and Android navigation bar
- **Bottom tab bar** — 5-tab navigation replaces the desktop sidebar

### 4.2 Build for Android

```bash
cd /home/matth/src/ClearCompliance

# 1. Build the webapp for mobile
cd mobile-app
npm run build

# 2. Open in Android Studio
npx cap open android

# 3. Build release APK
cd android
./gradlew assembleRelease

# Output: mobile-app/android/app/build/outputs/apk/release/app-release.apk
```

**Signing the APK:**

```bash
# Generate a keystore (one-time)
keytool -genkey -v -keystore apgms-release.keystore \
  -alias apgms -keyalg RSA -keysize 2048 -validity 10000

# Configure signing in android/app/build.gradle
# See: https://developer.android.com/studio/publish/app-signing
```

### 4.3 Build for iOS (requires macOS)

```bash
cd /home/matth/src/ClearCompliance/mobile-app

# 1. Build webapp + sync
npm run build

# 2. Add iOS platform (first time only)
npx cap add ios

# 3. Open in Xcode
npx cap open ios

# In Xcode:
# - Set signing team
# - Set bundle ID: au.com.clearcompliance.apgms
# - Archive → Distribute → App Store / Ad Hoc
```

**WSL Limitation:** iOS builds require macOS with Xcode. Options:
- Use a Mac for iOS builds
- GitHub Actions with `macos-latest` runner
- Cloud build services (Codemagic, Bitrise)

### 4.4 Build for iOS via GitHub Actions (from WSL)

Add `.github/workflows/build-ios.yml`:

```yaml
name: Build iOS
on:
  workflow_dispatch:
    inputs:
      version:
        description: 'Version number'
        default: '1.0.0'
jobs:
  build:
    runs-on: macos-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: 20
      - run: npm install -g pnpm
      - run: pnpm install --frozen-lockfile
      - run: cd mobile-app && npm ci
      - run: cd mobile-app && npm run build
      - run: cd mobile-app && npx cap sync ios
      - uses: yukiarrr/ios-build-action@v1.12.0
        with:
          project-path: mobile-app/ios/App/App.xcodeproj
          workspace-path: mobile-app/ios/App/App.xcworkspace
          scheme: App
          export-method: ad-hoc
      - uses: actions/upload-artifact@v4
        with:
          name: apgms-ios-${{ inputs.version }}
          path: '*.ipa'
```

### 4.5 Mobile App Configuration

The mobile app reads the API URL from the build-time environment variable:

| File | Variable | Value |
|------|----------|-------|
| `apps/webapp/.env.mobile` | `VITE_API_URL` | `https://api.clearcompliance.com.au` |
| `apps/webapp/.env.mobile` | `VITE_DEMO_MODE` | `false` |
| `apps/webapp/.env.mobile` | `VITE_BASE_PATH` | `./` |

The build script (`mobile-app/scripts/build.js`) uses these values when building the webapp for mobile.

### 4.6 App Store Distribution

| Store | Requirements |
|-------|-------------|
| **Google Play** | Developer account ($25 one-time), signed AAB, privacy policy URL |
| **Apple App Store** | Developer account ($99/year), Xcode archive, App Store Connect listing |
| **Direct APK** | Host APK on website, users enable "Install from unknown sources" |

For internal/beta distribution:
- **Android:** Firebase App Distribution or direct APK
- **iOS:** TestFlight (via App Store Connect)

---

## 5. DNS and Domain Setup

### 5.1 Route 53 Records

| Record | Type | Value |
|--------|------|-------|
| `api.clearcompliance.com.au` | A (Alias) | ALB DNS name |
| `app.clearcompliance.com.au` | A (Alias) | CloudFront distribution |
| `clearcompliance.com.au` | A (Alias) | CloudFront distribution |

### 5.2 SSL Certificates (ACM)

| Certificate | Domain | Region |
|-------------|--------|--------|
| ALB | `api.clearcompliance.com.au` | `ap-southeast-2` |
| CloudFront | `app.clearcompliance.com.au`, `clearcompliance.com.au` | `us-east-1` (required) |

---

## 6. Authentication Flow

All three clients (desktop, mobile, web) use the same JWT authentication:

```
1. User opens app
2. Login page → POST /v1/auth/login { email, password }
3. Server returns { accessToken (15min), refreshToken (7 days) }
4. Client stores tokens in localStorage (web/desktop) or Preferences (mobile)
5. All API calls include: Authorization: Bearer <accessToken>
6. On 401 → POST /v1/auth/refresh { refreshToken }
7. On refresh failure → redirect to login
```

### 6.1 Token Storage by Platform

| Platform | Storage | Mechanism |
|----------|---------|-----------|
| Web | `localStorage` | Browser API |
| Desktop | `localStorage` | Chromium webview (same as web) |
| Mobile | `localStorage` | Capacitor webview (same as web) |

---

## 7. Migration Steps

### 7.1 Phase 1: Deploy AWS Infrastructure (Day 0-1)

Follow `docs/operations/AWS_DEPLOYMENT_AND_ARCHITECTURE.md` sections 3.5 (Implementation Plan).

Result: API running at `https://api.clearcompliance.com.au`

### 7.2 Phase 2: Deploy Web App (Day 1)

```bash
# Build webapp for production
VITE_API_URL=https://api.clearcompliance.com.au pnpm --filter webapp build

# Sync to S3
aws s3 sync apps/webapp/dist/ s3://clearcompliance-webapp-prod/ --delete

# Invalidate CloudFront cache
aws cloudfront create-invalidation \
  --distribution-id <DIST_ID> \
  --paths "/*"
```

Result: Web app at `https://app.clearcompliance.com.au`

### 7.3 Phase 3: Build Desktop Cloud Installer (Day 2)

```bash
# Build webapp with production API URL
VITE_API_URL=https://api.clearcompliance.com.au pnpm --filter webapp build

# Build desktop app
cd desktop-app && node scripts/build.js

# Package Windows installer
npm run package:win
```

Result: `APGMS Setup 1.0.exe` that connects to AWS

### 7.4 Phase 4: Build Mobile App (Day 2-3)

```bash
# Build mobile webapp
cd mobile-app && npm run build

# Build Android APK
cd android && ./gradlew assembleRelease

# Build iOS (on macOS or via CI)
npx cap open ios
# Archive in Xcode
```

Result: APK and IPA files ready for distribution

### 7.5 Phase 5: Data Migration (Day 3)

If users have existing data in the desktop embedded database:

```bash
# Export from desktop PostgreSQL
pg_dump -h 127.0.0.1 -p 5499 -U clearcompliance clearcompliance > backup.sql

# Import to AWS RDS
psql $DATABASE_URL < backup.sql
```

### 7.6 Phase 6: User Rollout (Week 1)

1. Create user accounts on the cloud system (signup or seed script)
2. Distribute the cloud desktop installer to Windows users
3. Distribute the APK/IPA to mobile users
4. Provide web URL to browser users
5. Monitor CloudWatch for errors and performance

---

## 8. Cost Summary

### Per-Client Costs

| Client | Infrastructure Cost | Distribution Cost |
|--------|-------------------|------------------|
| Web | Included in S3/CloudFront ($2-10/mo) | Free (URL) |
| Desktop | None (connects to shared API) | Free (installer download) |
| Mobile Android | None (connects to shared API) | $25 one-time (Play Store) |
| Mobile iOS | None (connects to shared API) | $99/year (App Store) |

### Server Costs (Shared)

See `AWS_DEPLOYMENT_AND_ARCHITECTURE.md` section 7 (Cost Estimates):
- **Staging:** ~$108/month
- **Production:** ~$512/month

---

## 9. Offline and Hybrid Considerations

### 9.1 Desktop Standalone Mode

The desktop app can still run in standalone mode with embedded PostgreSQL. Users without internet access can use the standalone installer. When connectivity is available, they can switch to cloud mode by creating a `config.json` file.

### 9.2 Mobile Offline

Capacitor's `@capacitor/preferences` plugin provides local key-value storage. For offline support:
- Cache recently viewed data in Preferences
- Queue actions (e.g., ledger entries) for sync when online
- Show "Offline" banner when API is unreachable

This is a future enhancement. The initial mobile release requires an active internet connection.

---

## 10. Security Checklist

Before going live, verify:

- [ ] JWT_SECRET is stored in Secrets Manager (not hardcoded)
- [ ] CORS_ORIGIN is set to specific domains (not `*`)
- [ ] HTTPS enforced on ALB (HTTP → HTTPS redirect)
- [ ] WAF rules enabled on ALB and CloudFront
- [ ] RDS is not publicly accessible
- [ ] Desktop cloud mode verifies SSL certificate
- [ ] Mobile app uses HTTPS for all API calls (androidScheme: 'https')
- [ ] Rate limiting is enabled on the API
- [ ] Demo mode is disabled (`DEMO_MODE=false`)
- [ ] Database backups are configured (30-day retention for production)

---

*AWS Transition Guide v1.0 — ClearCompliance APGMS*
*Date: 2026-02-16*
