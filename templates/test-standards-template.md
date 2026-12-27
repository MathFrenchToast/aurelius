# Aurelius Testing Standards (Template)

To prevent regressions and ensure high-quality delivery, customize the commands below for your stack and strictly follow these principles:

## 1. Mandatory Test Execution

- **Developer:** Before marking a task complete, you MUST run the unit tests associated with the modified files (and the full project test suite without relying on cache before PR).
  - Backend: `<command to run targeted backend unit tests>`
  - Frontend: `<command to run targeted frontend unit tests>`
- **Quality Gate:** If any test fails, the task is NOT complete. Fix all regressions before proceeding.

## 2. Realistic Verification (Beyond Mocks)

- **Mocks only test what you expect:** For critical features (Authentication, CRUD, Financial Transactions, Multi-tenant Isolation), always verify against real database constraints (uniqueness, foreign keys, partial indexes) and real backend validation layers.
- **Validation Contracts:** Exercise API validation pipes/schemas and frontend form validators with invalid payloads and every supported UI mode.
- **Closed-Loop E2E:** Read realistic state → Mutate via UI → Persist → Reload/Reopen → Assert lossless persistence and end-to-end deliverables (emails, exports, webhooks).

## 3. Defensive Audit

- Whenever a bug is fixed, search the entire codebase for similar patterns and factorize the fix (DRY).
- Add targeted regression tests covering the exact failure mode (unit + E2E) so the bug cannot recur.
