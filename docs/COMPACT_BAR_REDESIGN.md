# CYBER TRACE · Compact dashboard and bar charts

## Integration for PHOENIX

Before editing, I verified the fork and pull request through GitHub.

- AshwinSelvaraj-19/Log-Pattern-Analytics main was `93e9db80bed9f62280bdb39b25baa207f3c6db58`.
- The open Suryakumar45/Log-Pattern-Analytics PR #3 pointed to `feature/log-pattern-analyzer` at `1777c774779507b1a35cfde593cf8c4b87c83ae8`.

The frontend files, backend service, analyzer, sample log and analyzer tests checked on both heads had matching Git blob IDs. Apply this archive from the repository root on either revision. Keep all files outside the archive. Review intervening changes if a branch has moved.

```sh
cd frontend
npm ci
npm run build
cd ..
python -m unittest discover -s tests -v
```

The archive contains this guide and complete replacements for seven files under `frontend/src/`. Workspace.jsx owns the shell. ui.jsx and workspace.css provide shared components and presentation. Insights.jsx owns charts. Investigation.jsx covers triage, dossiers and evidence. Monitor.jsx handles monitoring and simulation. Management.jsx covers reports and settings.

## Compact layout and removals

The default workspace now uses 11–16 px panel gaps on larger screens, smaller headings, 10 px row padding and a single strip of totals. The existing Compact layout switch further reduces spacing. Long result sets have bounded vertical scrolling and progressive disclosure. Small screens stack the analysis panels, rearrange the IP columns and retain the animated brand beside the menu icon.

| Area | What changed and why |
| --- | --- |
| Shell | Removed the sidebar detection total and permanent technology subtitle. Overview owns report totals. Health and storage details remain available through Settings. The API health indicator still opens Settings. |
| Overview | Merged four individual stat cards into one strip. Removed decorative wave graphics and the separate flagged-IP count. Moved skipped lines here from Reports so ingestion problems appear beside parsed events. Removed the recent detections feed because Live Monitor owns the stream. The highest-risk addresses now occupy a full-width table with rule names, risk level and a dedicated score track. |
| Live Monitor | Kept one interactive topology, one alert stream and one evidence ticker. Removed the second simulation label in the transport bar and show the live pause explanation only in live mode. The topology illustrates lab roles and flows. It does not assert that the depicted links were observed on the network. |
| Detections | Replaced two simultaneously visible category and technique panels with one switchable report breakdown. Removed the redundant unfiltered count from the queue. A filtered count appears when searching or selecting a severity. Category totals sum rule hits across addresses. MITRE cells count detections. Both filter the queue. |
| IP Investigation | Removed repeated risk meters and numerical scores from the address picker. The picker shows the level, and the selected dossier gives the score out of 100. Removed the repeated evidence total. The quick drawer includes both level and score because it can open outside this page. |
| Log Explorer | Combined HTTP status and top evidence paths into one panel. Removed the extra history shortcut and moved the match count into the header. Parsed HTTP rows show the request path and structured fields once. Expand a row to inspect the original evidence. Unstructured records remain visible. |
| Attack Simulator | Removed the duplicate topology, rotating ticker and four playback statistics. One latest-batch row and a retention count complement the six existing scenario controls. Open Live Monitor for the diagram. Playback stays browser-only, stores up to 180 batches and sends no network traffic to a target. |
| Reports | Removed the duplicate totals strip. Retained JSON and CSV exports, run context and searchable history. History rows are distinct saved analyses, so their event and detection counts remain available for comparison. |
| Settings | Merged the two small detection and storage cards into Workspace and Monitoring and storage. Removed the raw socket path, duplicate SQLite caption and redundant filter explanation. Existing preferences, health check, history limit and reset remain available. |

Repeated identifiers needed to select a row, identify an open dossier or inspect an original record are retained. Display changes do not remove fields from exported reports.

## Charts and data

There are no pie, donut or radial charts in the application. Alert severity and HTTP status now use the same vertical bar component. Each has a zero baseline, integer ticks, rounded tops, value counters, staggered growth and a percentage on hover or keyboard focus. Severity bars open the corresponding queue filter. A zero value retains its label and has zero bar height. Status codes wrap in groups of four with one scale and a common denominator. The activity timeline remains a time series, risk and categories use horizontal bars, and MITRE keeps its technique grid.

Severity counts come from the current detection list. HTTP totals use the complete report's status_counts. Evidence paths and the static timeline use only records supplied by the analyzer. The alternative timeline measure uses the latest known time per detection. Up to 30 active minutes are shown. Live traffic uses changes after the connection baseline. The simulator is the only source of synthetic reports.

App.jsx, styles.css and NetworkScene.jsx are unchanged. This preserves the particle landing, animated triangle artwork, three entry actions, analyzer session, request handling, WebSocket pause and resume, and lazy WebGL scene. No changes were made to API routes, backend storage, export formats or preference keys.

## Motion and performance

Design reference — [beUI Motion gallery](https://beui.dev/components/motion). The implementation uses original React, Motion and CSS. No beUI source or assets were copied.

- Tilt Card inspired spring-driven perspective and pointer glare on totals, exports and scenario cards. Evidence rows and chart axes stay flat.
- Animated and Bounce Sidebar, Shared Layout Background and Tabs informed the active navigation spring, icon bounce and sliding selection backgrounds.
- Number Animation, Text Animation and Animated Badge informed the counters, word-by-word heading entry and status transitions.
- Morphing Modal and Drawer informed the command surface's size transition and directional dialog springs. Native dialogs preserve focus handling and Escape dismissal.
- Table, Animated CTA, Tooltip and Loader patterns appear in staggered rows, press and hover feedback, keyboard-accessible readouts and the existing skeleton loading state.

Motion-off and system reduced motion bypass decorative transitions. Touch does not drive tilt. Chart growth begins in view. The ticker and decorative loops pause off screen. The lab scene retains its 1.5 DPR cap, visibility handling, SVG fallback and explicit pause control. Data and clicks are independent of animation completion.

No dependencies were added or updated. Existing pins include motion 12.23.24, three 0.171.0 and lucide-react 0.468.0. Chart.js 4.4.9 remains installed and unused by the workspace. Both manifests are unchanged. No Tailwind, shadcn, GSAP, analytics or remote font services were added.

## Verification

- The offline npm cache was incomplete. Standard npm ci with audit and funding messages disabled succeeded. npm warned about its http-proxy environment setting and esbuild install-script policy. The build succeeded without modifying either manifest.
- Node 24.24.0 and Vite 5.4.21 production build passed. Gzipped JavaScript chunks measured 91.47 kB for the entry, 32.90 kB for the workspace, 5.14 kB for the monitor and 123.52 kB for shared Three.js.
- All six repository analyzer tests passed. The frontend package has no test script.
- Local Chromium checks ran against the production app served by FastAPI with a temporary SQLite database and live log. They covered the landing entry actions, keyboard palette, chart drill-downs, raw evidence expansion, IP drawer and dossier, search, sorting, valid and invalid uploads, empty results, retry after a controlled 503, live updates, pause, resume, reconnect, log removal, scenario controls, JSON and CSV downloads, settings persistence and reset.
- Checked 8 pages at 14 viewport widths from 320 to 1920 CSS pixels. Automated checks measured horizontal overflow and collisions between siblings in key rows, controls and chart columns. Reviewed rendered desktop and phone screenshots. Also checked touch emulation with compact mode, long evidence, a long filename and five ranked addresses. The 390 and 1440 px landing comparisons matched the original reduced-motion layout and selected computed styles.
- Verified bar heights and labels against the sample report with animation enabled and disabled. Tested keyboard percentage readouts, chart switching, pointer tilt and a 13-status upload with a four-digit count at 320 px. Chromium software WebGL rendered the topology, stopped drawing on pause and resumed. The static fallback appeared when motion was disabled.
- Physical devices, real GPU frame rates, Safari, Firefox, full assistive technology coverage, the Docker traffic pipeline and the hosted Render deployment remain unverified. Local browser harnesses are outside the archive. No push or deployment was performed.
