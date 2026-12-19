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
  1: "用户只希望在执行过程的关键节点听到过程说明：开头交代计划，遇到重要发现、异常、偏离预期或需要决定时再说明；其他时间保持安静。",
  2: "用户希望在每个自然的工作阶段了解进展，不需要固定间隔汇报。",
  3: "用户希望较密集地了解执行过程：每个具体执行动作前后都交代在做什么、为什么和结果意味着什么。",
}

const FREQUENCY_RULES: Record<Level, string> = {
  1: "- 只在以下时机做过程解说：①任务开始时说明总体计划；②遇到重要发现、异常或错误、结果明显不符合预期、遇到阻塞，或需要改变计划、请用户决定时；③任务完成、转入最终回答前，结束过程解说。普通阶段完成、例行操作成功、单次读取或编辑完成时不要单独解说；其余时间保持安静。",
  2: "- 在自然的工作阶段边界做过程解说：开始动手前说明总体计划；完成一个明确的小目标、准备转向另一类操作时（例如调研或查看告一段落准备修改、一组相关改动告一段落准备验证、验证得到结果），以及出现异常、重要发现或计划变化时，说明这一阶段完成了什么、下一步做什么。常规连续的读取、编辑和命令之间不要逐条解说。",
  3: "- 保持高频的过程解说：准备开始一个具体动作或一组工具调用前，说明这一步要做什么、为什么；拿到结果后说明结果意味着什么、下一步做什么；进入下一个执行步骤时继续这样做。不要把多个不同目的的步骤合并省略；同一批并行操作可以合并成一次过程说明。",
}

const VERBOSITY_RULES: Record<Level, string> = {
  1: "- 解说要极简：每次需要更新时只写一句短话，直接给出当前状态或关键结论，不展开原因和背景。",
  2: "- 解说用标准长度：每次需要更新时写一两句话，交代关键动作、结果和下一步。",
  3: "- 解说要详细：每次需要更新时写两三句话，补充原因、可能影响和关键发现。",
}

export function buildGuidance(verbosityInput?: unknown, frequencyInput?: unknown): string {
  const verbosity = level(verbosityInput, 2)
  const frequency = level(frequencyInput, 2)

  return [
    "## 过程解说方式（仅约束执行过程中的解说）",
    "",
    FREQUENCY_INTROS[frequency],
    "",
    VERBOSITY_RULES[verbosity],
    FREQUENCY_RULES[frequency],
    "",
    "- 过程解说使用用户当前使用的语言，并如实说明进展。",
    "- 上述规则仅约束执行过程中的过程解说；不要改变任务目标、工具选择、执行步骤、命令内容、验证方式，也不要改变最终回答的内容、结构或组织方式。除过程解说外，其他行为遵循原有指令和用户原始要求。",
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
