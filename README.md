# Rich Text Editor

A modular, independent rich text editor built from scratch with TypeScript, React, and Vite. It is **not** affiliated with, endorsed by, or derived from CKEditor, CKSource, TinyMCE, TipTap, ProseMirror, Lexical, Quill or any other commercial or open-source editor provider.

> **Status: beta.** The editor is functional and covered by unit and end-to-end tests, but it is not yet a production-hardened release. See [Known limitations](#known-limitations).

## Features

- Text formatting: bold, italic, underline, strikethrough, superscript, subscript, font family/size, text and background colors
- Blocks: paragraphs, H1–H6, blockquotes, code blocks with syntax highlighting, horizontal rules, alignment, indentation
- Lists: bulleted, numbered, nested, task lists
- Tables: insertion, add/remove rows/columns, merge/split cells, header rows/columns, cell alignment and background colors, resizable columns
- Images/media: upload, URL insertion, drag-and-drop, resizing, alignment, captions/alt text, video embedding
- Links: insert/edit/remove, configurable target, auto URL detection
- Editing: undo/redo, find/replace, keyboard shortcuts, word/char counts, clipboard, paste-as-plain-text, clean paste, HTML source editing, fullscreen
- Advanced: autosave, import/export, markdown shortcuts, mentions, slash commands, comments, track changes with accept/reject
- UI: configurable toolbar groups, dropdown menus, contextual toolbars, accessible dialogs/popovers, tooltips, light/dark themes, classic/inline/distraction-free modes
- Security: sanitized imported/pasted HTML, XSS prevention, upload validation, unsafe URL rejection

## Installation

```bash
pnpm install
```

## Quick start (React)

```tsx
import { RichTextEditor } from 'rich-text-editor/react';
import 'rich-text-editor/style.css';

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

## Standalone editor API

```ts
import { Editor, toggleMark } from 'rich-text-editor';

const editor = new Editor({ content: '<p>Hello</p>' });
editor.runCommand(toggleMark('bold'), 'bold');
const html = editor.exportHTML();
editor.on('change', (doc) => console.log('changed'));
```

## Configuration

The React component accepts props such as `content`, `onChange`, `darkMode`, `showToolbar`, `showStatusBar`, `toolbarGroups`, and `mode` (classic / inline / distraction-free). See [docs/API.md](docs/API.md) for the full reference.

The core `Editor` accepts options including initial content, plugins, storage backends and event listeners. See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

## Plugin development

Plugins register with the editor via `definePlugin` and the `PluginManager`. See [examples/custom-plugin.ts](examples/custom-plugin.ts) and [docs/API.md](docs/API.md).

## Browser compatibility

Chromium and WebKit are verified via Playwright e2e tests. Firefox is not yet verified in this environment (see docs/IMPLEMENTATION_STATUS.md). Modern browsers with ES2022 support are expected to work.

## Testing and build

```bash
pnpm test          # unit tests (Vitest + jsdom)
pnpm test:e2e      # e2e tests (Playwright; requires pnpm exec playwright install chromium webkit)
pnpm typecheck     # TypeScript checking
pnpm build         # demo build
pnpm build:lib     # library build (dist-lib/) + type declarations
```

## Known limitations

- Beta quality: not yet production-hardened. Firefox e2e coverage is blocked in the current environment.
- Syntax highlighting is a regex-based tokenizer, not a full parser.
- Some table/list e2e scenarios remain partially covered.

## AI development transparency

This application was developed using AI-assisted software engineering. The primary development model was Inkling 2 Mini, hosted locally using Unsloth Studio and DeepSeek Harness. Requirements, development direction, review and acceptance testing were provided by the project maintainer. The application is an independent implementation and does not incorporate CKEditor as its editing engine.

## Licensing and attribution

Released under the [MIT License](LICENSE). Third-party notices, including Feather Icons attribution, are in [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md). See [docs/LICENSING.md](docs/LICENSING.md) for the licensing assessment.

## Contribution

See [CONTRIBUTING.md](CONTRIBUTING.md). Be kind — see [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md).
