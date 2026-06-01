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

## Start at logon / wake (Task Scheduler)

A hidden launcher avoids flashing a `cmd` window. From the project folder in PowerShell:

```powershell
Set-ExecutionPolicy -Scope Process Bypass
.\scripts\register-wake-task.ps1
```

That registers a **ClickCopy** task which:

- Runs **15 seconds after you sign in**
- Runs **10 seconds after wake from sleep**
- Uses `wscript.exe` + `scripts/start-hidden.vbs` (no console)
- Is marked **Hidden** in Task Scheduler
- Ignores duplicate starts if ClickCopy is already in the tray

Test it:

```powershell
Start-ScheduledTask -TaskName ClickCopy
```

Remove it:

```powershell
Unregister-ScheduledTask -TaskName ClickCopy -Confirm:$false
```

### Manual setup (Task Scheduler UI)

If you prefer the GUI:

1. Open **Task Scheduler** → **Create Task**
2. **General**: name `ClickCopy`, run only when you are logged on, check **Hidden**
3. **Triggers** → New:
   - **At logon** (optional delay: 15 seconds)
   - **On an event**: Log `System`, Source `Microsoft-Windows-Power-Troubleshooter`, Event ID `1` (resume from sleep), delay 10 seconds
4. **Actions** → New:
   - Program: `wscript.exe`
   - Arguments: `"C:\Users\Jamin\OneDrive\Documents\GitHub\ClickCopy\scripts\start-hidden.vbs"`
5. **Settings**: if the task is already running, **Do not start a new instance**
6. **Conditions**: uncheck “Start only on AC power” if you use a laptop on battery
