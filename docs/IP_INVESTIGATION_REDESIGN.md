# IP Investigation redesign

Implemented directly (2026-12-27), matching the compact red/black/white SOC design.

- 320px left rail: search, risk/order filters, IP picker cards (IP, level pill, animated risk bar + score, hits · rules), selected card red glow with shared-layout indicator, ArrowUp/ArrowDown keyboard switching.
- Right dossier: tilt identity header, bar-based threat score with count-up (no donut/pie), total hits, rules matched, evidence lines, first/last seen from analyzer data only.
- Two-column grid: attack timeline (animated evidence-per-minute bars), MITRE ATT&CK technique bars weighted by hits, evidence-by-rule rows opening a drawer with recommendation + sample lines, recommended-action panel.
- Real actions only: copy blocklist entry, download blocklist file, view detections filtered by IP, filter logs by IP. No fake whitelist/resolve backend.
- Mobile: picker becomes horizontal scrolling chips, dossier stacks, overflow 0 at 390px.
- No fake country/ISP data; every number comes from the analyzer report.
