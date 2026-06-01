# App icons

Drop icon files here and restart the app (`npm start`).

| File | Purpose |
|------|---------|
| `icon.ico` or `icon.png` | Taskbar, window title bar, Alt+Tab |
| `tray.png` or `tray.ico` | System tray (optional; falls back to `icon.*`) |

**Recommended sizes**

- `icon.ico` — multi-size ICO (16, 32, 48, 256) for Windows
- `tray.png` — 16×16 or 32×32, simple silhouette (tray icons are tiny)

## Using a generic Windows system icon

1. Install [Resource Hacker](http://www.angusj.com/resourcehacker/) (free).
2. Open a Windows icon DLL, e.g. `C:\Windows\System32\imageres.dll` or `shell32.dll`.
3. Browse icons — clipboard/document-style icons work well for ClickCopy.
4. Right-click an icon → **Save [icon] resource to a .ico file**.
5. Save as `assets/icon.ico` in this project.
6. Restart ClickCopy.

Alternatively, export any PNG and convert it at [convertico.com](https://convertico.com/) → save as `assets/icon.ico`.

The app picks up `assets/icon.ico` (or `.png`) automatically; no code changes needed after that.
