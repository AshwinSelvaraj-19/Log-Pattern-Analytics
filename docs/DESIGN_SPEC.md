# CyberTrace design system (v2.1)

## Themes

| Theme | Base | Mesh A | Mesh B | Mesh C | Text | Muted | Accent |
|---|---|---|---|---|---|---|---|
| Pearl | `#f7f7ff` | `#e8e1ff` | `#dbeefa` | `#ffeaf3` | `#222640` | `#737a94` | `#7968d8` |
| Mint Fresh | `#f1fff9` | `#c9f4e6` | `#e7f7fe` | `#f1ffe9` | `#1f4141` | `#688785` | `#219b87` |
| Sky Corporate | `#f2f9ff` | `#c9e9ff` | `#e3e7ff` | `#e3fbff` | `#243b58` | `#6d839a` | `#3889db` |
| Peach Warm | `#fff9f4` | `#ffdfd8` | `#fff0d4` | `#ffe6eb` | `#4c3440` | `#967b86` | `#dd8066` |

Semantic levels remain invariant: Critical `#f15c73`, High `#f18a59`, Medium `#e9ad41`, Low `#3bb6a3`.

## Metrics

- Type: Inter 400–800, JetBrains Mono 400–600; heading 29–42px, panel title 15px, body 12–14px, captions 9–11px.
- Spacing: 4px unit; app outer gap 18px desktop, 11px 1120px viewport, 9px mobile. Cards 17px grid gap, 21px interior padding, 23px radius.
- Glass: `rgba(255,255,255,.65)`, `24px` backdrop blur, 150% saturation; 1px mostly-white border, diffuse colored shadow.
- Buttons: 42px tall, radius 13px; white-to-translucent gradient; baseline pseudo-elevation 5px; hover -3px and +8px lift shadow; press +3px and 1px elevation; 650ms reflective sweep.
- Sidebar: 238px at large desktop; 210px <=1360; 188px <=1120; mobile drawer <=760; scrollable independently (no clipping).
- 3D: Three.js via React Three Fiber; six service nodes fixed in world coordinates (no map), two transparent packets per graph edge, quadratic connector arcs, CSS `Html` labels that face the camera, drag orbit with damping, no pinch-overlapping annotations.
- Entry: max ~2180ms, auto dismissed; shield scale/draw illusion 650ms, ring expansion 1400ms, title rise 650ms, fade 340ms; skip immediately; reduced motion skips completely.
- Live interaction: user-controlled hover orbits, Chart.js report-derived severity chart; no invented telemetry or simulator API.

## 1120px verification

1. At browser 1120x800 (100% zoom) confirm sidebar is 188px wide and no horizontal body scrollbar; long captions wrap.
2. Overview hero stacks into two full-width rows; 2-column KPIs; all glass cards align on 17px/12px rhythm.
3. Check all six labels fit in topology without clipping. Orbit from +/-20 degrees; no overlap at neutral angle. Hover/click service tooltip and node popover.
4. On 1440px verify split hero, four KPI columns; on 390px verify mobile drawer, 2 KPI columns, single-column panels and scenario cards.
5. Select each theme; dark text remains readable. Toggle system reduced motion and verify intro/packet flow stop.
6. Run real Docker lab: sample, upload, `/api/live` and `/ws/live`, health, history and JSON/CSV exports. Simulator buttons must only copy commands.
