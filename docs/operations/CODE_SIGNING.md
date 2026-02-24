# Code Signing Guide

> Version 1.37.0 | 2026-02-19

---

## What Is Code Signing?

Code signing is the process of digitally signing an executable (.exe, .msi, .dmg) with a certificate that cryptographically proves who built it. It is completely separate from the Ed25519 evidence pack signing used within the ClearCompliance application — code signing authenticates the *installer*, not the compliance data.

---

## Why It Matters

### Without a Code Signing Certificate

- **Windows SmartScreen** displays "Windows protected your PC — Unknown publisher" on first install
- Users must click "More info" then "Run anyway" to proceed
- Some corporate environments block unsigned executables entirely
- Antivirus software (Windows Defender, Norton, etc.) may flag the exe as suspicious or quarantine it
- Enterprise IT departments will reject unsigned software

### With a Code Signing Certificate

- Installer shows "Verified publisher: ClearCompliance Pty Ltd" (or your registered business name)
- SmartScreen does not block installation (after reputation builds)
- Antivirus treats the executable as trusted
- Enterprise procurement and IT security teams accept it

---

## Certificate Types

| Type | Cost (Annual) | Verification | SmartScreen Reputation | Hardware Token |
|---|---|---|---|---|
| OV (Organisation Validation) | $200 - $400 | Business registration (ABN) + domain | Builds over time (weeks/months) | Not required |
| EV (Extended Validation) | $400 - $600 | Business registration + identity + address | Immediate | Required (USB key) |

### OV Certificate

- Verifies your organisation exists (ABN lookup, domain ownership)
- Issued in 1-3 business days
- SmartScreen reputation starts at zero — early users still see warnings until enough installs accumulate
- Sufficient for beta/early-stage distribution

### EV Certificate

- Full identity verification (business registration, physical address, authorised signatory)
- Issued in 3-10 business days
- **Immediate SmartScreen trust** — no warning from the first install
- Requires a physical hardware token (USB key) to sign; cannot be stored as a file
- Recommended for production distribution

---

## Certificate Providers

| Provider | OV Price | EV Price | Notes |
|---|---|---|---|
| DigiCert | ~$350/yr | ~$500/yr | Industry standard, fast issuance |
| Sectigo (Comodo) | ~$200/yr | ~$400/yr | Budget-friendly, widely trusted |
| GlobalSign | ~$250/yr | ~$450/yr | Good AU support |
| SSL.com | ~$200/yr | ~$350/yr | Competitive pricing |

Prices are approximate and vary by reseller. Multi-year discounts are common (20-30% off for 3-year terms).

---

## Requirements for Purchase

To obtain either OV or EV, you will need:

1. **Registered Australian business** — ABN registered with ASIC
2. **Domain ownership** — verified via DNS or email (e.g. admin@clearcompliance.com.au)
3. **Contact details** — phone number verifiable via public directory
4. **For EV only**: Government-issued ID of an authorised signatory, physical business address verification

---

## How electron-builder Uses Certificates

The desktop build pipeline (`desktop-app/`) already attempts to sign via `signtool.exe` during the Windows packaging step. It currently skips signing because no certificate is configured:

```
signing with signtool.exe  path=dist/win-unpacked/APGMS.exe
no signing info identified, signing is skipped
```

### Configuring Signing

Set these environment variables before running the build:

```bash
# For file-based certificate (OV .pfx file)
export CSC_LINK=/path/to/certificate.pfx
export CSC_KEY_PASSWORD=your-certificate-password

# Then build as normal
cd desktop-app && npm run package:win
```

For EV certificates with hardware tokens:

```bash
# EV uses Windows Certificate Store (signtool auto-detects the token)
export CSC_LINK=  # leave empty
export WIN_CSC_LINK=  # leave empty
# signtool.exe will prompt for the hardware token PIN
```

### CI/CD Signing

For automated builds in GitHub Actions:

```yaml
- name: Package Windows
  env:
    CSC_LINK: ${{ secrets.WIN_CSC_LINK }}
    CSC_KEY_PASSWORD: ${{ secrets.WIN_CSC_KEY_PASSWORD }}
  run: cd desktop-app && npm run package:win
```

Store the .pfx file as a base64-encoded GitHub secret. For EV tokens in CI, services like Azure SignTool or DigiCert KeyLocker provide cloud-based signing without a physical USB token.

---

## macOS Code Signing & Notarisation

If macOS builds are needed in future:

| Requirement | Cost | Notes |
|---|---|---|
| Apple Developer Program | $149/yr (AU) | Required for signing and notarisation |
| Developer ID Application certificate | Included | Generated in Apple Developer portal |
| Notarisation | Free | Apple scans the app and issues a stapled ticket |

Without notarisation, macOS Gatekeeper blocks the app entirely ("app is damaged and can't be opened"). Unlike Windows, there is no "Run anyway" option on modern macOS.

```bash
# macOS signing env vars for electron-builder
export CSC_LINK=/path/to/mac-certificate.p12
export CSC_KEY_PASSWORD=your-mac-cert-password
export APPLE_ID=your-apple-id@email.com
export APPLE_APP_SPECIFIC_PASSWORD=xxxx-xxxx-xxxx-xxxx
export APPLE_TEAM_ID=XXXXXXXXXX
```

---

## When to Sign

| Stage | Recommendation |
|---|---|
| Local development & testing | No signing needed |
| Internal demo to stakeholders | No signing needed (warn about SmartScreen) |
| Beta distribution (< 50 users) | OV certificate minimum |
| Public distribution / production | EV certificate recommended |
| Enterprise sales | EV certificate required (procurement will ask) |

---

## Current State

- **Windows exe**: Built and packaged, unsigned (`APGMS Setup 1.37.0.exe`, 144 MB)
- **macOS**: Not yet built (requires macOS host for Electron packaging)
- **Mobile (Android APK)**: Signed with debug key; production requires Google Play signing key
- **electron-builder config**: Already wired for signing — just needs certificate environment variables

---

## Action Items

| # | Action | Priority | Estimated Cost |
|---|---|---|---|
| 1 | Purchase OV code signing certificate | Before beta distribution | $200 - $400/yr |
| 2 | Configure `CSC_LINK` + `CSC_KEY_PASSWORD` in build environment | After certificate purchase | $0 |
| 3 | Upgrade to EV certificate | Before production launch | $400 - $600/yr |
| 4 | Set up CI/CD signing in GitHub Actions | When CI pipeline runs packaging | $0 (secrets config) |
| 5 | Apple Developer Program enrolment | When macOS build is needed | $149/yr |
