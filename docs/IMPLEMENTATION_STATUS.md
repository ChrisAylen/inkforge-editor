# Implementation Status

## Completed work
- Baseline verified: 178 unit + 20 e2e tests passing (chromium).
- Phase 1: 3 reported defects (table/list insertion position, table cell cursor, empty-cell typing) verified genuinely resolved via 9 targeted e2e tests (tests/e2e/defects.spec.ts, defects2.spec.ts). All pass.
- Phase 2: requirements audit written to docs/REQUIREMENTS.md.
- Phase 3 (increment 1 — document integrity + existing defects):
  - colgroup serialization fixed (width:X%) — colWidths now survive export.
  - Task-list checkboxes now clickable and toggle via toggleTask() command.
  - H4-H6 added to toolbar block dropdown (schema/serialize/markdown already supported).
  - Markdown shortcuts wired into handleKeyDown (triggers on space after trigger at block start).
  - Syntax highlighting added (regex-based tokenizer, token spans, .rte-token-* styles).
  - Nested lists: indent() now wraps list-item content in a nested list; outdent() unwraps it.
  - Image toolbar: click an image to show alignment (L/C/R), width slider, alt text, caption editing.
  - Link editing: click an existing link to edit it (pre-filled dialog) with Remove button.
  - Automatic URL detection: typing a URL and pressing space converts it to a link.
  - Upload validation: drag-drop now checks MIME type (PNG/JPEG/GIF/WebP/SVG) and 5MB max size, shows error toast.
  - Distraction-free mode: hides toolbar/status bar, centers content; toggle button in toolbar.
  - Autosave recovery: shows recovery prompt on mount when an autosave exists (Restore/Discard).
  - Comments UI: comments panel with add/resolve/delete, toggle button in status bar.
  - Track changes UI: track changes toggle + changes panel with accept/reject per change.
  - Table toolbar: click a cell to show cell alignment (L/C/R), background colour picker, column width slider.
  - Import/export UI: Import/Export buttons in status bar, dialogs with textarea (export read-only + Copy).
  - Configurable toolbar groups: toolbarGroups prop filters toolbar groups (history, block, inline, text, lists, links-media, blocks, tables, document).
  - Track changes recording: diff-based insertion/deletion recording in commitInput (coalesced during typing); accept/reject wired to UI.
  - Autosave storage backend: LocalStorageBackend passed to editor; autosave now actually persists.
  - Accessibility: skip link, focus trap in dialogs/panels, arrow-key navigation for slash/mention menus (with selection highlighting).

## Outstanding requirements (see docs/REQUIREMENTS.md)
- Phase 4: firefox e2e — blocked (Playwright Firefox build fails to launch in this environment: "Could not find profile folder"). Chromium and WebKit are fully verified.
- Git: 5 logical commits created (e41ef1e..1326b4b).

## Current defects
- Known defects (see README.md): removing list formatting from an individual list item can discard surrounding list items; nested list indentation/outdentation unreliable; table merging limited to adjacent horizontal cells; table splitting limited with complex spans.
- Fixed (Phase 4): link insertion after dialog submit failed because textNodesInRange used a path-length comparison that excluded text nodes whose parent path was a prefix of the selection path. Replaced with proper path/offset position comparison; both failing clipboard-dialog e2e tests now pass.

## Test results
- Unit: 190/190 passing (12 files)
- E2E: 55/55 passing per browser (chromium + webkit) — includes Phase 4 coverage spec

## Architectural decisions
- Keep independent document model + modular architecture; no external editor framework.
- Image/table toolbars use direct document mutation (cloneDoc + setDocument) rather than commands, because the selection is not reliably inside the image/cell after a click.

## Next actionable task
Phase 4/5 complete. Remaining: firefox e2e (blocked by environment), classic/inline editor modes, configurable list styles, Word/Google Docs paste e2e (partially covered), table row/col + merge/split e2e coverage.
