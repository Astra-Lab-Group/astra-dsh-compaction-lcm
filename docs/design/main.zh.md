# 无损压缩（LCM 复刻）

状态：契约。范围：一个替代有损摘要的 `CompactionBackend`，以结构化、可完整重建的表示替换有损摘要。本实现为思路复刻：机制从 Hermes 的 LCM（无损上下文管理）概念独立推导；不使用 Hermes 代码。

## 机制

有损默认用会丢失细节的散文替换范围。本后端改用**结构化摘要**：每个保留单元（轮次、工具调用、工具结果）一个节点，携带其序列范围、确定性头部（类型、角色、工具名、大小）以及指向原始日志范围的反向引用。不丢弃任何内容：每个节点都可按需从会话日志重建。

- 结构是确定性的（无模型调用）：分组、不截断的头部、稳定排序。
- 模型调用可选，仅用于节点标题；拒绝时只降级标题，绝不降级内容。
- 替换仍是带相同 shadowed 范围记账的单次 `surfaceOp: replace`，缝与其事件不变。

## 能力

| 能力 | 值 | 原因 |
|---|---|---|
| `lossless` | **true** | 内容可经反向引用从日志重建 |
| `auditable` | **true** | 摘要是人类可读的：类型、角色、工具、大小、范围 |
| `modelDependent` | **false** | 结构确定性生成；标题可选 |

## 工具

后端贡献的是两个标准工具（不定义新接口）：

```
lcm_find(query)     → sequence numbers inside the compacted ranges that match
lcm_expand(seq)     → the original content of one shadowed event
```

两者都只是对会话日志的薄读取：`lcm_find` 扫描被压缩的范围，`lcm_expand` 还原单个事件的消息。二者都不维护索引、不实现搜索引擎；更强的检索仍由宿主的会话查询承担。

## 配置

```yaml
- id: astra-compaction
  config:
    backend: lcm
    lossyFallback: false      # 挂载本后端时关闭默认实现
```

## 非目标

- 默认路径中无摘要模型调用。
- 不新增检索引擎。
- 不改变上游压缩缝或事件。

## 移除条件

当上游提供带可重建摘要的无损后端，或摘要格式不再可从会话日志恢复时，删除本插件。
