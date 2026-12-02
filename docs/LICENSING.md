# Licensing Assessment

## Summary

The project is licensed under the MIT License. No proprietary or copyleft
dependencies are present.

## Intellectual property

- Source code in `src/` is an independent implementation written for this
  project by the maintainer, with AI-assisted tooling. It is not derived from
  CKEditor, CKSource, TinyMCE, TipTap, ProseMirror, Lexical, Quill or any other
  editor framework.
- Toolbar SVG icons in `src/react/icons.tsx`: a subset is derived from
  Feather Icons (MIT). The provenance header in that file lists the derived
  icons. Feather icons are attributed in THIRD_PARTY_NOTICES.md.
- No embedded fonts, images or other externally sourced assets are included.
- No proprietary libraries or commercial products are referenced.

## Dependencies

Direct dependencies: react, react-dom (MIT); dev dependencies: typescript
(Apache-2.0), vite (MIT), vitest (MIT), jsdom (MIT), @playwright/test
(Apache-2.0), @types/* (MIT), @vitejs/plugin-react (MIT).

Transitive dependencies are permissive (MIT, ISC, Apache-2.0, BSD-2/3-Clause,
CC-BY-4.0 documentation assets). No incompatible (GPL/AGPL/SSPL) obligations
were identified.

## Verification

`scripts/check-licenses.mjs` scans all installed direct and transitive
dependencies in `node_modules/.pnpm`, including scoped packages, deduplicates
by name@version, parses SPDX licence expressions, and reports unknown or
missing licence information. Latest run: 167 package versions, 0 incompatible,
0 unknown, 0 metadata errors.

## Unresolved questions

- Transitive license list is based on installed package metadata at release
  time; re-verify before each release.
- Copyright holder for the MIT license is the project maintainer (Chris Aylen).
  Confirm this is the correct holder before publishing.
