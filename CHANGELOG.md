# Changelog

All notable changes to this project are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [0.1.0-alpha.1] - 2026-12-02

### Added
- Independent rich text editor: document model, schema, commands, history, selection, HTML parse/serialize, sanitization, markdown shortcuts, mentions, slash commands, comments, track changes, autosave, import/export
- React UI layer: RichTextEditor, Toolbar, themes, distraction-free mode
- Unit and end-to-end test suites (Vitest + Playwright)
- Library build with type declarations (dist-lib/)

### Notes
- Experimental software. Not recommended for production use. Known defects and incomplete functionality are documented in README.md (Known issues and limitations).
- Classic and inline editor modes are not fully implemented; configurable list styles and configurable link targets are not implemented; table merge/split are limited; nested list indentation is unreliable; Word/Google Docs paste and Firefox compatibility are unverified.
