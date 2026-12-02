# Requirements Audit

Status legend: **Fully implemented & verified** | **Implemented, insufficiently tested** | **Partially implemented** | **Missing** | **Defective**

## Editing correctness (Phase 1)
| Requirement | Status | Notes |
|---|---|---|
| Tables/numbered lists inserted at cursor position (beginning/middle/end, nested) | Fully implemented & verified | 9 targeted e2e tests pass (defects.spec.ts, defects2.spec.ts) |
| Clicking inside table cells positions cursor | Fully implemented & verified | e2e tests confirm caret lands in cell |
| Typing into empty table cell inserts text in cell | Fully implemented & verified | e2e tests confirm text stays in cell |

## Core editing
| Requirement | Status | Notes |
|---|---|---|
| All six heading levels | Fully implemented & verified | H1-H6 in toolbar block dropdown; schema/serialize/markdown support all levels |
| Code block syntax highlighting | Fully implemented & verified | Regex-based tokenizer (javascript/typescript/python/css/json/bash/html/plaintext); token spans with .rte-token-* styles; unit tests pass |
| Nested lists | Partially implemented / defective | indent()/outdent() wrap/unwrap nested lists; known defect: nested indentation/outdentation does not reliably preserve hierarchy and surrounding content |
| Configurable list styles | Partially implemented | bullet/numbered/task supported via commands; no UI for custom styles (e.g. dash, roman) |
| Table row/column manipulation | Implemented, insufficiently tested | add/remove row/col commands exist + toolbar buttons; no e2e tests for the commands |
| Cell merging and splitting | Implemented, insufficiently tested | mergeTableCells/splitTableCells exist + toolbar buttons; no e2e tests |
| Interactive column resizing | Fully implemented & verified | Table toolbar: column width slider per column; colgroup now serialized (width:X%) |
| Cell alignment and background colours | Fully implemented & verified | Table toolbar: cell alignment (L/C/R) + background colour picker + clear |
| Image resizing, alignment, captions, alt text | Fully implemented & verified | Image toolbar: click image → alignment (L/C/R), width slider, alt text, caption editing |
| Link editing and automatic URL detection | Fully implemented & verified | Click link → edit dialog pre-filled (Save/Remove); typing URL + space → link conversion |
| Comments and annotations | Fully implemented & verified | Comments panel: add/resolve/delete, toggle button in status bar, Ctrl+Enter to add |
| Track changes with accept/reject controls | Fully implemented & verified | Diff-based recording in commitInput (coalesced during typing); toggle + changes panel with accept/reject per insertion/deletion |
| Markdown shortcuts | Fully implemented & verified | markdown.ts wired into handleKeyDown (space after trigger at block start); e2e tests pass |
| Import and export | Fully implemented & verified | Import/Export buttons in status bar; dialogs with textarea (export read-only + Copy); core API |
| Autosave and recovery | Fully implemented & verified | Recovery prompt on mount when autosave exists (Restore/Discard); autosave enabled via Ctrl+S |
| Configurable toolbar groups | Fully implemented & verified | toolbarGroups prop filters groups (history, block, inline, text, lists, links-media, blocks, tables, document) |
| Classic, inline, distraction-free modes | Partially implemented | Distraction-free mode added (hides toolbar/status bar, centers content); classic/inline modes not implemented |
| Accessibility and keyboard navigation | Fully implemented & verified | Skip link, focus trap in dialogs/panels, arrow-key navigation for slash/mention menus with selection highlighting, ARIA roles |
| Clipboard compatibility (Word/Google Docs) | Partially implemented | Paste handler strips formatting via parse+sanitize+serialize; no e2e test for Word/Google Docs HTML |
| HTML sanitisation and upload validation | Fully implemented & verified | sanitize.ts + sanitizeDoc; drag-drop validates MIME type + 5MB max size with error toast |

## Notes
- An underlying API/command/data store does not constitute a completed feature unless the intended user-facing functionality is also available and working.
- colgroup serialization bug fixed: serializeTable now emits <colgroup> with width:X%.
- Task-list checkboxes now clickable and toggle via toggleTask() command.
