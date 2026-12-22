# Alen Laundry

Website for Alen Laundry (Jatimulya, Tambun Selatan, Bekasi): landing page, customer ordering portal, and internal portal for admin/employee/driver. All user-facing copy is Bahasa Indonesia.

## Stack
- Next.js (App Router, TypeScript) with pnpm
- MongoDB Community, local at `mongodb://127.0.0.1:27017` (standalone, so no multi-document transactions)
- See `docs/decisions.md` for lasting decisions and the feature roadmap.

## Spec-driven workflow
- Base branch: dev
- Knowledge file: docs/decisions.md
- Active spec: SPEC.md at repo root, on feature branches only. Never merge it into the base branch.
- Past specs exist only in git history. Do not recreate them.

@AGENTS.md

## Harness

This project uses the agentic development harness.
Read @harness/RULES.md at the start of each session.
Standards are in `harness/standards/`. The code map is in `harness/docs/codebase-map.md`.
Graphify is required. Read `graphify-out/GRAPH_REPORT.md` before you search code. Use `graphify query`, `explain`, and `path`.
Model settings for planner, executor, tester, and reviewer: `/harness-settings`.
Backlogs are in `harness/backlog/`. Commands: /init-harness, /change-tracker, /feature, /groom, /backlog-list, /harness-settings, /harness-update, /approve, /run-backlog, /release, /cve-audit. The engineer-sync skill runs by itself.

## graphify

This project has a knowledge graph at graphify-out/ with god nodes, community structure, and cross-file relationships.

Rules:
- When graphify-out/graph.json exists, use the graph before your first grep, search or source-file read for a codebase question, and put this rule in every subagent prompt that explores code. For a precise structural lookup, run a terse `file:line` command — `graphify def NAME`, `graphify callers NAME` / `graphify callees NAME` (add `--depth 3` for callers of callers), `graphify chain FROM TO`, `graphify importers FILE`, `graphify tests NAME`, or `graphify outline FILE`; `callers` already cross-checks with rg, so do not grep again to confirm. Use `graphify query "<question>"` for a broad question about how a feature spans files. Read raw files only for the lines these commands point to. Use `graphify path "<A>" "<B>"` for relationships and `graphify explain "<concept>"` for focused concepts. When the answer is under a Markdown heading, `graphify section "<heading>"` prints that section's text, so the .md need not be opened. These return a scoped subgraph, usually much smaller than GRAPH_REPORT.md or raw grep output.
- If graphify-out/wiki/index.md exists, use it for broad navigation instead of raw source browsing.
- Read graphify-out/GRAPH_REPORT.md only for broad architecture review or when query/path/explain do not surface enough context.
- After modifying code, run `graphify update .` to keep the graph current (AST-only, no API cost).
- A committed graphify-out/graph.json is rewritten whole on every build, so a large diff to it in a pull request is expected. Do not flag it as churn or suggest skipping the graph rebuild or its hooks.
