# Release Checklist

- [ ] `pnpm install` clean
- [ ] `pnpm typecheck` passes
- [ ] `pnpm test` passes (unit)
- [ ] `pnpm test:e2e` passes (chromium + webkit)
- [ ] `pnpm build:lib` passes; dist-lib contains JS, CSS and .d.ts files
- [ ] LICENSE, THIRD_PARTY_NOTICES.md present and consistent
- [ ] README, CHANGELOG, CONTRIBUTING, SECURITY, CODE_OF_CONDUCT present
- [ ] No secrets/credentials in tracked files or git history (verify with a secret scan)
- [ ] No external image/asset dependencies in tests
- [ ] Version bumped and CHANGELOG entry added
- [ ] Maintainer approval obtained before publishing or pushing
