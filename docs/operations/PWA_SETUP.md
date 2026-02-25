# Progressive Web App (PWA) Setup

**System:** ClearCompliance APGMS
**Date:** 18 February 2026
**Version:** v1.41.0

---

## What This Is

ClearCompliance is configured as a Progressive Web App (PWA). Users visit the webapp URL in a browser, install it to their device, and then launch it from their home screen or app menu — exactly like a native app. Once installed, the app runs in a standalone window with no address bar, no tabs, no bookmarks toolbar, and no browser controls visible.

The app files are served from AWS (CloudFront CDN backed by S3). API calls go to the backend on ECS via the Application Load Balancer. The service worker caches static assets locally so subsequent loads are near-instant, and provides limited offline capability.

---

## How It Works

### Architecture Overview

```
User's Device                           AWS Infrastructure
+--------------------+                  +-------------------------------+
|                    |    HTTPS          |                               |
|  Installed PWA     | ───────────────> |  CloudFront CDN               |
|  (standalone       |                  |    ├── S3 Bucket (webapp)      |
|   window, no       |                  |    │   ├── index.html          |
|   browser chrome)  |                  |    │   ├── manifest.webmanifest|
|                    |                  |    │   ├── sw.js (service worker)|
|  +---------------+ |                  |    │   ├── assets/*.js/.css    |
|  | Service Worker| |                  |    │   ├── icon-*.png          |
|  | (Workbox)     | |                  |    │   └── workbox-*.js        |
|  +---------------+ |                  |    │                           |
|                    |    HTTPS          |    └── ALB (API proxy)        |
|  API calls ───────────────────────>   |        └── ECS Fargate        |
|                    |                  |            └── api-gateway     |
+--------------------+                  +-------------------------------+
```

### Installation Flow

1. User navigates to `https://app.clearcompliance.com.au` in their browser
2. Browser downloads `index.html`, which references `manifest.webmanifest`
3. Browser reads the manifest: sees `"display": "standalone"`, valid icons, and a registered service worker
4. Browser determines the app is installable and shows an install prompt:
   - **Chrome/Edge (desktop):** Install icon appears in the address bar
   - **Chrome (Android):** "Add to Home Screen" mini-infobar or menu option
   - **Safari (iOS):** User taps Share > "Add to Home Screen" (no automatic prompt)
5. The `InstallPrompt` component also shows a banner with an "Install" button
6. User accepts the install
7. App icon is added to home screen / Start Menu / Dock / app launcher
8. Subsequent launches open a standalone window — no address bar, no browser UI

### What "Standalone" Means

The web app manifest declares `"display": "standalone"`. When installed and launched:

| Feature | Shown? |
|---------|--------|
| Address bar / URL bar | No |
| Browser tabs | No |
| Bookmarks bar | No |
| Navigation buttons (back/forward) | No |
| Browser menu | No |
| Status bar (mobile) | Yes, themed with `#1c1e2d` |
| Title bar (desktop) | Yes, shows "ClearCompliance" |
| App icon in taskbar/dock | Yes, uses `icon-512.png` |

The app has its own entry in the OS task switcher, separate from the browser.

---

## Component Breakdown

### 1. Web App Manifest

**File:** Auto-generated at `dist/manifest.webmanifest` by `vite-plugin-pwa`
**Source config:** `apps/webapp/vite.config.ts` (VitePWA plugin)

The manifest tells the browser how to install and display the app:

```json
{
  "name": "ClearCompliance",
  "short_name": "ClearCompliance",
  "description": "Tax obligations. Clearly handled.",
  "start_url": "/",
  "display": "standalone",
  "background_color": "#ffffff",
  "theme_color": "#1c1e2d",
  "scope": "/",
  "orientation": "any",
  "categories": ["finance", "business", "productivity"],
  "icons": [
    { "src": "/icon-192.png", "sizes": "192x192", "type": "image/png", "purpose": "any" },
    { "src": "/icon-512.png", "sizes": "512x512", "type": "image/png", "purpose": "any" },
    { "src": "/icon-maskable-512.png", "sizes": "512x512", "type": "image/png", "purpose": "maskable" }
  ]
}
```

| Field | Purpose |
|-------|---------|
| `display: "standalone"` | Removes all browser chrome when launched from home screen |
| `start_url: "/"` | App always opens at the dashboard, not the last visited URL |
| `scope: "/"` | App controls all routes under the domain |
| `theme_color: "#1c1e2d"` | Colours the status bar (mobile) and title bar (desktop) |
| `background_color: "#ffffff"` | Splash screen background while app loads |
| `orientation: "any"` | Supports both portrait and landscape |
| `icons` (maskable) | Android Adaptive Icons — logo is shrunk to 80% safe zone so it isn't cropped by circular/squircle launchers |

### 2. Service Worker

**Generated at:** `dist/sw.js` by `vite-plugin-pwa` (powered by Workbox)
**Registration:** `apps/webapp/src/main.tsx`

The service worker is required for PWA installability and provides caching:

#### Registration Logic (`main.tsx`)

```
Browser supports SW?  ──no──>  Skip (graceful fallback)
                      │
                     yes
                      │
Running in production?  ──no──>  Skip (no SW in dev mode)
                        │
                       yes
                        │
Running on Capacitor native?  ──yes──>  Skip (native apps use file://)
                              │
                             no
                              │
Register SW via virtual:pwa-register
  ├── immediate: true (don't wait for page load)
  ├── autoUpdate: true (no user prompt needed)
  └── Poll for updates every 1 hour
```

#### Caching Strategies (Workbox)

**Precache (install-time):** All built assets matching `**/*.{js,css,html,ico,png,svg,woff,woff2}` are precached when the service worker first installs. This is ~1.8 MB (48 entries) and includes every page, component, and icon.

**Runtime caching (on-demand):**

| URL Pattern | Strategy | Cache Name | Max Age | Purpose |
|-------------|----------|------------|---------|---------|
| `/v1/*` or `/api/*` | NetworkFirst | `api-cache` | 1 hour | API responses — always try network first, fall back to cache if offline (10s timeout) |
| `/assets/*` | CacheFirst | `assets-cache` | 1 year | Vite fingerprinted JS/CSS bundles — content-hashed filenames, safe to cache indefinitely |
| `*.png/svg/jpg/...` | CacheFirst | `images-cache` | 30 days | Connector logos, icons, and images |

**NetworkFirst** means the app always fetches fresh API data when online. If the network fails or takes longer than 10 seconds, the service worker serves the last cached response. This ensures compliance data is current while providing resilience.

**CacheFirst** means static assets are served from cache immediately (fast) and the network is only checked if the asset isn't cached. Since Vite fingerprints filenames (e.g. `index-DtYq7vif.js`), a new build produces new filenames and the old cache entries expire naturally.

#### Auto-Update Behaviour

When a new version is deployed to S3/CloudFront:

1. Browser checks `sw.js` (served with `no-cache` headers)
2. If `sw.js` content has changed, browser downloads the new service worker
3. New SW installs in the background and precaches updated assets
4. `registerType: 'autoUpdate'` activates the new SW immediately (no user prompt)
5. On next page navigation, the updated assets are served
6. The app also proactively checks for updates every 1 hour via `registration.update()`

### 3. PWA Icons

**Source:** `desktop-app/icons/icon.png` (512x512, the ClearCompliance logo)
**Location:** `apps/webapp/public/`

| File | Size | Purpose |
|------|------|---------|
| `icon-192.png` | 192x192 | Standard PWA icon (Android home screen, Chrome install dialog) |
| `icon-512.png` | 512x512 | High-resolution icon (splash screens, app info, Windows Start Menu) |
| `icon-maskable-512.png` | 512x512 | Android Adaptive Icon variant — logo shrunk to 80% with transparent safe zone so Android launchers can apply their own shape (circle, squircle, rounded square) without cropping the logo |
| `apple-touch-icon.png` | 180x180 | iOS home screen icon (Safari ignores manifest icons on older iOS) |

Generated from the 512x512 source using ImageMagick:
```bash
convert icon.png -resize 192x192 icon-192.png
convert icon.png -resize 410x410 -gravity center -background none -extent 512x512 icon-maskable-512.png
convert icon.png -resize 180x180 apple-touch-icon.png
```

### 4. HTML Meta Tags

**File:** `apps/webapp/index.html`

```html
<meta name="theme-color" content="#1c1e2d" />
<meta name="apple-mobile-web-app-capable" content="yes" />
<meta name="apple-mobile-web-app-status-bar-style" content="black-translucent" />
<meta name="apple-mobile-web-app-title" content="ClearCompliance" />
<link rel="apple-touch-icon" href="/apple-touch-icon.png" />
```

| Tag | Purpose |
|-----|---------|
| `theme-color` | Colours the browser toolbar (before install) and status bar (after install) to dark navy |
| `apple-mobile-web-app-capable` | Enables standalone mode on iOS Safari (older versions that don't read the manifest) |
| `apple-mobile-web-app-status-bar-style` | `black-translucent` — status bar overlays app content with dark text on iOS |
| `apple-mobile-web-app-title` | App name shown under the home screen icon on iOS |
| `apple-touch-icon` | 180x180 icon for iOS home screen (Safari uses this, not manifest icons, on iOS <16.4) |

The `<link rel="manifest" href="/manifest.webmanifest">` tag is injected automatically by `vite-plugin-pwa` at build time — it does not appear in the source HTML.

### 5. Install Prompt Banner

**File:** `apps/webapp/src/components/pwa/InstallPrompt.tsx`
**Mounted in:** `apps/webapp/src/components/layout/Layout.tsx`

A dismissible banner that appears inside the authenticated app layout:

**On Chrome/Edge/Android:**
- Intercepts the `beforeinstallprompt` browser event
- Shows a banner: "Install ClearCompliance — Install for quick access, no app store needed"
- "Install" button triggers the native browser install dialog
- "Not now" button dismisses and saves preference to `localStorage`

**On iOS Safari:**
- Detects iOS via user agent (`/iPad|iPhone|iPod/`)
- Shows: "Tap the Share button, then Add to Home Screen for quick access"
- Dismissible with the same localStorage persistence

**Not shown when:**
- Running on Capacitor native (already installed as native app)
- Already running in standalone mode (already installed as PWA)
- User previously dismissed the banner (`pwa-install-dismissed` key in localStorage)

---

## AWS Deployment

### How the Bootstrap Script Provisions PWA Infrastructure

Running `scripts/aws-bootstrap.sh` sets up everything needed:

```bash
./scripts/aws-bootstrap.sh --env production --domain clearcompliance.com.au
```

**Phase 6 (Terraform)** creates:
- S3 bucket (`clearcompliance-prod-webapp`) for static files
- CloudFront distribution with CDN edge caching
- ACM certificates for HTTPS
- ALB for API traffic

**Phase 7 (Build)** compiles the webapp:
- `VITE_API_URL` is set to `https://api.clearcompliance.com.au`
- `vite build` generates: `index.html`, `manifest.webmanifest`, `sw.js`, `workbox-*.js`, fingerprinted `assets/`, and all icons
- The API URL is baked into the JavaScript bundle at compile time

**Phase 10 (Upload)** deploys to S3 with correct cache headers:

| Files | S3 Cache-Control | CloudFront TTL | Reason |
|-------|------------------|----------------|--------|
| `sw.js`, `workbox-*.js` | `no-cache, no-store, must-revalidate` | 0 (zero TTL) | Must never be cached — stale SW prevents updates |
| `index.html` | `public, max-age=300` | 5 minutes | Short cache so new deployments propagate quickly |
| `manifest.webmanifest` | `public, max-age=300` | 5 minutes | Icon/name changes propagate within minutes |
| `assets/*.js`, `assets/*.css` | `public, max-age=31536000, immutable` | 1 year | Content-hashed filenames — safe to cache forever |
| `*.png`, `*.ico`, `*.svg` | `public, max-age=31536000, immutable` | 1 year | Static icons and images |

After upload, CloudFront invalidation clears `/index.html`, `/manifest.webmanifest`, and `/sw.js` at all edge locations so the new version is immediately available worldwide.

### CloudFront Cache Behaviours

**File:** `infra/terraform/modules/cdn/main.tf`

CloudFront evaluates path patterns in order. The PWA-relevant behaviours are:

```
Request path          Matched behaviour       TTL
────────────────────  ────────────────────    ─────────
/sw.js                sw.js (exact)           0 (never cached)
/assets/index-*.js    /assets/* (prefix)      1 year
/api/v1/periods       /api/* (prefix)         0 (passthrough to ALB)
/icon-512.png         default                 5 min
/manifest.webmanifest default                 5 min
/                     default                 5 min
```

The `sw.js` zero-TTL behaviour is critical. If CloudFront cached the service worker, users would be stuck on old app versions until the cache expired — potentially hours or days.

### nginx (Docker Compose / Self-Hosted)

**File:** `apps/webapp/nginx.conf`

When running via Docker Compose (not CloudFront), nginx provides equivalent cache headers:

```
/sw.js, /workbox-*.js     → no-cache, no-store, must-revalidate
/manifest.webmanifest      → public, max-age=3600 (1 hour)
*.js, *.css, *.png, etc.   → public, immutable, 1 year
/*                          → SPA fallback to index.html
```

The nginx config also sets the correct MIME type for the manifest (`application/manifest+json`).

---

## CI/CD Pipeline

**File:** `.github/workflows/deploy-aws.yml`

The GitHub Actions deploy workflow handles PWA files correctly:

1. **Build job:** Runs `vite build` which generates `manifest.webmanifest`, `sw.js`, and `workbox-*.js`
2. **Deploy webapp job:** Syncs to S3 with split cache headers (same logic as bootstrap script)
3. **CloudFront invalidation:** Clears `/index.html`, `/manifest.webmanifest`, and `/sw.js`
4. **Smoke test:** Checks webapp URL returns HTTP 200

After deployment, the update timeline is:
- Edge cache cleared immediately (invalidation)
- Users with app open: service worker detects update within 1 hour (polling interval)
- Users launching app: get new version immediately (SW checks on page load)

---

## Platform Compatibility

| Platform | Install Method | Standalone Mode | Notes |
|----------|---------------|-----------------|-------|
| Windows (Chrome) | Address bar install icon | Full standalone window | Best experience — title bar themed |
| Windows (Edge) | Address bar install icon | Full standalone window | Same as Chrome |
| macOS (Chrome) | Address bar install icon | Full standalone window | Also available via Chrome > Install |
| macOS (Safari 17+) | File > Add to Dock | Full standalone window | Requires macOS Sonoma or later |
| Linux (Chrome) | Address bar install icon | Full standalone window | Creates .desktop entry |
| Android (Chrome) | "Install app" from menu or install banner | Full standalone, themed status bar | Maskable icon adapts to launcher shape |
| iOS (Safari 16.4+) | Share > Add to Home Screen | Full standalone, no Safari UI | No automatic install prompt — user must manually add |
| iOS (Safari <16.4) | Share > Add to Home Screen | Standalone via apple-mobile-web-app-capable | Older meta tag fallback, limited PWA features |

### Limitations

- **iOS Safari** does not fire the `beforeinstallprompt` event. The InstallPrompt component detects iOS and shows a manual instruction banner instead.
- **Firefox** does not support PWA installation on desktop. Mobile Firefox has limited support on Android.
- **Service workers require HTTPS.** The app cannot be installed from `http://` (except `localhost` for development).
- **Capacitor native builds** skip service worker registration entirely — the PWA code has no effect when running as a native iOS/Android app.

---

## File Reference

### Modified Files

| File | Change |
|------|--------|
| `apps/webapp/vite.config.ts` | Added `VitePWA` plugin with manifest and Workbox caching config |
| `apps/webapp/index.html` | Added PWA meta tags (theme-color, apple-mobile-web-app-*, apple-touch-icon) |
| `apps/webapp/src/main.tsx` | Added service worker registration with Capacitor detection |
| `apps/webapp/src/vite-env.d.ts` | Added `vite-plugin-pwa/client` type reference |
| `apps/webapp/nginx.conf` | Added SW no-cache block and manifest MIME type |
| `apps/webapp/src/components/layout/Layout.tsx` | Added `<InstallPrompt />` component |
| `infra/terraform/modules/cdn/main.tf` | Added `sw.js` zero-TTL cache behaviour |
| `scripts/aws-bootstrap.sh` | Fixed S3 upload cache headers for SW and manifest |
| `.github/workflows/deploy-aws.yml` | Fixed CloudFront invalidation paths |

### New Files

| File | Purpose |
|------|---------|
| `apps/webapp/public/icon-192.png` | PWA icon (192x192) for home screens and install dialogs |
| `apps/webapp/public/icon-512.png` | PWA icon (512x512) for splash screens and high-DPI displays |
| `apps/webapp/public/icon-maskable-512.png` | Android Adaptive Icon with safe-zone padding |
| `apps/webapp/public/apple-touch-icon.png` | iOS home screen icon (180x180) |
| `apps/webapp/src/components/pwa/InstallPrompt.tsx` | Install banner component |

### Auto-Generated at Build Time

| File | Generated By |
|------|-------------|
| `dist/manifest.webmanifest` | `vite-plugin-pwa` from config in `vite.config.ts` |
| `dist/sw.js` | `vite-plugin-pwa` (Workbox generateSW mode) |
| `dist/workbox-*.js` | Workbox runtime library chunk |

### Dependencies Added

| Package | Version | Type |
|---------|---------|------|
| `vite-plugin-pwa` | ^1.2.0 | devDependency |
| `workbox-window` | ^7.3.0 | devDependency |

---

## Verification Checklist

### Local Development

```bash
# Build production bundle
pnpm --filter @clearcompliance/webapp build

# Verify PWA outputs exist
ls dist/manifest.webmanifest dist/sw.js dist/workbox-*.js dist/icon-*.png

# Preview production build locally
pnpm --filter @clearcompliance/webapp preview
# Open http://localhost:4173 in Chrome
```

Then in Chrome DevTools:
- **Application > Manifest:** Shows "ClearCompliance", `display: standalone`, 3 icons
- **Application > Service Workers:** Shows "Activated and running"
- **Application > Cache Storage:** Shows `workbox-precache-v2-*` with 48 entries
- **Address bar:** Shows install icon (desktop Chrome/Edge)

### After AWS Deployment

1. Navigate to `https://app.clearcompliance.com.au`
2. Check response headers:
   - `sw.js` → `Cache-Control: no-cache`
   - `manifest.webmanifest` → `Content-Type: application/manifest+json`
   - `assets/*.js` → `Cache-Control: public, max-age=31536000, immutable`
3. Install the app → verify no address bar in standalone window
4. Deploy a new version → verify the installed app updates within 1 hour
5. Run Lighthouse PWA audit → all green checkmarks

### Lighthouse PWA Audit

In Chrome DevTools > Lighthouse > Select "Progressive Web App":

Expected passing checks:
- Registers a service worker that controls page and start_url
- Web app manifest meets installability requirements
- Configured for a custom splash screen
- Sets a theme color for the address bar
- Provides a valid apple-touch-icon
- Service worker caches start_url for offline access
- Content is sized correctly for the viewport

---

## Troubleshooting

### App won't install
- Ensure HTTPS is working (PWAs require HTTPS or localhost)
- Check `manifest.webmanifest` is served with `application/manifest+json` MIME type
- Verify service worker is registered (DevTools > Application > Service Workers)
- Run Lighthouse PWA audit to identify specific failures

### Users stuck on old version
- Verify `sw.js` is served with `no-cache` headers (not cached at CDN or browser level)
- Invalidate CloudFront: `aws cloudfront create-invalidation --distribution-id <ID> --paths "/sw.js" "/index.html" "/manifest.webmanifest"`
- As a last resort, users can clear site data: DevTools > Application > Storage > Clear site data

### iOS not showing standalone mode
- Verify `<meta name="apple-mobile-web-app-capable" content="yes">` is in `index.html`
- User must use Share > "Add to Home Screen" — iOS has no automatic install prompt
- If added to home screen but still shows Safari UI, check the meta tag is present in the served HTML (not just the source)

### Service worker errors on Capacitor native
- Should not happen — `main.tsx` skips SW registration when `window.Capacitor.isNativePlatform()` returns true
- If errors appear, check that the Capacitor detection is running before the registration code
