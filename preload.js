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
    ipcRenderer.on('file:loaded', (event, data) => callback(data.filePath, data.content));
  },
  
  // Zoom functionality
  onZoomIn: (callback) => {
    ipcRenderer.on('zoom:in', callback);
  },
  
  onZoomOut: (callback) => {
    ipcRenderer.on('zoom:out', callback);
  },
  
  onZoomReset: (callback) => {
    ipcRenderer.on('zoom:reset', callback);
  },

  // Edit operations
  onEditReplaceSpaces: (callback) => {
    ipcRenderer.on('edit:replaceSpaces', callback);
  },

  onEditRemoveExtraSpaces: (callback) => {
    ipcRenderer.on('edit:removeExtraSpaces', callback);
  },

  onFindNative: (callback) => {
    ipcRenderer.on('find:native', callback);
  },

  onFindAdvanced: (callback) => {
    ipcRenderer.on('find:advanced', callback);
  },

  onNameMappingsOpen: (callback) => {
    ipcRenderer.on('nameMappings:open', callback);
  },

  importNameMappingsFile: async (filePath) => {
    return ipcRenderer.invoke('nameMappings:importFile', filePath);
  },

  // Excel import
  openExcelFile: async () => {
    return ipcRenderer.invoke('excel:openFile');
  },

  importExcelRange: async (payload) => {
    return ipcRenderer.invoke('excel:importRange', payload);
  },

  saveExcelRange: async (payload) => {
    return ipcRenderer.invoke('excel:saveRange', payload);
  },

  onExcelImportOpen: (callback) => {
    ipcRenderer.on('excel:importOpen', callback);
  },

  onExcelSaveBack: (callback) => {
    ipcRenderer.on('excel:saveBack', callback);
  }
});
