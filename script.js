"use strict";
/* ================= Data ================= */
const KEY = "queueflow.v3", MAX_QUEUE = 10, PIN = "1234";
const BASE_SERVICES = [
  { id: "A", name: "Fee Counter",  avg: 4, open: true,  loc: "Admin block, ground floor", hrs: "9:00 to 16:00" },
  { id: "B", name: "Library Desk", avg: 2, open: true,  loc: "Library, entrance",         hrs: "8:30 to 17:00" },
  { id: "C", name: "Canteen",      avg: 3, open: true,  loc: "Central courtyard",         hrs: "8:00 to 16:30" },
  { id: "D", name: "Admin Office", avg: 6, open: true,  loc: "Admin block, first floor",  hrs: "9:30 to 15:30" },
  { id: "E", name: "Lab Issue",    avg: 3, open: false, loc: "CS block, lab 2",           hrs: "10:00 to 16:00" }
];
const BUSY = { A: [3,6,9,8,4,5,8,5], B: [2,4,5,4,3,7,6,3], C: [1,2,3,9,10,6,3,2], D: [4,6,7,6,3,4,5,4], E: [2,3,4,5,3,2,6,7] };
const HOURS = ["9", "10", "11", "12", "1", "2", "3", "4"];
const SAMPLE_NAMES = ["Rahul S", "Meera K", "Arjun P", "Sana F", "Kiran D", "Isha M", "Dev R", "Nisha T"];

let state, viewId = "A", heroId = "A", simTimer = null, staff = false;

/* ================= Helpers ================= */
const $ = (id) => document.getElementById(id);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const svc = (id) => state.services.find((s) => s.id === id);
const makeToken = (id, n) => id + "-" + String(n).padStart(3, "0");
const waitFor = (id, pos) => Math.round((pos + 1) * svc(id).avg);
const maskRoll = (r) => (r.length > 4 ? "•••" + r.slice(-4) : r);

/* ================= State ================= */
function createState() {
  state = { services: BASE_SERVICES.map((s) => ({ ...s })), queues: {}, counters: {}, serving: {}, served: {}, mine: [] };
  state.services.forEach((s) => { state.queues[s.id] = []; state.counters[s.id] = 0; state.serving[s.id] = "-"; state.served[s.id] = 0; });
  enqueue("A", "Rahul S", "1XX25CS011", "normal");
  enqueue("A", "Meera K", "1XX25CS027", "normal");
  enqueue("B", "Arjun P", "1XX25CS034", "normal");
  enqueue("C", "Sana F", "1XX25CS041", "normal");
  callNext("A");
  return state;
}
function enqueue(id, name, roll, prio) {
  state.counters[id]++;
  const ticket = { token: makeToken(id, state.counters[id]), name, roll, prio };
  const q = state.queues[id];
  if (prio === "urgent") { let i = 0; while (i < q.length && q[i].prio === "urgent") i++; q.splice(i, 0, ticket); }
  else q.push(ticket);
  return ticket;
}
function callNext(id) {
  if (state.serving[id] !== "-") state.served[id]++;
  const ticket = state.queues[id].shift();
  state.serving[id] = ticket ? ticket.token : "-";
  return ticket || null;
}
function leaveQueue(token) {
  Object.keys(state.queues).forEach((id) => { state.queues[id] = state.queues[id].filter((t) => t.token !== token); });
  state.mine = state.mine.filter((m) => m.token !== token);
}
function save() { try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) { /* storage unavailable */ } }
function load() {
  try { const d = JSON.parse(localStorage.getItem(KEY)); if (d && d.services && d.queues && d.mine && d.served) return d; } catch (e) { /* ignore */ }
  return null;
}

/* ================= Rendering ================= */
function renderStats() {
  let waiting = 0, open = 0, issued = 0, served = 0, totalWait = 0;
  state.services.forEach((s) => {
    waiting += state.queues[s.id].length; issued += state.counters[s.id]; served += state.served[s.id];
    if (s.open) { open++; totalWait += waitFor(s.id, state.queues[s.id].length); }
  });
  const avg = open ? Math.round(totalWait / open) : 0;
  $("stats").innerHTML =
    `<div><b>${waiting}</b><span>People waiting</span></div>` +
    `<div><b>${open}/${state.services.length}</b><span>Counters open</span></div>` +
    `<div><b>${avg} min</b><span>Average wait</span></div>` +
    `<div><b>${issued}</b><span>Tokens issued</span></div>` +
    `<div><b>${served}</b><span>People served</span></div>`;
}
function renderReco() {
  const ok = state.services.filter((s) => s.open && state.queues[s.id].length < MAX_QUEUE);
  if (!ok.length) { $("reco").innerHTML = "<span>All counters are closed or full right now.</span>"; return; }
  const best = ok.reduce((a, b) => (waitFor(a.id, state.queues[a.id].length) <= waitFor(b.id, state.queues[b.id].length) ? a : b));
  $("reco").innerHTML = `<span>Shortest wait: <b>${esc(best.name)}</b>, about ${waitFor(best.id, state.queues[best.id].length)} min</span><button class="btn alt small" type="button" data-join="${best.id}">Join</button>`;
}
function renderHero() {
  const s = svc(heroId), n = state.queues[heroId].length, cur = state.serving[heroId];
  $("heroPills").innerHTML = state.services.map((x) => `<button type="button" class="pill${x.id === heroId ? " on" : ""}" data-hero="${x.id}">${esc(x.name)}</button>`).join("");
  const label = !s.open ? "Closed" : (cur === "-" ? "Free" : cur), el = $("heroNum");
  if (el.textContent !== label) { el.textContent = label; el.classList.remove("bump"); void el.offsetWidth; el.classList.add("bump"); }
  $("heroWait").textContent = n;
  $("heroEta").textContent = waitFor(heroId, n) + " min";
}
function renderServices() {
  $("serviceGrid").innerHTML = state.services.map((s) => {
    const n = state.queues[s.id].length, full = n >= MAX_QUEUE;
    const level = !s.open || full ? "bad" : n >= 6 ? "warn" : "ok";
    const label = !s.open ? "Closed" : full ? "Full" : n >= 6 ? "Busy" : "Open";
    return `<article class="card">
      <header><h3>${esc(s.name)}</h3><span class="tag ${level}">${label}</span></header>
      <small>${esc(s.loc)}. ${esc(s.hrs)}</small>
      <div class="bar2 ${level}"><i style="width:${Math.min(100, n / MAX_QUEUE * 100)}%"></i></div>
      <div class="stat"><span>Waiting</span><b>${n}</b></div>
      <div class="stat"><span>Now serving</span><b>${state.serving[s.id]}</b></div>
      <div class="stat"><span>Wait for new token</span><b>${waitFor(s.id, n)} min</b></div>
      <button class="btn alt small" type="button" data-join="${s.id}" ${!s.open || full ? "disabled" : ""}>Join queue</button>
    </article>`;
  }).join("");
}
function renderTracker() {
  if (!state.mine.length) { $("myTokens").innerHTML = '<p class="empty">No active tokens. Join a queue and your place will be tracked here.</p>'; return; }
  $("myTokens").innerHTML = state.mine.map((m) => {
    const name = esc(svc(m.svc).name), idx = state.queues[m.svc].findIndex((t) => t.token === m.token);
    if (idx >= 0) {
      const pct = Math.max(5, Math.round((1 - idx / Math.max(m.startAhead, 1)) * 100));
      return `<div class="track"><div class="row"><strong>${m.token}</strong><span><button class="btn alt small" type="button" data-save="${m.token}">Save</button> <button class="btn alt small" type="button" data-leave="${m.token}">Leave queue</button></span></div>
        <p>${name}: ${idx} ahead of you, about ${waitFor(m.svc, idx)} min</p><div class="bar2"><i style="width:${pct}%"></i></div></div>`;
    }
    if (state.serving[m.svc] === m.token) {
      return `<div class="track turn"><div class="row"><strong>${m.token}</strong><button class="btn alt small" type="button" data-dismiss="${m.token}">Dismiss</button></div><p><b>It is your turn.</b> Go to ${name} now.</p></div>`;
    }
    return `<div class="track"><div class="row"><strong>${m.token}</strong><button class="btn alt small" type="button" data-dismiss="${m.token}">Dismiss</button></div><p>${name}: completed.</p></div>`;
  }).join("");
}
function renderTable() {
  const s = svc(viewId), q = state.queues[viewId];
  const term = $("search").value.trim().toLowerCase();
  const rows = q.map((t, i) => ({ t, i })).filter(({ t }) => !term || (t.name + t.token + t.roll).toLowerCase().includes(term));
  $("tblCap").textContent = `${s.name}, now serving ${state.serving[viewId]}${s.open ? "" : " (closed)"}`;
  $("avgVal").textContent = s.avg + " min";
  $("toggleBtn").textContent = s.open ? "Close counter" : "Open counter";
  $("tblBody").innerHTML = rows.length
    ? rows.map(({ t, i }) => {
        const mine = state.mine.some((m) => m.token === t.token);
        return `<tr class="${mine ? "mine" : ""}"><td>${t.token}</td><td>${esc(t.name)}${mine ? " (you)" : ""}</td><td>${esc(maskRoll(t.roll))}</td><td>${t.prio}</td><td>${waitFor(viewId, i)} min</td></tr>`;
      }).join("")
    : '<tr><td colspan="5">Nobody waiting here.</td></tr>';
}
function renderChart() {
  const data = BUSY[viewId], s = svc(viewId);
  const h = new Date().getHours(), now = h >= 9 && h <= 16 ? h - 9 : -1, min = Math.min(...data);
  $("chart").innerHTML = data.map((v, i) => `<div class="${i === now ? "now" : v === min ? "low" : ""}"><i style="height:${v * 9}%"></i>${HOURS[i]}</div>`).join("");
  $("busyLead").textContent = `${s.name}: usually quietest around ${HOURS[data.indexOf(min)]} o'clock (green). Today's current hour is yellow.`;
}
function notify(text) {
  toast(text);
  if (!$("alertChk").checked) return;
  try { navigator.vibrate && navigator.vibrate([120, 60, 120]); } catch (e) { /* ignore */ }
  try {
    const a = new (window.AudioContext || window.webkitAudioContext)(), o = a.createOscillator();
    o.connect(a.destination); o.frequency.value = 880; o.start(); o.stop(a.currentTime + 0.18);
  } catch (e) { /* ignore */ }
}
function checkAlerts() {
  state.mine.forEach((m) => {
    const idx = state.queues[m.svc].findIndex((t) => t.token === m.token);
    if (idx >= 0 && idx <= 1 && !m.alerted) { m.alerted = true; notify(`${m.token}: almost your turn at ${svc(m.svc).name}`); }
    if (idx < 0 && state.serving[m.svc] === m.token && !m.called) { m.called = true; notify(`${m.token}: it is your turn!`); }
  });
}
function renderAll() {
  checkAlerts();
  renderStats(); renderReco(); renderHero(); renderServices(); renderTracker(); renderTable();
  save();
}

/* ================= UI helpers ================= */
let toastTimer;
function toast(text) {
  const t = $("toast"); t.textContent = text; t.classList.add("show");
  clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove("show"), 3000);
}
function showMsg(el, text, ok) { el.textContent = text; el.className = "msg " + (ok ? "good" : "err"); }
function fillSelects() {
  const opts = state.services.map((s) => `<option value="${s.id}">${esc(s.name)}</option>`).join("");
  $("svcSel").innerHTML = opts; $("viewSel").innerHTML = opts;
}
function drawToken(m) {
  const c = $("tokCanvas"), g = c.getContext("2d"), s = svc(m.svc), t = state.queues[m.svc].find((x) => x.token === m.token);
  const idx = state.queues[m.svc].findIndex((x) => x.token === m.token);
  g.fillStyle = "#ffc933"; g.fillRect(0, 0, 640, 280);
  g.fillStyle = "#101a33"; g.textBaseline = "top";
  g.font = "500 22px sans-serif"; g.fillText("QueueFlow · " + s.name, 32, 28);
  g.font = "800 96px sans-serif"; g.fillText(m.token, 32, 70);
  g.font = "500 22px sans-serif";
  g.fillText(t ? t.name : "Token holder", 32, 190);
  g.fillText(idx >= 0 ? `${idx} ahead, about ${waitFor(m.svc, idx)} min` : "Issued " + new Date().toLocaleTimeString(), 32, 224);
  g.setLineDash([8, 8]); g.beginPath(); g.moveTo(470, 0); g.lineTo(470, 280); g.stroke(); g.setLineDash([]);
  let x = 490;
  for (const ch of m.token + m.token) { const w = 2 + (ch.charCodeAt(0) % 4); g.fillRect(x, 60, w, 160); x += w + 3; if (x > 620) break; }
  $("tokDlg").showModal();
}
function download(name, href) { const a = document.createElement("a"); a.href = href; a.download = name; a.click(); }

/* ================= Live simulation ================= */
function simulateTick() {
  state.services.forEach((s) => {
    if (!s.open) return;
    if (state.queues[s.id].length && Math.random() < 0.5) callNext(s.id);
    if (state.queues[s.id].length < MAX_QUEUE && Math.random() < 0.35) {
      enqueue(s.id, SAMPLE_NAMES[Math.floor(Math.random() * SAMPLE_NAMES.length)], "1XX25CS" + (100 + Math.floor(Math.random() * 900)), "normal");
    }
  });
  renderAll();
}
function setSim(on) { clearInterval(simTimer); if (on) simTimer = setInterval(simulateTick, 5000); }

/* ================= Events ================= */
$("joinForm").addEventListener("submit", (e) => {
  e.preventDefault();
  const name = $("name").value.trim(), roll = $("roll").value.trim().toUpperCase(), id = $("svcSel").value;
  const prio = document.querySelector('input[name="prio"]:checked').value;
  const s = svc(id), msg = $("formMsg");
  if (name.length < 2) return showMsg(msg, "Enter your full name.", false);
  if (!/^[A-Z0-9]{5,15}$/.test(roll)) return showMsg(msg, "Roll number must be 5 to 15 letters or digits.", false);
  if (!s.open) return showMsg(msg, `${s.name} is closed right now. Pick another counter.`, false);
  if (state.queues[id].length >= MAX_QUEUE) return showMsg(msg, `${s.name} is full. Try again in a few minutes.`, false);
  const dup = state.queues[id].find((t) => t.roll === roll);
  if (dup) return showMsg(msg, `You already have a token here: ${dup.token}`, false);
  const t = enqueue(id, name, roll, prio), ahead = state.queues[id].indexOf(t);
  const mine = { token: t.token, svc: id, startAhead: ahead, alerted: false, called: false };
  state.mine.push(mine);
  showMsg(msg, `Your token is ${t.token}. ${ahead} ahead of you, about ${waitFor(id, ahead)} min.`, true);
  toast(`Token ${t.token} issued for ${s.name}`);
  viewId = id; $("viewSel").value = id;
  e.target.reset(); $("svcSel").value = id;
  renderAll(); renderChart(); drawToken(mine);
});
document.addEventListener("click", (e) => {
  const b = e.target.closest("[data-hero],[data-join],[data-leave],[data-dismiss],[data-save]");
  if (!b) return;
  const d = b.dataset;
  if (d.hero) { heroId = d.hero; renderHero(); }
  else if (d.join) { $("svcSel").value = d.join; $("join").scrollIntoView({ behavior: "smooth" }); $("name").focus({ preventScroll: true }); }
  else if (d.leave) { leaveQueue(d.leave); toast("You left the queue."); renderAll(); }
  else if (d.dismiss) { state.mine = state.mine.filter((m) => m.token !== d.dismiss); renderAll(); }
  else if (d.save) { drawToken(state.mine.find((m) => m.token === d.save)); }
});
$("dlBtn").addEventListener("click", () => download("queueflow-token.png", $("tokCanvas").toDataURL("image/png")));
$("closeDlg").addEventListener("click", () => $("tokDlg").close());
$("viewSel").addEventListener("change", (e) => { viewId = e.target.value; renderTable(); renderChart(); });
$("search").addEventListener("input", renderTable);
$("simChk").addEventListener("change", (e) => setSim(e.target.checked));
$("csvBtn").addEventListener("click", () => {
  const rows = [["Token", "Name", "Roll", "Priority", "Est. wait (min)"]].concat(state.queues[viewId].map((t, i) => [t.token, t.name, maskRoll(t.roll), t.prio, waitFor(viewId, i)]));
  const csv = rows.map((r) => r.map((v) => '"' + String(v).replace(/"/g, '""') + '"').join(",")).join("\n");
  download(`queue-${viewId}.csv`, "data:text/csv;charset=utf-8," + encodeURIComponent(csv));
});

/* Staff controls */
$("pinBtn").addEventListener("click", () => {
  if ($("pin").value === PIN) { staff = true; $("pinRow").hidden = true; $("staffPanel").hidden = false; toast("Staff controls unlocked."); }
  else toast("Wrong PIN. Try 1234 for this demo.");
});
$("nextBtn").addEventListener("click", () => { const t = callNext(viewId); toast(t ? `Now serving ${t.token}` : "Queue is empty."); renderAll(); });
$("toggleBtn").addEventListener("click", () => { const s = svc(viewId); s.open = !s.open; renderAll(); });
$("avgMinus").addEventListener("click", () => { const s = svc(viewId); s.avg = Math.max(1, s.avg - 1); renderAll(); });
$("avgPlus").addEventListener("click", () => { const s = svc(viewId); s.avg = Math.min(15, s.avg + 1); renderAll(); });
$("resetBtn").addEventListener("click", () => { createState(); viewId = heroId = "A"; $("viewSel").value = "A"; renderAll(); renderChart(); toast("Demo data reset."); });

/* Feedback */
$("contactForm").addEventListener("submit", (e) => {
  e.preventDefault();
  const name = $("cName").value.trim(), mail = $("cMail").value.trim(), text = $("cText").value.trim();
  const stars = +document.querySelector('input[name="star"]:checked').value;
  if (!name || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(mail) || text.length < 10) {
    return showMsg($("cMsg"), "Enter your name, a valid email and a message of at least 10 characters.", false);
  }
  let list = [];
  try { list = JSON.parse(localStorage.getItem("qf-feedback")) || []; list.push({ name, mail, text, stars }); localStorage.setItem("qf-feedback", JSON.stringify(list)); } catch (err) { /* ignore */ }
  $("cMsg").textContent = ""; e.target.reset();
  toast(`Thanks ${name.split(" ")[0]}, your ${stars}-star feedback was saved.`);
});

/* Menu, theme, scroll */
$("menuBtn").addEventListener("click", (e) => { const open = $("nav").classList.toggle("open"); e.currentTarget.setAttribute("aria-expanded", open); });
$("nav").addEventListener("click", (e) => { if (e.target.tagName === "A") $("nav").classList.remove("open"); });
$("themeBtn").addEventListener("click", () => {
  const root = document.documentElement, cur = root.getAttribute("data-theme");
  const dark = cur ? cur === "dark" : matchMedia("(prefers-color-scheme: dark)").matches, next = dark ? "light" : "dark";
  root.setAttribute("data-theme", next);
  try { localStorage.setItem("qf-theme", next); } catch (e) { /* ignore */ }
});
try { const t = localStorage.getItem("qf-theme"); if (t) document.documentElement.setAttribute("data-theme", t); } catch (e) { /* ignore */ }
const sections = document.querySelectorAll("main section");
window.addEventListener("scroll", () => {
  let cur = "";
  sections.forEach((s) => { if (s.getBoundingClientRect().top < 120) cur = s.id; });
  document.querySelectorAll("nav a").forEach((a) => a.classList.toggle("active", a.getAttribute("href") === "#" + cur));
  const h = document.documentElement;
  $("progress").style.width = (h.scrollTop / Math.max(1, h.scrollHeight - h.clientHeight)) * 100 + "%";
}, { passive: true });

/* ================= Start ================= */
state = load() || createState();
fillSelects();
renderAll();
renderChart();
setSim($("simChk").checked);
