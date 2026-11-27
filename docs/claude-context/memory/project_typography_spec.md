---
name: project-typography-spec
description: "TarunSpeaks typography: Poppins primary (brand font) and DM Sans secondary are live; the saved brief's Manrope lines are superseded."
metadata:
  node_type: memory
  type: project
  originSessionId: e4e86915-b5d4-402e-b7ca-bcd0aaa1e000
  modified: 2026-11-02T17:21:45.832Z
---

Superseded in part on 2026-11-02. The user called Poppins the brand font and asked for it site-wide with a primary and a secondary. The company profile PDF is set entirely in Poppins, so the site now uses Poppins as primary and DM Sans as secondary. Manrope is not used. Newsreader and Archivo are gone.

**Why:** Poppins is the verified brand font. DM Sans comes from this brief and read best of the three pairings tried on the real page.

**How to apply:** treat the DM Sans rules and the general rules below as still valid. Ignore the Manrope lines. `.claude/skills/brand-system/SKILL.md` records the live system, so check that first. Coding goes through Codex, per [[feedback-codex-workflow]].

The user pasted this typography brief on 2026-11-01 and said "save it for yourself".

## Brief (verbatim requirements)

Implement a premium editorial typography system for TARUNSPEAKS.

Primary typeface: Manrope. Secondary typeface: DM Sans.

Use Google Fonts or locally hosted font files with appropriate fallbacks. Prefer optimized font loading and avoid layout shifts.

Design rules:
- Manrope 700-800 for hero headlines.
- Manrope 650-700 for section headings.
- DM Sans 400 for body content.
- DM Sans 500-600 for navigation and buttons.
- Use responsive typography with clamp().
- Maintain excellent readability on dark backgrounds.
- Avoid excessive letter spacing and uppercase text.
- Keep paragraph line lengths around 55-75 characters.
- Use consistent typography tokens through CSS variables.
- Check all existing pages for inconsistent font declarations.
- Ensure headings, forms, navigation, buttons and mobile layouts use the same system.

Do not change the website's existing layout or copy as part of this typography task. Run responsive visual checks after implementation.
