# BillSplit — Specification

A tiny, zero-dependency local web app for splitting a group dinner bill equally among friends, including tax and tip. Built with plain HTML, CSS, JavaScript, and a minimal Node.js HTTP server.

---

## 1. Goals & Constraints

- **Zero dependencies**: No npm packages, no build step, no frameworks.
- **Local runtime**: Minimal Node.js script (`server.js`) using only built-in modules (`http`, `fs`, `path`).
- **Default port**: `3000`, overridable via the `PORT` environment variable (`process.env.PORT || 3000`).
- **Currency**: Fixed USD (`$`) with 2 decimal places (`$X.XX`).

---

## 2. Project Structure

```text
billsplit/
├── SPEC.md
├── package.json
├── server.js
├── calc.test.js
└── public/
    ├── index.html
    ├── styles.css
    ├── calc.js
    └── app.js
```

Run server and unit tests with:

```bash
node server.js
node calc.test.js
```

---

## 3. Inputs & Controls

| Field | Type / Mode | Default | Constraints |
| --- | --- | --- | --- |
| **Subtotal** | USD amount (`$`) | Empty (treated as `$0.00`) | Number `≥ 0` |
| **Tax** | Toggle: `%` or `$` | `%`, empty (treated as `0`) | Number `≥ 0` |
| **Tip** | Toggle: `%` or `$` | `%`, empty (treated as `0`) | Number `≥ 0` |
| **Tip Base** | Toggle: `Pre-tax` / `Post-tax` | `Pre-tax` | Applies only when Tip is in `%` mode |
| **People** | Integer | `2` | Integer from `1` to `100` inclusive |
| **Custom split** | Toggle (`off` / `on`) + per-person USD inputs | `off` (even split) | Each share `≥ 0`; shows inline warning if sum `≠` grand total |

### Quick Actions & Controls

- **Quick Tip Presets**: Buttons for `15%`, `18%`, and `20%`. Clicking a preset switches Tip mode to `%` (if currently `$`) and sets the Tip value to that percentage, highlighting the active preset when it matches the current input.
- **Custom Split & Fill Evenly**: Enabling `Custom split` reveals one dollar input per person (`Person 1` … `Person N`), a live `Assigned: $X.XX of $Y.YY` counter, a `Fill evenly` helper button, and an inline warning whenever the custom shares do not add up to the grand total.
- **Copy Summary**: Copies a plain-text breakdown (subtotal, tax, tip, grand total, and each person's share) to the clipboard using `navigator.clipboard.writeText`, falling back to `document.execCommand('copy')` and a pre-selected manual copy `<textarea>` if clipboard access is blocked, with brief visual confirmation (`Copied!` + status message).
- **Reset**: Restores all fields and toggles to their defaults (`Subtotal` empty, `Tax` `%` empty, `Tip` `%` empty, `Tip Base` `Pre-tax`, `People` `2`, `Custom split` off) and clears any validation errors or warnings.

---

## 4. Calculation Rules & Edge Cases

All monetary calculations are performed in **integer cents** to avoid IEEE 754 floating-point drift.

1. **Subtotal in cents**:
   - `subtotalCents = Math.round(subtotal * 100)`
2. **Tax in cents**:
   - `%` mode: `taxCents = Math.round(subtotalCents * (taxValue / 100))`
   - `$` mode: `taxCents = Math.round(taxValue * 100)`
3. **Tip in cents**:
   - `%` mode, `Pre-tax` base: `tipCents = Math.round(subtotalCents * (tipValue / 100))`
   - `%` mode, `Post-tax` base: `tipCents = Math.round((subtotalCents + taxCents) * (tipValue / 100))`
   - `$` mode: `tipCents = Math.round(tipValue * 100)` (`Tip Base` toggle is disabled or visually muted in `$` mode since a fixed dollar tip does not depend on the base.)
4. **Total in cents**:
   - `totalCents = subtotalCents + taxCents + tipCents`
5. **Exact Cent Split**:
   - `baseShareCents = Math.floor(totalCents / people)`
   - `remainderCents = totalCents % people`
   - If `remainderCents === 0`:
     - All `people` pay `baseShareCents`.
   - If `remainderCents > 0`:
     - `(people - remainderCents)` people pay `baseShareCents`.
     - `remainderCents` people pay `baseShareCents + 1`.
   - Guarantee: `(people - remainderCents) * baseShareCents + remainderCents * (baseShareCents + 1) === totalCents`.

### Example

`$100.00` total split among `3` people:
- `baseShareCents = Math.floor(10000 / 3) = 3333` (`$33.33`)
- `remainderCents = 10000 % 3 = 1`
- Display: **`2 people pay $33.33, 1 person pays $33.34`** (sums to exactly `$100.00`).

(Use proper singular/plural wording: `1 person pays` vs `N people pay`.)

### Mode Switching Behavior

- Switching Tax or Tip between `%` and `$` clears or preserves the input cleanly without unexpected conversions (switching to a different unit keeps the raw numeric value cleared or leaves it as-is—prefer **clearing or keeping simple**: clear the field on unit toggle only if desired, or keep it clear that the entered number is interpreted in the active unit; default behavior: keep the numeric value if present and immediately recalculate under the new unit, unless empty).

---

## 5. Live Recalculation & Validation

- **Live updates**: Results recalculate immediately on every input change (`input` / `click` events); no submit button is required.
- **Empty optional fields**: Empty `Subtotal`, `Tax`, or `Tip` fields are treated as `0` without showing an error.
- **Inline validation**:
  - Non-numeric or negative `Subtotal`, `Tax`, or `Tip` shows an inline error message below the relevant field.
  - Non-integer, empty, `< 1`, or `> 100` `People` shows an inline error message below the field.
  - When any field has a validation error, the results area displays a neutral placeholder/message (e.g. `Fix highlighted fields to see split`) rather than stale or `NaN` values, and `Copy Summary` is disabled.
- **Zero total**: When subtotal, tax, and tip are all `0` and inputs are valid, show `$0.00` total and `$0.00` per person.
- **1 person**: When `People` is `1`, show `1 person pays $X.XX` with no remainder note.

---

## 6. Display & Copy Summary Output

### On-Screen Breakdown

- **Per-person result** (prominent):
  - Even split: e.g. `$25.00 per person`
  - Uneven split: e.g. `2 people pay $33.33, 1 person pays $33.34`
- **Bill summary**:
  - Subtotal: `$X.XX`
  - Tax: `$X.XX` (include percentage when in `%` mode, e.g. `Tax (8.5%)`)
  - Tip: `$X.XX` (include percentage & base when in `%` mode, e.g. `Tip (18%, pre-tax)`)
  - Total: `$X.XX`

### Copy Summary Plain-Text Format

```text
BillSplit Summary
Subtotal: $80.00
Tax (10%): $8.00
Tip (15%, pre-tax): $12.00
Grand Total: $100.00
Split (3 people): 2 people pay $33.33, 1 person pays $33.34
  Person 1: $33.34
  Person 2: $33.33
  Person 3: $33.33
```

For custom split:

```text
BillSplit Summary
Subtotal: $80.00
Tax (10%): $8.00
Tip (15%, pre-tax): $12.00
Grand Total: $100.00
Custom Split (3 people):
  Person 1: $45.50
  Person 2: $34.50
  Person 3: $20.00
```

---

## 7. Server Behavior (`server.js`)

- Uses Node.js built-in `http`, `fs`, and `path` modules only.
- Serves static files from `public/` (`/` maps to `public/index.html`).
- Sets appropriate `Content-Type` headers for `.html`, `.css`, `.js` (and `.svg`/`.ico` if added).
- Prevents path traversal outside `public/` (returns `403` or `404`).
- Returns `404 Not Found` for missing files and `405 Method Not Allowed` for methods other than `GET` / `HEAD`.
- Logs the local URL on startup (e.g. `BillSplit running at http://localhost:3000`).

---

## 8. Design & Accessibility

- Clean, mobile-friendly single-card layout usable on both desktop and phone screens.
- Semantic HTML (`<label for=...>`, `<button type="button">`, `aria-live="polite"` on the results region and copy status, `aria-pressed` on toggle/preset buttons).
- Clear focus styles and sufficient color contrast.
- No external fonts, icons, or CDN assets.
