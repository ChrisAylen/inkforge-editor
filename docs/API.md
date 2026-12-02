# Public API

The editor exposes a public API via `src/editor/index.ts` (core) and `src/react/index.ts` (React).

## Editor

The main orchestrator. Creates and manages the document, selection, history, plugins, and events.

```ts
import { Editor } from 'rich-text-editor';

const editor = new Editor({
  content: '<p>Hello world</p>',
  maxHistory: 100,           // optional, default 100
  sanitize: true,            // optional, default true
  plugins: [myPlugin],       // optional
  mentionables: [...],       // optional
  autosaveKey: 'my-key',     // optional
  autosaveDelay: 2000,       // optional
  autosaveEnabled: false,    // optional
});
```

### Methods

| Method | Description |
|--------|-------------|
| `getDocument()` | Returns the current document (deep copy) |
| `getDocumentJSON()` | Returns the document as JSON |
| `setDocument(doc, options?)` | Sets the document (optionally records history) |
| `importHTML(html, options?)` | Parses HTML into the document |
| `exportHTML()` | Serializes the document to HTML |
| `exportMarkdown()` | Serializes the document to Markdown |
| `exportJSON()` | Serializes the document to JSON |
| `importJSON(json, options?)` | Parses JSON into the document |
| `getSelection()` | Returns the current selection |
| `setSelection(selection)` | Sets the selection |
| `runCommand(command, label?)` | Runs a command (records history, emits events) |
| `commitInput(before, after, label?, coalesceMs?)` | Commits an input change (coalesced transactions) |
| `canUndo()` / `canRedo()` | Check undo/redo availability |
| `undo()` / `redo()` | Undo/redo the last transaction |
| `clearHistory()` | Clears the history |
| `getText()` | Returns the plain text content |
| `getWordCount()` | Returns the word count |
| `getCharacterCount()` | Returns the character count |
| `getDocumentLength()` | Returns the document length |
| `validate()` | Validates the document, returns problems |
| `getComments()` / `addComment()` / `resolveComment()` / `removeComment()` | Comment management |
| `enableTrackChanges()` / `disableTrackChanges()` / `isTrackChangesEnabled()` | Track changes |
| `getTrackChanges()` / `acceptTrackChange()` / `rejectTrackChange()` | Track changes |
| `getMentionables()` / `searchMentionables(query)` / `addMentionable()` | Mentions |
| `enableAutosave()` / `disableAutosave()` / `loadAutosave()` | Autosave |
| `registerPlugin()` / `unregisterPlugin()` / `enablePlugin()` / `disablePlugin()` / `isPluginEnabled()` / `pluginNames()` | Plugin management |
| `on(event, handler)` / `once(event, handler)` / `off(event, handler)` / `emit(event, data)` | Event handling |
| `destroy()` | Cleans up the editor |

## Commands

Commands are pure functions `({ doc, selection }) => { doc, selection }`. They are created via factory functions.

```ts
import { toggleMark, setBlockType, insertImage } from 'rich-text-editor';

editor.runCommand(toggleMark('bold'), 'bold');
editor.runCommand(setBlockType('heading', { level: 1 }), 'heading1');
editor.runCommand(insertImage('https://example.com/image.png'), 'image');
```

### Inline commands
- `toggleMark(markType)` — toggles a mark (bold, italic, underline, strikethrough, superscript, subscript, code, link, color, background, fontFamily, fontSize)
- `setMark(markType, attrs?)` — sets a mark
- `clearFormatting()` — removes all marks from the selection

### Block commands
- `setBlockType(type, attrs?)` — changes the block type (paragraph, heading, blockquote, code_block, horizontal_rule)
- `insertHorizontalRule()` — inserts a horizontal rule
- `insertParagraphAfter()` — inserts a paragraph after the current block
- `removeBlock()` — removes the current block
- `splitBlock()` — splits the current block at the caret

### List commands
- `insertList(listType)` — inserts a list (bullet, numbered, task)
- `removeList()` — unwraps the current list item
- `toggleTask()` — toggles the task checkbox state

### Table commands
- `insertTable(rows, cols)` — inserts a table
- `addTableRowAfter()` / `addTableRowBefore()` / `removeTableRow()`
- `addTableColumnAfter()` / `addTableColumnBefore()` / `removeTableColumn()`
- `mergeTableCells()` / `splitTableCells()`
- `toggleHeaderRow()` / `toggleHeaderColumn()`
- `setCellAlign(align)` / `setCellBackground(color)` / `resizeColumn(width)`

### Media commands
- `insertImage(src, options?)` — inserts an image
- `insertMedia(src, mediaType, options?)` — inserts media (video, audio, embed)
- `updateImage(src, options?)` — updates an existing image

### Link commands
- `insertLink(href, options?)` — inserts a link
- `removeLink()` — removes the link

### Layout commands
- `setAlignment(align)` — sets block alignment (left, center, right, justify)
- `setIndent(indent)` — sets block indent (0–8)
- `indent()` / `outdent()` — indent/outdent the current block

### Other commands
- `insertMention(name, id, email?)` — inserts a mention
- `selectAll()` — selects all content

## React component

```tsx
import { RichTextEditor } from 'rich-text-editor/react';

<RichTextEditor
  content="<p>Hello</p>"
  darkMode={false}
  onChange={(html) => console.log(html)}
  onWordCount={(words, chars) => console.log(words, chars)}
  placeholder="Start writing..."
  autosaveKey="my-key"
  enableAutosave
  showStatusBar
  showToolbar
  readOnly={false}
  maxWidth="800px"
/>
```

### Props

| Prop | Type | Default | Description |
|------|------|---------|-------------|
| `content` | `string` | `''` | Initial HTML content |
| `className` | `string` | `''` | Additional CSS class |
| `placeholder` | `string` | `'Start writing...'` | Placeholder text |
| `darkMode` | `boolean` | `false` | Dark mode |
| `onChange` | `(html: string) => void` | — | Called on content change |
| `onWordCount` | `(words: number, chars: number) => void` | — | Called on word count change |
| `autosaveKey` | `string` | — | Autosave key |
| `autosaveDelay` | `number` | `2000` | Autosave delay (ms) |
| `enableAutosave` | `boolean` | `false` | Enable autosave |
| `showStatusBar` | `boolean` | `true` | Show status bar |
| `showToolbar` | `boolean` | `true` | Show toolbar |
| `readOnly` | `boolean` | `false` | Read-only mode |
| `maxWidth` | `string` | — | Max width |
| `distractionFree` | `boolean` | `false` | Hide toolbar/status bar, center content |
| `toolbarGroups` | `string[]` | — | Filter toolbar groups (history, block, inline, text, lists, links-media, blocks, tables, document) |

Note: classic and inline editor modes are not fully implemented; only distraction-free mode is available. Configurable link targets are not implemented — links render with `target="_blank"`.

## Plugins

```ts
import { definePlugin, Events } from 'rich-text-editor';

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

| Event | Payload | Description |
|-------|---------|-------------|
| `READY` | — | Editor initialized |
| `CHANGE` | `Doc` | Document changed |
| `TRANSACTION` | `Transaction` | Transaction committed |
| `UNDO` | `Transaction` | Undo performed |
| `REDO` | `Transaction` | Redo performed |
| `SELECTION_CHANGE` | `Selection` | Selection changed |
| `COMMAND` | `{ label }` | Command started |
| `COMMAND_EXECUTED` | `{ label }` | Command finished |
| `SAVE` | — | Document saved |
| `IMPORT` | `{ html }` / `{ json }` | Document imported |
| `EXPORT` | — | Document exported |
| `IMAGE_UPLOAD` | — | Image uploaded |
| `LINK_CLICK` | — | Link clicked |
| `MENTION_SELECTED` | — | Mention selected |
| `SLASH_SELECTED` | — | Slash command selected |
| `COMMENT_ADDED` | `Comment` | Comment added |
| `COMMENT_REMOVED` | `Comment` | Comment removed |
| `TRACK_CHANGE_ADDED` | — | Track change added |
| `TRACK_CHANGE_ACCEPTED` | — | Track change accepted |
| `TRACK_CHANGE_REJECTED` | — | Track change rejected |
| `AUTO_SAVE` | — | Autosave completed |
| `ERROR` | `Error` | Error occurred |

## Types

```ts
import type { Doc, ElementNode, TextNode, Mark, Position, Selection, Range } from 'rich-text-editor';
```

- `Doc` — `{ type: 'doc', children: ElementNode[] }`
- `ElementNode` — `{ type, attrs, children }`
- `TextNode` — `{ type: 'text', text, marks }`
- `Mark` — `{ type, attrs? }`
- `Position` — `{ path: number[], offset: number }`
- `Selection` — `{ anchor: Position, focus: Position }`
- `Range` — `{ start: Position, end: Position }`

## Helpers

```ts
import {
  createDoc, createTextNode, createElementNode, clone, docToJSON, docFromJSON,
  parseHTML, serializeHTML, sanitizeDoc, sanitizeUrl, sanitizeColor,
  validateDocument, normalizeDoc, allowedChildren,
  applyMarkdownShortcut, applyMarkdownShortcutToDoc,
  countWords, countCharacters, documentText,
} from 'rich-text-editor';
```
