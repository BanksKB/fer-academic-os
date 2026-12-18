import {
  ACTIVE_OBLIGATION_STATUSES,
  addDays,
  clamp,
  courseScoreState,
  courseGateProblems,
  eventOccursOn,
  groupTrend,
  localDateKey,
  rankedObligations,
  startOfDay,
  suggestWorkSessions,
  toDate,
  workloadForDate
} from "./domain.js";

const ui = {
  version: null,
  state: null,
  view: "home",
  planView: "week",
  courseTab: "overview",
  activeCourseId: "web2",
  expandedCourseId: null,
  weekOffset: 0,
  materialCourseId: "all",
  obligationFilter: "all",
  modal: null,
  addObligationCourseId: null,
  workSessionId: null,
  toast: null,
  saving: false
};

const app = document.querySelector("#app");
const TODAY = () => new Date();

const labels = {
  home: "Početna",
  plan: "Plan",
  courses: "Kolegiji",
  materials: "Materijali",
  inbox: "Inbox",
  settings: "Postavke",
  blocking: "Propušteno ili blokirajuće",
  today: "Danas",
  "next-three-days": "Sljedeća 3 dana",
  "this-week": "Kasnije ovaj tjedan",
  later: "Dolazi nakon toga",
  confirmed: "potvrđeno",
  requested: "čeka upis",
  provisional: "privremeno",
  available: "dostupno",
  unprocessed: "pravila nisu obrađena",
  suggested: "predloženo",
  planned: "planirano",
  "in-progress": "u radu",
  submitted: "predano — čeka provjeru",
  "submitted-verified": "predano i provjereno",
  graded: "ocijenjeno",
  completed: "dovršeno",
  proposed: "prijedlog",
  partial: "djelomično odrađeno",
  missed: "propušten plan",
  rejected: "odbačeno"
};

function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, character => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", "\"": "&quot;", "'": "&#039;"
  })[character]);
}

function courseName(course) {
  return course?.localizedName || course?.name || "Administracija";
}

function localizedTitle(item) {
  return item?.localizedTitle || item?.title || "Bez naziva";
}

function courseById(courseId) {
  return ui.state.courses.find(course => course.id === courseId) || null;
}

function obligationById(obligationId) {
  return ui.state.obligations.find(item => item.id === obligationId) || null;
}

function materialById(materialId) {
  return ui.state.materials.find(item => item.id === materialId) || null;
}

function materialHref(){return null;}
function formatDate(value, options = {}) {
  const date = value instanceof Date ? value : toDate(value);
  if (!date) return "datum nije potvrđen";
  return new Intl.DateTimeFormat("hr-HR", {
    day: "2-digit",
    month: "2-digit",
    year: options.year === false ? undefined : "numeric",
    hour: options.time === false ? undefined : "2-digit",
    minute: options.time === false ? undefined : "2-digit"
  }).format(date).replace(",", "");
}

function formatMinutes(minutes) {
  const value = Number(minutes) || 0;
  if (value < 60) return `${value} min`;
  const hours = Math.floor(value / 60);
  const rest = value % 60;
  return rest ? `${hours} h ${rest} min` : `${hours} h`;
}

function statusPill(text, tone = "neutral") {
  return `<span class="status-pill ${tone}">${escapeHtml(text)}</span>`;
}

function scoreBar({ value, maximum, tone, threshold = null, label = "" }) {
  const width = maximum > 0 ? clamp((value / maximum) * 100, 0, 100) : 0;
  const thresholdPosition = threshold !== null && maximum > 0 ? clamp((threshold / maximum) * 100, 0, 100) : null;
  return `<div class="score-track ${escapeHtml(tone)}" role="progressbar" aria-valuenow="${value}" aria-valuemin="0" aria-valuemax="${maximum}" aria-label="${escapeHtml(label)}">
    <span class="score-fill" style="width:${width}%"></span>
    ${thresholdPosition === null ? "" : `<i class="score-threshold" style="left:${thresholdPosition}%"><em>${String(threshold).replace(".", ",")}</em></i>`}
  </div>`;
}

function dateBadge() {
  const now = TODAY();
  return `<div class="current-date"><span>${String(now.getDate()).padStart(2, "0")}.${String(now.getMonth() + 1).padStart(2, "0")}.</span><small>${now.getFullYear()}</small></div>`;
}

function sample() {
 const date=n=>localDateKey(addDays(new Date(),n));
 const courses=[["web2","WEB","Razvoj web-aplikacija",11,22],["db","BP","Baze podataka",24,32],["algo","ALG","Algoritmi",17,19]].map(([id,code,name,l,e])=>({
 id,code,name,localizedName:name,group:"winter",source:{label:"Ogledni plan kolegija"},rulesStatus:"confirmed",enrollmentStatus:"confirmed",maximumScore:100,bonusMaximumScore:0,passMinimumPoints:50,masteryPercent:l+e,
 gradeBands:[50,63,76,89].map((minimumPoints,i)=>({grade:i+2,minimumPoints})),
 assessmentGroups:[["Laboratorijske vježbe",30,15,l],["Ispiti",70,25,e]].map(([title,maximumPoints,thresholdPoints,earnedPoints],i)=>({
 id:id+i,title,localizedTitle:title,maximumPoints,thresholdPoints,earnedPoints,scoreStatus:"graded",requirement:{minimumPoints:thresholdPoints},items:[{id:id+i+"a",title,localizedTitle:title,maximumPoints,earnedPoints,scoreStatus:"graded",submissionStatus:"submitted",defenseStatus:"demonstrated",required:true}]}))}));
 const obligations=[["web2","Predaja laboratorijske vježbe",0,90,"Provjeri obrazac za prijavu i predaj rješenje."],["algo","Priprema za kolokvij",2,210,"Uvježbaj prolazak grafom."],["db","Optimizacija upita",4,60,"Usporedi planove izvršavanja."],["web2","Prezentacija projekta",6,150,"Pripremi demonstraciju sučelja."],["algo","Analiza složenosti",10,90,"Napiši izvještaj."]].map(([courseId,title,n,m,nextAction],i)=>({id:"o"+i,courseId,title,localizedTitle:title,dueAt:date(n)+"T23:59:00",status:"confirmed",estimatedMinutes:m,remainingMinutes:m,mandatory:i<2,requirementImpact:i<2?"component-threshold":"none",workContext:"normal-work",nextAction,localizedNextAction:nextAction,source:{label:"Demo"}}));
 return {courses,obligations,settings:{obligationHorizonDays:14},sources:[{name:"Ogledni podaci",kind:"Demo",status:"available"}],
 calendarEvents:courses.map(({id,name},i)=>({id:"ev"+i,courseId:id,title:name,localizedTitle:name,recurrence:{dayOfWeek:1+i*2},startTime:"10:00",endTime:"11:30",location:"Online",status:"confirmed"})),workSessions:[],
 announcements:[{id:"a",courseId:"web2",localizedTitle:"Predaja do kraja dana",localizedSummary:"Za prolaz je potrebno 15 od 30 bodova iz vježbi.",publishedAt:date(0)+"T08:00:00",impact:"high",sourceLabel:"Demo",status:"active"}],
 inboxSuggestions:[{id:"s",courseId:"algo",sourceType:"Demo",sourceLabel:"Primjer obavijesti",localizedTitle:"Dodatne konzultacije",confidence:"high",status:"pending",proposedChange:{summary:"Želiš li dodati konzultacije za dva dana u 14 h?"}}],
 materials:[],capacityTemplate:Array.from({length:7},(_,i)=>({dayOfWeek:i+1,deepMinutes:90,normalMinutes:60,interruptedMinutes:30}))};
}
async function loadState(){ui.state=sample();ui.version=1;}
function persistState(message="Promjene vrijede do osvježavanja stranice"){ui.version++;ui.toast={tone:"success",message};render();}

function globalNavigation() {
  const items = [
    ["home", "⌂", "Početna"],
    ["plan", "▦", "Plan i kalendar"],
    ["courses", "▤", "Kolegiji"],
    ["materials", "▱", "Materijali i Lectures"],
    ["inbox", "✦", "Inbox prijedloga"],
    ["settings", "⚙", "Izvori i postavke"]
  ];
  return `<aside class="global-rail">
    <button class="fer-mark" data-view="home" aria-label="Početna">FER<span>OS</span></button>
    <nav>${items.map(([id, icon, label]) => `<button class="global-nav ${ui.view === id ? "active" : ""}" data-view="${id}" title="${label}" aria-label="${label}"><span>${icon}</span></button>`).join("")}</nav>
    ${dateBadge()}
  </aside>`;
}

function homeSidebar() {
  const risks = rankedObligations(ui.state, TODAY(), 7);
  const critical = risks.filter(item => item.risk.level === "critical").length;
  return `<aside class="context-rail">
    <h2>Ovaj tjedan</h2>
    <p>Rizik, rokovi i stvarno raspoloživo vrijeme.</p>
    <div class="context-section">
      <button class="context-link ${ui.obligationFilter === "all" ? "active" : ""}" data-obligation-filter="all"><span>Sve aktivno</span><b>${risks.length}</b></button>
      <button class="context-link ${ui.obligationFilter === "critical" ? "active" : ""}" data-obligation-filter="critical"><span>Kritično</span><b>${critical}</b></button>
      <button class="context-link ${ui.obligationFilter === "today" ? "active" : ""}" data-obligation-filter="today"><span>Danas</span><b>${risks.filter(item => item.bucket === "today").length}</b></button>
    </div>
    <div class="context-section source-legend">
      <h3>Status izvora</h3>
      <span><i class="dot confirmed"></i> službeno potvrđeno</span>
      <span><i class="dot requested"></i> čeka upis/potvrdu</span>
      <span><i class="dot provisional"></i> privremeni podatak</span>
    </div>
    <button class="primary-wide" data-open-add-obligation>+ Nova obaveza</button>
  </aside>`;
}

function planSidebar() {
  return `<aside class="context-rail">
    <h2>Plan</h2><p>Jedan sustav, tri pogleda na isto vrijeme.</p>
    <div class="context-section">
      ${[["week", "Tjedan"], ["deadlines", "Rokovi"], ["workload", "Opterećenje"]].map(([id, title]) => `<button class="context-link ${ui.planView === id ? "active" : ""}" data-plan-view="${id}"><span>${title}</span></button>`).join("")}
    </div>
    <div class="context-section source-legend"><h3>Blokovi rada</h3><span><i class="block-key proposed"></i> prijedlog</span><span><i class="block-key planned"></i> potvrđeni plan</span><span><i class="block-key completed"></i> stvarno odrađeno</span></div>
    <button class="primary-wide" data-generate-plan>Predloži blokove rada</button>
  </aside>`;
}

function courseSidebar() {
  const groups = [["winter", "Zimski semestar"], ["summer", "Ljetni semestar"], ["seminar", "Seminarske obaveze"]];
  return `<aside class="context-rail course-rail"><h2>Kolegiji</h2><p>Aktualni kolegiji i formalna pravila.</p>${groups.map(([group, title]) => {
    const courses = ui.state.courses.filter(course => course.group === group);
    if (!courses.length) return `<section class="course-group"><h3>${title}</h3><span class="empty-small">Nema aktivnih kolegija</span></section>`;
    return `<section class="course-group"><h3>${title}</h3>${courses.map(course => `<button class="course-link ${ui.activeCourseId === course.id ? "active" : ""}" data-course-id="${course.id}"><b>${escapeHtml(course.code)}</b><span>${escapeHtml(courseName(course))}</span>${course.enrollmentStatus === "requested" ? "<em>čeka upis</em>" : ""}</button>`).join("")}</section>`;
  }).join("")}</aside>`;
}

function materialsSidebar() {
  const courses = ui.state.courses.filter(course => ui.state.materials.some(material => material.courseId === course.id));
  return `<aside class="context-rail"><h2>Materijali</h2><p>Službeni izvori i agent-generirani Lectures.</p><div class="context-section"><button class="context-link ${ui.materialCourseId === "all" ? "active" : ""}" data-material-course="all"><span>Svi materijali</span><b>${ui.state.materials.length}</b></button>${courses.map(course => `<button class="context-link ${ui.materialCourseId === course.id ? "active" : ""}" data-material-course="${course.id}"><span>${escapeHtml(course.code)}</span><b>${ui.state.materials.filter(material => material.courseId === course.id).length}</b></button>`).join("")}</div></aside>`;
}

function inboxSidebar() {
  const pending = ui.state.inboxSuggestions.filter(item => item.status === "pending").length;
  return `<aside class="context-rail"><h2>Inbox</h2><p>Ništa ne mijenja plan bez tvoje potvrde.</p><div class="inbox-count"><strong>${pending}</strong><span>prijedloga za pregled</span></div><div class="context-section source-legend"><h3>Pouzdanost</h3><span><i class="dot confirmed"></i> službeni izvor</span><span><i class="dot provisional"></i> izvedeni prijedlog</span><span><i class="dot unknown"></i> studentski savjet</span></div></aside>`;
}

function settingsSidebar() {
  return `<aside class="context-rail"><h2>Postavke</h2><p>Ogledna verzija.</p><div class="context-section"><div class="storage-summary"><b>Demo</b><span>verzija podataka ${ui.version}</span></div><div class="storage-summary"><b>Europe/Zagreb</b><span>vremenska zona</span></div></div><button class="primary-wide" data-create-backup>Vrati početne podatke</button></aside>`;
}

function contextSidebar() {
  if (ui.view === "home") return homeSidebar();
  if (ui.view === "plan") return planSidebar();
  if (ui.view === "courses") return courseSidebar();
  if (ui.view === "materials") return materialsSidebar();
  if (ui.view === "inbox") return inboxSidebar();
  return settingsSidebar();
}

function pageHeader(title, subtitle, actions = "") {
  return `<header class="page-header"><div><h1>${escapeHtml(title)}</h1><p>${escapeHtml(subtitle)}</p></div><div class="header-actions">${actions}</div></header>`;
}

function riskBanner(obligations) {
  const critical = obligations.filter(item => item.risk.level === "critical");
  if (!critical.length) return `<section class="risk-banner calm"><div><b>Nema neposredno kritičnih obaveza</b><span>Najbliže obaveze su poredane prema riziku i roku.</span></div><button data-view="plan">Otvori plan</button></section>`;
  const first = critical[0];
  return `<section class="risk-banner critical"><div><b>${critical.length === 1 ? "Jedna kritična obaveza" : `${critical.length} kritične obaveze`}</b><span>${escapeHtml(localizedTitle(first))}: ${escapeHtml(first.risk.reasons[0] || "potrebna je neposredna radnja")}</span></div><button data-scroll-board>Pregledaj odmah</button></section>`;
}

function obligationCard(item, compact = false) {
  const course = courseById(item.courseId);
  const dueValue = item.dueAt || item.dueDate;
  const due = dueValue ? formatDate(dueValue, { time: Boolean(item.dueAt) }) : "rok nije potvrđen";
  const riskTone = item.risk?.level || "normal";
  const reason = item.risk?.reasons?.[0] || "Aktivna obaveza";
  const linkedMaterialHref = materialHref(materialById(item.materialId));
  return `<article class="obligation-card ${riskTone} ${compact ? "compact" : ""}">
    <div class="obligation-top"><span class="course-code">${escapeHtml(course?.code || "ADMIN")}</span>${statusPill(labels[item.status] || item.status, item.status === "submitted-verified" ? "success" : "neutral")}</div>
    <h3>${escapeHtml(localizedTitle(item))}</h3>
    <div class="obligation-due">${escapeHtml(due)} · ${formatMinutes(item.remainingMinutes ?? item.estimatedMinutes)}</div>
    <p>${escapeHtml(item.localizedNextAction || item.nextAction || reason)}</p>
    <div class="risk-reason"><span>${riskTone === "critical" ? "!" : "i"}</span>${escapeHtml(reason)}</div>
    <div class="card-actions">
      ${linkedMaterialHref ? `<a class="button-link" href="${linkedMaterialHref}">Otvori Lecture</a>` : ""}
      ${item.status === "confirmed" || item.status === "planned" ? `<button data-obligation-start="${item.id}">Započni</button>` : ""}
      ${item.status === "in-progress" || item.status === "submitted" ? `<button class="primary" data-obligation-verify="${item.id}">${item.kind === "learning" ? "Prošao i provjerio" : "Predano i provjereno"}</button>` : ""}
      <button data-open-plan="${item.id}">Planiraj</button>
    </div>
  </article>`;
}

function obligationBoard() {
  let obligations = rankedObligations(ui.state, TODAY(), 7);
  if (ui.obligationFilter === "critical") obligations = obligations.filter(item => item.risk.level === "critical");
  if (ui.obligationFilter === "today") obligations = obligations.filter(item => item.bucket === "today");
  const order = ["blocking", "today", "next-three-days", "this-week", "later"];
  return `<section class="weekly-board" id="weekly-board"><div class="section-heading"><div><h2>Glavne obaveze</h2><p>Sljedećih sedam dana, rangirano prema posljedici i roku.</p></div><button data-open-add-obligation>+ Brzi unos</button></div>${order.map(bucket => {
    const items = obligations.filter(item => item.bucket === bucket);
    return items.length ? `<div class="board-group"><h3>${labels[bucket]}</h3>${items.map(item => obligationCard(item)).join("")}</div>` : "";
  }).join("") || `<div class="empty-state"><b>Nema obaveza u ovom filtru.</b><span>Promijeni filter ili dodaj novu obavezu.</span></div>`}</section>`;
}

function groupCompactRow(group, course) {
  const trend = groupTrend(group, course, TODAY());
  const earned = Array.isArray(group.items) && group.items.length
    ? group.items.reduce((sum, item) => sum + (item.scoreStatus === "graded" ? Number(item.earnedPoints) || 0 : 0), 0)
    : Number(group.earnedPoints) || 0;
  const threshold = group.requirement?.minimumPoints ?? group.thresholdPoints;
  const gateProblem = courseGateProblems(course, TODAY()).find(problem => problem.startsWith(group.title));
  return `<div class="compact-component ${gateProblem ? "gate-critical" : ""}">
    <div class="component-title"><b>${escapeHtml(group.localizedTitle || group.title)}</b><span>${threshold === null || threshold === undefined ? "bez zasebnog praga" : `prag ${String(threshold).replace(".", ",")}`}${gateProblem ? ` · ${escapeHtml(gateProblem)}` : ""}</span></div>
    <strong>${String(earned).replace(".", ",")} / ${group.maximumPoints}</strong>
    <div class="trend-inline">${trend.resolvedMaximum > 0 ? scoreBar({ value: trend.earned, maximum: trend.resolvedMaximum, tone: trend.band.tone, label: trend.band.label }) : `<div class="score-track unknown"></div>`}<small>${trend.resolvedMaximum > 0 ? `${escapeHtml(trend.band.label)} · ${trend.earned}/${trend.resolvedMaximum} zaključano` : "Trend još nema zaključanih bodova"}${trend.pendingMaximum ? ` · ${trend.pendingMaximum} čeka ocjenu` : ""}</small></div>
  </div>`;
}

function courseAccordion(course) {
  const score = courseScoreState(course, TODAY());
  const expanded = ui.expandedCourseId === course.id;
  const sourceTone = course.rulesStatus === "confirmed" ? "confirmed" : course.rulesStatus === "provisional" ? "provisional" : "unknown";
  return `<article class="course-accordion ${expanded ? "expanded" : ""} ${score.reasons.length ? "has-warning" : ""}">
    <button class="course-summary" data-expand-course="${course.id}" aria-expanded="${expanded}"><span class="expand-symbol">${expanded ? "−" : "+"}</span><span class="course-summary-name"><b>${escapeHtml(courseName(course))}</b><small>${escapeHtml(course.code)} · ${escapeHtml(labels[course.enrollmentStatus] || course.enrollmentStatus)}</small></span><span class="course-total-bar">${scoreBar({ value: score.earned, maximum: course.maximumScore, tone: score.tone, threshold: course.passMinimumPoints, label: score.label })}<small>${escapeHtml(score.label)}</small></span><strong>${String(score.earned).replace(".", ",")}/${course.maximumScore}${course.bonusMaximumScore ? ` +${course.bonusMaximumScore}` : ""}</strong></button>
    ${expanded ? `<div class="course-expanded"><div class="course-source ${sourceTone}"><span>${escapeHtml(course.source?.label || "Izvor nije evidentiran")}</span>${statusPill(labels[course.rulesStatus] || course.rulesStatus, sourceTone)}</div>${course.assessmentGroups.length ? course.assessmentGroups.map(group => groupCompactRow(group, course)).join("") : `<div class="rules-empty">Pravila i komponente još nisu obrađeni. Aplikacija ne pretpostavlja pragove.</div>`}<button class="open-course" data-open-course="${course.id}">Otvori stranicu kolegija →</button></div>` : ""}
  </article>`;
}

function announcementsPanel() {
  const announcements = ui.state.announcements.filter(item => item.status === "active");
  return `<section class="announcements"><div class="section-heading"><div><h2>Obavijesti koje mijenjaju plan</h2><p>Samo rokovi, termini, bodovi i sljedeće radnje.</p></div><span>${announcements.length} aktivne</span></div>${announcements.map(item => {
    const course = courseById(item.courseId);
    return `<article class="announcement"><div><span class="course-code">${escapeHtml(course?.code || "FER")}</span><b>${escapeHtml(item.localizedTitle || item.title)}</b><p>${escapeHtml(item.localizedSummary || item.summary)}</p></div><aside><time>${formatDate(item.publishedAt, { time: false })}</time><small>${escapeHtml(item.sourceLabel)}</small></aside></article>`;
  }).join("")}</section>`;
}

function homeView() {
  const allRanked = rankedObligations(ui.state, TODAY(), 7);
  const activeSeminarIds = new Set(ui.state.obligations.filter(item => ACTIVE_OBLIGATION_STATUSES.has(item.status)).map(item => item.courseId));
  const homeCourses = ui.state.courses.filter(course => course.group === "winter" || (course.group === "seminar" && activeSeminarIds.has(course.id)));
  return `<main class="main-content">${pageHeader("FER Academic OS · Demo", "Ono što traži tvoju pozornost sada — bez skrivanja rizika.", `<button class="header-button" data-open-add-obligation>+ Nova obaveza</button>`)}<div class="page-body">${riskBanner(allRanked)}<div class="home-grid">${obligationBoard()}<div class="home-main"><section class="score-overview"><div class="section-heading"><div><h2>Bodovi i uvjeti kolegija</h2><p>Službeni rezultat je konzervativan; trend se vidi tek nakon otvaranja.</p></div><span>${homeCourses.length} kolegija</span></div>${homeCourses.map(courseAccordion).join("")}</section>${announcementsPanel()}</div></div></div></main>`;
}

function mondayFor(date) {
  const result = startOfDay(date);
  const isoDay = result.getDay() === 0 ? 7 : result.getDay();
  result.setDate(result.getDate() - isoDay + 1);
  return result;
}

function calendarDates() {
  const monday = addDays(mondayFor(TODAY()), ui.weekOffset * 7);
  return Array.from({ length: 7 }, (_, index) => addDays(monday, index));
}

function calendarBlock(event, kind = "event") {
  const course = courseById(event.courseId);
  const start = event.startTime || "08:00";
  const [hour, minute] = start.split(":").map(Number);
  const duration = event.durationMinutes || (() => {
    const [endHour, endMinute] = (event.endTime || start).split(":").map(Number);
    return Math.max(30, (endHour * 60 + endMinute) - (hour * 60 + minute));
  })();
  const startSlot = ((hour * 60 + minute) - 7 * 60) / 30;
  const span = duration / 30;
  const title = kind === "work" ? localizedTitle(obligationById(event.obligationId)) : localizedTitle(event);
  const status = kind === "work" ? event.status : event.status === "requested" ? "requested" : "confirmed";
  return `<button class="calendar-block ${kind} ${status}" style="--start:${startSlot};--span:${span}" ${kind === "work" ? `data-work-session="${event.id}"` : ""} title="${escapeHtml(title)}"><b>${escapeHtml(start)}</b><strong>${escapeHtml(course?.code || "PLAN")}</strong><span>${escapeHtml(title)}</span><small>${kind === "work" ? escapeHtml(labels[status] || status) : escapeHtml(event.location || labels[event.status] || "")}</small></button>`;
}

function calendarWeek() {
  const dates = calendarDates();
  const dayNames = ["Pon", "Uto", "Sri", "Čet", "Pet", "Sub", "Ned"];
  const deadlines = dates.map(date => {
    const key = localDateKey(date);
    const items = ui.state.obligations.filter(item => {
      const due = toDate(item.dueAt || item.dueDate);
      return due && localDateKey(due) === key && ACTIVE_OBLIGATION_STATUSES.has(item.status);
    });
    return `<div class="deadline-day">${items.slice(0, 2).map(item => `<button class="deadline-chip ${item.requirementImpact === "course-gate" ? "critical" : ""}" data-open-obligation="${item.id}">${escapeHtml(courseById(item.courseId)?.code || "ADMIN")} · ${escapeHtml(localizedTitle(item))}</button>`).join("")}${items.length > 2 ? `<span>+${items.length - 2}</span>` : ""}</div>`;
  }).join("");
  const hourLabels = Array.from({ length: 16 }, (_, index) => `<span style="--row:${index * 2}">${String(index + 7).padStart(2, "0")}:00</span>`).join("");
  const columns = dates.map(date => {
    const events = ui.state.calendarEvents.filter(event => eventOccursOn(event, date));
    const sessions = ui.state.workSessions.filter(session => session.date === localDateKey(date) && session.status !== "rejected");
    return `<div class="calendar-column ${localDateKey(date) === localDateKey(TODAY()) ? "today" : ""}">${events.map(event => calendarBlock(event)).join("")}${sessions.map(session => calendarBlock(session, "work")).join("")}</div>`;
  }).join("");
  return `<div class="calendar-toolbar"><button data-week-direction="-1">‹</button><button data-week-today ${ui.weekOffset === 0 ? "disabled" : ""}>Danas</button><h2>${formatDate(dates[0], { time: false })} – ${formatDate(dates[6], { time: false })}</h2><button data-week-direction="1">›</button></div><div class="calendar-shell"><div class="calendar-corner">rokovi</div><div class="calendar-head">${dates.map((date, index) => `<div class="calendar-day-head ${localDateKey(date) === localDateKey(TODAY()) ? "today" : ""}"><b>${dayNames[index]}</b><span>${String(date.getDate()).padStart(2, "0")}.${String(date.getMonth() + 1).padStart(2, "0")}.</span></div>`).join("")}</div><div class="deadline-label">rokovi</div><div class="deadline-lane">${deadlines}</div><div class="time-axis">${hourLabels}</div><div class="calendar-columns">${columns}</div></div><div class="calendar-note"><b>Različita značenja:</b> rokovi su u gornjoj traci, nastava je puni blok, prijedlog rada je isprekidan, a stvarno odrađeni rad ima ispunjenu pozadinu i kvačicu.</div>`;
}

function deadlinesView() {
  const obligations = rankedObligations(ui.state, TODAY(), 365);
  return `<section class="deadline-list"><div class="section-heading"><div><h2>Svi rokovi</h2><p>Neovisno o tome jesu li prikladni za tjedni grid.</p></div><button data-open-add-obligation>+ Dodaj</button></div>${obligations.map(item => obligationCard(item, true)).join("")}</section>`;
}

function workloadView() {
  const dates = Array.from({ length: 14 }, (_, index) => addDays(startOfDay(TODAY()), index));
  return `<section class="workload-view"><div class="section-heading"><div><h2>Opterećenje sljedećih 14 dana</h2><p>Fiksni termini + planirani rad u odnosu na tvoj predložak kapaciteta.</p></div><button data-generate-plan>Predloži blokove rada</button></div><div class="workload-grid">${dates.map(date => {
    const load = workloadForDate(ui.state, date);
    const total = load.fixed + load.planned;
    return `<article class="load-day ${load.tone}"><div><b>${new Intl.DateTimeFormat("hr-HR", { weekday: "short" }).format(date)}</b><span>${formatDate(date, { time: false, year: false })}</span></div>${scoreBar({ value: total, maximum: Math.max(load.capacity, total, 1), tone: load.tone, label: "Dnevno opterećenje" })}<strong>${formatMinutes(total)} / ${formatMinutes(load.capacity)}</strong><small>${formatMinutes(load.fixed)} fiksno · ${formatMinutes(load.planned)} planirano</small></article>`;
  }).join("")}</div></section>`;
}

function planView() {
  const content = ui.planView === "week" ? calendarWeek() : ui.planView === "deadlines" ? deadlinesView() : workloadView();
  return `<main class="main-content">${pageHeader(ui.planView === "week" ? "Tjedni plan" : ui.planView === "deadlines" ? "Rokovi" : "Opterećenje", "Jedan izvor podataka, različiti prikazi za različite odluke.", `<button class="header-button" data-open-add-obligation>+ Nova obaveza</button>`)}<div class="page-body plan-body">${content}</div></main>`;
}

function courseHeader(course) {
  const score = courseScoreState(course, TODAY());
  return `<section class="course-hero"><div><div class="course-kicker">${escapeHtml(course.code)} · ${escapeHtml(labels[course.enrollmentStatus] || course.enrollmentStatus)}</div><h2>${escapeHtml(courseName(course))}</h2><p>${escapeHtml(course.source?.label || "Izvor još nije evidentiran")}</p></div><div class="course-hero-score"><strong>${String(score.earned).replace(".", ",")} / ${course.maximumScore}</strong><span>${escapeHtml(score.label)}</span>${scoreBar({ value: score.earned, maximum: course.maximumScore, tone: score.tone, threshold: course.passMinimumPoints, label: score.label })}</div></section>`;
}

function courseOverview(course) {
  const tasks = rankedObligations(ui.state, TODAY(), 365).filter(item => item.courseId === course.id).slice(0, 3);
  const announcements = ui.state.announcements.filter(item => item.courseId === course.id && item.status === "active");
  const materials = ui.state.materials.filter(item => item.courseId === course.id).slice(0, 4);
  return `<div class="course-overview-grid"><section class="panel"><h2>Sljedeće obaveze</h2>${tasks.length ? tasks.map(item => obligationCard(item, true)).join("") : `<div class="empty-state"><b>Nema potvrđenih obaveza</b><span>To nije potvrda da kolegij nema obaveza.</span></div>`}</section><aside><section class="panel accent"><h2>Brzi pristup</h2>${materials.map(materialRow).join("") || `<div class="empty-state small">Nema povezanih materijala.</div>`}</section><section class="panel"><h2>Relevantne obavijesti</h2>${announcements.map(item => `<div class="mini-announcement"><b>${escapeHtml(item.localizedTitle || item.title)}</b><span>${escapeHtml(item.localizedSummary || item.summary)}</span></div>`).join("") || `<span class="empty-small">Nema aktivnih obavijesti.</span>`}</section></aside></div>`;
}

function componentEditor(group, course) {
  const trend = groupTrend(group, course, TODAY());
  const earned = Array.isArray(group.items) && group.items.length ? group.items.reduce((sum, item) => sum + (item.scoreStatus === "graded" ? Number(item.earnedPoints) || 0 : 0), 0) : Number(group.earnedPoints) || 0;
  const threshold = group.requirement?.minimumPoints ?? group.thresholdPoints;
  const officialTone = threshold === null || threshold === undefined ? "unknown" : earned >= Number(threshold) ? "grade-2" : "below-pass";
  return `<details class="assessment-group" open><summary><div><b>${escapeHtml(group.localizedTitle || group.title)}</b><span>${threshold === null || threshold === undefined ? "Nema zasebnog praga" : `Prag ${String(threshold).replace(".", ",")} bodova`}</span></div><strong>${String(earned).replace(".", ",")} / ${group.maximumPoints}</strong></summary><div class="assessment-bars"><label>Službeni bodovi${scoreBar({ value: earned, maximum: group.maximumPoints, tone: officialTone, threshold, label: "Bodovi komponente" })}</label><label>Trend dosad zaključenih bodova${trend.resolvedMaximum > 0 ? scoreBar({ value: trend.earned, maximum: trend.resolvedMaximum, tone: trend.band.tone, label: trend.band.label }) : `<div class="score-track unknown"></div>`}<small>${trend.resolvedMaximum > 0 ? `${escapeHtml(trend.band.label)} · ${trend.earned}/${trend.resolvedMaximum}` : "Još nema zaključenih rezultata"}${trend.pendingMaximum ? ` · ${trend.pendingMaximum} bodova čeka ocjenu` : ""}</small></label></div>${group.items?.length ? `<div class="assessment-items">${group.items.map(item => `<div class="assessment-item"><div><b>${escapeHtml(item.localizedTitle || item.title)}</b><span>${formatDate(item.dueAt || item.dueDate, { time: Boolean(item.dueAt) })} · ${item.required ? "obvezno" : "bodovni izbor"}</span></div><label><span>Bodovi</span><input type="number" min="0" max="${Number(item.maximumPoints) + Number(item.bonusMaximumPoints || 0)}" step="0.5" value="${item.scoreStatus === "graded" ? item.earnedPoints : ""}" placeholder="—" data-score-course="${course.id}" data-score-group="${group.id}" data-score-item="${item.id}"><small>/ ${item.maximumPoints}${item.bonusMaximumPoints ? ` +${item.bonusMaximumPoints}` : ""}</small></label></div>`).join("")}</div>` : `<div class="assessment-direct"><label>Osvojeni bodovi<input type="number" min="0" max="${group.maximumPoints}" step="0.5" value="${group.scoreStatus === "graded" ? group.earnedPoints : ""}" placeholder="—" data-score-course="${course.id}" data-score-group="${group.id}"></label></div>`}<div class="assessment-footer"><span>${group.requirement?.allItemsRequired ? "Sve predaje su obvezne. " : ""}${group.requirement?.allDefensesRequired ? "Sve obrane su obvezne." : ""}</span><button data-save-scores>Spremi bodove</button></div></details>`;
}

function courseGrading(course) {
  if (!course.assessmentGroups.length) return `<div class="rules-empty large"><b>Pravila nisu obrađena</b><span>Nema sigurnih podataka o komponentama, pragovima ni rasponima ocjena.</span></div>`;
  return `<section class="grading-view"><div class="grading-intro"><div><h2>Ocjenjivanje i uvjeti</h2><p>Ukupni rezultat prikazuje samo stvarno osvojene bodove. Trend se računa zasebno.</p></div>${statusPill(labels[course.rulesStatus] || course.rulesStatus, course.rulesStatus)}</div>${course.assessmentGroups.map(group => componentEditor(group, course)).join("")}</section>`;
}

function courseObligations(course) {
  const tasks = rankedObligations(ui.state, TODAY(), 365).filter(item => item.courseId === course.id);
  return `<section class="deadline-list"><div class="section-heading"><div><h2>Obaveze kolegija</h2><p>Predaja je dovršena tek nakon provjere na službenom mjestu.</p></div><button data-open-add-obligation data-course-default="${course.id}">+ Dodaj</button></div>${tasks.map(item => obligationCard(item, true)).join("") || `<div class="empty-state"><b>Nema evidentiranih obaveza.</b><span>Provjeri službeni izvor prije zaključka.</span></div>`}</section>`;
}

function materialRow(material) {
  const course = courseById(material.courseId);
  const tone = ["confirmed", "available"].includes(material.status) ? "confirmed" : material.status === "provisional" ? "provisional" : "unknown";
  const href = materialHref(material);
  const mastery = material.kind === "agent-lecture" ? (material.masteryStatus === "passed" ? " · provjera prošla" : " · čeka prolazak") : "";
  return `<article class="material-row"><div class="material-icon">${material.kind === "agent-lecture" ? "AI" : material.kind === "official-document" ? "PDF" : "↗"}</div><div><b>${escapeHtml(material.localizedTitle || material.title)}</b><span>${escapeHtml(course?.code || "")} · ${escapeHtml(material.kind)}${escapeHtml(mastery)}</span></div><div class="material-actions">${statusPill(labels[material.status] || material.status, tone)}${href ? `<a href="${href}">Otvori</a>` : ""}</div></article>`;
}

function courseMaterials(course) {
  const materials = ui.state.materials.filter(item => item.courseId === course.id);
  return `<section class="materials-grid">${materials.map(materialRow).join("") || `<div class="empty-state"><b>Nema povezanih materijala.</b><span>Materijal prvo mora biti potvrđen i pridružen kolegiju.</span></div>`}</section>`;
}

function coursesView() {
  const course = courseById(ui.activeCourseId) || ui.state.courses[0];
  const tabs = [["overview", "Pregled"], ["obligations", "Obaveze"], ["grading", "Bodovi"], ["materials", "Materijali i Lectures"]];
  const content = ui.courseTab === "overview" ? courseOverview(course) : ui.courseTab === "obligations" ? courseObligations(course) : ui.courseTab === "grading" ? courseGrading(course) : courseMaterials(course);
  return `<main class="main-content">${pageHeader("Kolegij", "Formalni napredak i osobno usvajanje ostaju odvojeni.")}<div class="page-body">${courseHeader(course)}<nav class="course-tabs">${tabs.map(([id, title]) => `<button class="${ui.courseTab === id ? "active" : ""}" data-course-tab="${id}">${title}</button>`).join("")}</nav><div class="course-tab-content">${content}</div></div></main>`;
}

function materialsView() {
  const materials = ui.state.materials.filter(material => ui.materialCourseId === "all" || material.courseId === ui.materialCourseId);
  return `<main class="main-content">${pageHeader("Materijali i Lectures", "Službeni materijal pokreće Lecture tek nakon potvrde pripadnosti i važnosti.", `<button class="header-button" disabled>+ Dodaj materijal</button>`)}<div class="page-body"><section class="pipeline"><div><b>1</b><span>Materijal potvrđen</span></div><i></i><div><b>2</b><span>Ograničeni research</span></div><i></i><div><b>3</b><span>Lecture</span></div><i></i><div><b>4</b><span>Provjera razumijevanja</span></div><i></i><div><b>5</b><span>Usvojenost</span></div></section><section class="materials-grid large">${materials.map(materialRow).join("")}</section><div class="soft-gate-note"><b>Soft gate:</b> povezani labos upozorava ako prerequisite Lecture nije prošao, ali te ne blokira. Override ostaje zabilježen.</div></div></main>`;
}

function inboxView() {
  const items = ui.state.inboxSuggestions.filter(item => item.status === "pending");
  return `<main class="main-content">${pageHeader("Inbox prijedloga", "FER i mail izvori mogu predlagati; potvrđeni sustav mijenjaš samo ti.")}<div class="page-body"><section class="inbox-list">${items.map(item => {
    const course = courseById(item.courseId);
    return `<article class="suggestion-card"><div class="suggestion-source"><span>${escapeHtml(item.sourceType)}</span>${statusPill(item.confidence === "high" ? "visoka sigurnost" : "niska sigurnost", item.confidence === "high" ? "success" : "warning")}</div><h2>${escapeHtml(item.localizedTitle || item.title)}</h2><p>${escapeHtml(item.proposedChange?.summary || "")}</p><div class="suggestion-meta"><span>${escapeHtml(course?.code || "SUSTAV")}</span><span>${escapeHtml(item.sourceLabel)}</span></div><div class="card-actions"><button class="primary" data-suggestion-accept="${item.id}">Prihvati</button><button data-suggestion-reject="${item.id}">Odbaci</button></div></article>`;
  }).join("") || `<div class="empty-state"><b>Inbox je obrađen.</b><span>Nema novih prijedloga koji čekaju potvrdu.</span></div>`}</section></div></main>`;
}

function settingsView() {
  const dayNames = ["Ponedjeljak", "Utorak", "Srijeda", "Četvrtak", "Petak", "Subota", "Nedjelja"];
  return `<main class="main-content">${pageHeader("Izvori i postavke", "Provjeri što je službeno, što je prijedlog i gdje se podatci čuvaju.")}<div class="page-body settings-grid"><section class="panel"><h2>Izvori</h2>${ui.state.sources.map(source => `<div class="source-row"><div><b>${escapeHtml(source.name)}</b><span>${escapeHtml(source.kind)}${source.lastCheckedAt ? ` · provjereno ${formatDate(source.lastCheckedAt, { time: false })}` : ""}</span></div>${statusPill(labels[source.status] || source.status, source.status.includes("connected") || source.status === "available" ? "success" : source.status.includes("not-") ? "neutral" : "warning")}</div>`).join("")}</section><section class="panel"><h2>Dnevni kapacitet</h2><p class="panel-help">Početni obrazac je procjena i treba ga prilagoditi vlastitom rasporedu.</p>${ui.state.capacityTemplate.map((day, index) => `<div class="capacity-row"><b>${dayNames[index]}</b><label>Duboki<input type="number" min="0" step="30" value="${day.deepMinutes}" data-capacity-day="${day.dayOfWeek}" data-capacity-kind="deepMinutes"></label><label>Normalni<input type="number" min="0" step="30" value="${day.normalMinutes}" data-capacity-day="${day.dayOfWeek}" data-capacity-kind="normalMinutes"></label><label>S prekidima<input type="number" min="0" step="30" value="${day.interruptedMinutes}" data-capacity-day="${day.dayOfWeek}" data-capacity-kind="interruptedMinutes"></label></div>`).join("")}<button class="primary action-right" data-save-capacity>Spremi kapacitet</button></section><section class="panel storage-panel"><h2>Demo</h2><p>Podaci su izmišljeni. Izmjene vrijede samo do osvježavanja stranice.</p><button data-create-backup>Vrati početne podatke</button>
</section></div></main>`;
}

function modalView() {
  if (ui.modal === "add-obligation") {
    const courseOptions = ui.state.courses.filter(course => course.group === "winter" || course.group === "seminar").map(course => `<option value="${course.id}" ${ui.addObligationCourseId === course.id ? "selected" : ""}>${escapeHtml(course.code)} · ${escapeHtml(courseName(course))}</option>`).join("");
    return `<div class="modal-backdrop" data-close-modal><form class="modal" id="add-obligation-form"><div class="modal-head"><div><h2>Nova obaveza</h2><p>Ručni unos ostaje sigurnosna mreža.</p></div><button type="button" data-close-modal aria-label="Zatvori">×</button></div><label>Naziv<input name="title" required maxlength="160"></label><label>Kolegij<select name="courseId"><option value="">Administracija</option>${courseOptions}</select></label><div class="form-row"><label>Rok<input name="dueAt" type="datetime-local"></label><label>Procjena rada u minutama<input name="estimatedMinutes" type="number" min="0" step="15" value="60"></label></div><label>Sljedeća konkretna radnja<input name="nextAction" maxlength="220"></label><div class="form-row"><label>Utjecaj<select name="requirementImpact"><option value="standard">Standardna obaveza</option><option value="component-threshold">Utječe na prag</option><option value="course-gate">Uvjet za prolaz</option></select></label><label>Kontekst<select name="workContext"><option value="deep-work">Duboki rad</option><option value="programming">Programiranje</option><option value="normal-work">Normalan rad</option><option value="interrupted-work">Rad s prekidima</option><option value="administration">Administracija</option></select></label></div><label class="check-label"><input type="checkbox" name="mandatory"> Obvezna predaja ili aktivnost</label><div class="modal-actions"><button type="button" data-close-modal>Odustani</button><button class="primary" type="submit">Spremi obavezu</button></div></form></div>`;
  }
  if (ui.modal === "log-work") {
    const session = ui.state.workSessions.find(item => item.id === ui.workSessionId);
    if (!session) return "";
    const obligation = obligationById(session.obligationId);
    const suggestedRemaining = Math.max(0, Number(obligation?.remainingMinutes ?? obligation?.estimatedMinutes ?? 0) - Number(session.durationMinutes));
    return `<div class="modal-backdrop" data-close-modal><form class="modal" id="log-work-form"><div class="modal-head"><div><h2>Evidentiraj odrađeni rad</h2><p>${escapeHtml(localizedTitle(obligation))} · ${escapeHtml(session.date)} u ${escapeHtml(session.startTime)}</p></div><button type="button" data-close-modal aria-label="Zatvori">×</button></div><div class="work-log-summary"><span>Planirano</span><strong>${Number(session.durationMinutes)} min</strong></div><div class="form-row"><label>Stvarno odrađeno u minutama<input name="actualMinutes" type="number" min="0" max="1440" step="5" value="${Number(session.durationMinutes)}" required></label><label>Procjena preostalog rada<input name="remainingMinutes" type="number" min="0" max="100000" step="5" value="${suggestedRemaining}" required></label></div><p class="modal-help">Blok će biti označen dovršenim ako je odrađeno barem planirano vrijeme; inače ostaje djelomično odrađen.</p><div class="modal-actions"><button type="button" data-close-modal>Odustani</button><button class="primary" type="submit">Spremi stvarni rad</button></div></form></div>`;
  }
  return "";
}

function shell() {
  const content = ui.view === "home" ? homeView() : ui.view === "plan" ? planView() : ui.view === "courses" ? coursesView() : ui.view === "materials" ? materialsView() : ui.view === "inbox" ? inboxView() : settingsView();
  return `<div class="app-shell ${ui.saving ? "is-saving" : ""}">${globalNavigation()}${contextSidebar()}${content}</div>${modalView()}${ui.toast ? `<div class="toast ${ui.toast.tone}">${escapeHtml(ui.toast.message)}</div>` : ""}${ui.saving ? `<div class="saving-indicator">Spremanje…</div>` : ""}`;
}

function render() {
  if (!ui.state) return;
  app.innerHTML = shell();
}

function setView(view) {
  ui.view = view;
  render();
}

function updateAssessmentInput(input) {
  const course = courseById(input.dataset.scoreCourse);
  const group = course?.assessmentGroups.find(item => item.id === input.dataset.scoreGroup);
  if (!group) return;
  const raw = input.value.trim();
  if (input.dataset.scoreItem) {
    const item = group.items.find(candidate => candidate.id === input.dataset.scoreItem);
    if (!item) return;
    if (raw === "") { item.earnedPoints = null; item.scoreStatus = "not-available"; }
    else { item.earnedPoints = clamp(Number(raw), 0, Number(item.maximumPoints) + Number(item.bonusMaximumPoints || 0)); item.scoreStatus = "graded"; }
  } else if (raw === "") { group.earnedPoints = 0; group.scoreStatus = "not-available"; }
  else { group.earnedPoints = clamp(Number(raw), 0, Number(group.maximumPoints)); group.scoreStatus = "graded"; }
}

function addObligation(form) {
  const data = new FormData(form);
  const now = Date.now();
  const dueLocal = data.get("dueAt");
  const estimated = Number(data.get("estimatedMinutes")) || 0;
  ui.state.obligations.push({ id: `manual-${now}`, courseId: data.get("courseId") || null, title: String(data.get("title")), localizedTitle: String(data.get("title")), dueAt: dueLocal ? new Date(String(dueLocal)).toISOString() : null, status: "confirmed", estimatedMinutes: estimated, remainingMinutes: estimated, mandatory: data.get("mandatory") === "on", requirementImpact: data.get("requirementImpact"), workContext: data.get("workContext"), nextAction: String(data.get("nextAction") || ""), localizedNextAction: String(data.get("nextAction") || ""), source: { status: "user-confirmed", label: "Manual entry" } });
  ui.modal = null;
  ui.addObligationCourseId = null;
  persistState("Obaveza je spremljena");
}

function logWork(form) {
  const session = ui.state.workSessions.find(item => item.id === ui.workSessionId);
  if (!session) return;
  const data = new FormData(form);
  const minutes = clamp(Number(data.get("actualMinutes")), 0, 24 * 60);
  session.actualMinutes = minutes;
  session.status = minutes >= Number(session.durationMinutes) ? "completed" : "partial";
  const obligation = obligationById(session.obligationId);
  if (obligation) obligation.remainingMinutes = clamp(Number(data.get("remainingMinutes")), 0, 100_000);
  ui.modal = null;
  ui.workSessionId = null;
  persistState("Stvarno uloženo vrijeme je evidentirano");
}

function handleWorkSession(sessionId) {
  const session = ui.state.workSessions.find(item => item.id === sessionId);
  if (!session) return;
  if (session.status === "proposed") { session.status = "planned"; persistState("Predloženi blok je potvrđen"); return; }
  if (["planned", "partial"].includes(session.status)) {
    ui.workSessionId = sessionId;
    ui.modal = "log-work";
    render();
  }
}

app.addEventListener("click", event => {
  const target = event.target.closest("button, [data-close-modal]");
  if (!target) return;
  if (target.dataset.view) return setView(target.dataset.view);
  if (target.dataset.planView) { ui.planView = target.dataset.planView; return render(); }
  if (target.dataset.obligationFilter) { ui.obligationFilter = target.dataset.obligationFilter; return render(); }
  if (target.dataset.materialCourse) { ui.materialCourseId = target.dataset.materialCourse; return render(); }
  if (target.dataset.courseId) { ui.activeCourseId = target.dataset.courseId; ui.courseTab = "overview"; return render(); }
  if (target.dataset.courseTab) { ui.courseTab = target.dataset.courseTab; return render(); }
  if (target.dataset.expandCourse) { ui.expandedCourseId = ui.expandedCourseId === target.dataset.expandCourse ? null : target.dataset.expandCourse; return render(); }
  if (target.dataset.openCourse) { ui.activeCourseId = target.dataset.openCourse; ui.courseTab = "grading"; ui.view = "courses"; return render(); }
  if (target.hasAttribute("data-open-add-obligation")) { ui.addObligationCourseId = target.dataset.courseDefault || null; ui.modal = "add-obligation"; return render(); }
  if (target.hasAttribute("data-close-modal")) { if (event.target === target || target.tagName === "BUTTON") { ui.modal = null; ui.addObligationCourseId = null; ui.workSessionId = null; render(); } return; }
  if (target.dataset.openObligation) { const item = obligationById(target.dataset.openObligation); if (item?.courseId) { ui.activeCourseId = item.courseId; ui.courseTab = "obligations"; ui.view = "courses"; } else { ui.view = "home"; } return render(); }
  if (target.dataset.weekDirection) { ui.weekOffset += Number(target.dataset.weekDirection); return render(); }
  if (target.hasAttribute("data-week-today")) { ui.weekOffset = 0; return render(); }
  if (target.hasAttribute("data-scroll-board")) return document.querySelector("#weekly-board")?.scrollIntoView({ behavior: "smooth" });
  if (target.dataset.obligationStart) { const item = obligationById(target.dataset.obligationStart); if (item) { item.status = "in-progress"; persistState("Obaveza je označena kao započeta"); } return; }
  if (target.dataset.obligationVerify) {
    const item = obligationById(target.dataset.obligationVerify);
    const question = item?.kind === "learning" ? "Potvrđuješ da si prošao Lecture i odgovorio na retrieval provjere bez gledanja u tekst?" : "Potvrđuješ da je obaveza predana i provjerena na službenom mjestu?";
    if (item && window.confirm(question)) {
      item.status = item.kind === "learning" ? "completed" : "submitted-verified";
      item.completedAt = new Date().toISOString();
      if (item.kind === "learning" && item.materialId) {
        const material = materialById(item.materialId);
        if (material) { material.masteryStatus = "passed"; material.masteredAt = item.completedAt; }
      }
      persistState(item.kind === "learning" ? "Lecture je označen kao provjeren" : "Predaja je potvrđena");
    }
    return;
  }
  if (target.dataset.openPlan) { ui.view = "plan"; ui.planView = "workload"; return render(); }
  if (target.dataset.workSession) return handleWorkSession(target.dataset.workSession);
  if (target.hasAttribute("data-generate-plan")) {
    const proposals = suggestWorkSessions(ui.state, TODAY(), 14);
    if (!proposals.length) { ui.toast = { tone: "success", message: "Nema novog rada za rasporediti u dostupni kapacitet." }; render(); return; }
    ui.state.workSessions.push(...proposals); ui.planView = "week"; persistState(`Dodano prijedloga: ${proposals.length}`); return;
  }
  if (target.hasAttribute("data-save-scores")) { document.querySelectorAll("[data-score-course]").forEach(updateAssessmentInput); persistState("Bodovi su spremljeni"); return; }
  if (target.dataset.suggestionAccept || target.dataset.suggestionReject) { const id = target.dataset.suggestionAccept || target.dataset.suggestionReject; const suggestion = ui.state.inboxSuggestions.find(item => item.id === id); if(target.dataset.suggestionAccept && suggestion?.status==="pending") ui.state.calendarEvents.push({id:"consult",courseId:"algo",title:"Konzultacije",localizedTitle:"Konzultacije",date:localDateKey(addDays(TODAY(),2)),startTime:"14:00",endTime:"15:00",location:"Online",status:"confirmed"}); if (suggestion) suggestion.status = target.dataset.suggestionAccept ? "accepted" : "rejected"; persistState(target.dataset.suggestionAccept ? "Prijedlog je prihvaćen" : "Prijedlog je odbačen"); return; }
  if (target.hasAttribute("data-save-capacity")) {
    document.querySelectorAll("[data-capacity-day]").forEach(input => { const day = ui.state.capacityTemplate.find(item => String(item.dayOfWeek) === input.dataset.capacityDay); if (day) day[input.dataset.capacityKind] = clamp(Number(input.value), 0, 24 * 60); });
    persistState("Dnevni kapacitet je spremljen"); return;
  }
  if (target.hasAttribute("data-create-backup")) {
    location.reload();

  }
});

app.addEventListener("submit", event => {
  event.preventDefault();
  if (event.target.id === "add-obligation-form") return addObligation(event.target);
  if (event.target.id === "log-work-form") return logWork(event.target);
});

async function start() {
  try {
    await loadState();
    const requestedView = new URLSearchParams(location.search).get("view");
    if (["home", "plan", "courses", "materials", "inbox", "settings"].includes(requestedView)) ui.view = requestedView;
    render();

  } catch (error) {
    app.innerHTML = `<main class="startup-error"><div class="fer-mark static">FER<span>OS</span></div><h1>Aplikacijski poslužitelj nije dostupan</h1><p>${escapeHtml(error.message)}</p><code>python server.py --open</code><button onclick="location.reload()">Pokušaj ponovno</button></main>`;
  }
}

start();
