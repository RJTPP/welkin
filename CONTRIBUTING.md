# Contributing to Welkin

Welkin is in planning. See the [roadmap](docs/roadmap.md) for the current
direction. Discuss substantial feature or architecture changes before
implementing them.

## Local checks

Run from the repository root with Python 3 and Git.

```sh
python3 scripts/check_docs.py
git diff --check
git diff --cached --check
```

The documentation check covers relative inline links and trailing whitespace
in Markdown files. There is no app build or test command yet.

## Pull requests

Start from `dev` and target `dev` for contributions. Use focused Conventional
Commits such as `docs: clarify the offline setup`. Describe the change, how
to verify it and any limitations. Update relevant documentation.

Run checks locally before opening a PR. CI runs on PRs targeting `main`
and pushes to `main` only.

Use synthetic locations and remove personal details from screenshots and
logs. Keep credentials and signing keys out of Git. Include the source,
redistribution terms and attribution for any third-party assets.
