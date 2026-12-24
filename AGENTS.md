---
description: Project-level conventions for BillSplit covering zero external dependencies, $X.XX currency formatting, and mandatory unit test runs on calculation changes.
---

# BillSplit Workspace Rules

## 1. Zero External Dependencies
- Never add `dependencies` or `devDependencies` to `package.json` and never run `npm install` to add third-party packages.
- Do not reference external CDN scripts, stylesheets, icon sets, or web fonts.
- Use only plain HTML, CSS, ES modules, and built-in Node.js modules (`node:http`, `node:fs`, `node:path`, `node:url`, `node:test`, `node:assert/strict`).

## 2. Two-Decimal USD Currency Formatting (`$X.XX`)
- Perform all monetary calculations strictly in integer cents to prevent floating-point drift.
- Format every currency output (UI breakdown, split headlines, rounding/warning messages, and copied plain-text summaries) with a leading `$` sign and exactly two decimal places (`$X.XX`, e.g., `$0.00`, `$33.33`) via `formatCents` in `public/calc.js`.

## 3. Mandatory Test Execution After `calc.js` Changes
- After any edit to `public/calc.js`, always run `node calc.test.js` and ensure all unit tests pass before finishing the task.
