# Rich Text Editor

A production-quality rich text editor built from scratch with TypeScript, React, and Vite. Inspired by CKEditor 5 — but built independently, without using CKEditor, TinyMCE, TipTap, ProseMirror, Lexical, Quill, or any other existing rich text editing framework.

## Features

- **Text formatting** — bold, italic, underline, strikethrough, superscript, subscript, font family + size, text + background colors, clear formatting
- **Blocks** — paragraphs, H1–H6, blockquotes, code blocks, horizontal rules, text alignment, indentation
- **Lists** — bulleted, numbered, nested, task lists, configurable list styles
- **Tables** — visual insertion, add/remove rows/columns, merge/split cells, header rows/columns, cell alignment + background colors, resizable columns
- **Images/media** — upload, URL insertion, drag-and-drop, resizing, alignment, captions/alt, video/media embedding
- **Links** — insert/edit/remove, configurable target, auto URL detection
- **Editing** — undo/redo, find/replace, keyboard shortcuts, word/char counts, clipboard, paste-as-plain-text, clean paste, HTML source editing, select all, fullscreen
- **Advanced** — autosave, import/export, markdown shortcuts, mentions, slash commands, comments/annotations, track changes with accept/reject
- **UI** — configurable toolbar groups, dropdown menus, contextual floating toolbars, accessible dialogs/popovers, tooltips with keyboard shortcuts, light/dark themes, classic/inline/distraction-free modes
- **Security** — sanitized imported/pasted HTML, XSS prevention, upload validation, configurable file size/type limits, unsafe URL rejection
- **Architecture** — modular document model (DOM-independent), schema + validation, command execution system, selection/cursor management, transaction-based updates, undo/redo history, HTML parse/serialize, plugin registration system, rendering layer, event system, public JS/TS API

## Quick start

```bash
# Install dependencies
pnpm install

# Start the dev server
pnpm dev

# Run unit tests
pnpm test

# Run e2e tests (requires Playwright browsers)
pnpm exec playwright install chromium
pnpm test:e2e

# Build for production
pnpm build
```

The demo app runs at `http://localhost:5173`.

## Usage

### React component

```tsx
import { RichTextEditor } from './src/react';

function App() {
  return (
    <RichTextEditor
      content="<p>Hello world</p>"
      onChange={(html) => console.log(html)}
      darkMode={false}
      showStatusBar
      showToolbar
    />
  );
}
```

### Core API

```ts
import { Editor, toggleMark } from './src/editor';

const editor = new Editor({ content: '<p>Hello</p>' });

// Run a command
editor.runCommand(toggleMark('bold'), 'bold');

// Get the document
const html = editor.exportHTML();

// Listen to events
editor.on('change', (doc) => console.log('changed'));
```

## Architecture

See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) for the full architecture documentation.

## API reference

See [docs/API.md](docs/API.md) for the full public API reference.

## Example plugin

See [examples/custom-plugin.ts](examples/custom-plugin.ts) for an example custom plugin.

## Example app

A separate example app that consumes the **built library** (`dist-lib/`) lives in [examples/app](examples/app). It is a standalone Vite project that imports `rich-text-editor/react` and `rich-text-editor/style.css` from the built output.

```bash
# Build the library
pnpm build:lib

# Install and run the example app
cd examples/app
pnpm install --ignore-workspace
pnpm dev
```

## Testing

- **Unit tests** (Vitest + jsdom): `pnpm test` — 190 tests covering the model, commands, schema, sanitization, history, HTML parse/serialize, selection, markdown, and the editor core.
- **E2E tests** (Playwright + Chromium/WebKit): `pnpm test:e2e` — 55 tests per browser covering the full UI workflows (toolbar, typing, undo/redo, dark mode, source view, fullscreen, dialogs, slash/mention menus, tables, images, comments, track changes, clipboard, import/export, help menu, multiple instances).

## Security

- All imported/pasted HTML is sanitized via `sanitizeDoc` (recursive).
- URLs are validated via `sanitizeUrl` — `javascript:` and `data:` URLs are rejected (except safe image data URLs).
- Colors are validated via `sanitizeColor` (hex/rgb/hsl/named subset).
- Font values are validated via `sanitizeFontValue`.
- Upload validation: file type and size limits are enforced in the React layer.

## License

MIT
