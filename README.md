# opencode-narrator

An [OpenCode](https://opencode.ai) plugin that makes the assistant narrate its execution as concise, step-by-step natural language, keeping commands and tool calls as secondary supporting detail.

## What it does

Before every model request in the agent loop, the plugin appends a short guidance block to the outgoing system prompt asking the assistant to explain its work in natural language. Commands and tool calls stay secondary, and large outputs are summarized instead of pasted. The assistant replies in the user's current language.

The plugin only changes the outgoing request for that model call; it does not rewrite stored history or project files, and it does not make extra model calls.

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
| `verbosity` | `1 \| 2 \| 3` | `2` | How detailed each progress update is. `1`: very brief, one short sentence saying what is being done or what the result is; `2`: standard, one or two sentences covering what is happening, why, or what the result means and what comes next; `3`: detailed, two or three sentences adding reasons, possible impact, and key findings. |
| `frequency` | `1 \| 2 \| 3` | `2` | How often the assistant gives progress updates. `1`: low — one opening sentence with the overall plan, then proactively update about every eight to ten tool calls (for example after the 8th and 16th calls) or at major phases, blockers, errors, or decisions, without step-by-step reporting in between; `2`: moderate — proactively update about every four to five tool calls (for example after the 4th, 8th, 12th, and 16th calls), or at phase starts/completions, important results, errors, or plan changes, while avoiding step-by-step reporting in between; `3`: high — update after every two tool calls, combining the pair into one explanation; do not write narration after the first call unless there is an error, important result, phase change, or it is the last remaining call, while explaining each tool when several are issued in parallel. |

Invalid or out-of-range values fall back to the defaults. The narration language always follows the user's current language.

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

Quiet mode for long multi-command tasks:

```json
{
  "package": "opencode-narrator@latest",
  "options": {
    "verbosity": 1,
    "frequency": 1
  }
}
```

Detailed explanations for every tool call:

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

A reproducible benchmark comparing narration settings lives in [`benchmark/`](benchmark/README.md). Its temporary output goes to `benchmark/output/` and is not committed.

## License

MIT
