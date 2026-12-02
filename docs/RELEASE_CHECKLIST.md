# Release Checklist

- [x] `pnpm install` clean
- [x] `pnpm typecheck` passes
- [x] `pnpm test` passes (unit) — 190/190 (12 files)
- [x] `pnpm test:e2e` passes (chromium + webkit) — 110/110
- [x] `pnpm build` passes
- [x] `pnpm build:lib` passes; dist-lib contains JS, CSS and .d.ts files
- [x] `pnpm check:licenses` passes — 167 package versions, 0 incompatible, 0 unknown
- [x] `pnpm pack --dry-run` — includes dist-lib JS bundles, .d.ts declarations, style.css, LICENSE, THIRD_PARTY_NOTICES.md, README.md
- [x] LICENSE, THIRD_PARTY_NOTICES.md present and consistent
- [x] README, CHANGELOG, CONTRIBUTING, SECURITY, CODE_OF_CONDUCT present
- [x] No secrets/credentials in tracked files or git history (verify with a secret scan)
- [x] No external image/asset dependencies in tests
- [x] Version bumped to 0.1.0-alpha.1 and CHANGELOG entry added
- [ ] Maintainer approval obtained before publishing or pushing
