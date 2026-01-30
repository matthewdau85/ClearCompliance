# Video Recording Guide

This guide provides instructions for recording demo videos of ClearCompliance.

## Recording Tools

### Windows (Game Bar)
1. Press `Win + G` to open Game Bar
2. Click the camera icon or press `Win + Alt + R` to start recording
3. Press `Win + Alt + R` again to stop
4. Videos saved to `Videos/Captures`

**Settings:**
- Resolution: 1920x1080 (Full HD)
- Frame rate: 30 fps
- Audio: System audio + microphone

### macOS (Built-in)
1. Press `Cmd + Shift + 5` to open screenshot toolbar
2. Select "Record Entire Screen" or "Record Selected Portion"
3. Click "Record" to start
4. Click the stop button in menu bar to finish
5. Videos saved to Desktop

**Settings:**
- Resolution: Native display resolution
- Timer: None (start immediately)
- Microphone: Select external mic if available

### OBS Studio (Cross-platform, Optional)
For higher quality or more control:

1. Download from https://obsproject.com
2. Create a new Scene
3. Add Display Capture source
4. Configure output:
   - Resolution: 1920x1080
   - Frame rate: 30 fps
   - Encoder: x264 (software) or NVENC (hardware)
   - Bitrate: 6000 kbps

## Capture Settings

### Recommended Settings

| Setting | Value |
|---------|-------|
| Resolution | 1920x1080 (Full HD) |
| Frame Rate | 30 fps |
| Format | MP4 (H.264) |
| Audio | System + Mic |
| Bitrate | 6000+ kbps |

### Terminal Setup

For terminal-based demos:
1. Increase font size to 16-18pt
2. Use high-contrast theme (dark background, light text)
3. Set terminal width to ~120 characters
4. Clear terminal before each command: `clear`

### Browser Setup (Future Webapp)

For web interface demos:
1. Use 100% zoom (Cmd/Ctrl + 0)
2. Hide bookmarks bar
3. Use incognito/private mode for clean UI
4. Close other tabs

## Demo Script Alignment

Follow the steps in [DEMO_GUIDE.md](./DEMO_GUIDE.md) to ensure consistency across videos.

### Pre-Recording Checklist

- [ ] Demo environment running (`./scripts/demo-up.sh`)
- [ ] Terminal font size increased
- [ ] Environment variables exported (DEMO_TOKEN, etc.)
- [ ] Notes/script visible on second monitor (if available)
- [ ] Test audio levels
- [ ] Close notifications (Do Not Disturb mode)

### During Recording

1. **Pause briefly** after each command to let viewers read
2. **Narrate** what you're doing and why
3. **Highlight** key values in output (root hashes, status changes)
4. **Keep pace** steady - not too fast, not too slow

## Recommended Videos

### Video 1: Overview (2 minutes)

**Purpose:** Quick introduction for stakeholders

**Content:**
1. What ClearCompliance does (30s)
2. Quick demo: seed data -> view period -> lock (60s)
3. Key value proposition: tamper-proof compliance (30s)

**Script outline:**
- "ClearCompliance is an Australian PAYGW and GST compliance platform"
- "It creates cryptographically verifiable evidence of your tax obligations"
- [Show: period list, lock action, root hash]
- "Every transaction is hashed and linked, making tampering impossible"

### Video 2: Compliance Proof (6 minutes)

**Purpose:** Demonstrate the full compliance workflow

**Content:**
1. Setup and data import (1 min)
2. Review ledger entries (1 min)
3. Lock period and generate evidence (2 min)
4. Verify evidence pack (1 min)
5. Show audit trail (1 min)

**Script outline:**
- "Let's walk through a complete compliance cycle"
- [Run demo:scenario, show entries]
- "Now we lock the period to create an immutable snapshot"
- [Lock period, show rootHash]
- "The evidence pack contains all data with cryptographic proofs"
- [Generate evidence, run verify CLI]
- "Every action is recorded in the hash-chained audit log"
- [Show audit logs]

### Video 3: Regulator Access (4 minutes)

**Purpose:** Show how regulators access compliance data

**Content:**
1. Create regulator token (1 min)
2. Regulator views evidence (2 min)
3. Token expiry and security (1 min)

**Script outline:**
- "Regulators receive time-limited, scoped access tokens"
- [Create token, show expiry]
- "They can only view specific evidence packs - no write access"
- [Use regulator endpoint to view evidence]
- "Tokens automatically expire and all access is logged"
- [Show audit log of regulator access]

## Post-Recording

### Editing Tips

1. **Trim** dead air at start/end
2. **Speed up** long waits (if any)
3. **Add** title card with ClearCompliance logo
4. **Add** captions for key points (optional)

### File Naming

```
clearcompliance-demo-overview-v1.mp4
clearcompliance-demo-compliance-proof-v1.mp4
clearcompliance-demo-regulator-access-v1.mp4
```

### Storage

- Store originals in `/videos/raw/`
- Store edited versions in `/videos/final/`
- Keep project files if using video editor

## Troubleshooting

### Audio Issues
- Check microphone permissions in System Settings
- Use external microphone for better quality
- Record in quiet environment

### Performance Issues
- Close other applications during recording
- Use hardware encoding if available (GPU)
- Reduce resolution to 720p if needed

### Terminal Readability
- Increase contrast
- Use monospace font (Menlo, Consolas, JetBrains Mono)
- Avoid transparent terminal backgrounds
