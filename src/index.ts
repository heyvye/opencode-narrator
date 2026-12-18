import { Plugin } from "@opencode/plugin"

type Level = 1 | 2 | 3

function level(value: unknown, fallback: Level): Level {
  const parsed =
    typeof value === "number"
      ? value
      : typeof value === "string" && value.trim() !== ""
        ? Number(value)
        : Number.NaN
  return parsed === 1 || parsed === 2 || parsed === 3 ? parsed : fallback
}

const FREQUENCY_RULES: Record<Level, string> = {
  1: "- 反馈频率：极低。任务开始时最多用 1 句说明总体计划；之后中途不输出过程解说，只有在出错、卡住或需要用户做决定时才打断；任务完成后统一总结一次。",
  2: "- 反馈频率：适中。每 4–5 个工具调用、阶段切换或出现重要结果时更新一次；连续、直接的命令合并说明，避免逐条汇报。",
  3: "- 反馈频率：高。每次调用工具或执行命令之前先简短说明要做什么、为什么，拿到结果后说明这个结果意味着什么、下一步做什么。",
}

const VERBOSITY_RULES: Record<Level, string> = {
  1: "- 详细度：极简。每次更新只说 1 句短句，直接说明当前在做什么或结果是什么，不展开原因和背景。",
  2: "- 详细度：标准。每次更新用 1–2 句自然语言：说明现在要做什么、为什么，或结果意味着什么、下一步做什么。",
  3: "- 详细度：详细。每次更新用 2–3 句自然语言，解释为什么这样做、可能的影响和关键发现。",
}

export function buildGuidance(verbosityInput?: unknown, frequencyInput?: unknown): string {
  const verbosity = level(verbosityInput, 2)
  const frequency = level(frequencyInput, 2)

  const intro =
    frequency === 1
      ? "用户希望执行过程尽量安静：只在任务开始、遇到阻塞或需要决定、以及最终总结时用自然语言说明；命令和工具调用只是次要的支撑材料。"
      : "用户最看重的是“一步一步的自然语言解说”，命令和工具调用只是次要的支撑材料。"

  const rules = [
    "## 过程解说方式（全局偏好）",
    "",
    intro,
    "",
    VERBOSITY_RULES[verbosity],
    FREQUENCY_RULES[frequency],
  ]

  if (frequency !== 1) {
    rules.push(
      "- 把执行过程写成按步骤推进的连贯叙述（例如“第一步……”“接下来……”），让用户只看自然语言就能跟上进展。",
    )
  }

  rules.push(
    "- 命令和工具调用保持精简、只做必要的事。不要把大段命令输出、JSON、日志或代码原样贴进回复，只提炼关键结论。",
    "- 最终回答先给结论，再用自然语言概括做过什么、结果如何。",
    "- 自然语言解说使用用户当前使用的语言，并保持简洁、准确，不编造未经验证的结果。",
  )

  return rules.join("\n")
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
