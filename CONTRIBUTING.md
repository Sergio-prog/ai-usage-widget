# Contributing

You need Bun and Raycast 2.16 or later on macOS.

```sh
bun install --frozen-lockfile
bun run dev
```

Before opening a pull request, run the same checks as CI:

```sh
bun run format:check
bun run build
bun run test
```

Use [Conventional Commits](https://www.conventionalcommits.org) for commits and pull request titles.

## Adding a provider

1. Add `src/providers/<name>.ts` with a `read` function and a separate, pure `parse` function.
2. Add its id to `ProviderId` in `src/usage.ts`, register it in `src/providers/index.ts` and add its checkbox to `preferences` in `package.json`.
3. Test the parser with a made-up fixture in `tests/fixtures`. Never commit a real response.

A provider must use an existing local sign-in without changing it, send the credential only to its own service, and never spend quota. Throw a `UsageError` when a limit can't be read instead of guessing a number.
