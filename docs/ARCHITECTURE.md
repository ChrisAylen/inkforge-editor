# Architecture

This document describes the internal architecture of the Rich Text Editor.

## Overview

The editor is built around a **DOM-independent document model**. The model is a plain JSON tree that is the single source of truth. The DOM is the editing surface — the user types into it, the DOM is parsed back into the model on `input`, and toolbar actions dispatch commands that produce a new model, which is re-rendered into the DOM.

```
┌─────────────────────────────────────────────────────────────────┐
│                        React Layer                              │
│  RichTextEditor (main component)                                │
│  Toolbar (configurable toolbar groups + dropdowns)               │
│  Dialogs, slash menu, mention menu, source view, status bar     │
└──────────────────────────┬──────────────────────────────────────┘
                           │
┌──────────────────────────▼──────────────────────────────────────┐
│                       Editor Core                               │
│  Editor (orchestrator)                                          │
│  ├─ Document model (types, schema, validation)                  │
│  ├─ Commands (pure functions)                                   │
│  ├─ History (snapshot-based undo/redo)                          │
│  ├─ Selection management                                        │
│  ├─ HTML parse/serialize                                        │
│  ├─ Sanitization (XSS protection)                               │
│  ├─ Plugins (registration system)                               │
│  ├─ Events (event emitter)                                      │
│  ├─ Comments, Track changes, Mentions, Autosave                 │
│  └─ Markdown export                                             │
└─────────────────────────────────────────────────────────────────┘
```

## Document Model

The model is a plain JSON tree. It is independent of the DOM and can be serialized, validated, and transformed without a browser.

### Node types

- **Doc** — the root. `{ type: 'doc', children: ElementNode[] }`
- **ElementNode** — `{ type, attrs, children }` — block or inline elements
- **TextNode** — `{ type: 'text', text, marks }` — leaf text with formatting marks

### Positions and selections

A **Position** is `{ path: number[], offset: number }`:
- `path` identifies the parent node (e.g. `[0, 1]` = the second child of the first top-level block)
- `offset` is a child index for element parents, or a character offset for text parents

A **Selection** is `{ anchor, focus }` — two positions. A collapsed selection has equal anchor and focus.

### Schema

`NODE_SCHEMA` and `MARK_SCHEMA` define:
- allowed attributes per node/mark type (with defaults and validation)
- allowed children per node type (`allowedChildren`)
- mark nesting rules (`NESTABLE_MARKS`)

`validateDocument` / `validateNode` / `validateMark` produce a list of problems (or an empty list when valid). `normalizeDoc` applies defaults and drops unknown nodes.

## Commands

Commands are **pure functions** `({ doc, selection }) => { doc, selection }`. They never mutate their input — they clone the document, apply the change, and return the new document and selection.

Each command factory returns a command. The editor wraps commands in transactions:

```ts
editor.runCommand(toggleMark('bold'), 'bold');
```

This records a transaction (before/after snapshots) in the history, emits `COMMAND`, `COMMAND_EXECUTED`, `TRANSACTION`, and `CHANGE` events, and schedules autosave.

### Available commands

- **Inline**: `toggleMark`, `setMark`, `clearFormatting`
- **Block**: `setBlockType`, `insertHorizontalRule`, `insertParagraphAfter`, `removeBlock`, `splitBlock`
- **Lists**: `insertList`, `removeList`, `toggleTask`
- **Tables**: `insertTable`, `addTableRowAfter/Before`, `removeTableRow`, `addTableColumnAfter/Before`, `removeTableColumn`, `mergeTableCells`, `splitTableCells`, `toggleHeaderRow`, `toggleHeaderColumn`, `setCellAlign`, `setCellBackground`, `resizeColumn`
- **Media**: `insertImage`, `insertMedia`, `updateImage`
- **Links**: `insertLink`, `removeLink`
- **Layout**: `setAlignment`, `setIndent`, `indent`, `outdent`
- **Other**: `insertMention`, `selectAll`

## History (undo/redo)

History is **snapshot-based**: each transaction stores the before and after documents plus the selection. This is pragmatic and honest — it is not a step-based inverse-operation system. The history is capped at 100 transactions (configurable via `maxHistory`).

Input changes (typing) are committed as coalesced transactions via `commitInput` — consecutive changes within 800ms are merged into one transaction, so undo doesn't step through every keystroke.

## Selection

The model's selection is a `{ anchor, focus }` pair. After a command runs, the DOM is re-rendered and the selection is restored by walking the DOM following the model path (`restoreSelection`). This preserves the caret position across re-renders.

## HTML pipeline

- **Parse**: `parseHTML(html)` uses `DOMParser` to parse HTML, then builds the model (applying marks, unwrapping unknown elements, extracting alignment/indent/colors from classes and styles).
- **Serialize**: `serializeHTML(doc)` builds HTML from the model (escaping text and attributes, emitting `data-*` attributes for mentions, `style` attributes for alignment/indent/colors, `colgroup` for table widths).
- **Sanitize**: `sanitizeDoc` recursively sanitizes the model — drops unknown nodes, strips unsafe attributes, validates URLs (`sanitizeUrl`), colors (`sanitizeColor`), and font values (`sanitizeFontValue`).

## Security

- `sanitizeUrl` rejects `javascript:` and `data:` URLs (except safe image data URLs), allows relative URLs and `http:`/`https:`/`mailto:`/`tel:`/`ftp:`.
- `sanitizeColor` validates hex/rgb/hsl/named colors.
- `sanitizeFontValue` validates font family values.
- `sanitizeDoc` drops unknown nodes, truncates alt/caption to 500 chars, clamps width/height to 0–10000.
- `parseHTML` does not sanitize by default — the caller must call `sanitizeDoc` (the editor does this automatically when `sanitize: true`, the default).

## Plugins

Plugins are plain objects `{ name, init?(editor), destroy?(editor), defaultEnabled? }`. The `PluginManager` handles registration, enabling/disabling, and initialization. Plugins can listen to events, add commands, or extend the editor's behavior.

```ts
const myPlugin = definePlugin('my-plugin', {
  init: (editor) => {
    editor.on(Events.CHANGE, (doc) => {
      console.log('doc changed');
    });
  },
  destroy: (editor) => {
    // cleanup
  },
});

const editor = new Editor({ content: '<p>Hello</p>', plugins: [myPlugin] });
```

## Events

The editor emits events via an `EventEmitter`:

- `READY` — editor initialized
- `CHANGE` — document changed
- `TRANSACTION` — a transaction was committed
- `UNDO` / `REDO` — undo/redo performed
- `SELECTION_CHANGE` — selection changed
- `COMMAND` / `COMMAND_EXECUTED` — a command ran
- `SAVE` / `IMPORT` / `EXPORT` — import/export
- `IMAGE_UPLOAD` — image uploaded
- `LINK_CLICK` — link clicked
- `MENTION_SELECTED` / `SLASH_SELECTED` — menu selection
- `COMMENT_ADDED` / `COMMENT_REMOVED` — comments
- `TRACK_CHANGE_ADDED` / `TRACK_CHANGE_ACCEPTED` / `TRACK_CHANGE_REJECTED` — track changes
- `AUTO_SAVE` — autosave completed
- `ERROR` — error occurred

## React layer

The React layer is a thin shell over the editor core:

- `RichTextEditor` — the main component. Creates an `Editor` instance, renders the toolbar + contentEditable surface, handles input (parse DOM → model), restores selection after commands, manages dialogs/menus/source view/fullscreen/dark mode.
- `Toolbar` — configurable toolbar groups with dropdown menus.
- `selection-restore.ts` — restores the browser selection after re-renders.
- `themes.css` — CSS custom properties for light/dark themes.

The contentEditable surface is the editing surface. On `input`, the DOM is parsed back into the model (without re-rendering, to preserve the caret). On toolbar actions, the command runs, the DOM is re-rendered, and the selection is restored.

## File structure

```
src/
  editor/           # Core (DOM-independent)
    types.ts        # Model types
    schema.ts       # Node/mark schemas + validation
    model.ts        # Traversal + pure operations
    commands.ts     # Command factories
    editor.ts       # Editor orchestrator
    history.ts      # Undo/redo history
    transaction.ts  # Transaction type
    selection.ts    # Selection helpers
    sanitize.ts     # Security sanitization
    events.ts       # Event emitter + constants
    html/
      parse.ts      # HTML → model
      serialize.ts  # Model → HTML
    markdown.ts     # Markdown export
    comments.ts     # Comment store
    trackChanges.ts # Track changes store
    mentions.ts     # Mention store
    autosave.ts     # Autosave store + scheduler
    plugins/
      index.ts      # Plugin system
    index.ts        # Public API exports
  react/            # React layer
    RichTextEditor.tsx
    Toolbar.tsx
    selection-restore.ts
    icons.tsx
    themes.css
    index.ts
demo/               # Demo application
tests/
  unit/             # Vitest unit tests
  e2e/              # Playwright e2e tests
```
