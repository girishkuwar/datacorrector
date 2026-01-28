const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('electronAPI', {
  // File operations
  openFile: async () => {
    return ipcRenderer.invoke('dialog:openFile');
  },
  
  saveFile: async (content) => {
    return ipcRenderer.invoke('dialog:saveFile', content);
  },
  
  saveFileAs: async (content) => {
    return ipcRenderer.invoke('dialog:saveFileAs', content);
  },
  
  // Listen for file menu events
  onFileSave: (callback) => {
    ipcRenderer.on('file:save', callback);
  },
  
  onFileSaveAs: (callback) => {
    ipcRenderer.on('file:saveAs', callback);
  },
  
  onFileOpened: (callback) => {
    ipcRenderer.on('file:opened', (event, filePath) => callback(filePath));
  }
});
