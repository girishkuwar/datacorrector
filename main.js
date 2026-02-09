const { app, BrowserWindow, Menu, ipcMain, dialog, globalShortcut } = require('electron');
const path = require('path');
const fs = require('fs');

let mainWindow;

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1400,
    height: 900,
    minWidth: 800,
    minHeight: 600,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      nodeIntegration: false,
      contextIsolation: true,
      enableRemoteModule: false
    }
  });

  const startUrl = `file://${path.join(__dirname, 'index.html')}`;
  mainWindow.loadFile(path.join(__dirname, 'index.html'));

  mainWindow.on('closed', () => {
    mainWindow = null;
  });

  // Register global keyboard shortcuts
  registerGlobalShortcuts();
}

function registerGlobalShortcuts() {
  // Zoom shortcuts
  globalShortcut.register('CmdOrCtrl+=', () => {
    mainWindow.webContents.send('zoom:in');
  });

  globalShortcut.register('CmdOrCtrl+-', () => {
    mainWindow.webContents.send('zoom:out');
  });

  globalShortcut.register('CmdOrCtrl+0', () => {
    mainWindow.webContents.send('zoom:reset');
  });

  // Find & Replace shortcuts
  globalShortcut.register('CmdOrCtrl+H', () => {
    mainWindow.webContents.send('find:advanced');
  });

  // Replace Spaces shortcut
  globalShortcut.register('CmdOrCtrl+Shift+R', () => {
    mainWindow.webContents.send('edit:replaceSpaces');
  });

  // Remove Extra Spaces shortcut
  globalShortcut.register('CmdOrCtrl+Shift+E', () => {
    mainWindow.webContents.send('edit:removeExtraSpaces');
  });

  // Fullscreen toggle
  globalShortcut.register('F11', () => {
    if (!mainWindow) return;
    mainWindow.setFullScreen(!mainWindow.isFullScreen());
  });
}

app.on('ready', () => {
  createWindow();
  createMenu();
});

app.on('window-all-closed', () => {
  // Unregister all shortcuts
  globalShortcut.unregisterAll();
  
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

app.on('activate', () => {
  if (mainWindow === null) {
    createWindow();
  }
});

function createMenu() {
  const template = [
    {
      label: 'File',
      submenu: [
        {
          label: 'Open CSV File',
          accelerator: 'CmdOrCtrl+O',
          click: async () => {
            const result = await dialog.showOpenDialog(mainWindow, {
              properties: ['openFile'],
              filters: [
                { name: 'CSV Files', extensions: ['csv'] },
                { name: 'All Files', extensions: ['*'] }
              ]
            });
            if (!result.canceled && result.filePaths.length > 0) {
              const filePath = result.filePaths[0];
              const content = fs.readFileSync(filePath, 'utf-8');
              currentFilePath = filePath;
              mainWindow.webContents.send('file:loaded', { content, filePath });
            }
          }
        },
        {
          label: 'Save CSV File',
          accelerator: 'CmdOrCtrl+S',
          click: async () => {
            mainWindow.webContents.send('file:save');
          }
        },
        {
          label: 'Save As',
          accelerator: 'CmdOrCtrl+Shift+S',
          click: async () => {
            mainWindow.webContents.send('file:saveAs');
          }
        },
        { type: 'separator' },
        {
          label: 'Exit',
          accelerator: 'CmdOrCtrl+Q',
          click: () => {
            app.quit();
          }
        }
      ]
    },
    {
      label: 'Edit',
      submenu: [
        { role: 'undo' },
        { role: 'redo' },
        { type: 'separator' },
        { role: 'cut' },
        { role: 'copy' },
        { role: 'paste' },
        { type: 'separator' },
        {
          label: 'Find (Browser Find)',
          accelerator: 'CmdOrCtrl+F',
          click: () => {
            mainWindow.webContents.send('find:native');
          }
        },
        {
          label: 'Find & Replace (Advanced)',
          accelerator: 'CmdOrCtrl+H',
          click: () => {
            mainWindow.webContents.send('find:advanced');
          }
        },
        {
          label: 'Manage Name Mappings',
          accelerator: 'CmdOrCtrl+Shift+M',
          click: () => {
            mainWindow.webContents.send('nameMappings:open');
          }
        },
        { type: 'separator' },
        {
          label: 'Replace Spaces with Commas',
          accelerator: 'CmdOrCtrl+Shift+R',
          click: () => {
            mainWindow.webContents.send('edit:replaceSpaces');
          }
        },
        {
          label: 'Remove Extra Spaces',
          accelerator: 'CmdOrCtrl+Shift+E',
          click: () => {
            mainWindow.webContents.send('edit:removeExtraSpaces');
          }
        }
      ]
    },
    {
      label: 'View',
      submenu: [
        { role: 'reload' },
        { role: 'forceReload' },
        { role: 'toggleDevTools' },
        { type: 'separator' },
        {
          label: 'Zoom In',
          accelerator: 'CmdOrCtrl+=',
          click: () => {
            mainWindow.webContents.send('zoom:in');
          }
        },
        {
          label: 'Zoom Out',
          accelerator: 'CmdOrCtrl+-',
          click: () => {
            mainWindow.webContents.send('zoom:out');
          }
        },
        {
          label: 'Reset Zoom',
          accelerator: 'CmdOrCtrl+0',
          click: () => {
            mainWindow.webContents.send('zoom:reset');
          }
        }
        ,
        {
          label: 'Toggle Full Screen',
          accelerator: 'F11',
          click: () => {
            mainWindow.setFullScreen(!mainWindow.isFullScreen());
          }
        }
      ]
    }
  ];

  const menu = Menu.buildFromTemplate(template);
  Menu.setApplicationMenu(menu);
}

// IPC Handlers for file operations
let currentFilePath = null;

ipcMain.handle('dialog:openFile', async () => {
  const result = await dialog.showOpenDialog(mainWindow, {
    properties: ['openFile'],
    filters: [
      { name: 'CSV Files', extensions: ['csv'] },
      { name: 'All Files', extensions: ['*'] }
    ]
  });
  
  if (!result.canceled) {
    const filePath = result.filePaths[0];
    const content = fs.readFileSync(filePath, 'utf-8');
    currentFilePath = filePath;
    return { success: true, content, filePath };
  }
  return { success: false };
});

ipcMain.handle('dialog:saveFile', async (event, content) => {
  if (currentFilePath) {
    fs.writeFileSync(currentFilePath, content, 'utf-8');
    return { success: true, filePath: currentFilePath };
  } else {
    const result = await dialog.showSaveDialog(mainWindow, {
      filters: [
        { name: 'CSV Files', extensions: ['csv'] },
        { name: 'All Files', extensions: ['*'] }
      ],
      defaultPath: 'data.csv'
    });
    
    if (!result.canceled) {
      currentFilePath = result.filePath;
      fs.writeFileSync(currentFilePath, content, 'utf-8');
      return { success: true, filePath: currentFilePath };
    }
    return { success: false };
  }
});

ipcMain.handle('dialog:saveFileAs', async (event, content) => {
  const result = await dialog.showSaveDialog(mainWindow, {
    filters: [
      { name: 'CSV Files', extensions: ['csv'] },
      { name: 'All Files', extensions: ['*'] }
    ],
    defaultPath: 'data.csv'
  });
  
  if (!result.canceled) {
    currentFilePath = result.filePath;
    fs.writeFileSync(currentFilePath, content, 'utf-8');
    return { success: true, filePath: currentFilePath };
  }
  return { success: false };
});
