# Working on Welkin

Read the [contribution guide](CONTRIBUTING.md) for local checks and PR
guidance. Consult the [vision](docs/vision.md), [architecture](docs/architecture.md)
and [design principles](docs/design-principles.md) before changing behavior.

- Keep the sky usable offline. Use synthetic time and location fixtures.
- For visual changes, check small window sizes and reduced motion.
- For changes to animation or timers, check idle behavior and resume after sleep.
- Keep documentation aligned with the implementation. Distinguish proposed
  approaches from tested behavior. Document significant technical decisions
  in [decision records](docs/decisions/README.md).
