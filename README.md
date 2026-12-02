# Rich Text Editor

> **EXPERIMENTAL SOFTWARE**
>
> This project is an experimental, AI-assisted implementation of
> a rich text editor. Although it has substantial automated test
> coverage and has undergone manual testing, it is not currently
> recommended for production use.
>
> Users should exercise caution when editing important documents
> and retain independent backups of their content.

A modular, independent rich text editor built from scratch with TypeScript, React, and Vite. It is **not** affiliated with, endorsed by, or derived from CKEditor, CKSource, TinyMCE, TipTap, ProseMirror, Lexical, Quill or any other commercial or open-source editor provider.

> **Status: experimental (0.1.0-alpha.1).** The editor is functional and covered by unit and end-to-end tests, but it is not production-hardened. See [Known issues and limitations](#known-issues-and-limitations).

## Features

- Text formatting: bold, italic, underline, strikethrough, superscript, subscript, font family/size, text and background colors
- Blocks: paragraphs, H1–H6, blockquotes, code blocks with syntax highlighting (regex-based tokenizer), horizontal rules, alignment, indentation
- Lists: bulleted, numbered, nested, task lists (nested indentation/outdentation and removing list formatting from individual items are not yet reliable — see known issues)
- Tables: insertion, add/remove rows/columns, merge/split cells (adjacent horizontal cells only), header rows/columns, cell alignment and background colors, resizable columns
- Images/media: upload, URL insertion, drag-and-drop, resizing, alignment, captions/alt text, video embedding
- Links: insert/edit/remove, auto URL detection (links currently render with `target="_blank"`; configurable link targets are not implemented)
- Editing: undo/redo, find/replace, keyboard shortcuts, word/char counts, clipboard, paste-as-plain-text, clean paste, HTML source editing, fullscreen
- Advanced: autosave, import/export, markdown shortcuts, mentions, slash commands, comments, track changes with accept/reject
- UI: configurable toolbar groups, dropdown menus, contextual toolbars, accessible dialogs/popovers, tooltips, light/dark themes, distraction-free mode (classic and inline modes are not fully implemented)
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

The React component accepts props such as `content`, `onChange`, `darkMode`, `showToolbar`, `showStatusBar`, `distractionFree`, `toolbarGroups` and `readOnly`. See [docs/API.md](docs/API.md) for the full reference. Note: classic and inline editor modes are not fully implemented; only distraction-free mode is available.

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

## Known issues and limitations

**Confirmed defects**

- Removing list formatting from an individual list item can discard surrounding list items (independently reproduced with a three-item list).
- Nested list indentation and outdentation do not yet reliably preserve expected hierarchy and surrounding content.
- Table merging is limited to adjacent horizontal cells.
- Table splitting has limitations with complex row and column spans.

**Incomplete functionality**

- Classic and inline editor modes are not fully implemented (only distraction-free mode is available).
- Configurable list styles remain incomplete (bullet/numbered/task supported via commands; no UI for custom styles such as dash or roman).
- Configurable link targets are not implemented; links currently render with `target="_blank"`.
- Syntax highlighting uses a regex-based tokenizer, not a full parser.

**Unverified behaviour / limitations**

- Microsoft Word and Google Docs paste compatibility has not been comprehensively verified.
- Firefox compatibility remains unverified.
- Some automated test assertions require further strengthening.
- Large-document performance has not been comprehensively tested.

## Developed with locally hosted AI

This project was developed as an experiment in autonomous
software engineering using entirely locally hosted AI for its
application implementation.

The primary development model was Inkling 2 Mini, running on an
Apple MacBook Pro with an M1 Max processor and 64 GB of unified
memory, using Unsloth Studio and DeepSeek Harness.

The application was built, tested and progressively refined using
local inference rather than cloud-hosted coding models.

The project maintainer provided requirements, architectural
direction, development oversight, review and manual acceptance
testing.

This project demonstrates the potential of locally hosted
open-weight AI models to undertake substantial software
engineering tasks on consumer hardware.

## Licensing and attribution

Released under the [MIT License](LICENSE). Third-party notices, including Feather Icons attribution, are in [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md). See [docs/LICENSING.md](docs/LICENSING.md) for the licensing assessment.

## Contribution

See [CONTRIBUTING.md](CONTRIBUTING.md). Be kind — see [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md).
