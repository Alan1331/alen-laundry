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
<!-- One requirement for each line. Use "The system shall ..." -->

## Decisions
<!-- Each decision: what, who decided, date. -->

## Open assumptions
<!-- Each line is an assumption that the developer did not answer. Write "None" if all are answered. -->
- None

## Implementation plan
<!-- Numbered steps. Name the files and modules that change. -->

## Threat note (STRIDE)
<!-- One line for each letter. Write the threat and the defense. Write "N/A: <reason>" if it does not apply. -->
- Spoofing:
- Tampering:
- Repudiation:
- Information disclosure:
- Denial of service:
- Elevation of privilege:

## PII map
<!-- Table: field | class (personal/sensitive) | purpose | storage | who can read | retention | third party. Write "No PII" if none. -->

## Security checklist
- [ ] Input is validated at the boundary
- [ ] Queries use parameters (no string building)
- [ ] Each resource is checked for owner access (no IDOR)
- [ ] Auth and role checks are on each route
- [ ] Rate limit is set on each public route
- [ ] No secret in code or logs
- [ ] PII: fields, purpose, storage, access, and retention are written below (or "No PII")
- [ ] PII is not in logs, URLs, errors, analytics, or test data
- [ ] PII is encrypted, masked in responses, and has a delete path
- [ ] New packages are audited

## Test cases
<!-- ID | Given | When | Then -->

## Review
<!-- The review artifact link is set when status is needs-review. -->

## History
