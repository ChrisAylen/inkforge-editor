# Contributing

Thanks for your interest in contributing!

## Getting started

```bash
pnpm install
pnpm dev
```

## Workflow

1. Fork the repository and create a feature branch.
2. Make your changes. Keep them focused and well-scoped.
3. Add or update tests. Run `pnpm test` and `pnpm test:e2e` before submitting.
4. Ensure `pnpm typecheck` and `pnpm build:lib` pass.
5. Open a pull request describing the change and its motivation.

## Code style

- TypeScript strict mode; no unused locals/parameters.
- Prefer small, modular functions. Keep the document model DOM-independent.

## License

By contributing, you agree that your contributions are licensed under the MIT License.
