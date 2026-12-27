# CYBER TRACE · Main application redesign

## Integration

The GitHub heads checked before implementation were AshwinSelvaraj-19/Log-Pattern-Analytics main at `0fa87170fc40a2e9b091dc0fc1e9619f9a883dc2` and `feature/log-pattern-analyzer` at `47e5add5313f54f087d93de5e5a60ab3e651ac84` for Suryakumar45/Log-Pattern-Analytics PR #3. Their frontend sources matched.

Overlay the archive at the repository root. Keep all unlisted files, including the existing manifests, Vite configuration, index, main entry point and backend. If either branch has advanced, review intervening changes before replacing files.

```sh
cd frontend
npm ci
npm run build
cd ..
python -m unittest discover -s tests -v
```

The current FastAPI service can serve the resulting frontend/dist at the root. For local checks, use the repository's backend environment and run `python -m uvicorn backend.app:app --host 127.0.0.1 --port 8000`. The browser and service should share an origin with WebSocket forwarding for /ws/live.

## Design and navigation

App.jsx retains the approved particle hero and analyzer lifecycle. The landing page remains the entry point. View detections, Live monitor and Open dashboard open their own destinations. Returning through the brand preserves the active analysis. styles.css retains the landing rules and shared fonts.

Workspace.jsx, workspace.css and ui.jsx provide the shell, shared controls, typography, states and overlays. Space Grotesk establishes hierarchy, Inter carries controls and prose, and JetBrains Mono distinguishes IPs, times and evidence. Charcoal surfaces, a faint grid, red accents and fine outlines separate data from navigation. The decorative wave marks behind totals encode no data. Severity uses labels and color together.

At 1060 CSS pixels and below, navigation moves to a modal menu. Panel container queries rearrange content independently of screen size. The IP row now has three content-sized areas for identity, score and disclosure, with the meter on its own full-width grid row. Only the meter has a fixed height. Long labels wrap, and the overview shows up to five sources with a link to the complete list. There is no nested risk-list scrollbar.

Use Ctrl+K or Command+K for pages, upload and scored addresses. Arrow keys move through results and Enter selects. Native dialogs handle focus containment and Escape. Controls have visible focus states. Empty filters can be cleared, loading states have status text, and errors offer recovery actions.

## Pages and data

| Page | Workflow |
| --- | --- |
| Overview | Read report totals, explore the activity timeline, open a severity-filtered queue or inspect a recent finding or high-risk source. Flagged IPs counts scored addresses. |
| Live Monitor | Inspect six selectable lab roles alongside recent alerts and an evidence ticker. Select Live in the toolbar for WebSocket data. The pictured routes illustrate the lab architecture. They do not measure actual packet paths. |
| Detections | Search and sort the queue, expand recommendations and evidence, or filter from the category bars and MITRE heatmap. Categories sum hits. Techniques count mapped detections. |
| IP Investigation | Filter and order scored addresses, select a source, inspect its rules and search its evidence. The compact drawer links into this dossier or the log view. |
| Log Explorer | Compare HTTP status counts across the report and filter by a top evidence path. Filter by rule and sort wrapped records by source or time. Matching lines for one source retain all associated rule names. |
| Attack Simulator | Select or restart one of the six existing browser simulations. Control cadence, pause, resume, open the monitor or return to sample data. Playback replaces the active view, retains up to 180 batches and sends no target traffic. |
| Reports | Export the current snapshot as JSON or detections as quoted CSV. Simulation exports are named separately. Search, sort or refresh saved SQLite run summaries. The history endpoint supplies summaries only. |
| Settings | Control motion, density, live health polling, the initial critical filter and history limit. Check health on demand or reset preferences. The existing cybertrace-preferences-v2 key remains in use. |

Insights.jsx and report.js derive the charts from the current report. Investigation.jsx covers triage, evidence and the dossier. Management.jsx covers reports and preferences. Monitor.jsx and NetworkScene.jsx implement the monitor and playback.

The analyzer returns selected evidence. The static timeline uses timestamped, deduplicated evidence or the latest known time per detection. Up to 30 represented minutes are equally spaced. Missing minutes are omitted. Untimed records remain searchable. Simulated event bins use batch weights. Live bins count changes in total events after the initial snapshot, by browser observation minute. A falling total resets the baseline. Pause retains the latest pending live report until resume. Counts received during a pause are attributed on resume. Times display in the browser's local time zone.

The application uses the existing /api/health, /api/analyze/sample, /api/analyze/upload, /api/live, /api/history and /ws/live interfaces. Uploads use the original multipart file field and 5 MiB limit. Source changes cancel obsolete work. The backend saves sample, upload and available live HTTP analyses. Socket updates and browser simulations do not create history rows. No backend, detection, storage or deployment changes are required.

## Motion and dependencies

The workspace and monitor load on demand. Motion 12.23.24 handles layout, card entry, counters, chart fills, controls, playback and dialog springs. CSS handles row reveals, focus, hover glow, skeletons and status pulses. Scrolling the ticker off screen stops automatic rotation. Reduced motion disables decorative movement while preserving data updates and manual controls.

Three.js 0.171.0 is shared with the landing. The monitor dynamically imports it for a visible scene with motion enabled. The orthographic scene uses layered meshes and curved packet trails, caps DPR at 1.5 and targets at most 60 animation updates per second. It stops rendering when hidden, off screen or paused, except for explicit redraws such as resizing or selection. A static SVG diagram with the same interactive HTML controls covers reduced motion, loading and WebGL failure.

No packages were added or changed. React and React DOM 18.3.1, Lucide React 0.468.0 and the existing local fonts remain pinned. The charts use SVG and HTML with Motion so the existing Chart.js 4.4.9 package can stay out of the runtime bundle. No additional animation runtime, tracking or external font requests were introduced. Both dependency files are unchanged and omitted.

## Verification

- Clean npm dependency installation and Vite 5.4.21 production build passed on Node 24.24.0. Gzipped JavaScript chunks were 91.07 kB for the entry, 32.38 kB for the workspace, 5.34 kB for the monitor and 123.52 kB for shared Three.js. npm printed an environment configuration warning for http-proxy.
- Six of six repository analyzer tests passed. The frontend package defines no test script.
- Local Chromium checks used the production build, FastAPI, a temporary SQLite database and a temporary live log. Checked all landing entry actions, chart drill-downs, filtering, sorting, drawer navigation, keyboard search, six lab nodes, scenario controls, downloads, preferences, invalid and valid uploads, empty results, live file changes, pause, resume, reconnect and removal. Tested retry with an intentionally intercepted HTTP 503 response.
- Measured body and component overflow and IP row boundaries across all eight pages at 320, 375, 390, 540, 700, 768, 850, 900, 1024, 1061, 1180, 1366, 1500 and 1920 CSS pixels. Also exercised compact mode with touch emulation, long records and filenames, and five displayed risk rows. Reviewed rendered screenshots, including desktop and mobile monitor views. Compared landing layout and selected computed styles with the original production build at 390 and 1440 pixels in reduced motion.
- Chromium software WebGL executed the 3D scene. Draw calls stopped on pause and resumed on request. Disabling animation exposed the SVG fallback.
- Real GPU frame rates, physical devices, Safari, Firefox, exhaustive assistive technology coverage, Docker-generated traffic and hosted Render behavior remain unverified. These checks used a local browser harness outside the release. No push or deployment was performed.
