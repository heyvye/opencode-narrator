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
  1: "- 只在最开始说一句总体计划，之后执行过程中保持安静，只在出错、卡住或需要决定时说话，最后统一总结。",
  2: "- 通常每完成 4–5 个工具调用（例如第 4、8、12、16 个工具调用之后），或阶段切换、出现异常/重要结果、需要改变计划时，主动更新一次进展；不要每调用一次工具就解说，也不要逐个复述中间工具的结果。每次完成一个工具调用后，先看自上一条解说以来已经完成了几个工具调用：达到 4–5 个就停下来用自然语言更新一次，然后继续；不足 4 个且没有阶段切换、异常或关键结果时，直接继续调用工具，不插入解说。连续执行同类工具调用（如依次读取多个文件或逐个运行命令）时，中间不要逐个汇报，等累积到 4–5 个或到达阶段节点再统一说明。",
  3: "- 每个工具调用都要解说：调用前说明这一步要做什么、为什么，拿到结果后马上说明结果意味着什么、下一步做什么；即使同一轮并行发起多个工具，也要逐个工具交代目的和结果。",
}

const VERBOSITY_RULES: Record<Level, string> = {
  1: "- 解说要极简：每次只说一句短话，直接说正在做什么或结果是什么，不解释原因、不展开背景。",
  2: "- 解说用标准长度：每次用一两句话，说清楚现在做什么、为什么，或者结果说明什么、下一步做什么。",
  3: "- 解说要详细：每次用两三句话，补充为什么这样做、可能的影响和关键发现。",
}

export function buildGuidance(verbosityInput?: unknown, frequencyInput?: unknown): string {
  const verbosity = level(verbosityInput, 2)
  const frequency = level(frequencyInput, 2)

  const intro =
    frequency === 1
      ? "用户希望执行过程尽量安静：只在任务开始、遇到阻塞或需要决定、以及最终总结时用自然语言说明；命令和工具调用只是次要的支撑材料。"
      : frequency === 2
        ? "用户希望每隔几步适度了解进展，不需要每一步都汇报；在阶段开始、阶段完成、出现关键结果或约每 4–5 个工具调用时用自然语言说明即可，命令和工具调用只是次要的支撑材料。"
        : "用户最看重的是“一步一步的自然语言解说”，命令和工具调用只是次要的支撑材料。"

  const rules = [
    "## 过程解说方式（全局偏好）",
    "",
    intro,
    "",
    VERBOSITY_RULES[verbosity],
    FREQUENCY_RULES[frequency],
  ]

  if (frequency === 2) {
    rules.push("- 开口更新时按阶段顺序简要交代即可，不需要为每个工具单独写一段。")
  } else if (frequency === 3) {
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
