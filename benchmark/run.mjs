import { spawnSync } from "node:child_process"
import fs from "node:fs"
import os from "node:os"
import path from "node:path"
import { fileURLToPath } from "node:url"

const BENCH = path.dirname(fileURLToPath(import.meta.url))
const REPO = path.dirname(BENCH)
const argv = process.argv.slice(2)
const suiteArg = argv.find((arg) => arg.startsWith("--suite="))
const SUITE = suiteArg ? path.join(BENCH, "suites", suiteArg.slice("--suite=".length)) : BENCH
const WORKSPACE = path.join(SUITE, "fixtures", "workspace")
const OUTPUT = path.join(SUITE, "output")
const PROMPT = fs.readFileSync(path.join(SUITE, "prompt.md"), "utf8").trim()
const CONFIG =
  process.env.OPENCODE_CONFIG || path.join(os.homedir(), ".config", "opencode", "opencode.json")
const CLI = process.env.OPENCODE_CLI || "opencode"

const ALL_CASES = [
  { label: "2+1", verbosity: 2, frequency: 1 },
  { label: "2+2", verbosity: 2, frequency: 2 },
  { label: "2+3", verbosity: 2, frequency: 3 },
  { label: "1+2", verbosity: 1, frequency: 2 },
  { label: "3+2", verbosity: 3, frequency: 2 },
  { label: "baseline", baseline: true },
]

const force = argv.includes("--force")
const onlyArg = argv.find((arg) => arg.startsWith("--only="))
const only = onlyArg ? new Set(onlyArg.slice("--only=".length).split(",").map((s) => s.trim())) : null
const CASES = only ? ALL_CASES.filter((item) => only.has(item.label)) : ALL_CASES
if (CASES.length === 0) throw new Error(`No matching cases for --only=${onlyArg}`)

fs.mkdirSync(OUTPUT, { recursive: true })
const originalConfig = fs.readFileSync(CONFIG, "utf8")
fs.writeFileSync(path.join(OUTPUT, "opencode.original.jsonc"), originalConfig, "utf8")

function stripJsonc(text) {
  let out = ""
  let inString = false
  let escape = false
  let lineComment = false
  let blockComment = false
  for (let i = 0; i < text.length; i += 1) {
    const c = text[i]
    const n = text[i + 1]
    if (lineComment) {
      if (c === "\n") {
        lineComment = false
        out += c
      }
      continue
    }
    if (blockComment) {
      if (c === "*" && n === "/") {
        blockComment = false
        i += 1
      }
      continue
    }
    if (inString) {
      out += c
      if (escape) escape = false
      else if (c === "\\") escape = true
      else if (c === '"') inString = false
      continue
    }
    if (c === '"') {
      inString = true
      out += c
      continue
    }
    if (c === "/" && n === "/") {
      lineComment = true
      i += 1
      continue
    }
    if (c === "/" && n === "*") {
      blockComment = true
      i += 1
      continue
    }
    out += c
  }
  return out.replace(/,\s*([}\]])/g, "$1")
}

function configFor(testCase) {
  const parsed = JSON.parse(stripJsonc(originalConfig))
  if (!Array.isArray(parsed.plugins)) throw new Error("Config has no plugins array")
  const isDisable = (entry) => entry === "-opencode-narrator"
  const isEnable = (entry) =>
    (typeof entry === "string" && entry.includes("opencode-narrator") && !entry.startsWith("-")) ||
    (entry && typeof entry === "object" && typeof entry.package === "string" && entry.package.includes("opencode-narrator"))

  const plugins = parsed.plugins.filter((entry) => !isDisable(entry))
  const index = plugins.findIndex(isEnable)
  if (index === -1) throw new Error("No opencode-narrator plugin entry found in config")

  if (testCase.baseline) {
    plugins.splice(index + 1, 0, "-opencode-narrator")
  } else {
    const entry = plugins[index]
    const next = typeof entry === "string" ? { package: entry } : { ...entry }
    next.options = { ...(next.options ?? {}), verbosity: testCase.verbosity, frequency: testCase.frequency }
    plugins[index] = next
  }
  return `${JSON.stringify({ ...parsed, plugins }, null, 2)}\n`
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

function pluginList() {
  const res = spawnSync(CLI, ["plugin", "list"], { cwd: REPO, encoding: "utf8", timeout: 30000 })
  return `${res.stdout ?? ""}${res.stderr ?? ""}`
}

function narratorActive() {
  return /^opencode-narrator\s/m.test(pluginList())
}

async function waitForState(expectActive) {
  for (let attempt = 0; attempt < 20; attempt += 1) {
    if (narratorActive() === expectActive) {
      await sleep(1200)
      return
    }
    await sleep(800)
  }
  throw new Error(`Timed out waiting for narrator active=${expectActive}`)
}

function parseOutput(raw) {
  const events = []
  for (const line of raw.replace(/^\uFEFF/, "").split(/\r?\n/)) {
    const trimmed = line.trim()
    if (!trimmed.startsWith("{")) continue
    try {
      events.push(JSON.parse(trimmed))
    } catch {
      // ignore malformed/non-JSON lines
    }
  }
  const timestamps = events.map((e) => e.timestamp).filter((t) => typeof t === "number")
  const span = timestamps.length > 1 ? (Math.max(...timestamps) - Math.min(...timestamps)) / 1000 : null
  const toolEvents = events.filter((e) => e.type === "tool_use")
  const textEvents = events.filter((e) => e.type === "text" && e.part?.text)
  const texts = textEvents.map((e) => e.part.text)
  const intermediate = texts.length > 1 ? texts.slice(0, -1) : []
  const final = texts.length > 0 ? texts[texts.length - 1] : ""
  const blankTexts = texts.filter((t) => t.trim().length === 0).length

  let inputTokens = 0
  let outputTokens = 0
  let reasoningTokens = 0
  for (const e of events) {
    if (e.type === "step_finish" && e.part?.tokens) {
      inputTokens += e.part.tokens.input ?? 0
      outputTokens += e.part.tokens.output ?? 0
      reasoningTokens += e.part.tokens.reasoning ?? 0
    }
  }

  return {
    sessionID: events.find((e) => e.sessionID)?.sessionID ?? "",
    events: events.length,
    span,
    toolCalls: toolEvents.length,
    tools: toolEvents.map((e) => e.part?.tool ?? "unknown"),
    assistantTextParts: texts.length,
    intermediateCount: intermediate.length,
    intermediateChars: intermediate.reduce((s, t) => s + t.length, 0),
    intermediate,
    finalChars: final.length,
    final,
    inputTokens,
    outputTokens,
    reasoningTokens,
    blankTexts,
  }
}

function readableTranscript(testCase, raw, metrics) {
  return [
    `# ${testCase.label}`,
    "",
    `工具调用: ${metrics.toolCalls} | 过程解说: ${metrics.intermediateCount} 条 (${metrics.intermediateChars} 字) | 最终回答: ${metrics.finalChars} 字 | 事件跨度: ${metrics.span?.toFixed(1) ?? "-"}s`,
    `input/output/reasoning tokens: ${metrics.inputTokens}/${metrics.outputTokens}/${metrics.reasoningTokens}`,
    "",
    "## 过程解说",
    "",
    ...(metrics.intermediate.length
      ? metrics.intermediate.flatMap((text, i) => [`### 第 ${i + 1} 段`, "", text, ""])
      : ["（无）", ""]),
    "## 最终回答",
    "",
    metrics.final,
    "",
  ].join("\n")
}

function originalNarratorEnabled() {
  const parsed = JSON.parse(stripJsonc(originalConfig))
  let active = false
  for (const entry of parsed.plugins ?? []) {
    if (entry === "-opencode-narrator") {
      active = false
    } else if (
      (typeof entry === "string" && entry.includes("opencode-narrator") && !entry.startsWith("-")) ||
      (entry && typeof entry === "object" && typeof entry.package === "string" && entry.package.includes("opencode-narrator"))
    ) {
      active = true
    }
  }
  return active
}

const initialActive = originalNarratorEnabled()
let failure = null
const ran = []

try {
  for (const testCase of CASES) {
    const outFile = path.join(OUTPUT, `${testCase.label}.out.json`)
    const errFile = path.join(OUTPUT, `${testCase.label}.err.txt`)
    if (fs.existsSync(outFile) && fs.statSync(outFile).size > 0 && !force) {
      console.log(`[${testCase.label}] reusing existing output`)
      continue
    }

    fs.writeFileSync(CONFIG, configFor(testCase), "utf8")
    await waitForState(!testCase.baseline)
    const startedAt = Date.now()
    const res = spawnSync(
      CLI,
      [
        "run",
        "--auto",
        "--format",
        "json",
        "--title",
        `narrator-bench-${testCase.label}`,
        "--archived",
        "--",
        PROMPT,
      ],
      { cwd: WORKSPACE, encoding: "utf8", timeout: 420000, maxBuffer: 128 * 1024 * 1024 },
    )
    const elapsed = (Date.now() - startedAt) / 1000
    fs.writeFileSync(outFile, res.stdout ?? "", "utf8")
    fs.writeFileSync(errFile, res.stderr ?? "", "utf8")
    if (res.status !== 0) {
      throw new Error(`[${testCase.label}] run failed status=${res.status}: ${(res.stderr ?? "").slice(0, 500)}`)
    }
    const metrics = parseOutput(res.stdout ?? "")
    fs.writeFileSync(
      path.join(OUTPUT, `${testCase.label}.metrics.json`),
      JSON.stringify({ label: testCase.label, elapsed, ...metrics }, null, 2),
      "utf8",
    )
    fs.writeFileSync(
      path.join(OUTPUT, `${testCase.label}.md`),
      readableTranscript(testCase, res.stdout ?? "", metrics),
      "utf8",
    )
    ran.push(testCase.label)
    console.log(
      `[${testCase.label}] done in ${elapsed.toFixed(1)}s; tools=${metrics.toolCalls} intermediate=${metrics.intermediateCount} intermediateChars=${metrics.intermediateChars}`,
    )
  }
} catch (error) {
  failure = error
} finally {
  fs.writeFileSync(CONFIG, originalConfig, "utf8")
  await waitForState(initialActive)
  console.log(`original config restored; narrator active=${initialActive}`)
}
if (failure) throw failure

const available = ALL_CASES.filter((c) => fs.existsSync(path.join(OUTPUT, `${c.label}.metrics.json`)))
const results = available.map((c) =>
  JSON.parse(fs.readFileSync(path.join(OUTPUT, `${c.label}.metrics.json`), "utf8")),
)
fs.writeFileSync(path.join(OUTPUT, "analysis.json"), JSON.stringify(results, null, 2), "utf8")

console.log("")
const header = ["配置", "工具调用", "过程解说条数", "过程解说字数", "最终回答字数", "input", "output", "reasoning", "耗时(s)"]
console.log(`| ${header.join(" | ")} |`)
console.log(`| ${header.map(() => "---").join(" | ")} |`)
for (const r of results) {
  console.log(
    `| ${[r.label, r.toolCalls, r.intermediateCount, r.intermediateChars, r.finalChars, r.inputTokens, r.outputTokens, r.reasoningTokens, r.span?.toFixed(1) ?? "-"].join(" | ")} |`,
  )
}
