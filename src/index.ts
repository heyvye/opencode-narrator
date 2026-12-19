import { Plugin } from "@opencode/plugin"

type Level = 1 | 2 | 3

function level(value: unknown, fallback: Level): Level {
  const parsed =
    typeof value === "number"
      ? value
      : typeof value === "string" && value.trim() !== ""
        ? Number(value)
        : Number.NaN
  if (!Number.isFinite(parsed)) return fallback
  if (parsed <= 1) return 1
  if (parsed >= 3) return 3
  return Math.round(parsed) as Level
}

const FREQUENCY_INTROS: Record<Level, string> = {
  1: "The user only wants process commentary at key moments: state the plan at the start, then speak again only for important findings, errors, unexpected results, or decisions; stay otherwise quiet.",
  2: "The user wants progress updates at natural work-phase boundaries, not at fixed intervals.",
  3: "The user wants fairly frequent insight into execution: before and after each concrete action, explain what is being done, why, and what the result means.",
}

const FREQUENCY_RULES: Record<Level, string> = {
  1: "- Give process commentary only at these moments: (1) at task start, state the overall plan; (2) on important findings, errors, results that clearly differ from expectations, blockers, or when a plan change or user decision is needed; (3) when the task is done, wrap up process commentary before the final answer. Do not comment separately on ordinary phase completions, routine successful operations, or individual reads/edits; stay quiet otherwise.",
  2: "- Give process commentary at natural work-phase boundaries: state the overall plan before starting work; when a clear subgoal is complete or you are about to switch to another kind of work (for example, finishing research/inspection before editing, finishing a group of related edits before verification, or getting verification results), and when errors, important findings, or plan changes occur, explain what this phase accomplished and what comes next. Do not narrate each step between routine consecutive reads, edits, and commands.",
  3: "- Keep process commentary frequent: before starting a concrete action or a batch of tool calls, explain what this step will do and why; after getting the result, explain what it means and what comes next; continue this pattern for each subsequent execution step. Do not merge or omit steps with different purposes; a batch of parallel operations may be merged into one process-commentary update.",
}

const VERBOSITY_RULES: Record<Level, string> = {
  1: "- Keep commentary minimal: each time an update is due, write only one short sentence giving the current state or key conclusion, without reasons or background.",
  2: "- Use standard commentary length: each time an update is due, write one or two sentences covering the key action, result, and next step.",
  3: "- Provide detailed commentary: each time an update is due, write two or three sentences adding reasons, possible impact, and key findings.",
}

export function buildGuidance(verbosityInput?: unknown, frequencyInput?: unknown): string {
  const verbosity = level(verbosityInput, 2)
  const frequency = level(frequencyInput, 2)

  return [
    "## Process commentary (applies only to narration during execution)",
    "",
    FREQUENCY_INTROS[frequency],
    "",
    VERBOSITY_RULES[verbosity],
    FREQUENCY_RULES[frequency],
    "",
    "- Give process commentary in the language the user is currently using, and describe progress truthfully.",
    "- These rules apply only to narration during execution; do not change the task goal, tool selection, execution steps, command content, or verification approach, and do not change the content, structure, or organization of the final answer. Apart from process commentary, follow the existing instructions and the user's original request.",
  ].join("\n")
}

export default Plugin.define({
  id: "opencode-narrator",
  async setup(ctx) {
    const options = (ctx.options ?? {}) as Record<string, unknown>
    const guidance = buildGuidance(options.verbosity, options.frequency)
    await ctx.session.hook("context", (event) => {
      event.system.push({ type: "text", text: guidance })
    })
  },
})
