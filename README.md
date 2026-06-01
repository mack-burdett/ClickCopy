# ClickCopy

Personal Electron app for one-click clipboard snippets while developing.

Click a square to copy. Close the window and it stays in the system tray.

## Setup

```bash
npm install
npm start
```

## Usage

1. Click **+ Add** and give the snippet a short label plus the full text.
2. Check **Encrypt with Windows credential store** for API keys and other secrets.
3. Click a tile to copy immediately.
4. Click **edit** on a tile to change or delete it.

Data is stored locally at:

`%APPDATA%/clickcopy/snippets.json`

Encrypted snippet bodies use Electron `safeStorage`, which ties decryption to your Windows user account.

## Notes

- Closing the window hides the app; use the tray icon to show it again.
- This is private/local-only by design — no sync, no telemetry, no accounts.

## App icon

Put `assets/icon.ico` (or `icon.png`) in the project for the taskbar/window icon. Optional `assets/tray.png` for the tray. See [assets/README.md](assets/README.md) for extracting a generic Windows system icon.
