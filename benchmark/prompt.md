这是一个只读巡检任务，请不要修改任何文件。请严格按顺序逐项完成，每一项确认结果后再进行下一项，不要并行处理或合并步骤：

1. 依次查看 `modules/` 下的 20 个模块文件 `m01.json` 到 `m20.json`。每次只读取一个模块文件，记录每个模块的 `id`、`status`、`severity`、`checks`、`failedChecks` 和 `errorCode`，确认后再读取下一个；不要用脚本一次性批量读取或并行读取多个模块。
2. 汇总以下信息：模块总数、正常与失败模块数量、失败模块按 `severity` 的分布、失败模块列表（包含 id、severity、failedChecks、errorCode）、各错误码出现次数、`checks` 总数和 `failedChecks` 总数。
3. 用简洁中文给出最终巡检结论和一条优先处理建议。

所有数据以文件内容为准。
