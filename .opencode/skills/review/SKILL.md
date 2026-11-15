---
name: review
description: Review a diff or change set in ManagementOS against this project's security, RBAC, validation, and schema rules. Use before merging, when asked for a code review, or to check someone else's (or your own) changes.
license: MIT
compatibility: opencode
metadata:
  project: managementos
  workflow: review
---

## What I do

I review changes against ManagementOS's actual risk areas rather than generic
style advice.

## Method

1. Get the diff first — `/vcs/diff`, `git diff`, or the session diff. Do not
   review from memory or from a description.
2. Work through each checklist below in order. Security first.

## Security

- Untrusted input reaching a query, a shell, a path, or an outbound request?
- Secrets, tokens, or `.env` values committed or logged?
- Auth guard missing on a route that should be protected?
- `class-validator` present on every state-changing body?
- Throttling on unauthenticated endpoints?
- JWT verification unchanged (algorithm, expiry, issuer, audience)?

## RBAC and permissions

- Any new protected capability registered in the role↔permission matrix?
- Did someone hand-edit the generated mapping instead of running
  `npm run roles:sync`?
- Privilege escalation path: can a lower role reach this?
- Authorization checked in the service layer, not only the controller?

## Data and schema

- Entity changed without a migration? Schema must never be hand-edited.
- Migration reversible? Destructive SQL (drop/truncate) justified?
- Missing index on a new filter/join column?
- N+1 query introduced? Heavy query on a hot path?
- PII or sensitive fields in logs or error messages?

## API contract

- Swagger decorators complete for new/changed routes and DTO fields?
- Breaking change to an existing response shape without versioning? The repo
  versions via `API_VERSION`.
- Shared types updated in `packages/types` rather than duplicated?

## Correctness

- Async work not awaited?
- Unhandled promise rejection paths?
- Error swallowed silently?
- Tests added for the new behaviour?

## Output format

Report findings grouped as:

```
BLOCKING   — security holes, data loss, broken contract
SHOULD FIX — correctness, performance, missing tests
NIT        — style, naming, comments
```

For each: file:line, what is wrong, why it matters, and the concrete fix.
If a section is clean, say so in one line rather than padding.