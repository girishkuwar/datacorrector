# Name Corrector

<p align="center">
  <strong>Electron desktop app for CSV editing, cleanup, and name normalization with Excel range import/export.</strong>
</p>

<p align="center">
  <img alt="Platform" src="https://img.shields.io/badge/platform-Electron-47848F?logo=electron&logoColor=white">
  <img alt="Node" src="https://img.shields.io/badge/node-%3E%3D18-339933?logo=node.js&logoColor=white">
  <img alt="License" src="https://img.shields.io/badge/license-MIT-blue">
</p>

## Table of Contents

- [Overview](#overview)
- [Key Features](#key-features)
- [Tech Stack](#tech-stack)
- [Project Structure](#project-structure)
- [Getting Started](#getting-started)
- [Usage Workflow](#usage-workflow)
- [Keyboard Shortcuts](#keyboard-shortcuts)
- [Build and Distribution](#build-and-distribution)
- [Data and Persistence](#data-and-persistence)
- [Troubleshooting](#troubleshooting)
- [Contributing](#contributing)
- [License](#license)

## Overview

Name Corrector is a desktop CSV/Excel editing tool designed for high-volume text cleanup and standardized name correction workflows.

It combines:
- A raw CSV text editor for direct control
- A synchronized table view for fast interactive edits
- Mapping-based name normalization tools for repetitive cleanup tasks

## Key Features

### Editor and Table

- Raw text editor with line numbers
- Synchronized table preview/editor
- Double-click inline cell editing
- Drag-and-drop cell swapping inside a row
- Copy per-cell values
- Copy full column values to clipboard

### Filtering and Large Data Navigation

- Per-column filters with unique value counts
- Multi-column filtering support
- Row range controls (`start` to `end`) for large datasets
- Manual refresh and optional auto-refresh

### Blacklist for Filter Values

- Right-click filter values to blacklist them
- Blacklist management panel
- Remove individual values or clear all
- Persisted via local storage

### Find, Replace, and Text Cleanup

- Modern find bar (`Ctrl+F`) with match counter and next/previous navigation
- Advanced find/replace (`Ctrl+H`) with single replace and replace all
- Escaped sequence support (`\\n`, `\\r`, `\\t`)
- Optional "Save mapping" while replacing
- Replace spaces with commas
- Remove extra spaces

### Name Normalization Workflow

- Name Grouping modal with fuzzy similarity grouping
- Drag-and-drop variant grouping into canonical names
- Apply grouped corrections to selected columns
- Name Mapping Manager:
  - Add/edit/delete mappings
  - Sort mappings A-Z
  - Search mappings
  - Validate/fix incorrect entries
  - Save/reload mappings
- Auto Repair Names using saved mappings

### Unicode Diagnostics

- Zero-width character scan + correction modal
- Duplicate Devanagari matra diagnostics

### Excel Integration

- Import `.xlsx`, `.xls`, `.xlsm`, `.xlsb`
- Select sheet and row/column range before import
- Convert selected range into CSV editor content
- Save edited values back to original Excel file/range

### UX and Performance

- Light/Dark theme toggle (persisted)
- Zoom in/out/reset (persisted)
- Toast notifications and loading indicators
- Fullscreen toggle (`F11`)
- Background Web Worker for heavy operations:
  - replace-all
  - fuzzy grouping
  - auto-repair

## Tech Stack

- Electron
- Node.js
- Vanilla JavaScript, HTML, CSS
- `xlsx` for Excel read/write

## Project Structure

- `main.js` - Electron main process, menu, IPC handlers, file + Excel operations
- `preload.js` - Secure renderer bridge (`contextIsolation` enabled)
- `index.html` - App layout and modal structure
- `style.css` - Styling and theme support
- `script.js` - Main renderer logic and UI behavior
- `worker.js` - Background processing tasks

## Getting Started

### Prerequisites

- Node.js 18+
- npm

### Install

```bash
cd d:\CODE\TextEditor
npm install
```

### Run (Development)

```bash
npm start
```

### Build

```bash
npm run build
```

## Usage Workflow

1. Open a CSV file (`Ctrl+O`) or import an Excel range (`Ctrl+Shift+O`).
2. Edit in text mode or table mode; both stay synchronized.
3. Apply column filters and optional blacklist rules.
4. Use find/replace and cleanup tools for bulk text fixes.
5. Run name grouping/mapping tools and auto-repair.
6. Save as CSV (`Ctrl+S` / Save As) or save back to Excel range.

## Keyboard Shortcuts

| Shortcut | Action |
|---|---|
| `Ctrl+O` | Open CSV file |
| `Ctrl+S` | Save CSV file |
| `Ctrl+Shift+S` | Save As (also used by Save Back to Excel menu action) |
| `Ctrl+Shift+O` | Import Excel file |
| `Ctrl+F` | Open modern find bar |
| `Ctrl+H` | Open advanced find/replace |
| `Ctrl+Shift+M` | Open Name Mapping Manager |
| `Ctrl+Shift+R` | Replace spaces with commas |
| `Ctrl+Shift+E` | Remove extra spaces |
| `Ctrl+=` | Zoom in |
| `Ctrl+-` | Zoom out |
| `Ctrl+0` | Reset zoom |
| `F11` | Toggle fullscreen |
| `Ctrl+Q` | Exit app |

## Build and Distribution

`npm run build` generates distributables in `dist/`.

Configured targets include:
- Windows NSIS installer (`x64`)
- Windows portable executable (`x64`)

## Data and Persistence

The app stores local UI/workflow preferences in browser local storage, including:
- Theme mode
- Zoom level
- Row range
- Blacklist values
- Saved name mappings

## Troubleshooting

- If menu actions do not respond, restart the app once to reinitialize IPC listeners.
- If Excel import fails, verify the workbook is not locked by another program.
- If auto-repair seems ineffective, check that mappings are saved and contain normalized variants.
- If performance slows on very large text blocks, disable auto-refresh and use manual refresh.

## Contributing

1. Fork and clone the repository.
2. Create a branch: `git checkout -b feature/your-change`.
3. Make changes and test in Electron (`npm start`).
4. Commit with clear messages.
5. Open a pull request describing behavior changes and test coverage.

## License

MIT
