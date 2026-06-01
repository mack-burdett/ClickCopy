const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('clickCopy', {
  listSnippets: () => ipcRenderer.invoke('snippets:list'),
  getSnippet: (id) => ipcRenderer.invoke('snippets:get', id),
  saveSnippet: (payload) => ipcRenderer.invoke('snippets:save', payload),
  deleteSnippet: (id) => ipcRenderer.invoke('snippets:delete', id),
  copySnippet: (id) => ipcRenderer.invoke('snippets:copy', id),
  reorderSnippets: (orderedIds) => ipcRenderer.invoke('snippets:reorder', orderedIds),
  sortAlpha: () => ipcRenderer.invoke('snippets:sortAlpha'),
  isEncryptionAvailable: () => ipcRenderer.invoke('system:encryptionAvailable'),
});
