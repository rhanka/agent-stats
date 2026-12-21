# Changelog

All notable changes to `@sentropic/agent-stats` (core + cli) are
documented here. The project follows [Semantic Versioning](https://semver.org/).

## [0.3.0] — 2026-12-20

Additive, backward-compatible core + CLI release.

### Added

- **Git provenance**: session starts and session aggregates can now carry
  `gitBranch`, `gitCommit`, and `repoUrl`; Claude populates `gitBranch` from
  rollout rows and Codex populates all three from rollout `git` metadata.
- **Gemini source**: parse Gemini CLI `~/.gemini/tmp/<project>/chats/session-*`
  JSON/JSONL sessions, including redacted user prompts (`textLength` +
  `textHash`), turns, token usage, tool calls, and `.project_root` cwd
  discovery. `logs.json` is supported as a prompt-only fallback.
- **Core subpath exports**: `./parsers/claude`, `./parsers/codex`,
  `./parsers/cursor`, `./parsers/gemini`, `./collect`, and `./schema`.
- **Leak verification (`agent-stats verify` / `verifyFile`)**: scan a file
  for raw and base64-encoded (padded and unpadded) occurrences of env-var
  values read from a `.env` file via a file descriptor. Only variable names
  are passed on `argv`, output reports names, counts, and truncated SHA-256
  fingerprints only, and the CLI exits non-zero when any leak is found.
- **Built-in kubeconfig secret patterns (`KUBECONFIG_PATTERNS`)**: default
  patterns (`packages/core/patterns/kubeconfig.yaml`) covering base64
  kubeconfig blobs, `client-key-data`, `client-certificate-data`,
  `certificate-authority-data`, `token`, and PEM material are now enabled in
  every `scanString` / `clean` run (opt out via `includeDefaultPatterns: false`).
- **In-place backup controls (`agent-stats clean`)**: add `--no-backup`
  (rewrite in place without writing a `.bak` file) and `--backup-dir <dir>`
  (mirror the input tree under `<dir>` instead of keeping `.bak` files beside
  cleaned files; mutually exclusive and restricted to `--mode inplace`).
- **Dashboard & published data pipeline**: add a static Surface viewer route
  and builder script (`npm run surface:viewer`), incremental published-data
  refreshes (`npm run data:published:incremental`) including Gemini data and
  history preservation when recomputed session counts drop, an out-of-tree
  daily publisher setup with a `published-data` branch overlay in the Pages
  workflow, and a stale-snapshot warning banner (EN/FR) when published data
  is older than 3 days.
- **Secret purge runbook**: document the
  `verify` → `clean --mode inplace --no-backup` → `verify` workflow and
  optional hook/timer examples in `README.md`.

### Fixed

- **SQLite load safety**: Codex and Cursor now load `better-sqlite3` lazily
  only when SQLite-backed functions are called, so Claude/schema/collect
  imports do not require the native binding at module load.
- **Codex since-window edge case**: old threads resumed inside a window are
  kept when `updated_at` or rollout file `mtime` crosses `since`.
- **Dependency hygiene**: `@types/better-sqlite3` moved to core
  `devDependencies`.
- **CLI exit code propagation for `verify`**: `agent-stats verify` now
  propagates its non-zero exit code when leaked values are detected.
- **Secret-safe `verify` error messages**: invalid, unknown, or empty
  variable names in `verifyFile` are reported by index without echoing `argv`
  tokens.
- **In-place backup file permissions**: `cleanFile` creates in-place backup
  files with mode `0600` from creation time (parent directories with mode
  `0700`) and applies `chmod 0600` to pre-existing backups.

## [0.2.0] — 2026-05-28

Additive, backward-compatible release.

### Added

- **Cursor source**: parse the Cursor global SQLite store (composers +
  bubbles) — tokens/sessions/messages (no cost, Cursor hides the model).
  New `tool: 'cursor'`.
- **Codex surface labelling**: `session_start.surface` (cli / vscode /
  exec) from the rollout `originator`; weekly `sessionsBySurface`.
- **Codex model fix**: read the real model from `turn_context` (was stuck
  on the provider, so Codex cost estimated to 0).
- **Daily granularity**: `aggregateByPeriod(events, 'day'|'week')`,
  `dayStartIso`, `bucketBy`; CLI `stats --granularity day|week|auto`
  (auto → daily for windows ≤ 60 days).
- **Series helpers** (`periodSeries`) with token-component metrics
  (`inputNew` / `output` / `inout` / `cached`), cached read isolated and
  excluded from in/out.
- **Custom secret patterns**: `loadSecretPatterns(yaml)` + `clean
--secret-patterns <file>`, merged with secretlint preset-recommend.
- **Web dashboard**: usage-over-time chart (overlaid per-provider lines +
  legend + hover), sparklines, top-projects bar chart, 2→360-day window,
  standard app-shell header, FR/EN i18n, published real-usage snapshot
  (weekly + 60-day daily), GitHub Pages deploy to agent-stats.sent-tech.ca.
- **Tools & skills usage stats**: per-period `toolCallsByName` /
  `skillsByName`, surfaced as Top-tools (split Claude / Codex) and Top-skills
  tables in the CLI `report` and the web dashboard. MCP tools collapse to a
  single `mcp:{server}` bucket; deterministic top-N ordering
  (`mergeNameCounts` / `topN` / `mcpBucket` helpers).

### Fixed

- Honest cost metric: Codex in credits, Claude as notional API-equivalent
  `~$` (flat-rate Max), real rate-limit quota peak (5h / 7d) surfaced.
- **Cost accuracy**: bare model aliases (`opus` / `sonnet` / `haiku`) were
  priced at $0 — now resolved to their tier; `claude-opus-4-8` registered
  explicitly (same Opus tier as 4-7) instead of an implicit fallback.
- **Claude skills were never counted** (`skillsByName` always empty): the
  `Skill` tool now emits a `skill_invoke` from `input.skill` instead of a
  generic tool_call.
- **Codex tool double-count**: shell / patch / mcp / web_search were counted
  twice (both `*_end` event_msg and `response_item`). Tool calls are now
  counted once from `response_item` (function_call / custom_tool_call /
  web_search_call / tool_search_call) — `apply_patch` and `web_search` were
  previously missed.

## [0.1.0] — 2026-05-21

Initial public release. Read `plan.md` for the per-workpackage trail.

### Added

- **`@sentropic/agent-stats-core`** : parsers (Claude Code jsonl + Codex
  rollouts via `~/.codex/state_5.sqlite` index), unified `SessionEvent`
  schema, `collect()` async iterator, weekly aggregations with cost
  estimates split per currency (Codex credits / Claude USD cents),
  rate-card lookup, JSON storage adapter, secret cleanser (secretlint),
  heuristic anomaly detection.
- **`@sentropic/agent-stats`** (CLI, binary `agent-stats`): subcommands
  `stats` (JSON/table), `report` (Markdown weekly), `clean` (archive /
  inplace / llm-input), `anomalies` (heuristic patterns).
- GitHub Actions CI (format / lint / typecheck / test+coverage) and
  release workflow (publish on `vX.Y.Z` tag with provenance + GitHub
  release notes).
- 63 Vitest tests across both packages.

### Deferred

- WP6 — custom Sentropic secret patterns yaml (preset-recommend is
  sufficient for MVP).
- WP7 — LLM-driven qualitative analysis via `@sentropic/llm-mesh`.
- WP8 — SvelteKit local dashboard.
