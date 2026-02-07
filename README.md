# CSV Editor (Electron)

A beginner-friendly desktop app for viewing and editing CSV files. You can edit cells in a table, work directly in the raw text, filter columns, and search through your data.

## Features

- **Table + Text view**: Edit CSVs in a formatted table or in raw text, and both stay in sync
- **Inline editing**: Double-click any cell to change its value
- **Column filtering**: Filter rows by values in a column (with counts)
- **Drag and drop**: Reorder column values within a row
- **Find and replace**: Search across the CSV and replace text
- **Line numbers**: Jump to specific lines quickly

## Installation

1. **Install Node.js** from the official website.
2. **Install dependencies**:

```bash
cd d:\CODE\TextEditor
npm install
```

This installs:
- `electron` for running the desktop app
- `electron-builder` for packaging the app

## Running the App

### Development Mode
```bash
npm start
```

This launches the app with developer tools enabled.

### Build Executable

To create a standalone installer and portable executable:

```bash
npm run build
```

This generates:
- **NSIS Installer** for Windows
- **Portable EXE** for a no-install run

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

## Quick Tutorial (Beginner Friendly)

1. **Open or paste a CSV**
   - Paste CSV text into the editor, or open a file from the app.
2. **See the table view**
   - The table on the right updates instantly to match the text.
3. **Edit a value**
   - Double-click a cell, type your change, and press Enter.
4. **Filter a column**
   - Use the column filter dropdown to show only matching rows.
5. **Find and replace**
   - Use the Find field to search, then Replace if needed.
6. **Keep both views in sync**
   - Any change in the table updates the text, and any text edit updates the table.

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
