# opencode-narrator

An [OpenCode](https://opencode.ai) plugin that adds process-commentary guidance while the assistant executes a task.

It only shapes **how often** and **how long** the assistant narrates what it is currently doing during execution. It does not change task goals, tool selection, execution steps, commands, verification, or the final answer.

## What it does

Before every model request in the agent loop, the plugin appends a short guidance block to the outgoing system prompt. The block is scoped to process commentary only:

- when to speak during execution (frequency);
- how much detail each commentary update carries (verbosity);
- a scope guardrail telling the assistant not to change anything else about how it works or answers.

The guidance itself is written in English, while the assistant is instructed to give process commentary in the user's current language. The plugin only changes the outgoing request for that model call; it does not rewrite stored history or project files, and it does not make extra model calls.

## Requirements

- OpenCode `2.6.3` or later (uses the V2 plugin `context` hook API).

## Install

Add the package to the `plugins` array in your global `opencode.json(c)`:

```json
{
  "$schema": "https://opencode.ai/config.json",
  "plugins": ["opencode-narrator@latest"]
}
```

Or with the CLI:

```sh
opencode plugin add opencode-narrator@latest
```

No options are required: `opencode-narrator@latest` uses the default values (`verbosity: 2`, `frequency: 2`).

## Options

Options are optional and only read from the object form in `plugins`:

| Option | Type | Default | Description |
| --- | --- | --- | --- |
| `verbosity` | `1 \| 2 \| 3` | `2` | Length/detail of each process-commentary update. `1`: brief — one short sentence with the current state or key conclusion, no reasons or background; `2`: standard — one or two sentences covering the key action, result, and next step; `3`: detailed — two or three sentences adding reasons, possible impact, and key findings. |
| `frequency` | `1 \| 2 \| 3` | `2` | When to give process commentary. `1`: low — only at key moments: opening plan, important findings, errors or unexpected results, blockers, plan changes or decisions, and wrap-up before the final answer; no routine updates. `2`: balanced — at natural work-phase boundaries: opening plan; finishing a clear subgoal or switching to another kind of work (research/reading → editing, edits → build/test, build/test results); anomalies, important findings, or plan changes. No per-step narration. `3`: high — before and after each concrete action or tool batch; keep every distinct step, while a parallel batch may be merged into one commentary update. |

Out-of-range numbers are clamped to the nearest valid level: values `<= 1` use `1`, and values `>= 3` use `3`; fractional values between 1 and 3 are rounded. Non-numeric or otherwise invalid values fall back to `2`. The narration language always follows the user's current language.

### Configuration

```jsonc
{
  "$schema": "https://opencode.ai/config.json",
  "plugins": [
    {
      "package": "opencode-narrator@latest",
      "options": {
        "verbosity": 2,
        "frequency": 1
      }
    }
  ]
}
```

### Examples

Quiet commentary at key moments only:

```json
{
  "package": "opencode-narrator@latest",
  "options": {
    "verbosity": 1,
    "frequency": 1
  }
}
```

Detailed commentary at every concrete step:

```json
{
  "package": "opencode-narrator@latest",
  "options": {
    "verbosity": 3,
    "frequency": 3
  }
}
```

## Disable

Remove the entry from `plugins`, or disable it by ID:

```json
{
  "plugins": ["opencode-narrator@latest", "-opencode-narrator"]
}
```

## Benchmark

Benchmark suites live under [`benchmark/`](benchmark/README.md). Temporary output goes to gitignored `output/` directories.

## License

MIT
