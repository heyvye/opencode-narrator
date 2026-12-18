# 50-call benchmark suite

Larger follow-up to the default 20-module suite: 50 module files read strictly one at a time to target roughly 50 tool calls per run.

## Expected fixture facts

- Modules: 50 total — 32 ok, 18 failed
- Failed by severity: high 5, medium 7, low 6
- Error codes: `E-104` x4, `E-207` x4, `E-500` x4, `E-310` x3, `E-401` x3
- Total checks: 525; total failed checks: 25

## Run

From the repository root:

```powershell
$env:OPENCODE_CLI = "C:\path\to\opencode-cli.exe"
node benchmark/run.mjs --suite=50-call
```

Options (`--only=...`, `--force`) work the same as the default suite. Raw outputs and metrics go to `benchmark/suites/50-call/output/`, which is gitignored.
