# Public Release Readiness Assessment

**Date:** 2026-12-02
**Status:** Experimental release candidate — NOT published.

## Verified findings
- Unit tests: 190/190 passing (12 files).
- TypeScript typecheck: passes.
- Library build: passes (JS, CSS, type declarations in dist-lib/).
- License scan: 167 package versions (direct + transitive, deduplicated by name@version), 0 incompatible, 0 unknown licences.
- No secrets/credentials found in tracked files or git history.
- No external test image dependencies (local fixture added).
- Icons: Feather-derived icons identified and attributed; others original to this project.

## Assumptions / unresolved
- Transitive license list based on installed package metadata; re-verify before each release.
- Copyright holder for MIT license: Chris Aylen — confirm before publishing.
- E2E tests: 110/110 passing (chromium + webkit).
- Firefox e2e remains blocked in this environment.
- Known defects and incomplete functionality are disclosed in README.md (Known issues and limitations).

## Known defects / limitations
- Removing list formatting from an individual list item can discard surrounding list items.
- Nested list indentation/outdentation not yet reliable.
- Table merging limited to adjacent horizontal cells; table splitting limited with complex spans.
- Classic and inline editor modes not fully implemented.
- Configurable list styles incomplete; configurable link targets not implemented (links use target="_blank").
- Word/Google Docs paste compatibility unverified; Firefox compatibility unverified.
- Regex-based syntax highlighting; some test assertions require strengthening; large-document performance untested.
