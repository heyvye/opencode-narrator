# Benchmark

Reproducible local benchmark for comparing `opencode-narrator` settings against a no-plugin baseline.

## Layout

- `prompt.md` — fixed task prompt: a read-only inspection of 20 module files, read one at a time to produce roughly 20 tool calls.
- `fixtures/workspace/` — fixed fixture. Expected result: 20 modules, 12 ok, 8 failed (high 3, medium 3, low 2), error codes `E-104` x3, `E-207` x2, `E-500` x2, `E-310` x1, total checks 204, total failed checks 18.
- `run.mjs` — runner. It temporarily normalizes and edits the global OpenCode config for each case, waits for hot reload, runs `opencode run`, records raw output and metrics, then restores the original config in a `finally` block.
- `results/` — committed summaries for notable runs (optional).
- `suites/50-call/` — larger follow-up suite with 50 module files targeting roughly 50 tool calls per run (see its README).
- `output/` — temporary per-run artifacts; gitignored.

## Run

Requirements: Node.js 20+, an installed OpenCode CLI (`opencode run` supported), and a global `opencode.json(c)` that already enables the local `opencode-narrator` plugin (object or string entry).

```powershell
$env:OPENCODE_CLI = "C:\path\to\opencode-cli.exe"
node benchmark/run.mjs
```

Environment variables:

- `OPENCODE_CLI` — CLI executable (defaults to `opencode` on PATH).
- `OPENCODE_CONFIG` — global config file (defaults to `%USERPROFILE%\.config\opencode\opencode.json` on Windows or `~/.config/opencode/opencode.json` elsewhere).

Options:

- `--suite=50-call` — run the 50-call suite under `benchmark/suites/50-call/` instead of the default 20-module suite.
- `--only=2+1,2+2` — run only selected cases.
- `--force` — rerun cases even if their output files already exist.

Default cases: `2+1`, `2+2`, `2+3`, `1+2`, `3+2`, and `baseline` (narrator disabled).

## Metrics

For each case `run.mjs` records tool calls, intermediate narration count and characters, final answer length, input/output/reasoning tokens, event span, and full readable transcripts in `output/<case>.md`. `output/analysis.json` contains the parsed results.

## Caveats

- One run per case has model and tool-batching noise; treat timing and token counts as rough indicators and compare narration count/characters primarily.
- The runner rewrites the global config while testing (normalized JSON without comments) and restores the exact original bytes afterwards. Do not edit the config concurrently while a run is in progress.
- Keep secrets (`.npmrc`, tokens) out of benchmark output; do not commit `output/`.
