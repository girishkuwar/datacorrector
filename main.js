const { app, BrowserWindow, Menu, ipcMain, dialog, globalShortcut } = require('electron');
const path = require('path');
const fs = require('fs');
const XLSX = require('xlsx');

let mainWindow;

if (process.platform === 'win32') {
  // Ensure Windows taskbar uses our app identity and icon
  app.setAppUserModelId('com.namecorrector.app');
}

function createWindow() {
  const iconPath = process.platform === 'win32'
    ? path.join(__dirname, 'logo.ico')
    : path.join(__dirname, 'logo.png');

  mainWindow = new BrowserWindow({
    width: 1400,
    height: 900,
    minWidth: 800,
    minHeight: 600,
    icon: iconPath,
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
          label: 'Import Excel File',
          accelerator: 'CmdOrCtrl+Shift+O',
          click: () => {
            mainWindow.webContents.send('excel:importOpen');
          }
        },
        {
          label: 'Save Back to Excel',
          accelerator: 'CmdOrCtrl+Shift+S',
          click: () => {
            mainWindow.webContents.send('excel:saveBack');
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

ipcMain.handle('excel:openFile', async () => {
  const result = await dialog.showOpenDialog(mainWindow, {
    properties: ['openFile'],
    filters: [
      { name: 'Excel Files', extensions: ['xlsx', 'xls', 'xlsm', 'xlsb'] },
      { name: 'All Files', extensions: ['*'] }
    ]
  });

  if (result.canceled || result.filePaths.length === 0) {
    return { success: false };
  }

  const filePath = result.filePaths[0];
  try {
    const workbook = XLSX.readFile(filePath, { cellDates: false });
    const sheets = workbook.SheetNames.map((name) => {
      const sheet = workbook.Sheets[name];
      const ref = sheet ? sheet['!ref'] : null;
      if (!ref) {
        return { name, maxRow: 0, maxCol: 0, headers: [] };
      }
      const range = XLSX.utils.decode_range(ref);
      const rows = XLSX.utils.sheet_to_json(sheet, {
        header: 1,
        raw: false,
        defval: ''
      });
      const headerRow = rows[0] || [];
      const maxCol = range.e.c + 1;
      const headers = Array.from({ length: maxCol }, (_, idx) => {
        const value = headerRow[idx];
        return value === undefined || value === null || String(value).trim() === ''
          ? `Column ${idx + 1}`
          : String(value);
      });
      return {
        name,
        maxRow: range.e.r + 1,
        maxCol,
        headers
      };
    });
    return { success: true, filePath, sheets };
  } catch (error) {
    return { success: false, error: error.message || 'Failed to read Excel file' };
  }
});

ipcMain.handle('excel:importRange', async (event, payload) => {
  try {
    const filePath = payload && payload.filePath;
    const sheetName = payload && payload.sheetName;
    let startRow = payload && payload.startRow;
    let endRow = payload && payload.endRow;
    let startCol = payload && payload.startCol;
    let endCol = payload && payload.endCol;

    if (!filePath || !sheetName) {
      return { success: false, error: 'Missing file or sheet' };
    }

    const workbook = XLSX.readFile(filePath, { cellDates: false });
    const sheet = workbook.Sheets[sheetName];
    if (!sheet || !sheet['!ref']) {
      return { success: false, error: 'Sheet has no data' };
    }

    const range = XLSX.utils.decode_range(sheet['!ref']);
    const maxRow = range.e.r + 1;
    const maxCol = range.e.c + 1;

    startRow = Math.max(1, parseInt(startRow, 10) || 1);
    endRow = Math.max(1, parseInt(endRow, 10) || maxRow);
    startCol = Math.max(1, parseInt(startCol, 10) || 1);
    endCol = Math.max(1, parseInt(endCol, 10) || maxCol);

    if (startRow > endRow) {
      const tmp = startRow;
      startRow = endRow;
      endRow = tmp;
    }
    if (startCol > endCol) {
      const tmp = startCol;
      startCol = endCol;
      endCol = tmp;
    }

    const rows = XLSX.utils.sheet_to_json(sheet, {
      header: 1,
      raw: false,
      defval: ''
    });

    const csvLines = [];
    for (let r = startRow - 1; r <= endRow - 1 && r < rows.length; r++) {
      const row = rows[r] || [];
      const values = [];
      for (let c = startCol - 1; c <= endCol - 1; c++) {
        const rawValue = row[c] === undefined || row[c] === null ? '' : String(row[c]);
        const cleaned = rawValue.replace(/\r?\n/g, ' ').trim();
        values.push(cleaned);
      }
      csvLines.push(values.join(', '));
    }

    return {
      success: true,
      csv: csvLines.join('\n'),
      fileName: path.basename(filePath)
    };
  } catch (error) {
    return { success: false, error: error.message || 'Failed to import Excel range' };
  }
});

ipcMain.handle('excel:saveRange', async (event, payload) => {
  try {
    const filePath = payload && payload.filePath;
    const sheetName = payload && payload.sheetName;
    const startRow = payload && payload.startRow;
    const startCol = payload && payload.startCol;
    const data = payload && payload.data;

    if (!filePath || !sheetName) {
      return { success: false, error: 'Missing file or sheet' };
    }
    if (!Array.isArray(data) || data.length === 0) {
      return { success: false, error: 'No data to save' };
    }

    const workbook = XLSX.readFile(filePath, { cellDates: false });
    const sheet = workbook.Sheets[sheetName];
    if (!sheet) {
      return { success: false, error: 'Sheet not found' };
    }

    const safeStartRow = Math.max(1, parseInt(startRow, 10) || 1);
    const safeStartCol = Math.max(1, parseInt(startCol, 10) || 1);

    XLSX.utils.sheet_add_aoa(sheet, data, {
      origin: { r: safeStartRow - 1, c: safeStartCol - 1 }
    });

    XLSX.writeFile(workbook, filePath);
    return { success: true };
  } catch (error) {
    return { success: false, error: error.message || 'Failed to save Excel file' };
  }
});
