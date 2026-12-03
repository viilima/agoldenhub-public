# Benchmarks

`npm run bench` on a GitHub-hosted runner at `5d40dce`. Runner speed varies: compare rows within one run, not across runs.

| File | Benchmark | Task | ops/s | mean (ms) | margin |
| --- | --- | --- | ---: | ---: | ---: |
| `packages/types/tests/versions.bench.ts` | compareVersions: sort a release list | sort | 244,438 | 0.0042 | ±0.35% |
| `packages/types/tests/versions.bench.ts` | tidyVersion: every shape | tidy | 981,333 | 0.0011 | ±0.76% |
| `packages/desktop/tests/core/updatable.bench.ts` | needsUpdate: whole catalog | catalog | 197,121 | 0.0052 | ±0.18% |
