/* ============================================================
   Security Roadmap — app logic.
   Plain JavaScript. Progress lives in localStorage on this device.
   ============================================================ */
(() => {
  "use strict";

  const DATA = window.ROADMAP;
  if (!DATA) return;

  const STORAGE_KEY = "shane-security-roadmap-v1";
  const LOCK_KEY = "shane-security-roadmap-passkey-lock";
  const DAY = 86400000;
  const THEMES = ["system", "light", "dark"];
  const THEME_LABEL = { system: "Auto", light: "Light", dark: "Dark" };
  const THEME_ICON = { system: "◐", light: "☀", dark: "☾" };

  const PHASES = DATA.phases.map((phase) => ({
    ...phase,
    items: phase.items.map((item) => ({ ...item, phaseId: phase.id }))
  }));
  const ITEMS = PHASES.flatMap((phase) => phase.items);
  const ITEM_MAP = new Map(ITEMS.map((item) => [item.id, item]));
  const PHASE_MAP = new Map(PHASES.map((phase) => [phase.id, phase]));
  const TOTAL = ITEMS.length;

  const SESSIONS = [
    { key: "learn1", label: "Learning session 1", hint: "Read or watch. Light notes only." },
    { key: "learn2", label: "Learning session 2", hint: "Second pass, practice, or quiz." },
    { key: "lab", label: "Hands-on lab", hint: "One exercise, start to finish." },
    { key: "writeup", label: "Write-up / portfolio", hint: "Turn the week into proof." },
    { key: "review", label: "Sunday review", hint: "20 minutes. Close the loop." }
  ];

  const REVIEW_FIELDS = [
    { key: "finished", label: "What I finished", placeholder: "Three lines is enough." },
    { key: "blocked", label: "What blocked me", placeholder: "A tool, a concept, a schedule." },
    { key: "next", label: "Plan for next week", placeholder: "Two sessions, one lab, one write-up." }
  ];

  const $ = (selector, root = document) => root.querySelector(selector);

  const els = {
    overallPct: $("#overall-pct"),
    overallCount: $("#overall-count"),
    overallBar: $("#overall-bar"),
    heroNote: $("#hero-note"),
    statPhase: $("#stat-phase"),
    statPhaseSub: $("#stat-phase-sub"),
    statWeek: $("#stat-week"),
    statWeekSub: $("#stat-week-sub"),
    statStreak: $("#stat-streak"),
    statHours: $("#stat-hours"),
    statHoursSub: $("#stat-hours-sub"),
    nextList: $("#next-list"),
    nextEmpty: $("#next-empty"),
    nextCount: $("#next-count"),
    nextMore: $("#next-more"),
    lockUnlock: $("#lock-unlock"),
    lockForget: $("#lock-forget"),
    lockMsg: $("#lock-msg"),
    lockAdd: $("#lock-add"),
    lockAddPhone: $("#lock-add-phone"),
    lockRemove: $("#lock-remove"),
    lockStatus: $("#lock-status"),
    syncPass: $("#sync-pass"),
    syncSave: $("#sync-save"),
    syncLoad: $("#sync-load"),
    syncForget: $("#sync-forget"),
    syncStatus: $("#sync-status"),
    themeBtn: $("#theme-btn"),
    themeIcon: $("#theme-icon"),
    themeLabel: $("#theme-label"),
    weekTitle: $("#week-title"),
    weekDates: $("#week-dates"),
    weekPrev: $("#week-prev"),
    weekNext: $("#week-next"),
    weekToday: $("#week-today"),
    sessionList: $("#session-list"),
    weekItems: $("#week-items"),
    weekEmpty: $("#week-empty"),
    hoursLogged: $("#hours-logged"),
    hoursGoal: $("#hours-goal"),
    hoursBar: $("#hours-bar"),
    hoursNote: $("#hours-note"),
    logForm: $("#log-form"),
    logMinutes: $("#log-minutes"),
    reviewFields: $("#review-fields"),
    search: $("#search"),
    hideDone: $("#hide-done"),
    filterStatus: $("#filter-status"),
    noResults: $("#no-results"),
    expandAll: $("#expand-all"),
    collapseAll: $("#collapse-all"),
    startDate: $("#start-date"),
    goalHours: $("#goal-hours"),
    exportBtn: $("#export-btn"),
    importBtn: $("#import-btn"),
    importFile: $("#import-file"),
    importStatus: $("#import-status"),
    resourceList: $("#resource-list"),
    toast: $("#toast"),
    confetti: $("#confetti"),
    metaTheme: $("#meta-theme"),
    installBtn: $("#install-btn"),
    themeMedia: window.matchMedia("(prefers-color-scheme: dark)"),
    reduceMotion: window.matchMedia("(prefers-reduced-motion: reduce)")
  };

  const ITEM_EL = new Map();
  const PHASE_EL = new Map();
  const sessionInputs = new Map();
  const reviewEls = new Map();
  const notesTimers = new Map();

  let state;
  let viewWeek = 1;
  let lastNextSignature = "";
  const NEXT_STEP = 5;
  let nextLimit = NEXT_STEP;
  let toastTimer = 0;
  let deferredInstall = null;

  /* ---------------- Dates ---------------- */

  const startOfDay = (date) => new Date(date.getFullYear(), date.getMonth(), date.getDate());

  function dayNumber(date) {
    return Math.floor(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / DAY);
  }

  function addDays(date, days) {
    return new Date(date.getFullYear(), date.getMonth(), date.getDate() + days);
  }

  function todayDate() {
    return startOfDay(new Date());
  }

  function toISO(date) {
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, "0");
    const d = String(date.getDate()).padStart(2, "0");
    return `${y}-${m}-${d}`;
  }

  function parseISO(value) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(value || "")) return null;
    const [y, m, d] = value.split("-").map(Number);
    const date = new Date(y, m - 1, d);
    return Number.isNaN(date.getTime()) || date.getMonth() !== m - 1 ? null : date;
  }

  const fmtDate = (date) => date.toLocaleDateString(undefined, { month: "short", day: "numeric" });
  const fmtDateYear = (date) => date.toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" });

  function weekStartDate(n) {
    return addDays(parseISO(state.startDate), (n - 1) * 7);
  }
  function weekEndDate(n) {
    return addDays(weekStartDate(n), 6);
  }

  function weekForDate(date) {
    const start = parseISO(state.startDate);
    return Math.floor((dayNumber(date) - dayNumber(start)) / 7) + 1;
  }

  function currentWeek() {
    return Math.min(Math.max(weekForDate(todayDate()), 1), DATA.totalWeeks);
  }

  function beforeStart() {
    return dayNumber(todayDate()) < dayNumber(parseISO(state.startDate));
  }

  /* ---------------- Formatting ---------------- */

  function formatMinutes(minutes) {
    const value = Math.max(0, Math.round(Number(minutes) || 0));
    if (value < 60) return `${value} min`;
    const hours = Math.floor(value / 60);
    const rest = value % 60;
    return rest ? `${hours} h ${rest} min` : `${hours} h`;
  }

  function weekLabel(weeks) {
    const [a, b] = weeks;
    return a === b ? `Week ${a}` : `Week ${a}–${b}`;
  }

  function shortPhaseName(phase) {
    const match = phase.name.match(/^Phase\s+\d+\s*[—–-]\s*(.*)$/);
    return match ? match[1] : phase.name;
  }

  function phaseNumber(phase) {
    const match = phase.name.match(/^Phase\s+(\d+)/);
    return match ? `Phase ${match[1]}` : phase.name;
  }

  function phaseTotals(phase) {
    const total = phase.items.length;
    const done = phase.items.filter((item) => state.done[item.id]).length;
    return { done, total, pct: total ? Math.round((done / total) * 100) : 0 };
  }

  const phaseComplete = (phase) => phase.items.every((item) => state.done[item.id]);

  function currentPhase() {
    return PHASES.find((phase) => phase.items.some((item) => !state.done[item.id])) || null;
  }

  function itemStatus(item) {
    if (state.done[item.id]) return "done";
    if (dayNumber(todayDate()) > dayNumber(weekEndDate(item.weeks[1]))) return "overdue";
    return "track";
  }

  function weeklyMinutes(week) {
    const start = dayNumber(weekStartDate(week));
    const end = dayNumber(weekEndDate(week));
    let total = 0;
    for (const [iso, minutes] of Object.entries(state.timeLog)) {
      const date = parseISO(iso);
      if (!date) continue;
      const day = dayNumber(date);
      if (day >= start && day <= end) total += Number(minutes) || 0;
    }
    return total;
  }

  function currentStreak() {
    const active = new Set(Object.keys(state.activity).filter((iso) => state.activity[iso]));
    if (!active.size) return 0;
    let cursor = todayDate();
    let iso = toISO(cursor);
    if (!active.has(iso)) {
      cursor = addDays(cursor, -1);
      iso = toISO(cursor);
      if (!active.has(iso)) return 0;
    }
    let days = 0;
    while (active.has(iso)) {
      days += 1;
      cursor = addDays(cursor, -1);
      iso = toISO(cursor);
    }
    return days;
  }

  /* ---------------- State ---------------- */

  const isObject = (value) => Boolean(value) && typeof value === "object" && !Array.isArray(value);

  function defaultState() {
    return {
      version: 1,
      done: {},
      notes: {},
      startDate: toISO(todayDate()),
      hoursPerWeek: 6,
      timeLog: {},
      activity: {},
      openPhases: {},
      hideCompleted: false,
      theme: "system",
      weeks: {}
    };
  }

  const clamp = (value, min, max) => Math.min(Math.max(value, min), max);

  function normalizeState(raw) {
    const base = defaultState();
    if (!isObject(raw)) return base;
    const source = isObject(raw.state) ? raw.state : raw;
    const next = { ...base, ...source };

    next.done = isObject(source.done) ? source.done : {};
    next.notes = isObject(source.notes) ? source.notes : {};
    next.timeLog = isObject(source.timeLog) ? source.timeLog : {};
    next.activity = isObject(source.activity) ? source.activity : {};
    next.openPhases = isObject(source.openPhases) ? source.openPhases : {};
    next.weeks = isObject(source.weeks) ? source.weeks : {};
    next.hideCompleted = Boolean(source.hideCompleted);
    next.theme = THEMES.includes(source.theme) ? source.theme : "system";
    next.hoursPerWeek = clamp(Number(source.hoursPerWeek) || 6, 1, 60);
    next.startDate = parseISO(source.startDate) ? source.startDate : base.startDate;

    const cleanedLog = {};
    for (const [iso, minutes] of Object.entries(next.timeLog)) {
      if (parseISO(iso) && Number(minutes) > 0) cleanedLog[iso] = Math.round(Number(minutes));
    }
    next.timeLog = cleanedLog;

    return next;
  }

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      return raw ? normalizeState(JSON.parse(raw)) : null;
    } catch (error) {
      return null;
    }
  }

  function saveState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (error) {
      toast("This browser blocked local saving. Export soon.");
    }
    scheduleSync();
  }

  function markActivityToday() {
    state.activity[toISO(todayDate())] = true;
  }

  function weekState(week, create = false) {
    const key = String(week);
    if (!isObject(state.weeks[key])) {
      if (!create) return { sessions: {}, review: {}, reviewDone: {} };
      state.weeks[key] = { sessions: {}, review: {}, reviewDone: {} };
    }
    return state.weeks[key];
  }

  /* ---------------- Theme ---------------- */

  function effectiveTheme() {
    if (state.theme === "system") return els.themeMedia.matches ? "dark" : "light";
    return state.theme;
  }

  function applyTheme() {
    const theme = effectiveTheme();
    document.documentElement.dataset.theme = theme;
    els.themeLabel.textContent = THEME_LABEL[state.theme];
    els.themeIcon.textContent = THEME_ICON[state.theme];
    els.themeBtn.title = `Theme: ${THEME_LABEL[state.theme]}`;
    els.themeBtn.setAttribute(
      "aria-label",
      `Theme: ${THEME_LABEL[state.theme]}. Activate to change.`
    );
    els.metaTheme.setAttribute("content", theme === "dark" ? "#0d1210" : "#f5f6f3");
  }

  /* ---------------- Build UI ---------------- */

  function buildPhases() {
    const root = $("#phases");
    const fragment = document.createDocumentFragment();

    PHASES.forEach((phase) => {
      const section = document.createElement("article");
      section.className = "phase";
      section.dataset.phase = phase.id;

      const heading = document.createElement("h3");
      heading.className = "phase-h";

      const toggle = document.createElement("button");
      toggle.type = "button";
      toggle.className = "phase-toggle";
      toggle.id = `phase-toggle-${phase.id}`;
      toggle.dataset.phaseToggle = phase.id;
      toggle.setAttribute("aria-controls", `phase-body-${phase.id}`);
      toggle.setAttribute("aria-expanded", "false");

      const headingWrap = document.createElement("span");
      headingWrap.className = "phase-heading";

      const name = document.createElement("span");
      name.className = "phase-name";
      name.textContent = phase.name;

      const meta = document.createElement("span");
      meta.className = "phase-meta";
      meta.textContent = `${phase.months} · ${phase.items.length} items · ${formatMinutes(
        phase.items.reduce((sum, item) => sum + item.minutes, 0)
      )}`;

      const pct = document.createElement("span");
      pct.className = "phase-pct";
      pct.textContent = "0%";

      const chev = document.createElement("span");
      chev.className = "phase-chev";
      chev.setAttribute("aria-hidden", "true");

      headingWrap.append(name, meta);
      toggle.append(headingWrap, pct, chev);
      heading.append(toggle);

      const progressWrap = document.createElement("div");
      progressWrap.className = "phase-pbar";
      const bar = document.createElement("div");
      bar.className = "bar";
      bar.setAttribute("role", "progressbar");
      bar.setAttribute("aria-label", `${phase.name} progress`);
      bar.setAttribute("aria-valuemin", "0");
      bar.setAttribute("aria-valuemax", "100");
      bar.setAttribute("aria-valuenow", "0");
      const fill = document.createElement("span");
      bar.append(fill);
      progressWrap.append(bar);

      const body = document.createElement("div");
      body.className = "phase-body";
      body.id = `phase-body-${phase.id}`;
      body.setAttribute("role", "region");
      body.setAttribute("aria-labelledby", toggle.id);
      body.hidden = true;

      if (phase.focus) {
        const focus = document.createElement("p");
        focus.className = "phase-focus";
        focus.textContent = phase.focus;
        body.append(focus);
      }

      const list = document.createElement("ul");
      list.className = "items";
      phase.items.forEach((item) => list.append(buildItem(item)));
      body.append(list);

      section.append(heading, progressWrap, body);
      fragment.append(section);

      PHASE_EL.set(phase.id, { section, toggle, body, pct, bar, fill });
    });

    root.append(fragment);
  }

  function buildItem(item) {
    const li = document.createElement("li");
    li.className = "item";
    li.id = `item-${item.id}`;
    li.dataset.id = item.id;

    const row = document.createElement("div");
    row.className = "item-row";

    const check = document.createElement("label");
    check.className = "check";
    const input = document.createElement("input");
    input.type = "checkbox";
    input.className = "check-input";
    input.id = `cb-${item.id}`;
    input.dataset.itemId = item.id;
    const box = document.createElement("span");
    box.className = "check-box";
    box.setAttribute("aria-hidden", "true");
    check.append(input, box);

    const main = document.createElement("div");
    main.className = "item-main";

    const titleRow = document.createElement("div");
    titleRow.className = "item-title-row";

    const label = document.createElement("label");
    label.className = "item-title";
    label.htmlFor = input.id;
    label.textContent = item.title;
    titleRow.append(label);

    if (item.url) {
      const link = document.createElement("a");
      link.className = "item-link";
      link.href = item.url;
      link.target = "_blank";
      link.rel = "noopener noreferrer";
      link.textContent = "Resource ↗";
      link.setAttribute("aria-label", `Open resource for ${item.title} in a new tab`);
      titleRow.append(link);
    }

    const meta = document.createElement("div");
    meta.className = "item-meta";

    const timeChip = document.createElement("span");
    timeChip.className = "chip chip-time";
    timeChip.textContent = item.milestone ? "Milestone" : `~${formatMinutes(item.minutes)}`;

    const weekChip = document.createElement("span");
    weekChip.className = "chip chip-week";
    weekChip.textContent = weekLabel(item.weeks);

    const dueChip = document.createElement("span");
    dueChip.className = "chip chip-due";
    dueChip.textContent = `Due ${fmtDate(weekEndDate(item.weeks[1]))}`;

    const statusChip = document.createElement("span");
    statusChip.className = "chip chip-status";
    statusChip.dataset.state = "track";
    statusChip.textContent = "On track";

    meta.append(timeChip, weekChip, dueChip, statusChip);

    const notes = document.createElement("details");
    notes.className = "notes";
    const summary = document.createElement("summary");
    summary.textContent = "Notes";
    const textarea = document.createElement("textarea");
    textarea.id = `notes-${item.id}`;
    textarea.dataset.notesId = item.id;
    textarea.rows = 2;
    textarea.placeholder = "What clicked, what to revisit…";
    textarea.setAttribute("aria-label", `Notes for ${item.title}`);
    const saved = document.createElement("span");
    saved.className = "notes-saved";
    saved.textContent = "Saved";
    saved.setAttribute("aria-hidden", "true");
    notes.append(summary, textarea, saved);

    main.append(titleRow, meta, notes);
    row.append(check, main);
    li.append(row);

    ITEM_EL.set(item.id, { li, input, statusChip, dueChip, textarea, saved, notes });

    return li;
  }

  function buildWeekly() {
    SESSIONS.forEach((session) => {
      const li = document.createElement("li");
      const label = document.createElement("label");
      label.className = "session";

      const input = document.createElement("input");
      input.type = "checkbox";
      input.className = "check-input session-input";
      input.dataset.sessionKey = session.key;

      const box = document.createElement("span");
      box.className = "check-box";
      box.setAttribute("aria-hidden", "true");

      const body = document.createElement("span");
      body.className = "session-body";
      const name = document.createElement("span");
      name.className = "session-label";
      name.textContent = session.label;
      const hint = document.createElement("span");
      hint.className = "session-hint";
      hint.textContent = session.hint;
      body.append(name, hint);

      label.append(input, box, body);
      li.append(label);
      els.sessionList.append(li);
      sessionInputs.set(session.key, input);
    });

    REVIEW_FIELDS.forEach((field) => {
      const wrap = document.createElement("div");
      wrap.className = "review-field";

      const head = document.createElement("label");
      head.className = "review-head";

      const input = document.createElement("input");
      input.type = "checkbox";
      input.className = "check-input";
      input.dataset.reviewDone = field.key;

      const box = document.createElement("span");
      box.className = "check-box";
      box.setAttribute("aria-hidden", "true");

      const label = document.createElement("span");
      label.className = "review-label";
      label.textContent = field.label;

      head.append(input, box, label);

      const textarea = document.createElement("textarea");
      textarea.className = "review-input";
      textarea.rows = 2;
      textarea.placeholder = field.placeholder;
      textarea.dataset.reviewText = field.key;
      textarea.setAttribute("aria-label", `${field.label} — week review`);

      wrap.append(head, textarea);
      els.reviewFields.append(wrap);
      reviewEls.set(field.key, { input, textarea });
    });
  }

  function buildResources() {
    DATA.resources.forEach((resource) => {
      const li = document.createElement("li");
      const link = document.createElement("a");
      link.className = "resource";
      link.href = resource.url;
      link.target = "_blank";
      link.rel = "noopener noreferrer";

      const text = document.createElement("span");
      const title = document.createElement("span");
      title.className = "resource-title";
      title.textContent = resource.title;
      const desc = document.createElement("span");
      desc.className = "resource-desc";
      desc.textContent = resource.description;
      text.append(title, desc);

      const arrow = document.createElement("span");
      arrow.className = "resource-arrow";
      arrow.textContent = "↗";
      arrow.setAttribute("aria-hidden", "true");

      link.append(text, arrow);
      link.setAttribute("aria-label", `${resource.title} (opens in a new tab)`);
      li.append(link);
      els.resourceList.append(li);
    });
  }

  /* ---------------- Render ---------------- */

  function renderAll() {
    ITEMS.forEach((item) => {
      const refs = ITEM_EL.get(item.id);
      refs.input.checked = Boolean(state.done[item.id]);
      refs.textarea.value = state.notes[item.id] || "";
    });

    els.search.value = "";
    els.hideDone.checked = Boolean(state.hideCompleted);
    els.startDate.value = state.startDate;
    els.goalHours.value = state.hoursPerWeek;

    viewWeek = clamp(viewWeek || currentWeek(), 1, DATA.totalWeeks);
    renderWeek();
    refresh();
  }

  function refresh() {
    updatePhases();
    updateDashboard();
    renderNext();
    updateWeekMeta();
    applyFilter();
    syncWeekItemStates();
  }

  function updatePhases() {
    PHASES.forEach((phase) => {
      const el = PHASE_EL.get(phase.id);
      const { done, total, pct } = phaseTotals(phase);
      const complete = done === total && total > 0;
      const open = Boolean(state.openPhases[phase.id]);

      el.section.classList.toggle("is-complete", complete);
      el.pct.textContent = complete ? "Complete" : `${pct}%`;
      el.fill.style.width = `${pct}%`;
      el.bar.setAttribute("aria-valuenow", String(pct));
      el.body.hidden = !open;
      el.toggle.setAttribute("aria-expanded", String(open));
    });
  }

  function updateDashboard() {
    const done = ITEMS.filter((item) => state.done[item.id]).length;
    const pct = TOTAL ? Math.round((done / TOTAL) * 100) : 0;

    els.overallPct.textContent = String(pct);
    els.overallCount.textContent = `${done} of ${TOTAL} items complete`;
    els.overallBar.querySelector("span").style.width = `${pct}%`;
    els.overallBar.setAttribute("aria-valuenow", String(pct));

    const phase = currentPhase();
    if (phase) {
      els.statPhase.textContent = phaseNumber(phase);
      els.statPhaseSub.textContent = shortPhaseName(phase);
      els.statPhaseSub.title = shortPhaseName(phase);
    } else {
      els.statPhase.textContent = "Complete";
      els.statPhaseSub.textContent = "Every phase is done";
      els.statPhaseSub.title = "Every phase is done";
    }

    const week = currentWeek();
    els.statWeek.textContent = `Week ${week}`;
    if (beforeStart()) {
      const days = Math.max(1, Math.ceil((dayNumber(parseISO(state.startDate)) - dayNumber(todayDate()))));
      els.statWeekSub.textContent = `Starts in ${days} day${days === 1 ? "" : "s"}`;
    } else {
      els.statWeekSub.textContent = `${fmtDate(weekStartDate(week))} – ${fmtDate(weekEndDate(week))}`;
    }

    const streak = currentStreak();
    els.statStreak.textContent = `${streak} day${streak === 1 ? "" : "s"}`;

    const goal = state.hoursPerWeek * 60;
    els.statHours.textContent = formatMinutes(weeklyMinutes(week));
    els.statHoursSub.textContent = `of ${formatMinutes(goal)} goal`;

    const overdue = ITEMS.filter((item) => itemStatus(item) === "overdue").length;

    if (beforeStart()) {
      els.heroNote.textContent = `Week 1 starts ${fmtDateYear(parseISO(state.startDate))}. Set notes and a weekly goal until then.`;
    } else if (!phase) {
      els.heroNote.textContent = "Every phase is complete. Keep publishing and applying.";
    } else {
      const phaseStats = phaseTotals(phase);
      const tail = overdue ? `${overdue} item${overdue === 1 ? "" : "s"} overdue` : "on track";
      els.heroNote.textContent = `${shortPhaseName(phase)} · ${phaseStats.pct}% done · ${tail}`;
    }

    els.nextCount.textContent = `${done}/${TOTAL}`;
  }

  function renderNext() {
    const pending = ITEMS.filter((item) => !state.done[item.id]);
    const next = pending.slice(0, nextLimit);
    const remaining = pending.length - next.length;
    const signature = `${nextLimit}|${next.map((item) => item.id).join("|")}`;
    els.nextEmpty.hidden = next.length !== 0;
    els.nextMore.hidden = remaining <= 0;
    els.nextMore.textContent = `Show ${Math.min(NEXT_STEP, remaining)} more (${remaining} left)`;

    if (signature === lastNextSignature) return;
    lastNextSignature = signature;
    els.nextList.textContent = "";

    next.forEach((item) => {
      const phase = PHASE_MAP.get(item.phaseId);
      const li = document.createElement("li");
      li.className = "next-item";

      const label = document.createElement("label");
      label.className = "check";
      const input = document.createElement("input");
      input.type = "checkbox";
      input.className = "check-input";
      input.dataset.itemId = item.id;
      input.setAttribute("aria-label", `Mark “${item.title}” complete`);
      const box = document.createElement("span");
      box.className = "check-box";
      box.setAttribute("aria-hidden", "true");
      label.append(input, box);

      const main = document.createElement("div");
      main.className = "next-main";
      const link = document.createElement("a");
      link.className = "next-title";
      link.href = `#item-${item.id}`;
      link.dataset.jump = item.id;
      link.textContent = item.title;
      const meta = document.createElement("p");
      meta.className = "next-meta";
      const time = item.milestone ? "Milestone" : formatMinutes(item.minutes);
      meta.textContent = `${shortPhaseName(phase)} · ${weekLabel(item.weeks)} · ${time}`;
      main.append(link, meta);

      li.append(label, main);
      els.nextList.append(li);
    });
  }

  function updateWeekMeta() {
    const week = viewWeek;
    const logged = weeklyMinutes(week);
    const goal = state.hoursPerWeek * 60;
    const pct = goal > 0 ? clamp(Math.round((logged / goal) * 100), 0, 100) : 0;

    els.hoursLogged.textContent = formatMinutes(logged);
    els.hoursGoal.textContent = formatMinutes(goal);
    els.hoursBar.querySelector("span").style.width = `${pct}%`;
    els.hoursBar.setAttribute("aria-valuenow", String(pct));

    if (logged >= goal) {
      els.hoursNote.textContent = "Goal met. Anything more is a bonus.";
    } else {
      els.hoursNote.textContent = `${formatMinutes(goal - logged)} to go this week.`;
    }
  }

  function renderWeek() {
    const week = clamp(viewWeek, 1, DATA.totalWeeks);
    viewWeek = week;
    const start = weekStartDate(week);
    const end = weekEndDate(week);

    els.weekTitle.textContent = `Week ${week}${week === currentWeek() ? " · this week" : ""}`;
    els.weekDates.textContent = `${fmtDate(start)} – ${fmtDateYear(end)}`;
    els.weekPrev.disabled = week <= 1;
    els.weekNext.disabled = week >= DATA.totalWeeks;

    const data = weekState(week);
    sessionInputs.forEach((input, key) => {
      input.checked = Boolean(data.sessions && data.sessions[key]);
    });

    reviewEls.forEach((refs, key) => {
      refs.input.checked = Boolean(data.reviewDone && data.reviewDone[key]);
      refs.textarea.value = (data.review && data.review[key]) || "";
    });

    renderWeekItems();
    updateWeekMeta();
  }

  function activeItems(week) {
    return ITEMS.filter((item) => item.weeks[0] <= week && item.weeks[1] >= week);
  }

  function renderWeekItems() {
    els.weekItems.textContent = "";
    const active = activeItems(viewWeek);
    els.weekEmpty.hidden = active.length !== 0;

    active.forEach((item) => {
      const li = document.createElement("li");
      const button = document.createElement("button");
      button.type = "button";
      button.className = "week-item";
      button.dataset.jump = item.id;

      const dot = document.createElement("span");
      dot.className = "week-dot";
      dot.setAttribute("aria-hidden", "true");

      const title = document.createElement("span");
      title.className = "week-item-title";
      title.textContent = item.title;

      button.append(dot, title);
      li.append(button);
      els.weekItems.append(li);
    });

    syncWeekItemStates();
  }

  function syncWeekItemStates() {
    els.weekItems.querySelectorAll("[data-jump]").forEach((button) => {
      const item = ITEM_MAP.get(button.dataset.jump);
      if (!item) return;
      const status = itemStatus(item);
      const dot = button.querySelector(".week-dot");
      dot.classList.toggle("is-done", status === "done");
      dot.classList.toggle("is-overdue", status === "overdue");
      button.classList.toggle("is-done", status === "done");
      button.title = `${weekLabel(item.weeks)} · ${formatMinutes(item.minutes)} · ${
        status === "done" ? "Done" : status === "overdue" ? "Overdue" : "On track"
      }`;
    });
  }

  function applyFilter() {
    const query = els.search.value.trim().toLowerCase();
    const hideDone = Boolean(state.hideCompleted);
    const filtering = Boolean(query) || hideDone;
    let visible = 0;

    PHASES.forEach((phase) => {
      const phaseEl = PHASE_EL.get(phase.id);
      let phaseVisible = 0;

      phase.items.forEach((item) => {
        const refs = ITEM_EL.get(item.id);
        const done = Boolean(state.done[item.id]);
        const haystack = `${item.title} ${phase.name} ${phase.focus || ""} ${item.url || ""}`.toLowerCase();
        const matches = !query || haystack.includes(query);
        const show = matches && !(hideDone && done);
        refs.li.hidden = !show;
        if (show) {
          phaseVisible += 1;
          visible += 1;
        }

        const status = itemStatus(item);
        refs.statusChip.dataset.state = status;
        refs.statusChip.textContent =
          status === "done" ? "Done" : status === "overdue" ? "Overdue" : "On track";
        refs.dueChip.textContent = `Due ${fmtDate(weekEndDate(item.weeks[1]))}`;
        refs.li.classList.toggle("is-done", done);
      });

      phaseEl.section.hidden = phaseVisible === 0;
    });

    els.filterStatus.textContent = filtering ? `${visible} of ${TOTAL} items shown` : "";
    els.noResults.hidden = !(filtering && visible === 0);
    if (filtering && visible === 0) {
      els.noResults.textContent = query
        ? `No items match “${els.search.value.trim()}”.`
        : "Nothing left to show. Turn off “Hide completed” to see finished items.";
    }
  }

  /* ---------------- Interactions ---------------- */

  function toggleItem(id, checked) {
    const item = ITEM_MAP.get(id);
    if (!item) return;
    const phase = PHASE_MAP.get(item.phaseId);
    const wasComplete = phaseComplete(phase);

    if (checked) state.done[id] = true;
    else delete state.done[id];

    if (checked) markActivityToday();
    saveState();

    if (checked && !wasComplete && phaseComplete(phase)) celebrate(phase);
  }

  function jumpToItem(id) {
    const item = ITEM_MAP.get(id);
    if (!item) return;
    state.openPhases[item.phaseId] = true;
    saveState();
    refresh();

    const target = document.getElementById(`item-${id}`);
    if (!target) return;
    target.scrollIntoView({ behavior: els.reduceMotion.matches ? "auto" : "smooth", block: "center" });
    target.classList.add("flash");
    window.setTimeout(() => target.classList.remove("flash"), 1500);
    const checkbox = target.querySelector(".check-input");
    if (checkbox) checkbox.focus({ preventScroll: true });
  }

  function selectWeek(week) {
    viewWeek = clamp(week, 1, DATA.totalWeeks);
    renderWeek();
  }

  function onWeekFieldSave(week, group, key, value) {
    const data = weekState(week, true);
    if (!isObject(data[group])) data[group] = {};
    data[group][key] = value;
    saveState();
  }

  function toast(message) {
    els.toast.textContent = message;
    els.toast.classList.add("is-visible");
    window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(() => els.toast.classList.remove("is-visible"), 2800);
  }

  function celebrate(phase) {
    toast(`${phase.name} complete.`);
    if (els.reduceMotion.matches) return;

    const canvas = els.confetti;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const width = window.innerWidth;
    const height = window.innerHeight;
    canvas.width = width * dpr;
    canvas.height = height * dpr;
    canvas.style.width = `${width}px`;
    canvas.style.height = `${height}px`;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const colors = ["#12654f", "#6fd6ae", "#b7d9c9", "#d9c3a3", "#8fb8a6"];
    const count = width < 620 ? 28 : 42;
    const particles = Array.from({ length: count }, () => ({
      x: width / 2 + (Math.random() - 0.5) * Math.min(width * 0.62, 520),
      y: height * 0.2 + (Math.random() - 0.5) * 60,
      vx: (Math.random() - 0.5) * 1.6,
      vy: Math.random() * 1.2 + 1.3,
      size: Math.random() * 4 + 4,
      angle: Math.random() * Math.PI,
      spin: (Math.random() - 0.5) * 0.12,
      color: colors[Math.floor(Math.random() * colors.length)]
    }));

    const duration = 1500;
    const started = performance.now();

    const frame = (now) => {
      const elapsed = now - started;
      ctx.clearRect(0, 0, width, height);
      const fade = elapsed > duration - 380 ? Math.max(0, (duration - elapsed) / 380) : 1;
      ctx.globalAlpha = fade;

      particles.forEach((p) => {
        p.x += p.vx;
        p.y += p.vy;
        p.vy += 0.018;
        p.angle += p.spin;
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.angle);
        ctx.fillStyle = p.color;
        ctx.fillRect(-p.size / 2, -p.size / 4, p.size, p.size / 2);
        ctx.restore();
      });

      if (elapsed < duration) {
        window.requestAnimationFrame(frame);
      } else {
        ctx.clearRect(0, 0, width, height);
        ctx.globalAlpha = 1;
      }
    };

    window.requestAnimationFrame(frame);
  }

  function exportProgress() {
    const payload = {
      app: "shane-security-roadmap",
      version: 1,
      exportedAt: new Date().toISOString(),
      state
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `security-roadmap-${toISO(todayDate())}.json`;
    document.body.append(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1500);
    toast("Progress exported.");
  }

  function importProgress(file) {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result));
        const source = isObject(parsed) && isObject(parsed.state) ? parsed.state : parsed;
        if (!isObject(source) || (!isObject(source.done) && !isObject(source.notes) && !source.startDate)) {
          throw new Error("Not a roadmap backup");
        }
        state = normalizeState(parsed);
        saveState();
        applyTheme();
        viewWeek = currentWeek();
        els.search.value = "";
        renderAll();
        els.importStatus.textContent = `Imported ${Object.keys(state.done).length} checked items.`;
        toast("Progress imported.");
      } catch (error) {
        els.importStatus.textContent = "That file does not look like a roadmap backup.";
        toast("Import failed. Check the file.");
      }
    };
    reader.onerror = () => {
      els.importStatus.textContent = "Could not read that file.";
    };
    reader.readAsText(file);
  }

  /* ---------------- Private sync ----------------
     The page encrypts the state here, with a key made from the passphrase.
     The server keeps only the ciphertext, so it cannot read your progress. */

  const SYNC_KEY = "shane-security-roadmap-sync";
  const SYNC_ENDPOINT = "https://shane-security-roadmap-btwcgc-preview.freebuff.site/api/vault";
  const SYNC_SALT = "security-roadmap-vault-v1";
  const SYNC_ITERATIONS = 310000;
  const SYNC_WAIT = 4000;
  const encoder = new TextEncoder();

  let syncMeta = readSyncMeta();
  let syncTimer = 0;
  let syncBusy = false;

  function readSyncMeta() {
    try {
      const raw = localStorage.getItem(SYNC_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      if (!parsed || typeof parsed.id !== "string" || typeof parsed.key !== "string") return null;
      return parsed;
    } catch (error) {
      return null;
    }
  }

  function writeSyncMeta(meta) {
    syncMeta = meta;
    try {
      if (meta) localStorage.setItem(SYNC_KEY, JSON.stringify(meta));
      else localStorage.removeItem(SYNC_KEY);
    } catch (error) {
      /* The sync then works for this visit only. */
    }
  }

  function concatBytes(first, second) {
    const out = new Uint8Array(first.length + second.length);
    out.set(first, 0);
    out.set(second, first.length);
    return out;
  }

  function toHex(bytes) {
    return Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
  }

  async function sha256(bytes) {
    return new Uint8Array(await crypto.subtle.digest("SHA-256", bytes));
  }

  async function deriveVault(passphrase) {
    const base = await crypto.subtle.importKey("raw", encoder.encode(passphrase), "PBKDF2", false, ["deriveBits"]);
    const bits = await crypto.subtle.deriveBits(
      { name: "PBKDF2", salt: encoder.encode(SYNC_SALT), iterations: SYNC_ITERATIONS, hash: "SHA-256" },
      base,
      256
    );
    const root = new Uint8Array(bits);
    const keyBytes = await sha256(concatBytes(root, encoder.encode("key")));
    const id = toHex(await sha256(concatBytes(root, encoder.encode("id"))));
    const verifier = toHex(await sha256(concatBytes(root, encoder.encode("verifier"))));
    return { id, verifier, keyBytes };
  }

  function importSyncKey() {
    return crypto.subtle.importKey("raw", fromBase64Url(syncMeta.key), "AES-GCM", false, ["encrypt", "decrypt"]);
  }

  async function encryptState() {
    const key = await importSyncKey();
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const data = encoder.encode(JSON.stringify(state));
    const cipher = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, data));
    return { iv: toBase64Url(iv), ciphertext: toBase64Url(cipher) };
  }

  async function decryptState(ivText, cipherText) {
    const key = await importSyncKey();
    const plain = await crypto.subtle.decrypt(
      { name: "AES-GCM", iv: fromBase64Url(ivText) },
      key,
      fromBase64Url(cipherText)
    );
    return JSON.parse(new TextDecoder().decode(plain));
  }

  function setSyncStatus(text) {
    if (els.syncStatus) els.syncStatus.textContent = text;
  }

  function syncCapable() {
    return Boolean(window.crypto && crypto.subtle && window.fetch);
  }

  function refreshSyncUI() {
    const on = Boolean(syncMeta);
    if (els.syncForget) els.syncForget.hidden = !on;
    if (els.syncPass) els.syncPass.hidden = on;
    if (els.syncSave) els.syncSave.textContent = on ? "Save to server" : "Turn on sync";
    if (!on) {
      setSyncStatus("Sync is off. Progress stays in this browser only.");
    } else if (syncMeta.updatedAt) {
      const when = new Date(syncMeta.updatedAt);
      setSyncStatus(`Sync is on. Last saved ${when.toLocaleString()}.`);
    } else {
      setSyncStatus("Sync is on. Press Save to server to upload this device's progress.");
    }
  }

  function scheduleSync() {
    if (!syncMeta || syncBusy) return;
    window.clearTimeout(syncTimer);
    syncTimer = window.setTimeout(() => {
      pushSync();
    }, SYNC_WAIT);
  }

  async function pushSync() {
    if (!syncMeta) return;
    if (!syncCapable()) {
      setSyncStatus("This browser cannot encrypt. Open the https address.");
      return;
    }
    syncBusy = true;
    setSyncStatus("Encrypting and saving…");
    try {
      const { iv, ciphertext } = await encryptState();
      const response = await window.fetch(SYNC_ENDPOINT, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: syncMeta.id, verifier: syncMeta.verifier, iv, ciphertext })
      });
      if (!response.ok) throw new Error(String(response.status));
      const data = await response.json();
      syncMeta.updatedAt = data.updatedAt;
      writeSyncMeta(syncMeta);
      setSyncStatus(`Saved ${new Date(data.updatedAt).toLocaleString()}.`);
    } catch (error) {
      setSyncStatus("Could not save. Check your connection, then press Save again.");
      toast("The private copy did not save.");
    } finally {
      syncBusy = false;
    }
  }

  async function pullSync(fromNewPassphrase) {
    if (!syncMeta) return;
    if (!syncCapable()) {
      setSyncStatus("This browser cannot decrypt. Open the https address.");
      return;
    }
    if (syncBusy) return;
    syncBusy = true;
    setSyncStatus("Looking for the saved copy…");
    try {
      const response = await window.fetch(`${SYNC_ENDPOINT}?id=${syncMeta.id}`, {
        headers: { Accept: "application/json" }
      });
      if (response.status === 404) {
        if (fromNewPassphrase) {
          /* A mistyped passphrase makes a new, empty name. Do not keep it. */
          writeSyncMeta(null);
          refreshSyncUI();
          setSyncStatus("No copy for that passphrase. Check the words, then press Load again.");
        } else {
          setSyncStatus("No copy on the server yet. Press Save to server first.");
        }
        return;
      }
      if (!response.ok) throw new Error(String(response.status));
      const data = await response.json();
      const incoming = normalizeState(await decryptState(data.iv, data.ciphertext));
      const localCount = Object.keys(state.done).length;
      const remoteCount = Object.keys(incoming.done).length;
      if (localCount > 0) {
        const ok = window.confirm(
          `Load the saved copy? It has ${remoteCount} checked items. This device has ${localCount}. The copy here is replaced.`
        );
        if (!ok) {
          setSyncStatus("Load cancelled. This device keeps its progress.");
          return;
        }
      }
      state = incoming;
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
      } catch (error) {
        /* Loaded for this visit only. */
      }
      applyTheme();
      viewWeek = currentWeek();
      els.search.value = "";
      renderAll();
      syncMeta.updatedAt = data.updatedAt;
      writeSyncMeta(syncMeta);
      setSyncStatus(`Loaded ${remoteCount} checked items.`);
      toast("Progress loaded from the private copy.");
    } catch (error) {
      if (fromNewPassphrase) {
        writeSyncMeta(null);
        refreshSyncUI();
      }
      setSyncStatus("Could not load. Check the passphrase and the connection.");
      toast("The private copy did not load.");
    } finally {
      syncBusy = false;
    }
  }

  async function startSync(mode) {
    if (!syncCapable()) {
      setSyncStatus("This browser cannot encrypt. Open the https address.");
      return;
    }
    const fromNewPassphrase = !syncMeta;
    if (!syncMeta) {
      const pass = els.syncPass ? els.syncPass.value.trim() : "";
      if (pass.length < 12) {
        setSyncStatus("Type a passphrase of 12 characters or more first.");
        els.syncPass.focus();
        return;
      }
      setSyncStatus("Making the key…");
      const vault = await deriveVault(pass);
      writeSyncMeta({ id: vault.id, verifier: vault.verifier, key: toBase64Url(vault.keyBytes) });
      els.syncPass.value = "";
      if (els.syncPass) els.syncPass.hidden = true;
      if (els.syncForget) els.syncForget.hidden = false;
      if (els.syncSave) els.syncSave.textContent = "Save to server";
    }
    if (mode === "pull") await pullSync(fromNewPassphrase);
    else await pushSync();
  }

  function forgetSync() {
    const ok = window.confirm("Stop syncing on this device? The encrypted copy stays on the server. Your progress stays here.");
    if (!ok) return;
    writeSyncMeta(null);
    refreshSyncUI();
    toast("Sync is off on this device.");
  }

  /* ---------------- Passkey lock ---------------- */

  let lockConfig = null;

  function supportsPasskeys() {
    return Boolean(window.PublicKeyCredential) && Boolean(navigator.credentials) && window.isSecureContext;
  }

  function toBase64Url(buffer) {
    const bytes = new Uint8Array(buffer);
    let text = "";
    bytes.forEach((byte) => {
      text += String.fromCharCode(byte);
    });
    return btoa(text).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  }

  function fromBase64Url(text) {
    const base = text.replace(/-/g, "+").replace(/_/g, "/");
    const padded = base + "=".repeat((4 - (base.length % 4)) % 4);
    const raw = atob(padded);
    return Uint8Array.from(raw, (char) => char.charCodeAt(0));
  }

  function randomBytes(length) {
    const bytes = new Uint8Array(length);
    crypto.getRandomValues(bytes);
    return bytes;
  }

  function readLock() {
    try {
      const raw = localStorage.getItem(LOCK_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      return parsed && typeof parsed.id === "string" && parsed.id ? parsed : null;
    } catch (error) {
      return null;
    }
  }

  function writeLock(config) {
    try {
      localStorage.setItem(LOCK_KEY, JSON.stringify(config));
    } catch (error) {
      /* Storage can be full or blocked. The lock then works for this visit only. */
    }
  }

  function clearStoredLock() {
    try {
      localStorage.removeItem(LOCK_KEY);
    } catch (error) {
      /* Nothing to remove. */
    }
  }

  function setLocked(locked) {
    document.documentElement.classList.toggle("is-locked", locked);
    if (!locked && els.lockMsg) {
      els.lockMsg.textContent = "";
      els.lockMsg.classList.remove("is-error");
    }
  }

  function lockMessage(text, isError) {
    if (!els.lockMsg) return;
    els.lockMsg.textContent = text;
    els.lockMsg.classList.toggle("is-error", Boolean(isError));
  }

  function authErrorMessage(error, action) {
    const name = error && error.name ? error.name : "";
    if (name === "NotAllowedError") {
      return action === "unlock"
        ? "Not unlocked. Try again and approve the prompt."
        : "The passkey prompt was cancelled or timed out. Try again.";
    }
    if (name === "InvalidStateError") return "This device already has a passkey for this page.";
    if (name === "SecurityError") return "Passkeys need the https address. Open the page on its https link.";
    if (name === "NotSupportedError") return "This device has no passkey support.";
    if (name === "AbortError") return "Cancelled.";
    if (action === "add-phone") return "Could not add a phone passkey. Keep this page open, connect both devices to the internet, and try again.";
    return action === "unlock" ? "Could not unlock with that passkey." : "Could not add a passkey on this device.";
  }

  function refreshLockSettings() {
    const hasLock = Boolean(lockConfig);
    if (els.lockAdd) els.lockAdd.hidden = hasLock;
    if (els.lockRemove) els.lockRemove.hidden = !hasLock;
    if (els.lockStatus) {
      if (!hasLock) {
        els.lockStatus.textContent = "Lock is off. This page opens without a check.";
      } else if (lockConfig.phone && supportsPasskeys()) {
        els.lockStatus.textContent = "Lock is on with a phone passkey. Unlock shows a QR code to scan with that phone.";
      } else if (supportsPasskeys()) {
        els.lockStatus.textContent = "Lock is on for this browser. This page asks for your passkey when it opens.";
      } else {
        els.lockStatus.textContent = "Lock is on, but this browser cannot use passkeys. Remove it to open the page.";
      }
    }
  }

  async function unlockWithPasskey() {
    if (!lockConfig) {
      setLocked(false);
      return;
    }
    if (!supportsPasskeys()) {
      lockMessage("This browser cannot use passkeys. Open on https, or remove the lock on this device.", true);
      return;
    }

    els.lockUnlock.disabled = true;
    lockMessage("Waiting for your passkey…");
    try {
      const request = {
        challenge: randomBytes(32),
        rpId: location.hostname,
        allowCredentials: [{ type: "public-key", id: fromBase64Url(lockConfig.id) }],
        userVerification: "required",
        timeout: 90000
      };
      if (lockConfig.phone) {
        /* Steer the browser to the cross-device QR flow for a passkey kept on a phone. */
        request.hints = ["hybrid"];
        request.allowCredentials[0].transports = ["hybrid"];
      }
      const assertion = await navigator.credentials.get({ publicKey: request });
      if (!assertion) throw new Error("No passkey returned.");
      setLocked(false);
    } catch (error) {
      lockMessage(authErrorMessage(error, "unlock"), true);
    } finally {
      els.lockUnlock.disabled = false;
    }
  }

  async function addPasskey(mode) {
    const withPhone = mode === "phone";
    if (!supportsPasskeys()) {
      els.lockStatus.textContent = "This browser cannot use passkeys. Use https and a device with a screen lock.";
      return;
    }

    const buttons = [els.lockAdd, els.lockAddPhone].filter(Boolean);
    buttons.forEach((button) => {
      button.disabled = true;
    });
    if (withPhone) {
      els.lockStatus.textContent = "Look for the QR code, then scan it with your phone camera.";
    }
    try {
      const publicKey = {
        challenge: randomBytes(32),
        rp: { name: "Security Roadmap", id: location.hostname },
        user: {
          id: randomBytes(16),
          name: "shane-roadmap",
          displayName: "Shane"
        },
        pubKeyCredParams: [
          { type: "public-key", alg: -7 },
          { type: "public-key", alg: -257 }
        ],
        authenticatorSelection: withPhone
          ? { authenticatorAttachment: "cross-platform", residentKey: "required", userVerification: "required" }
          : { authenticatorAttachment: "platform", residentKey: "preferred", userVerification: "required" },
        timeout: 120000,
        attestation: "none"
      };
      if (withPhone) {
        /* A "hybrid" hint asks the browser for the cross-device QR code. */
        publicKey.hints = ["hybrid"];
      }
      const credential = await navigator.credentials.create({ publicKey });
      if (!credential) throw new Error("No passkey created.");
      writeLock({ id: toBase64Url(credential.rawId), createdAt: new Date().toISOString(), phone: withPhone });
      lockConfig = readLock();
      refreshLockSettings();
      toast(withPhone ? "Phone passkey saved. Unlock shows a QR code to scan." : "Passkey saved. This device asks for it when the page opens.");
    } catch (error) {
      els.lockStatus.textContent = authErrorMessage(error, withPhone ? "add-phone" : "add");
    } finally {
      buttons.forEach((button) => {
        button.disabled = false;
      });
    }
  }

  function removePasskey() {
    const ok = window.confirm("Remove the passkey lock on this device? The page will open without a check.");
    if (!ok) return;
    clearStoredLock();
    lockConfig = null;
    setLocked(false);
    refreshLockSettings();
    toast("Passkey lock removed for this device.");
  }

  /* ---------------- Events ---------------- */

  function bindEvents() {
    els.themeBtn.addEventListener("click", () => {
      const index = THEMES.indexOf(state.theme);
      state.theme = THEMES[(index + 1) % THEMES.length];
      saveState();
      applyTheme();
    });

    els.themeMedia.addEventListener("change", () => {
      if (state.theme === "system") applyTheme();
    });

    els.nextMore.addEventListener("click", () => {
      nextLimit += NEXT_STEP;
      renderNext();
    });

    if (els.lockUnlock) els.lockUnlock.addEventListener("click", unlockWithPasskey);
    if (els.lockForget) els.lockForget.addEventListener("click", removePasskey);
    if (els.lockAdd) els.lockAdd.addEventListener("click", () => addPasskey("device"));
    if (els.lockAddPhone) els.lockAddPhone.addEventListener("click", () => addPasskey("phone"));
    if (els.syncSave) els.syncSave.addEventListener("click", () => startSync("push"));
    if (els.syncLoad) els.syncLoad.addEventListener("click", () => startSync("pull"));
    if (els.syncForget) els.syncForget.addEventListener("click", forgetSync);
    if (els.lockRemove) els.lockRemove.addEventListener("click", removePasskey);

    $("#phases").addEventListener("click", (event) => {
      const toggle = event.target.closest("[data-phase-toggle]");
      if (!toggle) return;
      const id = toggle.dataset.phaseToggle;
      const body = document.getElementById(`phase-body-${id}`);
      state.openPhases[id] = Boolean(body && body.hidden);
      saveState();
      refresh();
    });

    document.addEventListener("change", (event) => {
      const target = event.target;
      if (target.matches(".check-input[data-item-id]")) {
        const fromNext = Boolean(target.closest("#next-list"));
        toggleItem(target.dataset.itemId, target.checked);
        refresh();
        if (fromNext) {
          const first = els.nextList.querySelector(".check-input");
          if (first) first.focus({ preventScroll: true });
        }
      }
    });

    els.sessionList.addEventListener("change", (event) => {
      const key = event.target.dataset.sessionKey;
      if (!key) return;
      onWeekFieldSave(viewWeek, "sessions", key, event.target.checked);
    });

    els.reviewFields.addEventListener("change", (event) => {
      const key = event.target.dataset.reviewDone;
      if (!key) return;
      onWeekFieldSave(viewWeek, "reviewDone", key, event.target.checked);
    });

    els.reviewFields.addEventListener("input", (event) => {
      const key = event.target.dataset.reviewText;
      if (!key) return;
      const data = weekState(viewWeek, true);
      if (!isObject(data.review)) data.review = {};
      data.review[key] = event.target.value;
      saveState();
    });

    document.addEventListener("input", (event) => {
      const id = event.target.dataset.notesId;
      if (!id) return;
      window.clearTimeout(notesTimers.get(id));
      notesTimers.set(
        id,
        window.setTimeout(() => {
          const value = event.target.value;
          if (value.trim()) state.notes[id] = value;
          else delete state.notes[id];
          saveState();
          const refs = ITEM_EL.get(id);
          if (refs) {
            refs.saved.classList.add("is-visible");
            window.setTimeout(() => refs.saved.classList.remove("is-visible"), 1600);
          }
        }, 350)
      );
    });

    els.search.addEventListener("input", () => {
      const query = els.search.value.trim().toLowerCase();
      if (query) {
        PHASES.forEach((phase) => {
          const haystack = `${phase.name} ${phase.focus || ""} ${phase.items
            .map((item) => `${item.title} ${item.url || ""}`)
            .join(" ")}`.toLowerCase();
          if (haystack.includes(query)) state.openPhases[phase.id] = true;
        });
        saveState();
      }
      refresh();
    });

    els.hideDone.addEventListener("change", () => {
      state.hideCompleted = els.hideDone.checked;
      saveState();
      refresh();
    });

    els.expandAll.addEventListener("click", () => {
      PHASES.forEach((phase) => {
        state.openPhases[phase.id] = true;
      });
      saveState();
      refresh();
    });

    els.collapseAll.addEventListener("click", () => {
      PHASES.forEach((phase) => {
        state.openPhases[phase.id] = false;
      });
      saveState();
      refresh();
    });

    els.nextList.addEventListener("click", (event) => {
      const link = event.target.closest("[data-jump]");
      if (!link) return;
      event.preventDefault();
      jumpToItem(link.dataset.jump);
    });

    els.weekItems.addEventListener("click", (event) => {
      const button = event.target.closest("[data-jump]");
      if (!button) return;
      jumpToItem(button.dataset.jump);
    });

    els.weekPrev.addEventListener("click", () => selectWeek(viewWeek - 1));
    els.weekNext.addEventListener("click", () => selectWeek(viewWeek + 1));
    els.weekToday.addEventListener("click", () => selectWeek(currentWeek()));

    els.logForm.addEventListener("submit", (event) => {
      event.preventDefault();
      const minutes = clamp(Math.round(Number(els.logMinutes.value) || 0), 1, 600);
      const today = todayDate();
      const start = weekStartDate(viewWeek);
      const end = weekEndDate(viewWeek);
      let logDate = today;
      if (dayNumber(today) < dayNumber(start)) logDate = start;
      else if (dayNumber(today) > dayNumber(end)) logDate = end;

      const iso = toISO(logDate);
      state.timeLog[iso] = (Number(state.timeLog[iso]) || 0) + minutes;
      saveState();
      els.logMinutes.value = "30";
      updateWeekMeta();
      updateDashboard();
      toast(`Logged ${formatMinutes(minutes)} for week ${viewWeek}.`);
    });

    els.startDate.addEventListener("change", () => {
      const value = els.startDate.value;
      if (!parseISO(value)) {
        els.startDate.value = state.startDate;
        toast("Pick a valid start date.");
        return;
      }
      state.startDate = value;
      saveState();
      renderWeek();
      refresh();
    });

    els.goalHours.addEventListener("change", () => {
      const value = clamp(Math.round(Number(els.goalHours.value) || state.hoursPerWeek), 1, 60);
      state.hoursPerWeek = value;
      els.goalHours.value = String(value);
      saveState();
      updateWeekMeta();
      updateDashboard();
    });

    els.exportBtn.addEventListener("click", exportProgress);

    els.importBtn.addEventListener("click", () => els.importFile.click());
    els.importFile.addEventListener("change", () => {
      const file = els.importFile.files && els.importFile.files[0];
      importProgress(file);
      els.importFile.value = "";
    });

    window.addEventListener("beforeinstallprompt", (event) => {
      event.preventDefault();
      deferredInstall = event;
      if (els.installBtn) els.installBtn.hidden = false;
    });

    if (els.installBtn) {
      els.installBtn.addEventListener("click", async () => {
        if (!deferredInstall) return;
        deferredInstall.prompt();
        await deferredInstall.userChoice;
        deferredInstall = null;
        els.installBtn.hidden = true;
      });
    }

    window.addEventListener("appinstalled", () => {
      if (els.installBtn) els.installBtn.hidden = true;
      toast("Installed. It will work offline.");
    });
  }

  /* ---------------- Boot ---------------- */

  function init() {
    const stored = loadState();
    state = stored || defaultState();

    if (!stored) {
      const phase = currentPhase();
      if (phase) state.openPhases[phase.id] = true;
    }

    viewWeek = currentWeek();

    buildPhases();
    buildWeekly();
    buildResources();
    bindEvents();

    applyTheme();
    renderAll();

    lockConfig = readLock();
    refreshLockSettings();
    if (lockConfig) {
      setLocked(true);
      els.lockUnlock.focus({ preventScroll: true });
    }

    refreshSyncUI();
    if (!stored && syncMeta) pullSync();

    if ("serviceWorker" in navigator) {
      window.addEventListener("load", () => {
        navigator.serviceWorker.register("sw.js").catch(() => {});
      });
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
