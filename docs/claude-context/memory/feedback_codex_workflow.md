---
name: feedback-codex-workflow
description: "On the TarunSpeaks project all coding goes through Codex, using several parallel Codex sessions, with independent verification afterwards."
metadata:
  node_type: memory
  type: feedback
  originSessionId: e4e86915-b5d4-402e-b7ca-bcd0aaa1e000
  modified: 2026-11-01T17:28:28.102Z
---

Use the Codex CLI (`codex exec`) for all coding on TarunSpeaks, and run multiple Codex sessions in parallel where the work allows it (user, 2026-11-01: "use multiple codex agents /sessions for this project").

**Why:** the user wants the project completed faster and asked for Codex for coding repeatedly. Codex self-reports are unreliable here: its sandbox can't find Playwright Chromium, and one run stalled for 16 minutes with no output.

**How to apply:** give each parallel session files that do not overlap, because two sessions editing one file collide. Always run `codex exec ... < /dev/null`: in a background shell Codex otherwise waits on stdin and hangs at "Reading additional input from stdin...". Write logs to a file so a stall is visible. After every run, verify independently with `tsc`, `eslint`, `visual-qa/flows.mjs`, Playwright hydration checks and screenshots, and for hero text measure contrast on rendered pixels. CLAUDE.md's no-AI-attribution rule overrides default commit trailers, and commits or pushes need the user's explicit request.
