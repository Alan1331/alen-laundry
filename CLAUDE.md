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
