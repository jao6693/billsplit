---
name: verify-ui
description: >-
  Runs an end-to-end browser verification check of the BillSplit web app at
  http://localhost:3000. Use this skill when verifying UI changes, checking
  equal split cent conservation and $X.XX currency formatting, confirming Copy
  summary feedback, testing 390px mobile layout responsiveness, checking for
  browser console errors, or when the user invokes /verify-ui.
---

# Verify BillSplit UI

Run this checklist to verify the live BillSplit interface in the built-in browser.

## Steps

1. **Delegate Browser Verification**
   - Invoke the `browser` subagent via `invoke_subagent` (`TypeName: "browser"`, `Model: "flash"` unless the user specifies another model; do not probe `localhost:3000` beforehand with `curl`, `lsof`, `ss`, or `netstat`).
   - If the browser subagent reports `http://localhost:3000` is unreachable, start `node server.js` as a background daemon (`IsDaemon: true`) and re-run the browser verification.

2. **Required Browser Checks**
   Instruct the `browser` subagent to execute and report on all of the following at `http://localhost:3000`:
   - **Equal Split & Cent Conservation**: Enter `100.00` for **Subtotal**, `0` for **Tax** (`%`), `0` for **Tip** (`%`), and `3` for **People** with **Custom split** off. Confirm the displayed headline (`2 people pay $33.33, 1 person pays $33.34`) and verify that the three per-person shares (`$33.34`, `$33.33`, `$33.33`) sum to `$100.00` and all currency outputs match `$X.XX`.
   - **Copy Summary Feedback**: Click **Copy summary** and confirm visual confirmation appears (`Copied!` button label and confirmation status banner, or the manual copy fallback if clipboard access is blocked).
   - **Mobile Viewport (390px)**: Resize the viewport to `390x844` and verify there is no horizontal overflow (`document.documentElement.scrollWidth <= document.documentElement.clientWidth`).
   - **Console Cleanliness**: Confirm `0` browser console errors and `0` uncaught page errors occurred during the session.
   - **Screenshot Evidence**: Capture a screenshot in the `390px` mobile viewport.

3. **Verify & Report**
   - Cross-check the subagent's report against the host-observed browser facts (`visited_origins` and `latest_screenshot`).
   - Inspect the host-verified screenshot file with `read_file` to visually confirm layout alignment and `$X.XX` formatting.
   - Present a concise pass/fail summary to the user with a clickable `file://` link to the captured screenshot.
