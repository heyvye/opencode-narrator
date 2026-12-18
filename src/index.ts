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
  1: "- 任务开始时用一句话说明总体计划；之后大约每完成 8–10 个工具调用（例如第 8、16 个工具调用之后），或完成一个较大阶段、遇到阻塞/异常/需要决定时才更新一次进展。每完成一个工具调用后先看自上一条解说以来已经完成了几个工具调用：达到 8–10 个就停下来用一句简短的话更新当前进展，然后继续；不足 8–10 个且不是较大阶段、异常或需要决定时，直接继续调用工具，不逐条解释。",
  2: "- 通常每完成 4–5 个工具调用（例如第 4、8、12、16 个工具调用之后），或阶段切换、出现异常/重要结果、需要改变计划时，主动更新一次进展；不要每调用一次工具就解说，也不要逐个复述中间工具的结果。每次完成一个工具调用后，先看自上一条解说以来已经完成了几个工具调用：达到 4–5 个就停下来用自然语言更新一次，然后继续；不足 4 个且没有阶段切换、异常或关键结果时，直接继续调用工具，不插入解说。连续执行同类工具调用（如依次读取多个文件或逐个运行命令）时，中间不要逐个汇报，等累积到 4–5 个或到达阶段节点再统一说明。",
  3: "- 每完成 2 个工具调用才更新一次进展，把这两个步骤合并成一段说明；在第一个工具调用完成后不要写任何解说，直接调用第二个；只有出现异常、重要结果、阶段切换或只剩最后一个工具调用时，才可以只完成 1 个调用就提前说明。每次准备写解说前先确认自上一条解说后已经完成了 2 个工具调用：如果只完成了 1 个且不属于可提前说明的情况，就直接继续调用工具，不要输出文字。同一轮并行发起多个工具时，先逐个工具说明目的，结果回来后再逐个说明各自的结果。",
}

const VERBOSITY_RULES: Record<Level, string> = {
  1: "- 解说要极简：每次需要更新时只说一句短话，直接说正在做什么或结果是什么，不解释原因、不展开背景。",
  2: "- 解说用标准长度：每次需要更新时用一两句话，说清楚现在做什么、为什么，或者结果说明什么、下一步做什么。",
  3: "- 解说要详细：每次需要更新时用两三句话，补充为什么这样做、可能的影响和关键发现。",
}

export function buildGuidance(verbosityInput?: unknown, frequencyInput?: unknown): string {
  const verbosity = level(verbosityInput, 2)
  const frequency = level(frequencyInput, 2)

  const intro =
    frequency === 1
      ? "用户希望执行过程简洁、安静一些：开头说明总体计划，过程中只在较大的阶段节点偶尔更新一次，其余时间直接执行；命令和工具调用只是次要的支撑材料。"
      : frequency === 2
        ? "用户希望每隔几步适度了解进展，不需要每一步都汇报；在阶段开始、阶段完成、出现关键结果或约每 4–5 个工具调用时用自然语言说明即可，命令和工具调用只是次要的支撑材料。"
        : "用户希望较密集地了解执行进展，但要求把相邻的两个工具调用合并成一次说明，不要每个工具调用都单独汇报；命令和工具调用只是次要的支撑材料。"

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
