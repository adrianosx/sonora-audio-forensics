# Contributing

Thanks for helping improve Sonora.

## Development workflow

1. Fork the repository and create a focused branch.
2. Install dependencies with `pnpm install`.
3. Run `pnpm check` before committing.
4. Keep DSP changes independent from rendering where possible.
5. Add deterministic tests for every heuristic change.

## Commit style

Use Conventional Commits:

- `feat:` new user-facing capability
- `fix:` bug fix
- `test:` test-only change
- `docs:` documentation
- `refactor:` internal change without behavior change
- `chore:` tooling or maintenance

## Audio fixtures

Do not commit copyrighted music. Prefer generated signals, public-domain audio,
or short fixtures with explicit redistribution permission.

## Heuristic changes

Every threshold has false positives. Pull requests changing detection behavior
should document:

- the signal being detected;
- expected false positives;
- synthetic or redistributable fixtures used;
- before/after test results.
