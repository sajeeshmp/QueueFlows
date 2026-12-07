"use strict";

/* QueueFlow is a frontend-only demo. All state is stored in this browser. */
const STORAGE_KEY = "queueflow.dashboard.v3";
const THEME_KEY = "queueflow.theme";
const MAX_QUEUE = 14;
const BASE_SERVICES = [
  {id:"A",name:"Fee Counter",icon:"▤",detail:"Payments & fee receipts",avg:4,open:true},
  {id:"B",name:"Library Desk",icon:"▥",detail:"Books, returns & renewals",avg:2,open:true},
  {id:"C",name:"Canteen",icon:"☕",detail:"Meal orders & collection",avg:3,open:true},
  {id:"D",name:"Admin Office",icon:"⌂",detail:"Certificates & student records",avg:6,open:true},
  {id:"E",name:"Lab Issue",icon:"⌘",detail:"Equipment & lab assistance",avg:3,open:false},
  {id:"F",name:"IT Helpdesk",icon:"⌁",detail:"Wi-Fi, accounts & technical help",avg:5,open:true}
];
const SAMPLE_NAMES = ["Rahul S.","Meera K.","Arjun P.","Sana F.","Kiran D.","Isha M.","Dev R.","Nisha T.","Aarav M.","Diya R."];
const $ = id => document.getElementById(id);
let state, activeFilter = "all", simTimer = null, toastTimer = null;

function initialState(){
  const s={services:BASE_SERVICES.map(x=>({...x})),queues:{},counters:{},serving:{},mine:[],completed:0};
  s.services.forEach(x=>{s.queues[x.id]=[];s.counters[x.id]=0;s.serving[x.id]="—";});
  addTicket(s,"A","Rahul S.","24CS011","normal");
  addTicket(s,"A","Meera K.","24CS027","normal");
  addTicket(s,"A","Isha M.","24CS043","normal");
  addTicket(s,"B","Arjun P.","24CS034","normal");
  addTicket(s,"B","Diya R.","24CS056","normal");
  addTicket(s,"C","Sana F.","24CS041","normal");
  addTicket(s,"D","Kiran D.","24CS062","urgent");
  s.serving.A="A-001"; s.counters.A=3;
  return s;
}
function addTicket(target,id,name,roll,priority){
  target.counters[id]=(target.counters[id]||0)+1;
  const ticket={token:`${id}-${String(target.counters[id]).padStart(3,"0")}`,name,roll,priority,created:Date.now()};
  const q=target.queues[id];
  if(priority==="urgent"){let i=0;while(i<q.length&&q[i].priority==="urgent")i++;q.splice(i,0,ticket);}else q.push(ticket);
  return ticket;
}
function save(){try{localStorage.setItem(STORAGE_KEY,JSON.stringify(state));}catch(e){}}
function load(){
  try{
    const d=JSON.parse(localStorage.getItem(STORAGE_KEY));
    if(!d||!Array.isArray(d.services)||!d.queues||!d.counters||!d.serving||!Array.isArray(d.mine))return null;
    // Merge newly added demo services safely.
    BASE_SERVICES.forEach(base=>{
      if(!d.services.some(s=>s.id===base.id))d.services.push({...base});
      d.queues[base.id] ||= []; d.counters[base.id] ||= 0; d.serving[base.id] ||= "—";
    });
    d.completed ||= 0;
    return d;
  }catch(e){return null;}
}
const service=id=>state.services.find(s=>s.id===id);
const waitFor=(id,pos)=>Math.max(0,(pos+(state.serving[id]!=="—"?1:0))*service(id).avg);
const esc=value=>String(value).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const maskRoll=roll=>roll.length>4?"•••"+roll.slice(-4):roll;
function toast(message){const el=$("toast");el.textContent=message;el.classList.add("show");clearTimeout(toastTimer);toastTimer=setTimeout(()=>el.classList.remove("show"),2900);}
function totalWaiting(){return state.services.reduce((n,s)=>n+state.queues[s.id].length,0);}
function renderStats(){
  const open=state.services.filter(s=>s.open).length;
  const waits=state.services.filter(s=>s.open).map(s=>waitFor(s.id,state.queues[s.id].length));
  $("statWaiting").textContent=totalWaiting();
  $("statOpen").textContent=`${open}/${state.services.length}`;
  $("statWait").innerHTML=`${waits.length?Math.round(waits.reduce((a,b)=>a+b,0)/waits.length):0}<span class="unit"> min</span>`;
  $("statIssued").textContent=state.services.reduce((n,s)=>n+state.counters[s.id],0)+state.completed;
  $("navWaiting").textContent=totalWaiting();
}
function renderPopular(){
  $("popularList").innerHTML=state.services.slice(0,4).map(s=>`<div class="popular-item"><div class="service-icon">${s.icon}</div><div class="popular-copy"><strong>${esc(s.name)}</strong><span>${esc(s.detail)}</span></div><div class="popular-meta"><strong>${state.queues[s.id].length}</strong><span>waiting</span></div></div>`).join("");
}
function renderServing(){
  const active=state.services.filter(s=>s.serving!=="" && state.serving[s.id]!=="—");
  $("nowServingList").innerHTML=active.length?active.map(s=>`<div class="serving-item"><span>${esc(s.name)}</span><strong>${esc(state.serving[s.id])}</strong></div>`).join(""):'<div class="serving-empty">No tokens are being served right now.</div>';
}
function renderQueueCards(){
  const term=$("queueSearch").value.trim().toLowerCase();
  const filtered=state.services.filter(s=>{
    const n=state.queues[s.id].length;
    const filterOk=activeFilter==="all"||(activeFilter==="open"&&s.open)||(activeFilter==="busy"&&n>=5&&s.open);
    return filterOk&&(`${s.name} ${s.id}`).toLowerCase().includes(term);
  });
  $("queueCards").innerHTML=filtered.length?filtered.map(s=>{
    const n=state.queues[s.id].length,level=!s.open?"closed":n>=8?"busy":"";
    const label=!s.open?"CLOSED":n>=8?"BUSY":"OPEN";
    return `<article class="queue-card"><div class="queue-card-top"><div class="queue-card-title"><div class="service-icon">${s.icon}</div><div><strong>${esc(s.name)}</strong><small>${esc(s.detail)}</small></div></div><span class="status-pill ${level}">${label}</span></div><div class="queue-numbers"><div><strong>${n}</strong><span>WAITING</span></div><div><strong>${waitFor(s.id,n)}<small style="font:400 9px 'DM Sans'"> min</small></strong><span>EST. WAIT</span></div><div><strong>${esc(state.serving[s.id])}</strong><span>NOW SERVING</span></div></div><div class="progress-track"><span style="width:${Math.min(100,n/MAX_QUEUE*100)}%"></span></div><div class="queue-card-foot"><span>${n}/${MAX_QUEUE} queue capacity</span><button class="mini-join" data-quickjoin="${s.id}" ${!s.open||n>=MAX_QUEUE?"disabled":""}>Join queue →</button></div></article>`;
  }).join(""):'<div class="panel empty-row">No counters match your search.</div>';
}
function renderTable(){
  const selected=$("tableCounter").value||"all",rows=[];
  state.services.forEach(s=>{
    if(selected!=="all"&&selected!==s.id)return;
    state.queues[s.id].forEach((t,i)=>rows.push({s,t,i}));
  });
  rows.sort((a,b)=>a.s.id.localeCompare(b.s.id)||a.i-b.i);
  $("queueTableBody").innerHTML=rows.length?rows.map(({s,t,i})=>`<tr><td class="token-cell">${esc(t.token)}</td><td>${esc(t.name)} <span style="color:var(--muted)">(${esc(maskRoll(t.roll))})</span></td><td>${esc(s.name)}</td><td><span class="priority-badge ${t.priority==="urgent"?"urgent":""}">${t.priority==="urgent"?"Priority":"Standard"}</span></td><td>${i}</td><td>${waitFor(s.id,i)} min</td></tr>`).join(""):'<tr><td colspan="6" class="empty-row">No one is waiting in this queue.</td></tr>';
}
function renderMyTokens(){
  const list=$("myTokenList");
  $("activeTokenCount").textContent=`${state.mine.filter(m=>m.status==="waiting"||m.status==="called").length} active`;
  if(!state.mine.length){list.innerHTML='<div class="panel empty-row">You do not have any tokens yet. Get one to start tracking your place.</div>';return;}
  list.innerHTML=[...state.mine].reverse().map(m=>{
    const s=service(m.svc),idx=state.queues[m.svc].findIndex(t=>t.token===m.token),called=state.serving[m.svc]===m.token||m.status==="called",done=m.status==="completed";
    const ahead=idx>=0?idx:0,pct=done?100:called?100:Math.max(8,100-(ahead/Math.max(m.startAhead,1))*100);
    const status=done?"Completed":called?"It's your turn":`${ahead} ${ahead===1?"person":"people"} ahead`;
    return `<article class="my-token-card ${called?"called":""}"><div class="my-token-head"><div><div class="my-token-number">${esc(m.token)}</div><div class="my-token-meta">${esc(s?.name||"Campus counter")} · ${new Date(m.created||Date.now()).toLocaleDateString()}</div></div><div class="token-actions">${!done&&!called?`<button class="small-action" data-cancel="${esc(m.token)}">Leave queue</button>`:""}<button class="small-action" data-dismiss="${esc(m.token)}">Dismiss</button></div></div><div class="token-progress"><span style="width:${pct}%"></span></div><div class="token-status-line"><strong>${status}</strong><span>${done?"Visit completed":called?"Please go to the counter":`Approx. ${waitFor(m.svc,ahead)} min`}</span></div></article>`;
  }).join("");
}
function renderCounters(){
  $("counterCount").textContent=`${state.services.length} services`;
  $("manageCounters").innerHTML=state.services.map(s=>`<div class="manage-row"><div class="service-icon">${s.icon}</div><div class="manage-main"><strong>${esc(s.name)}</strong><span>${esc(s.detail)} · ${state.queues[s.id].length} waiting</span></div><label class="manage-setting">Avg. min <input type="number" min="1" max="20" value="${s.avg}" data-average="${s.id}" aria-label="Average service minutes for ${esc(s.name)}"></label><button class="status-toggle ${s.open?"":"closed"}" data-toggle="${s.id}">${s.open?"Open":"Closed"}</button></div>`).join("");
}
function renderAnalytics(){
  const max=Math.max(1,...state.services.map(s=>state.queues[s.id].length));
  $("distributionChart").innerHTML=state.services.map(s=>`<div class="chart-row"><label>${esc(s.name)}</label><div class="chart-track"><span style="width:${state.queues[s.id].length/max*100}%"></span></div><strong>${state.queues[s.id].length}</strong></div>`).join("");
  const open=state.services.filter(s=>s.open).length,closed=state.services.length-open;
  $("serviceOverview").innerHTML=`<div class="overview-line"><span>Available counters</span><strong style="color:var(--mint)">${open}</strong></div><div class="overview-line"><span>Closed counters</span><strong style="color:var(--red)">${closed}</strong></div><div class="overview-line"><span>Total people waiting</span><strong>${totalWaiting()}</strong></div><div class="overview-line"><span>Completed demo visits</span><strong>${state.completed}</strong></div>`;
  const busiest=[...state.services].sort((a,b)=>state.queues[b.id].length-state.queues[a.id].length)[0];
  $("insightText").textContent=busiest&&state.queues[busiest.id].length?`${busiest.name} currently has the longest queue with ${state.queues[busiest.id].length} people waiting. Consider checking another counter first if your visit is flexible.`:"Campus queues are looking clear. It's a good time to get your errands done.";
}
function updatePreview(){
  const s=service($("serviceSelect").value);
  if(!s)return;
  $("previewCounter").textContent=s.name;
  $("previewWait").textContent=`${waitFor(s.id,state.queues[s.id].length)} min`;
  $("servicePreview").innerHTML=`<span>Currently waiting: <strong>${state.queues[s.id].length}</strong></span><span>Estimated wait: <strong>${waitFor(s.id,state.queues[s.id].length)} min</strong></span>`;
  $("previewToken").innerHTML=`${s.id}<span>---</span>`;
  const option=$("serviceSelect").selectedOptions[0];
  option.disabled=!s.open||state.queues[s.id].length>=MAX_QUEUE;
}
function renderAll(){
  renderStats();renderPopular();renderServing();renderQueueCards();renderTable();renderMyTokens();renderCounters();renderAnalytics();updatePreview();save();
}
function fillSelects(){
  $("serviceSelect").innerHTML=state.services.map(s=>`<option value="${s.id}">${esc(s.name)}${!s.open?" (Closed)":""}</option>`).join("");
  $("tableCounter").innerHTML='<option value="all">All counters</option>'+state.services.map(s=>`<option value="${s.id}">${esc(s.name)}</option>`).join("");
}
function callNext(id){
  const ticket=state.queues[id].shift();
  if(ticket){state.serving[id]=ticket.token;const mine=state.mine.find(m=>m.token===ticket.token);if(mine){mine.status="called";toast(`${ticket.token}: it's your turn!`);}else toast(`Now serving ${ticket.token} at ${service(id).name}`);state.completed++;}
  else{state.serving[id]="—";toast("There is nobody waiting at this counter.");}
}
function simulateActivity(){
  state.services.forEach(s=>{
    if(!s.open)return;
    if(state.queues[s.id].length&&Math.random()<.42)callNextSilently(s.id);
    if(state.queues[s.id].length<MAX_QUEUE&&Math.random()<.5){
      const name=SAMPLE_NAMES[Math.floor(Math.random()*SAMPLE_NAMES.length)];
      addTicket(state,s.id,name,`24XX${Math.floor(100+Math.random()*900)}`,"normal");
    }
  });
  state.mine.forEach(m=>{
    const idx=state.queues[m.svc].findIndex(t=>t.token===m.token);
    if(idx>=0&&idx<=1&&!m.nearNotified){m.nearNotified=true;toast(`${m.token}: you're almost at the front!`);}
    if(state.serving[m.svc]===m.token)m.status="called";
  });
  renderAll();
}
function callNextSilently(id){
  const t=state.queues[id].shift();
  if(t){state.serving[id]=t.token;state.completed++;const m=state.mine.find(x=>x.token===t.token);if(m)m.status="called";}
}
function resetDemo(){
  state=initialState();fillSelects();renderAll();toast("Demo data has been reset.");
}
function showSection(id){
  const target=$(id);if(!target)return;
  document.querySelectorAll(".page-section").forEach(s=>s.style.display=s.id===id?"block":"none");
  document.querySelectorAll(".nav-link").forEach(a=>a.classList.toggle("active",a.dataset.section===id));
  $("pageName").textContent=({overview:"Overview",queues:"Queue board","my-tokens":"My tokens",join:"Get a token",analytics:"Analytics",counters:"Counters",settings:"Settings"})[id]||"Overview";
  $("sidebar").classList.remove("open");
  window.scrollTo({top:0,behavior:"smooth"});
}
function navigateFromHash(){
  const id=location.hash.replace("#","")||"overview";
  const section=$(id)?id:(id==="faq"?"settings":"overview");
  showSection(section);
}
function exportCSV(){
  const rows=[["Token","Student","Roll number","Counter","Priority","People ahead","Estimated wait (min)"]];
  state.services.forEach(s=>state.queues[s.id].forEach((t,i)=>rows.push([t.token,t.name,t.roll,s.name,t.priority,i,waitFor(s.id,i)])));
  const csv=rows.map(r=>r.map(v=>`"${String(v).replace(/"/g,'""')}"`).join(",")).join("\r\n");
  const blob=new Blob([csv],{type:"text/csv;charset=utf-8;"});
  const url=URL.createObjectURL(blob),a=document.createElement("a");a.href=url;a.download="queueflow-queue-report.csv";a.click();URL.revokeObjectURL(url);toast("Queue report exported.");
}

/* Event handling */
$("joinForm").addEventListener("submit",e=>{
  e.preventDefault();
  const name=$("studentName").value.trim(),roll=$("rollNumber").value.trim().toUpperCase(),id=$("serviceSelect").value;
  const priority=document.querySelector('input[name="priority"]:checked').value,s=service(id),msg=$("formMessage");
  msg.classList.remove("error");
  if(name.length<2){msg.textContent="Please enter your full name.";msg.classList.add("error");return;}
  if(!/^[A-Z0-9-]{5,16}$/.test(roll)){msg.textContent="Enter a valid roll number (5–16 letters or numbers).";msg.classList.add("error");return;}
  if(!s.open){msg.textContent="This counter is currently closed. Choose another counter.";msg.classList.add("error");return;}
  if(state.queues[id].length>=MAX_QUEUE){msg.textContent="This queue is full. Please try another counter.";msg.classList.add("error");return;}
  if(state.queues[id].some(t=>t.roll===roll)||state.mine.some(m=>m.svc===id&&m.roll===roll&&m.status!=="completed")){msg.textContent="You already have an active token for this counter.";msg.classList.add("error");return;}
  const ticket=addTicket(state,id,name,roll,priority),ahead=state.queues[id].findIndex(t=>t.token===ticket.token);
  state.mine.push({token:ticket.token,svc:id,roll,startAhead:ahead,created:Date.now(),status:"waiting",nearNotified:false});
  msg.textContent=`Your token ${ticket.token} is ready. ${ahead} people ahead of you.`;
  $("joinForm").reset();document.querySelector('input[name="priority"][value="normal"]').checked=true;
  document.querySelectorAll(".priority-option").forEach((el,i)=>el.classList.toggle("selected",i===0));
  renderAll();toast(`Token ${ticket.token} generated successfully.`);showSection("my-tokens");
});
$("serviceSelect").addEventListener("change",updatePreview);
document.querySelectorAll('input[name="priority"]').forEach(input=>input.addEventListener("change",()=>{
  document.querySelectorAll(".priority-option").forEach(el=>el.classList.toggle("selected",el.querySelector("input").checked));
}));
document.addEventListener("click",e=>{
  const quick=e.target.closest("[data-quickjoin]");if(quick){const s=service(quick.dataset.quickjoin);if(s?.open){$("serviceSelect").value=s.id;updatePreview();showSection("join");}return;}
  const cancel=e.target.closest("[data-cancel]");if(cancel){const token=cancel.dataset.cancel;state.services.forEach(s=>state.queues[s.id]=state.queues[s.id].filter(t=>t.token!==token));state.mine=state.mine.filter(m=>m.token!==token);renderAll();toast("You left the queue.");return;}
  const dismiss=e.target.closest("[data-dismiss]");if(dismiss){state.mine=state.mine.filter(m=>m.token!==dismiss.dataset.dismiss);renderAll();return;}
  const toggle=e.target.closest("[data-toggle]");if(toggle){const s=service(toggle.dataset.toggle);s.open=!s.open;renderAll();toast(`${s.name} ${s.open?"opened":"closed"}.`);}
});
$("queueFilters").addEventListener("click",e=>{const b=e.target.closest("[data-filter]");if(!b)return;activeFilter=b.dataset.filter;document.querySelectorAll(".filter-tab").forEach(x=>x.classList.toggle("active",x===b));renderQueueCards();});
$("queueSearch").addEventListener("input",renderQueueCards);
$("tableCounter").addEventListener("change",renderTable);
$("manageCounters").addEventListener("change",e=>{const input=e.target.closest("[data-average]");if(!input)return;const s=service(input.dataset.average);s.avg=Math.min(20,Math.max(1,Number(input.value)||1));renderAll();toast(`${s.name} service time updated.`);});
$("simulateBtn").addEventListener("click",()=>{simulateActivity();toast("Queue activity simulated.");});
$("resetDemoBtn").addEventListener("click",resetDemo);
$("clearDataBtn").addEventListener("click",()=>{if(confirm("Reset all QueueFlow demo data in this browser?"))resetDemo();});
$("exportBtn").addEventListener("click",exportCSV);
function toggleTheme(){const next=document.documentElement.dataset.theme==="dark"?"light":"dark";document.documentElement.dataset.theme=next;try{localStorage.setItem(THEME_KEY,next);}catch(e){}}
$("themeBtn").addEventListener("click",toggleTheme);$("settingsTheme").addEventListener("click",toggleTheme);
$("mobileMenu").addEventListener("click",()=>$("sidebar").classList.toggle("open"));
$("autoSim").addEventListener("change",e=>{clearInterval(simTimer);simTimer=null;if(e.target.checked)simTimer=setInterval(simulateActivity,8000);toast(e.target.checked?"Automatic demo activity enabled.":"Automatic demo activity paused.");});
$("notifyBtn").addEventListener("click",async()=>{
  if(!("Notification"in window)){toast("Browser notifications are not supported here.");return;}
  try{const permission=await Notification.requestPermission();toast(permission==="granted"?"Browser notifications enabled.": "Notification permission was not granted.");}catch(e){toast("Could not enable notifications.");}
});
document.querySelectorAll(".nav-link").forEach(a=>a.addEventListener("click",e=>{e.preventDefault();const id=a.dataset.section;history.replaceState(null,"",`#${id}`);showSection(id);}));
document.querySelectorAll('a[href^="#"]').forEach(a=>{if(a.classList.contains("nav-link"))return;a.addEventListener("click",e=>{const id=a.getAttribute("href").slice(1);if($(id)){e.preventDefault();history.replaceState(null,"",`#${id}`);showSection(id);}});});
window.addEventListener("hashchange",navigateFromHash);
$("todayDate").textContent=new Intl.DateTimeFormat("en-IN",{weekday:"short",day:"numeric",month:"short"}).format(new Date());

/* Boot */
state=load()||initialState();
const savedTheme=(()=>{try{return localStorage.getItem(THEME_KEY);}catch(e){return null;}})();
if(savedTheme)document.documentElement.dataset.theme=savedTheme;
fillSelects();
renderAll();
navigateFromHash();
