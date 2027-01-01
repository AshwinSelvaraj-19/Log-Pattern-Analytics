/* Wiring for the exact supplied attack-simulator.html (served as
   simulator-web/index.html, byte-identical on disk).
   This script does NOT change the layout, colours, robot or text of the
   page. It only connects the existing Run / Pause / Stop / Speed buttons
   to this server's API (/api/run, /api/control, /api/status, /api/history),
   which sends real traffic to the local demo site only, and paints the
   real hit counter + console lines into the page's own elements. */
(function () {
  "use strict";

  var REAL_TOTALS = { normal: 6, brute: 10, sqli: 3, xss: 2, scan: 13, flood: 120 };
  var ORDER = ["normal", "brute", "sqli", "xss", "scan", "flood"];

  var selectedSpeed = (window.S && window.S.speed) || 1;
  var lastJob = null;
  var lastSig = "";
  var appliedConsole = null;
  var lineTimes = [];
  var currentJobId = null;
  var finishedHandledForId = null;
  var syncingRender = false;

  function esc(v) {
    return String(v == null ? "" : v).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  }
  function timeNow() {
    return new Date().toTimeString().slice(0, 8);
  }
  function scenarioOf(id) {
    var list = window.SCENARIOS || [];
    for (var i = 0; i < list.length; i++) if (list[i].id === id) return list[i];
    return null;
  }
  function isActive(job) {
    return job && (job.state === "running" || job.state === "paused");
  }
  function signature(job) {
    return [job.id, job.state, job.done, job.paused ? 1 : 0, job.speed, (job.lines || []).length].join("|");
  }

  /* Card hit totals in the page are the preview's demo numbers; show the
     real per-run hit counts of the local simulator instead. */
  function applyRealTotals() {
    var cards = document.querySelectorAll(".scenarioGrid .scenario");
    cards.forEach(function (card, i) {
      var id = ORDER[i];
      if (!id) return;
      var strong = card.querySelector("strong");
      if (!strong) return;
      for (var n = 0; n < strong.childNodes.length; n++) {
        var node = strong.childNodes[n];
        if (node.nodeType === 3 && /hits/.test(node.textContent)) {
          node.textContent = node.textContent.replace(/\d+ hits/, REAL_TOTALS[id] + " hits");
        }
      }
    });
    var landing = document.querySelectorAll(".atkCardMeta b");
    landing.forEach(function (b, i) {
      if (ORDER[i]) b.textContent = REAL_TOTALS[ORDER[i]] + " hits";
    });
    var rows = document.querySelectorAll(".ipBars .ipBarRow strong");
    rows.forEach(function (el, i) {
      if (ORDER[i]) el.textContent = REAL_TOTALS[ORDER[i]];
    });
  }

  function doneMsgHTML(job) {
    var sc = scenarioOf(job.scenario);
    var alert = sc ? sc.alert : "";
    if (job.state === "stopped") {
      return "<b>Stopped.</b> " + (job.done || 0) + " hits were sent. Check <b>CYBER TRACE \u2192 Live Monitor</b> \u2014 " + esc(alert);
    }
    return "<b>Done.</b> Now check <b>CYBER TRACE \u2192 Live Monitor</b> for the alert. " + esc(alert);
  }

  function syncStateFromJob(job) {
    if (!window.S) return;
    if (job.id !== currentJobId) {
      currentJobId = job.id;
      lineTimes = [];
    }
    var sc = scenarioOf(job.scenario);
    if (isActive(job)) {
      if (sc) window.S.current = sc;
      window.S.paused = !!(job.paused || job.state === "paused");
      window.S.doneMsg = "";
    } else {
      window.S.current = null;
      window.S.paused = false;
      if (job.state === "done" || job.state === "stopped") window.S.doneMsg = doneMsgHTML(job);
    }
    if (job.speed) window.S.speed = job.speed;
    window.S.hits = job.done || 0;
    window.S.lastTotal = job.total || window.S.lastTotal || 0;
  }

  function classFor(line) {
    if (line.indexOf("ERROR") !== -1) return "bad";
    if (/Stopped/.test(line)) return "warn";
    if (/\b401\b|\b403\b|\b404\b|\b500\b/.test(line)) return "bad";
    if (/\b200\b/.test(line)) return "ok";
    if (/Done|finished/.test(line)) return "ok";
    if (/started/.test(line)) return "info";
    return "dim";
  }

  function applyStatus(job) {
    if (!job || job.state === "idle") return;
    syncStateFromJob(job);
    var active = isActive(job);
    var total = job.total || 0;
    var pct = total ? Math.round((job.done || 0) * 100 / total) : 0;

    var h = document.querySelector("#statHits");
    var p = document.querySelector("#statPct");
    var sp = document.querySelector("#statSpeed");
    var m = document.querySelector("#progMeter");
    if (h) h.textContent = job.done || 0;
    if (p) p.textContent = pct + "%";
    if (sp) sp.textContent = (job.speed || selectedSpeed) + "\u00d7";
    if (m) {
      m.style.setProperty("--v", pct / 100);
      m.setAttribute("aria-valuenow", pct);
    }

    var pauseBtn = document.querySelector("#btnPause");
    if (pauseBtn) {
      pauseBtn.disabled = !active;
      var paused = !!(job.paused || job.state === "paused");
      pauseBtn.innerHTML = '<i data-lucide="' + (paused ? "play" : "pause") + '" aria-hidden="true"></i>' + (paused ? "Resume" : "Pause");
      if (window.drawIcons) window.drawIcons(pauseBtn);
    }
    var stopBtn = document.querySelector("#btnStop");
    if (stopBtn) stopBtn.disabled = !active;

    document.querySelectorAll(".runBtn").forEach(function (b) {
      b.disabled = active;
    });

    var runTitle = document.querySelector("#runTitle");
    var titleText = (job.title || job.scenario) + " \u2014 " + job.state;
    if (runTitle) {
      runTitle.textContent = active
        ? (job.paused || job.state === "paused" ? "Paused " : "Running ") + (job.title || "") + " \u2192 Demo Website (localhost:8080)\u2026"
        : titleText;
    }
    var transportB = document.querySelector(".transport .flow b");
    if (transportB) {
      transportB.textContent = active
        ? (job.paused || job.state === "paused" ? "Paused " : "Running ") + (job.title || "") + " \u2192 Demo Website (localhost:8080)\u2026"
        : (job.title || "") + " \u2014 " + job.state;
    }

    // done message inside the transport stack (same place the page puts it)
    if (stopBtn) {
      var stack = stopBtn.closest(".stack");
      if (stack) {
        var existing = stack.querySelector(".doneMsg");
        if (!active && (job.state === "done" || job.state === "stopped")) {
          if (!existing) {
            existing = document.createElement("div");
            existing.className = "doneMsg";
            existing.setAttribute("role", "status");
            stack.appendChild(existing);
          }
          existing.innerHTML = doneMsgHTML(job);
        } else if (existing) {
          existing.remove();
        }
      }
    }

    // console: rebuild from the real server lines
    var box = document.querySelector("#simConsole");
    if (box) {
      var lines = job.lines || [];
      if (!lines.length) {
        box.innerHTML = '<div class="simEmpty">Requests will appear here while a scenario runs.<br>Press <b>Run</b> on any scenario card to begin.</div>';
      } else {
        box.innerHTML = "";
        lines.forEach(function (text, i) {
          if (!lineTimes[i]) lineTimes[i] = timeNow();
          var div = document.createElement("div");
          div.className = "line";
          div.innerHTML = '<span class="c-time">[' + lineTimes[i] + ']</span> <span class="c-' + classFor(text) + '">' + esc(text) + "</span>";
          box.appendChild(div);
        });
      }
      box.scrollTop = box.scrollHeight;
      appliedConsole = box;
    }
  }

  function safeRender() {
    if (typeof window.render !== "function") return;
    if (window.S && window.S.view === "landing") return;
    syncingRender = true;
    try {
      window.render(true);
    } finally {
      syncingRender = false;
    }
  }

  function syncHistory() {
    return fetch("/api/history")
      .then(function (r) { return r.json(); })
      .then(function (data) {
        if (!window.S) return;
        var rows = data.history || [];
        window.S.history = rows.map(function (row) {
          var sc = scenarioOf(row.scenario);
          var t = row.started_at || "";
          return {
            name: row.title,
            time: t.indexOf("T") !== -1 ? t.slice(11, 19) : t,
            count: row.done,
            state: row.state === "done" ? "done" : "stopped",
            note: sc ? sc.mitre : row.title,
          };
        });
        window.S.totalHits = rows.reduce(function (sum, r) { return sum + (r.done || 0); }, 0);
      })
      .catch(function () {});
  }

  function poll() {
    fetch("/api/status")
      .then(function (r) { return r.json(); })
      .then(function (job) {
        if (!job || job.state === "idle") return;
        lastJob = job;
        var sig = signature(job);
        var consoleNode = document.querySelector("#simConsole");
        var needsDom = !!consoleNode && consoleNode !== appliedConsole;
        if (sig === lastSig && !needsDom) return;
        lastSig = sig;
        var becameFinished =
          (job.state === "done" || job.state === "stopped") && finishedHandledForId !== job.id;
        if (becameFinished) {
          finishedHandledForId = job.id;
          syncHistory().then(function () {
            syncStateFromJob(job);
            safeRender();
            applyStatus(job);
            applyRealTotals();
          });
          return;
        }
        applyStatus(job);
        if (needsDom) applyRealTotals();
      })
      .catch(function () {});
  }

  function postControl(payload) {
    return fetch("/api/control", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    })
      .then(function (r) { return r.json(); })
      .then(function (job) {
        if (job && job.state !== "error") {
          lastJob = job;
          lastSig = signature(job);
          applyStatus(job);
        }
        return job;
      })
      .catch(function () {});
  }

  function startReal(id) {
    if (isActive(lastJob)) return;
    fetch("/api/run", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ scenario: id, speed: selectedSpeed }),
    })
      .then(function (r) { return r.json(); })
      .then(function (job) {
        if (job && job.id) {
          lastJob = job;
          lastSig = signature(job);
          applyStatus(job);
        } else {
          poll(); // e.g. 409 already running: show the running job
        }
      })
      .catch(function () { poll(); });
  }

  /* Intercept the page's buttons in the capture phase, before the page's
     own simulated engine handler sees them. Everything else (navigation,
     landing robot, page switches) behaves exactly as in the file. */
  document.addEventListener(
    "click",
    function (e) {
      var b = e.target && e.target.closest ? e.target.closest("[data-action]") : null;
      if (!b || b.disabled) return;
      var a = b.getAttribute("data-action");
      if (a === "run") {
        e.preventDefault();
        e.stopPropagation();
        startReal(b.getAttribute("data-id"));
      } else if (a === "pause") {
        e.preventDefault();
        e.stopPropagation();
        var paused = lastJob && (lastJob.paused || lastJob.state === "paused");
        postControl({ action: paused ? "resume" : "pause" });
      } else if (a === "stop") {
        e.preventDefault();
        e.stopPropagation();
        postControl({ action: "stop" });
      } else if (a === "speed") {
        e.preventDefault();
        e.stopPropagation();
        selectedSpeed = parseInt(b.getAttribute("data-v"), 10) || 1;
        if (window.S) window.S.speed = selectedSpeed;
        if (isActive(lastJob)) {
          postControl({ speed: selectedSpeed }).then(function () {
            safeRender();
            if (lastJob) applyStatus(lastJob);
          });
        } else {
          safeRender();
          if (lastJob) applyStatus(lastJob);
          applyRealTotals();
        }
      }
    },
    true
  );

  // When the page re-renders (page switch), its fresh DOM has placeholder
  // values again — re-apply the real status/totals as soon as that happens.
  var root = document.getElementById("root");
  if (root && window.MutationObserver) {
    var observer = new MutationObserver(function () {
      if (syncingRender) return;
      setTimeout(function () {
        if (lastJob) applyStatus(lastJob);
        applyRealTotals();
      }, 0);
    });
    observer.observe(root, { childList: true });
  }

  applyRealTotals();
  syncHistory();
  poll();
  setInterval(poll, 500);
})();
