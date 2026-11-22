# Lossless compaction (LCM reproduction)

Status: contract. Scope: an alternative `CompactionBackend` that replaces the lossy summary with a structured, fully recoverable representation. This is an idea reproduction: the mechanism is re-derived from the LCM (Lossless Context Management) concept in Hermes; no Hermes code is used.

## Mechanism

The lossy default replaces a range with prose that loses detail. This backend replaces the range with a **structured digest**: one node per retained unit (turn, tool call, tool result) carrying its sequence range, a deterministic header (kind, role, tool name, size), and a back-reference to the original log range. Nothing is discarded: every node is reconstructable from the session log on demand.

- The structure is produced deterministically (no model call): grouping, truncation-free headers, and stable ordering.
- A model call is optional and only used for node titles; refusing it degrades titles, never content.
- The replacement is still a single `surfaceOp: replace` with the same shadowed-range bookkeeping, so the seam and its events are unchanged.

## Capabilities

| capability | value | why |
|---|---|---|
| `lossless` | **true** | content is reconstructable from the log through back-references |
| `auditable` | **true** | the digest is human-readable: kind, role, tool, size, ranges |
| `modelDependent` | **false** | structure is deterministic; titles are optional |

## Tools

The backend contributes two standard tools (no new interface):

```
lcm_find(query)     → sequence numbers inside the compacted ranges that match
lcm_expand(seq)     → the original content of one shadowed event
```

Both are thin reads over the session log: `lcm_find` scans the shadowed ranges
and `lcm_expand` derives one event's message. Neither keeps an index or
implements a search engine; a stronger search stays the job of the host's
session query.

## Configuration

```yaml
- id: astra-compaction
  config:
    backend: lcm
    lossyFallback: false      # the default is switched off when this backend is mounted
```

## Non-goals

- No summarization model calls in the default path.
- No new retrieval engine.
- No changes to the upstream compaction seam or events.

## Removal condition

Delete this plugin when upstream ships a lossless backend with reconstructable digests, or when the digest format stops being recoverable from the session log.
