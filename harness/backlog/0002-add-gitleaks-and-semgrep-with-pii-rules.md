---
id: 2
title: Add gitleaks and semgrep with PII rules
type: feature
status: done
owner: 55752894+Alan1331@users.noreply.github.com
branch: backlog/2-add-gitleaks-and-semgrep-with-pii-rules
created: 2026-12-16
updated: 2026-12-18
review: https://claude.ai/artifact/GuVz6ecJiKfZ2wNWtwCBLs
tracker_row:
---

# 2. Add gitleaks and semgrep with PII rules

## Requirements
- The system shall run gitleaks on each commit (changed files) and in CI (full scan).
- The system shall run semgrep with PII rules in pre-commit and in CI.
- The gitleaks rules shall flag Indonesian phone numbers (08..., +62...), email addresses, and NIK (16 digits).
- The semgrep rules shall flag logs of user objects, PII in URLs, and responses built from whole database rows.
- The scans shall start in report mode for one week. Then they block.

## Decisions
- 2026-12-16: Developer chose to add the scanners during /init-harness.
- 2026-12-16: CI is GitHub Actions. The pre-commit tool is lefthook.
- 2026-12-16: Allowed fake values are emails on `example.com` and phone numbers with prefix `0800000`. Nothing else.

## Open assumptions
- None

## Implementation plan
1. Audit gitleaks, semgrep, and lefthook (official releases, exact versions). Record each with `harness.mjs audit-add`.
2. Add `.gitleaks.toml` with custom PII rules and an allow list for the fake values above.
3. Add semgrep rules in `semgrep/pii.yml`.
4. Add `lefthook.yml` (pre-commit, changed files only) in report mode.
5. Add `.github/workflows/scan.yml` (full scan) in report mode.
6. After one week, switch both to blocking mode.

## Threat note (STRIDE)
- Spoofing: N/A: no auth change.
- Tampering: Scanner binaries are a supply chain risk. Defense: official releases, audit, pinned versions.
- Repudiation: N/A: no change to logging.
- Information disclosure: This backlog reduces leaks of secrets and PII. Reports must not print the matched value.
- Denial of service: A slow scan can block commits. Defense: scan changed files only in pre-commit.
- Elevation of privilege: N/A: no new permissions.

## PII map
No PII is stored. The rules match phone, email, and NIK patterns in code, logs, and test data.

## Security checklist
- [ ] No secret in code or logs
- [ ] PII is not in logs, URLs, errors, analytics, or test data
- [ ] New packages are audited

## Test cases
- T1 | Given a file with a fake secret | When pre-commit runs | Then the commit is blocked or reported.
- T2 | Given a log call that prints a user object | When semgrep runs | Then it reports the line.
- T3 | Given an allowed fake phone number in a fixture | When gitleaks runs | Then it does not report it.
- T4 | Given a pull request with a fake secret | When the GitHub Action runs | Then the job reports it (report mode) or fails (blocking mode).
- T5 | Given the report week ends | When blocking mode is on | Then a finding fails the commit and the CI job.

## Review
<!-- The review artifact link is set when status is needs-review. -->

## History
- 2026-12-18 | 55752894+Alan1331@users.noreply.github.com | draft -> ready
- 2026-12-18 | 55752894+Alan1331@users.noreply.github.com | ready -> in-progress
- 2026-12-18 | 55752894+Alan1331@users.noreply.github.com | Review ready. Not verified: semgrep rules and the CI workflow did not run (no semgrep on Windows, Docker off). The first CI run checks them. Coverage not measured (no coverage package, no app code changed). Open: change test phone numbers to the 0800000 prefix? Ignore harness/ in ESLint?
- 2026-12-18 | 55752894+Alan1331@users.noreply.github.com | in-progress -> needs-review
- 2026-12-18 | 55752894+Alan1331@users.noreply.github.com | needs-review -> done
- 2026-12-22 | 55752894+Alan1331@users.noreply.github.com | upgraded: type feature
