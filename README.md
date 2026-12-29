---
description: "The lossless compaction backend for Astra Harness: a deterministic structured digest that keeps every retained unit reconstructable from the session log."
kind: "package-reference"
---

# astra-dsh-compaction-lcm

English | [中文](README.zh.md)

## Summary


The lossless compaction backend for the distribution compaction provider: a deterministic structured digest that keeps every node reconstructable from the session log.

The toolchain is the distribution manifest: `guix shell -m ../astra-harness/.guix/manifest.scm`.

See `docs/design/` for the contract (English and Chinese).
## Table of Contents

## Dev Note

Build and test with the repository's standard workflow (`pnpm run build`, `pnpm run test`); see `AGENTS.md` for the loop.

## Model Experience

### Request context and condition

#### What the model sees

A structured digest in place of a prose summary: one node per retained unit, each carrying its kind, role, tool name, size and sequence range, with a back-reference to the original log range. The model reads a skeleton it can expand from rather than a paraphrase it cannot verify.

#### Token effect

Not capped by this backend: a lossless digest is larger than the prose summary it replaces, because it keeps a header per retained unit. The trade is deliberate — detail survives at the cost of more tokens, and the trigger policy still decides when the swap happens.

#### KV Cache effect

Replacing earlier request tokens invalidates reuse from the first shadowed node onward. A session that already carries summaries from an earlier backend keeps them, and that switch point is where the prefix stops being reusable.

## Known Limitations and Deferred Work

- **Larger than a prose summary** — the detail that makes it lossless is what costs tokens; a caller that wants a bounded context wants the lossy default instead.
- **Retrieval stays thin on purpose** — `lcm_find` and `lcm_expand` are reads over the session log and keep no index; a stronger search remains the host's session query.
- **One backend active at a time** — several may be loaded so a settings surface can name the active one, but only the active backend produces new digests.
- **No model call in the default path** — titles are the only optional model use, and refusing them degrades titles, never content.
