---
id: 2
title: Add gitleaks and semgrep with PII rules
status: draft
owner: 55752894+Alan1331@users.noreply.github.com
branch: backlog/2-add-gitleaks-and-semgrep-with-pii-rules
created: 2026-12-16
updated: 2026-12-16
review:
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

## Open assumptions
- Which CI system? The project has no CI file. Not known.
- Which pre-commit tool (husky, lefthook, or a plain git hook)? Not known.
- Which fake values may appear in tests (for example `@example.com`)? Not known.
- The versions of gitleaks and semgrep need an audit before use.

## Implementation plan
1. Ask the developer to choose the CI system and the pre-commit tool.
2. Add `.gitleaks.toml` with custom PII rules and an allow list of fake values.
3. Add semgrep rules in `semgrep/pii.yml`.
4. Add the pre-commit hook and the CI job in report mode.
5. After one week, switch to blocking mode.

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

## Review
<!-- The review artifact link is set when status is needs-review. -->

## History
