const {
  app,
  BrowserWindow,
  clipboard,
  ipcMain,
  Menu,
  Tray,
  nativeImage,
  safeStorage,
} = require('electron');
const fs = require('fs');
const path = require('path');
const { randomUUID } = require('crypto');

const SNIPPETS_FILE = 'snippets.json';

let mainWindow = null;
let tray = null;

function snippetsPath() {
  return path.join(app.getPath('userData'), SNIPPETS_FILE);
}

function compareLabels(a, b) {
  return a.label.localeCompare(b.label, undefined, {
    numeric: true,
    sensitivity: 'base',
  });
}

function readStore() {
  const filePath = snippetsPath();
  if (!fs.existsSync(filePath)) {
    return { sortMode: 'alpha', items: [] };
  }

  try {
    const raw = fs.readFileSync(filePath, 'utf8');
    const data = JSON.parse(raw);

    if (Array.isArray(data)) {
      const store = { sortMode: 'alpha', items: data };
      writeStore(store);
      return store;
    }

    return {
      sortMode: data.sortMode === 'manual' ? 'manual' : 'alpha',
      items: Array.isArray(data.items) ? data.items : [],
    };
  } catch {
    return { sortMode: 'alpha', items: [] };
  }
}

function writeStore(store) {
  fs.mkdirSync(app.getPath('userData'), { recursive: true });
  fs.writeFileSync(snippetsPath(), JSON.stringify(store, null, 2), 'utf8');
}

function orderedItems(store) {
  const items = [...store.items];
  if (store.sortMode === 'manual') {
    return items.sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
  }
  return items.sort(compareLabels);
}

function assignManualOrder(items) {
  items.forEach((item, index) => {
    item.order = index;
  });
  return items;
}

function listPublicSnippets() {
  const store = readStore();
  return orderedItems(store).map(toPublicSnippet);
}

function decryptText(snippet) {
  if (!snippet.encrypted) {
    return snippet.text;
  }
  if (!safeStorage.isEncryptionAvailable()) {
    throw new Error('OS encryption is unavailable for this snippet.');
  }
  return safeStorage.decryptString(Buffer.from(snippet.text, 'base64'));
}

function encryptText(text) {
  if (!safeStorage.isEncryptionAvailable()) {
    throw new Error('OS encryption is unavailable on this machine.');
  }
  return safeStorage.encryptString(text).toString('base64');
}

function toPublicSnippet(snippet) {
  return {
    id: snippet.id,
    label: snippet.label,
    encrypted: Boolean(snippet.encrypted),
    preview: snippet.encrypted ? '••••••••' : snippet.text.slice(0, 80),
  };
}

const ASSETS_DIR = path.join(__dirname, 'assets');

function resolveIconPath(baseName) {
  for (const ext of ['ico', 'png']) {
    const filePath = path.join(ASSETS_DIR, `${baseName}.${ext}`);
    if (fs.existsSync(filePath)) {
      return filePath;
    }
  }
  return null;
}

function loadIconImage(baseName) {
  const filePath = resolveIconPath(baseName);
  if (!filePath) {
    return null;
  }
  const image = nativeImage.createFromPath(filePath);
  return image.isEmpty() ? null : image;
}

function getWindowIcon() {
  return loadIconImage('icon');
}

function getTrayIcon() {
  const trayIcon = loadIconImage('tray') || loadIconImage('icon');
  if (trayIcon) {
    const size = process.platform === 'win32' ? 16 : 22;
    return trayIcon.resize({ width: size, height: size });
  }

  // Fallback when no assets/icon.* file exists yet
  return nativeImage.createFromDataURL(
    'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAABAAAAAQCAYAAAAf8/9hAAAAFklEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg=='
  );
}

function createWindow() {
  const windowIcon = getWindowIcon();
  mainWindow = new BrowserWindow({
    width: 960,
    height: 600,
    minWidth: 320,
    minHeight: 280,
    show: false,
    autoHideMenuBar: true,
    title: 'ClickCopy',
    icon: windowIcon || resolveIconPath('icon'),
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  mainWindow.loadFile('index.html');

  mainWindow.once('ready-to-show', () => {
    mainWindow.show();
  });

  mainWindow.on('close', (event) => {
    if (!app.isQuitting) {
      event.preventDefault();
      mainWindow.hide();
    }
  });
}

function createTray() {
  const icon = getTrayIcon();
  tray = new Tray(icon);
  tray.setToolTip('ClickCopy');

  const contextMenu = Menu.buildFromTemplate([
    {
      label: 'Show ClickCopy',
      click: () => {
        mainWindow.show();
        mainWindow.focus();
      },
    },
    { type: 'separator' },
    {
      label: 'Quit',
      click: () => {
        app.isQuitting = true;
        app.quit();
      },
    },
  ]);

  tray.setContextMenu(contextMenu);
  tray.on('click', () => {
    if (mainWindow.isVisible()) {
      mainWindow.hide();
    } else {
      mainWindow.show();
      mainWindow.focus();
    }
  });
}

ipcMain.handle('snippets:list', () => listPublicSnippets());

ipcMain.handle('snippets:get', (_event, id) => {
  const snippet = readStore().items.find((s) => s.id === id);
  if (!snippet) {
    return null;
  }
  return {
    id: snippet.id,
    label: snippet.label,
    text: decryptText(snippet),
    encrypted: Boolean(snippet.encrypted),
  };
});

ipcMain.handle('snippets:save', (_event, payload) => {
  const store = readStore();
  const useEncryption = Boolean(payload.encrypted);
  const storedText = useEncryption ? encryptText(payload.text) : payload.text;

  if (payload.id) {
    const index = store.items.findIndex((s) => s.id === payload.id);
    if (index === -1) {
      throw new Error('Snippet not found.');
    }
    store.items[index] = {
      ...store.items[index],
      label: payload.label.trim(),
      text: storedText,
      encrypted: useEncryption,
    };
  } else {
    const newItem = {
      id: randomUUID(),
      label: payload.label.trim(),
      text: storedText,
      encrypted: useEncryption,
    };
    if (store.sortMode === 'manual') {
      const maxOrder = store.items.reduce(
        (max, item) => Math.max(max, typeof item.order === 'number' ? item.order : -1),
        -1
      );
      newItem.order = maxOrder + 1;
    }
    store.items.push(newItem);
  }

  writeStore(store);
  return listPublicSnippets();
});

ipcMain.handle('snippets:delete', (_event, id) => {
  const store = readStore();
  store.items = store.items.filter((s) => s.id !== id);
  if (store.sortMode === 'manual') {
    assignManualOrder(orderedItems(store));
  }
  writeStore(store);
  return listPublicSnippets();
});

ipcMain.handle('snippets:reorder', (_event, orderedIds) => {
  const store = readStore();
  const byId = new Map(store.items.map((item) => [item.id, item]));
  const reordered = orderedIds.map((id) => byId.get(id)).filter(Boolean);

  for (const item of store.items) {
    if (!orderedIds.includes(item.id)) {
      reordered.push(item);
    }
  }

  store.sortMode = 'manual';
  store.items = assignManualOrder(reordered);
  writeStore(store);
  return listPublicSnippets();
});

ipcMain.handle('snippets:sortAlpha', () => {
  const store = readStore();
  store.sortMode = 'alpha';
  store.items = store.items.map(({ order, ...item }) => item);
  writeStore(store);
  return listPublicSnippets();
});

ipcMain.handle('snippets:copy', (_event, id) => {
  const snippet = readStore().items.find((s) => s.id === id);
  if (!snippet) {
    throw new Error('Snippet not found.');
  }
  clipboard.writeText(decryptText(snippet));
  return true;
});

ipcMain.handle('system:encryptionAvailable', () => safeStorage.isEncryptionAvailable());

const gotSingleInstanceLock = app.requestSingleInstanceLock();
if (!gotSingleInstanceLock) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (mainWindow) {
      mainWindow.show();
      mainWindow.focus();
    }
  });
}

app.whenReady().then(() => {
  if (!gotSingleInstanceLock) {
    return;
  }

  createWindow();
  createTray();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    } else {
      mainWindow.show();
    }
  });
});

app.on('before-quit', () => {
  app.isQuitting = true;
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    // Keep running in tray on Windows/Linux
  }
});
