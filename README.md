# CSV Editor - Electron App

An advanced CSV editor with filtering, column reordering, inline editing, drag-and-drop support, and advanced search capabilities.

## Features

- **CSV Viewer & Editor** - View and edit CSV files in a formatted table
- **Column Filtering** - Filter by repeated values in any column with occurrence count
- **Inline Editing** - Double-click cells to edit values
- **Drag & Drop** - Reorder column values within rows
- **Advanced Search** - Find text with line/column numbers and navigate to exact positions
- **Line Numbers** - Click line numbers to jump to specific lines
- **Synchronized View** - Text editor and CSV table stay in sync
- **Find & Replace** - Full find and replace functionality

## Installation

1. **Install Node.js** if you haven't already from https://nodejs.org/

2. **Install dependencies:**
```bash
cd d:\CODE\TextEditor
npm install
```

This will install:
- `electron` - Framework for building desktop apps
- `electron-builder` - Tool for packaging the app

## Running the App

### Development Mode
```bash
npm start
```

This launches the app with developer tools enabled for debugging.

### Build Executable

To create a standalone installer and portable executable:

```bash
npm run build
```

This generates:
- **NSIS Installer** - Traditional Windows installer with uninstall option
- **Portable EXE** - Standalone executable, no installation needed

The built files will be in the `dist/` folder.

## Project Structure

```
.
├── main.js              # Electron main process
├── preload.js           # Preload script for security
├── index.html           # UI layout
├── style.css            # Styling
├── script.js            # Application logic
├── data.csv             # Sample CSV file
└── package.json         # Project configuration
```

## How to Use

1. **Load CSV** - Paste CSV content in the text editor or open a CSV file
2. **View Table** - CSV is instantly rendered in the table on the right
3. **Filter Data** - Use dropdown filters to show specific values
4. **Edit Cells** - Double-click any cell to edit
5. **Search** - Use Find field to search text and navigate with line numbers
6. **Drag Columns** - Drag column values to reorder them within a row

## Keyboard Shortcuts

- `Ctrl+Q` - Exit app
- `Ctrl+Z` - Undo
- `Ctrl+Y` - Redo
- `Ctrl+X` / `Ctrl+C` / `Ctrl+V` - Cut/Copy/Paste
- `F12` - Open Developer Tools (Dev Mode)

## Building for Distribution

After running `npm run build`, you'll find:

- **CSV Editor Setup.exe** - Installer for end users
- **CSV Editor.exe** - Portable version

Share these files with others to use the app!

## License

MIT
