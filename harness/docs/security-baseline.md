# Security baseline

Date: 2026-12-16. Tool: `pnpm audit`. Scope: npm packages (pnpm lock file).

## Result
- Critical: 4. High: 6. Moderate: 16. Low: 1.

## Findings by package
| Package | Version | Severity | Fix version | Note |
|---|---|---|---|---|
| next | 16.4.0 | critical (2), high (1), moderate (7) | 16.4.5 | RCE in Image Optimization (SVG) and in `use cache`. DoS with Server Actions. Cache leaks. |
| mongodb | 7.7.0 | critical (1), high (1), moderate (1) | 7.9.0 | SRV validation redirect. Timeout can expose other users' replies. |
| zod | 4.6.5 | high (1) | 4.6.6 | Memory exhaustion on oversized collections. |
| cross-spawn | 7.0.6 | critical (1), high (2) | 7.1.1 | Windows command injection. Transitive. |
| vite | 8.3.2 | high (1), moderate (4), low (1) | 8.3.3 | Dev only, through vitest. |
| minimatch | 10.2.6 | moderate (2) | 11.0.8 | Transitive. |
| semver | 7.8.5, 6.3.1 | moderate (2) | 7.8.6, 6.3.2 | Transitive. |

## Notes
- Whether production uses the vulnerable Next.js features is unverified. The code map shows no `use cache` and no route handlers. Image optimization use is unverified.
- Fix the direct dependencies first: `next`, `mongodb`, `zod`.
- The allow list `harness/audit/packages.json` holds the direct dependencies at the versions in `package.json`.
- Code-level risks are in `harness/docs/codebase-map.md` under "Risks".
- No secret scan (gitleaks) and no static scan (semgrep) have run yet.

## Proposed backlog
- CVE upgrade: `next` to 16.4.5 or later, `mongodb` to 7.9.0 or later, `zod` to 4.6.6 or later, then transitive packages.
