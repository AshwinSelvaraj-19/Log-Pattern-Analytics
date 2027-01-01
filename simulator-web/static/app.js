// Attack Simulator: landing robot animation + dashboard (run/poll/controls/history).
"use strict";

/* ============================== LANDING: particle title ============================== */
const particleCanvas = document.getElementById("particleText");
let particles = [];
let particleMouse = { x: -9999, y: -9999 };

function buildParticles() {
  if (!particleCanvas) return;
  const W = 840, H = 76; // 2x for retina sharpness (CSS size is half)
  particleCanvas.width = W;
  particleCanvas.height = H;
  const off = document.createElement("canvas");
  off.width = W; off.height = H;
  const octx = off.getContext("2d", { willReadFrequently: true });
  octx.font = "900 46px Arial, sans-serif";
  octx.textBaseline = "middle";
  octx.fillStyle = "#ffffff";
  octx.fillText("ATTACK", 2, H / 2 + 2);
  const attackW = octx.measureText("ATTACK").width;
  octx.fillStyle = "#ff4059";
  octx.fillText("SIMULATOR", attackW + 16, H / 2 + 2);
  const data = octx.getImageData(0, 0, W, H).data;
  particles = [];
  for (let y = 4; y < H; y += 3) {
    for (let x = 2; x < W; x += 3) {
      const a = data[(y * W + x) * 4 + 3];
      if (a > 110) {
        particles.push({
          hx: x, hy: y, x, y,
          color: x < attackW + 10 ? "#ffffff" : "#ff4059",
        });
      }
    }
  }
}

function drawParticles() {
  if (!particleCanvas || !particles.length) return;
  const ctx = particleCanvas.getContext("2d");
  const W = particleCanvas.width, H = particleCanvas.height;
  ctx.clearRect(0, 0, W, H);
  const R = 120; // scatter radius (device px)
  for (const p of particles) {
    p.x += (p.hx - p.x) * 0.12;
    p.y += (p.hy - p.y) * 0.12;
    const dx = p.x - particleMouse.x;
    const dy = p.y - particleMouse.y;
    const d = Math.hypot(dx, dy);
    if (d < R && d > 0.01) {
      const force = (1 - d / R) * 14;
      p.x += (dx / d) * force;
      p.y += (dy / d) * force;
    }
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, 1.7, 0, Math.PI * 2);
    ctx.fill();
  }
}

/* ============================== LANDING: robot ============================== */
const hero = document.querySelector(".hero");
const robotWrap = document.getElementById("robotWrap");
const robotHead = document.getElementById("robotHead");
const eyesNormal = document.getElementById("eyesNormal");
const eyesAttack = document.getElementById("eyesAttack");
const beamL = document.getElementById("beamL");
const beamR = document.getElementById("beamR");
const beamLR = document.getElementById("beamLR");
const beamRR = document.getElementById("beamRR");
const bubble = document.getElementById("robotBubble");
const robotHint = document.querySelector(".robot-hint");

let mouse = { x: -1, y: -1 };
let robotPos = { x: -1, y: -1 };
let attackMode = false;
let bubbleHover = false;

// While the pointer is over the speech bubble, the robot stops following
// so the bubble does not escape the cursor and stays clickable.
if (bubble) {
  bubble.addEventListener("mouseenter", () => (bubbleHover = true));
  bubble.addEventListener("mouseleave", () => (bubbleHover = false));
}

if (hero) {
  hero.addEventListener("pointermove", (e) => {
    const r = hero.getBoundingClientRect();
    mouse.x = e.clientX - r.left;
    mouse.y = e.clientY - r.top;
    if (particleCanvas) {
      const cr = particleCanvas.getBoundingClientRect();
      const scaleX = particleCanvas.width / cr.width;
      const scaleY = particleCanvas.height / cr.height;
      particleMouse.x = (e.clientX - cr.left) * scaleX;
      particleMouse.y = (e.clientY - cr.top) * scaleY;
    }
  });
  hero.addEventListener("pointerleave", () => {
    particleMouse = { x: -9999, y: -9999 };
  });
}

function waveRobot() {
  robotWrap.classList.remove("waving");
  void robotWrap.getBoundingClientRect(); // restart animation
  robotWrap.classList.add("waving");
  setTimeout(() => robotWrap.classList.remove("waving"), 1200);
}

function setAttackMode(on) {
  attackMode = on;
  robotWrap.classList.toggle("attack", on);
  bubble.textContent = on ? "ATTACK!" : "Hi!";
  bubble.className = "robot-bubble " + (on ? "bubble-attack" : "bubble-hi");
  if (robotHint) robotHint.textContent = on ? "tap ATTACK! to open the simulator" : "tap the robot";
}

function robotTick() {
  if (!hero || !robotWrap || document.getElementById("dashboardView").hidden === false) return;
  const r = hero.getBoundingClientRect();
  if (robotPos.x < 0) robotPos = { x: r.width / 2, y: r.height * 0.44 };
  // keep a margin so the robot and its bubble never go off-screen
  const tx = bubbleHover ? robotPos.x : Math.min(Math.max(mouse.x < 0 ? r.width / 2 : mouse.x, 110), r.width - 185);
  const ty = bubbleHover ? robotPos.y : Math.min(Math.max(mouse.y < 0 ? r.height * 0.44 : mouse.y, 235), r.height - 160);

  const dxTotal = tx - robotPos.x;
  const dyTotal = ty - robotPos.y;
  const dist = Math.hypot(dxTotal, dyTotal);
  robotPos.x += dxTotal * 0.055;
  robotPos.y += dyTotal * 0.055;
  robotWrap.style.left = robotPos.x + "px";
  robotWrap.style.top = robotPos.y + "px";
  robotWrap.classList.toggle("walking", dist > 4);

  // head turn + eye gaze + light-cone direction from robot -> mouse
  const ndx = Math.max(-1, Math.min(1, dxTotal / 260));
  const ndy = Math.max(-1, Math.min(1, dyTotal / 260));
  if (robotHead) robotHead.style.transform = `rotate(${ndx * 6}deg) translate(${ndx * 5}px, ${ndy * 3}px)`;
  const eyeShift = `translate(${ndx * 7}px, ${ndy * 4}px)`;
  if (eyesNormal) eyesNormal.style.transform = eyeShift;
  if (eyesAttack) eyesAttack.style.transform = eyeShift;
  const beamRot = ndx * 27;
  if (beamL) beamL.setAttribute("transform", `rotate(${beamRot} 158 206)`);
  if (beamR) beamR.setAttribute("transform", `rotate(${beamRot} 262 206)`);
  if (beamLR) beamLR.setAttribute("transform", `rotate(${beamRot} 158 206)`);
  if (beamRR) beamRR.setAttribute("transform", `rotate(${beamRot} 262 206)`);
}

function landingLoop() {
  drawParticles();
  robotTick();
  requestAnimationFrame(landingLoop);
}

/* ============================== VIEW SWITCHING ============================== */
const landingView = document.getElementById("landingView");
const dashboardView = document.getElementById("dashboardView");

function showPage(name) {
  document.querySelectorAll(".side-btn").forEach((b) => b.classList.toggle("active", b.dataset.page === name));
  document.querySelectorAll(".dash-page").forEach((p) => p.classList.toggle("active", p.id === "page-" + name));
}

function openDashboard() {
  landingView.hidden = true;
  dashboardView.hidden = false;
  document.body.classList.add("dashboard-mode");
  showPage("simulator"); // dashboard always starts on Attack Simulator
  if (location.hash !== "#dashboard") history.replaceState(null, "", "#dashboard");
  window.scrollTo(0, 0);
  refreshHistory();
}

document.querySelectorAll("[data-open-dashboard]").forEach((el) => el.addEventListener("click", openDashboard));
const openBtn = document.getElementById("openDashboardBtn");
if (openBtn) openBtn.addEventListener("click", openDashboard);

if (robotWrap) {
  robotWrap.addEventListener("click", () => {
    waveRobot();
    setAttackMode(!attackMode);
  });
}
if (bubble) {
  bubble.addEventListener("click", (e) => {
    e.stopPropagation();
    if (attackMode) openDashboard();
    else waveRobot();
  });
}

document.querySelectorAll(".side-btn").forEach((btn) => {
  btn.addEventListener("click", () => showPage(btn.dataset.page));
});
document.querySelectorAll("[data-goto-page]").forEach((el) => {
  el.addEventListener("click", () => showPage(el.dataset.gotoPage));
});

/* ============================== DASHBOARD: run / poll / control ============================== */
const SEVERITY = { normal: "Safe", brute: "High", sqli: "Critical", xss: "High", scan: "Medium", flood: "High" };
const runButtons = document.querySelectorAll(".run-btn");
const consoleBoxes = [document.getElementById("consoleLive"), document.getElementById("consoleFull")].filter(Boolean);
const pauseButtons = document.querySelectorAll(".js-pause-btn");
const stopButtons = document.querySelectorAll(".js-stop-btn");
const speedButtons = document.querySelectorAll(".speed-btn");

let pollTimer = null;
let selectedSpeed = 1;
let lastJob = null;
let lastHistory = [];

function isActive(job) {
  return job && (job.state === "running" || job.state === "paused");
}

function renderConsoleTo(box, lines) {
  box.innerHTML = "";
  if (!lines.length) {
    const span = document.createElement("span");
    span.className = "console-empty";
    span.textContent = "Console is empty. Press Run on a scenario…";
    box.appendChild(span);
    return;
  }
  lines.forEach((line) => {
    const div = document.createElement("div");
    div.textContent = line; // textContent = safe, never interpreted as HTML
    if (line.includes("ERROR")) div.className = "line-error";
    else if (/\b401\b/.test(line) || /\b404\b/.test(line)) div.className = "line401";
    else if (/\b200\b/.test(line)) div.className = "line-ok";
    box.appendChild(div);
  });
  box.scrollTop = box.scrollHeight;
}

function renderMetrics() {
  const ids = new Set(lastHistory.map((r) => r.id));
  let hits = lastHistory.reduce((sum, r) => sum + (r.done || 0), 0);
  if (lastJob && lastJob.done && !ids.has(lastJob.id)) hits += lastJob.done;
  document.querySelectorAll(".js-metric-hits").forEach((el) => (el.textContent = hits));
  document.querySelectorAll(".js-metric-runs").forEach((el) => (el.textContent = lastHistory.length));
}

function renderStatus(job) {
  lastJob = job;
  const active = isActive(job);
  const progress = job.progress || 0;

  document.querySelectorAll(".js-progress-fill").forEach((el) => (el.style.width = progress + "%"));
  document.querySelectorAll(".js-progress-pct").forEach((el) => (el.textContent = progress + "%"));
  document.querySelectorAll(".js-hits-done").forEach((el) => (el.textContent = job.done || 0));
  document.querySelectorAll(".js-hits-total").forEach((el) => (el.textContent = job.total || 0));

  let pillText = "Idle", pillClass = "pill";
  if (job.state === "running") { pillText = "Running…"; pillClass = "pill pill-running"; }
  else if (job.state === "paused") { pillText = "Paused"; pillClass = "pill pill-paused"; }
  else if (job.state === "done") { pillText = "Finished ✓"; pillClass = "pill pill-done"; }
  else if (job.state === "stopped") { pillText = "Stopped"; pillClass = "pill pill-paused"; }
  else if (job.state === "error") { pillText = "Error"; pillClass = "pill pill-running"; }
  document.querySelectorAll(".js-pill").forEach((el) => { el.textContent = pillText; el.className = pillClass + " js-pill"; });

  const nameText = job.title
    ? `${job.title} — ${job.state}${job.finished_at ? "" : ""}`
    : "No scenario running";
  document.querySelectorAll(".js-live-name").forEach((el) => (el.textContent = nameText));

  pauseButtons.forEach((b) => {
    b.disabled = !active;
    b.textContent = job.paused ? "Resume" : "Pause";
  });
  stopButtons.forEach((b) => (b.disabled = !active));
  // The running scenario's own button becomes the Stop button for that attack.
  runButtons.forEach((b) => {
    const isRunningCard = active && job.scenario === b.dataset.scenario;
    b.disabled = active && !isRunningCard;
    b.textContent = isRunningCard ? "■ Stop attack" : "▶ Run";
    b.classList.toggle("stop-mode", isRunningCard);
  });

  const speed = job.speed || selectedSpeed;
  speedButtons.forEach((b) => b.classList.toggle("active", parseFloat(b.dataset.speed) === parseFloat(speed)));

  document.querySelectorAll(".sc-card").forEach((c) =>
    c.classList.toggle("running-card", active && c.dataset.card === job.scenario)
  );

  consoleBoxes.forEach((box) => renderConsoleTo(box, job.lines || []));
  renderMetrics();
}

function stateSpan(state) {
  const s = document.createElement("span");
  s.textContent = state === "done" ? "✓ done" : state === "stopped" ? "■ stopped" : state;
  s.className = "r-state-" + state;
  return s;
}

function refreshHistory() {
  fetch("/api/history")
    .then((r) => r.json())
    .then((data) => {
      lastHistory = data.history || [];

      // Run History table
      const body = document.getElementById("historyBody");
      document.getElementById("historyCount").textContent = `${lastHistory.length} run${lastHistory.length === 1 ? "" : "s"}`;
      body.innerHTML = "";
      if (!lastHistory.length) {
        body.innerHTML = '<tr><td colspan="4" class="empty-note">No runs yet in this session.</td></tr>';
      } else {
        lastHistory.forEach((r) => {
          const tr = document.createElement("tr");
          const td1 = document.createElement("td"); td1.textContent = r.title;
          const td2 = document.createElement("td"); td2.textContent = r.started_at || "";
          const td3 = document.createElement("td"); td3.textContent = `${r.done}/${r.total} hits`;
          const td4 = document.createElement("td"); td4.appendChild(stateSpan(r.state));
          tr.append(td1, td2, td3, td4);
          body.appendChild(tr);
        });
      }

      // Overview: recent runs (latest 5)
      const recent = document.getElementById("recentRuns");
      recent.innerHTML = "";
      if (!lastHistory.length) {
        recent.innerHTML = '<li class="empty-note">No runs yet in this session.</li>';
      } else {
        lastHistory.slice(0, 5).forEach((r) => {
          const li = document.createElement("li");
          const t = document.createElement("span"); t.className = "r-title"; t.textContent = r.title;
          const m = document.createElement("span"); m.className = "r-meta"; m.textContent = `${r.done}/${r.total} hits · ${r.started_at || ""}`;
          li.append(t, m, stateSpan(r.state));
          recent.appendChild(li);
        });
      }

      // Overview: scenarios by severity (finished runs this session)
      const counts = { Critical: 0, High: 0, Medium: 0, Safe: 0 };
      lastHistory.forEach((r) => { counts[SEVERITY[r.scenario] || "Safe"]++; });
      const max = Math.max(1, ...Object.values(counts));
      const bars = document.getElementById("severityBars");
      bars.innerHTML = "";
      if (!lastHistory.length) {
        const note = document.createElement("p");
        note.className = "empty-note";
        note.textContent = "No finished runs yet.";
        bars.appendChild(note);
      }
      [["Critical", "sev-critical"], ["High", "sev-high"], ["Medium", "sev-medium"], ["Safe", "sev-safe"]].forEach(([label, cls]) => {
        const row = document.createElement("div"); row.className = "sev-row";
        const lab = document.createElement("span"); lab.textContent = label;
        const track = document.createElement("div"); track.className = "sev-bar";
        const fillEl = document.createElement("div");
        fillEl.className = "sev-fill " + cls;
        fillEl.style.width = (counts[label] * 100 / max) + "%";
        track.appendChild(fillEl);
        const num = document.createElement("span"); num.textContent = counts[label];
        row.append(lab, track, num);
        bars.appendChild(row);
      });

      renderMetrics();
    })
    .catch(() => {});
}

function startPolling() {
  stopPolling();
  pollTimer = setInterval(async () => {
    try {
      const res = await fetch("/api/status");
      const job = await res.json();
      renderStatus(job);
      if (!isActive(job)) {
        stopPolling();
        refreshHistory();
      }
    } catch (e) { /* keep polling; server may be busy */ }
  }, 400);
}

function stopPolling() {
  if (pollTimer) clearInterval(pollTimer);
  pollTimer = null;
}

async function postRun(scenario) {
  runButtons.forEach((b) => (b.disabled = true));
  try {
    // No target/URL is sent — the backend target is fixed to the local demo site.
    const res = await fetch("/api/run", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ scenario, speed: selectedSpeed }),
    });
    const data = await res.json();
    if (!res.ok) {
      renderStatus({ state: "idle", lines: ["ERROR: " + (data.error || "could not start")], done: 0, total: 0, progress: 0 });
      runButtons.forEach((b) => (b.disabled = false));
      return;
    }
    renderStatus(data);
    startPolling();
  } catch (e) {
    renderStatus({ state: "idle", lines: ["ERROR: " + e.message], done: 0, total: 0, progress: 0 });
    runButtons.forEach((b) => (b.disabled = false));
  }
}

async function postControl(payload) {
  try {
    const res = await fetch("/api/control", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const data = await res.json();
    if (res.ok) {
      renderStatus(data);
      if (isActive(data)) startPolling();
    }
  } catch (e) { /* ignore; next poll will sync */ }
}

runButtons.forEach((btn) => btn.addEventListener("click", () => {
  // Clicking the running card's button stops that attack immediately.
  if (isActive(lastJob) && lastJob.scenario === btn.dataset.scenario) {
    postControl({ action: "stop" });
    return;
  }
  postRun(btn.dataset.scenario);
}));

pauseButtons.forEach((b) => b.addEventListener("click", () => {
  postControl({ action: lastJob && lastJob.paused ? "resume" : "pause" });
}));
stopButtons.forEach((b) => b.addEventListener("click", () => postControl({ action: "stop" })));

speedButtons.forEach((b) => {
  b.addEventListener("click", () => {
    selectedSpeed = parseFloat(b.dataset.speed);
    speedButtons.forEach((x) => x.classList.toggle("active", x === b));
    if (isActive(lastJob)) postControl({ speed: selectedSpeed });
  });
});

/* ============================== INIT ============================== */
buildParticles();
landingLoop();
if (location.hash === "#dashboard") openDashboard();
fetch("/api/status")
  .then((r) => r.json())
  .then((job) => {
    renderStatus(job);
    if (isActive(job)) startPolling();
  })
  .catch(() => {});
refreshHistory();
