# TarunSpeaks style and colour system

Source of truth: `nextjs/app/globals.css`. Direction: black and rich blue, editorial and executive-grade.

## Colour

| Role | Token | Hex |
|---|---|---|
| Page background | `canvas` | `#080B10` |
| Deep surface | `canvas-2` | `#0D121B` |
| Elevated surface | `surface` | `#131B28` |
| Brand blue (CTAs, closing band) | `brand` | `#1526B4` |
| Blue hover / accent | `brand-bright` | `#2A3FD6` |
| Deep blue | `brand-deep` | `#0F1B70` |
| Blue text on dark | `brand-text` | `#8E9BFF` |
| Primary text | `fg` | `#F5F7FB` |
| Secondary text | `fg-2` | `#AAB5C7` |
| Muted text | `fg-3` | `#8893A7` |
| Border | `line` | `#273246` |
| Soft border | `line-soft` | `#1B2433` |
| Light section background | `paper` | `#F2F1EC` |
| Light section text | `ink` | `#0B0F16` |
| Light section secondary text | `ink-2` | `#3F4757` |
| Light section border | `paper-line` | `#D6D3CA` |
| Success | `success` | `#3FBF8A` |
| Warning | `warning` | `#E8B54A` |
| Error | `error` | `#FF7A7A` |

## Typography

- Headings: Poppins (`font-primary`).
- Body and UI: DM Sans (`font-secondary`).
- Scale classes: `t-h1`, `t-h2`, `t-lead`, `t-body`, `t-meta`.
- Use `nums` for figures (lining, tabular).
- A serif is used for the festive theme only.

## Layout and style

- Dark sections alternate with light "paper" sections (`on-paper`).
- The only full-bleed blue area on a page is the closing CTA band.
- Editorial look: hairline borders and ruled lists, not card grids.
- Cards use `--radius-card` (1.25rem). Buttons have a small radius.
- One blue-filled primary action per view.
- Width: `container-x`. Vertical rhythm: `section-y`.
- Motion: CSS reveals with the `ease-editorial` curve. Respect `prefers-reduced-motion`.
- Tap targets are at least 44px. Keep visible keyboard focus.

## Avoid

- Glowing blue borders everywhere
- Gratuitous gradients and glassmorphism
- Floating decorative blobs and meaningless 3D
- Excess pills and tiny uppercase labels
- Animation on every component
- Generic SaaS card grids
