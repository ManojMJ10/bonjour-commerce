"use strict";

const course = window.COURSE;
const $ = (selector, root = document) => root.querySelector(selector);
const view = $("#view");
const settings = $("#settings");
const itemDialog = $("#item-dialog");
const normalize = text => text.normalize("NFD").replace(/\p{Diacritic}/gu, "").replace(/[’‘]/g, "'").toLowerCase().trim();
const escape = text => String(text).replace(/[&<>"']/g, char => ({
  "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
})[char]);
const key = "bonjour-commerce-v1";
const initial = { last: 1, complete: [], deck: {}, voice: "", speed: "1" };
let saved = initial;
try { saved = { ...initial, ...JSON.parse(localStorage.getItem(key) || "{}") }; } catch {}
let toastTimer;
function notify(message) {
  $("#toast").textContent = message;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { $("#toast").textContent = ""; }, 4200);
}
function persist() {
  try { localStorage.setItem(key, JSON.stringify(saved)); }
  catch { notify("This browser could not save your progress after closing the page."); }
}
const groups = [
  ["Week 1 · The first visit", 1, 7],
  ["Week 2 · The demonstration", 8, 14],
  ["Week 3 · The offer", 15, 21],
  ["Week 4 · Closing and follow-up", 22, 30]
];
const sections = { day: "Lesson", vocabulary: "Vocabulary", sentences: "Sentences", phrases: "Phrases", situations: "Situations", flashcards: "Flashcards" };
const types = { vocabulary: "V", sentences: "S", phrases: "P" };
const items = new Map(course.flatMap((day, index) => day.items.map(item => [item.id, { ...item, day: index + 1 }])));
const itemGroups = Object.fromEntries(Object.entries(types).map(([name, type]) =>
  [name, [...items.values()].filter(item => item.type === type)]));
const speakerIcon = '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M3 9h4l5-4v14l-5-4H3zM16 9a4 4 0 0 1 0 6m2.8-8.8a8 8 0 0 1 0 11.6"/></svg>';
const cardIcon = '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="5" width="18" height="14" rx="3"/><path d="M8 12h8m-4-4v8"/></svg>';
const checkIcon = '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m5 12 4 4L19 6"/></svg>';
const deckKey = text => "fr:" + normalize(text);
const isSaved = item => Boolean(saved.deck[deckKey(item.fr)]);
const lookup = new Map([...items.values()].reverse().map(item => [normalize(item.fr), item]));
const splitFrench = text => (text.match(/[^.!?…]+(?:[.!?…]+|$)/gu) || [text]).map(segment => segment.trim()).filter(Boolean);
const hostedAudio = new Audio();
const clips = window.COURSE_AUDIO || {};
let speechSession = 0;
let highlighted;
let route;
let playing;
let currentItem;
let flashMode = "due";
let flashIndex = 0;
let flashRevealed = false;

function readRoute() {
  const [name, rawDay] = location.hash.slice(1).split("/");
  const section = Object.hasOwn(sections, name) ? name : "day";
  const day = Number(rawDay ?? saved.last);
  return { section, day: Number.isInteger(day) && day >= 1 && day <= 30 ? day : 1 };
}
function go(section, day = route.day) { location.hash = section + "/" + day; }

function showProgress() {
  $("#progress").value = saved.complete.length;
  $("#progress-count").textContent = saved.complete.length + " of 30";
  for (const link of $("#chapters").querySelectorAll(".day-link")) {
    const complete = saved.complete.includes(Number(link.dataset.day));
    link.lastElementChild.textContent = complete ? "✓" : "";
    link.setAttribute("aria-label", link.dataset.label + (complete ? ", completed" : ""));
  }
  const done = $("#complete");
  if (done) {
    const completed = saved.complete.includes(route.day);
    done.textContent = completed ? "✓ Completed" : "Mark complete";
    done.setAttribute("aria-pressed", String(completed));
    done.classList.toggle("primary", !completed);
  }
}
function navigation() {
  const chapters = $("#chapters");
  if (!chapters.children.length) {
    chapters.innerHTML = groups.map(([label, first, last]) => `
      <details data-first="${first}" data-last="${last}"><summary>${label}</summary>
        ${course.slice(first - 1, last).map((day, i) => {
          const number = first + i;
          return `<a class="day-link" data-day="${number}" data-label="${escape("Day " + number + ", " + day.title)}" href="#day/${number}">
            <span>${String(number).padStart(2, "0")}</span><span>${escape(day.title)}</span><span aria-hidden="true"></span>
          </a>`;
        }).join("")}
      </details>`).join("");
  }
  for (const group of chapters.children) {
    if (route.day >= Number(group.dataset.first) && route.day <= Number(group.dataset.last)) group.open = true;
  }
  for (const link of chapters.querySelectorAll(".day-link")) {
    if (route.day === Number(link.dataset.day)) link.setAttribute("aria-current", "page");
    else link.removeAttribute("aria-current");
  }
  $("#tabs").innerHTML = Object.entries(sections).map(([name, title]) =>
    `<a href="#${name}/${route.day}" ${name === route.section ? 'aria-current="page"' : ""}>${title}</a>`
  ).join("");
  showProgress();
}

function audioButton(text) {
  return `<button class="icon audio" type="button" data-audio="${escape(text)}" aria-label="Play French pronunciation" title="Play French pronunciation">${speakerIcon}</button>`;
}

function entry(item, { hideTranslation = false, dayLabel = false } = {}) {
  const segments = splitFrench(item.fr);
  return `<div class="entry">
    <div class="entry-copy">
      ${item.role ? `<div class="role">${item.role}</div>` : ""}
      ${segments.map(segment => `<div class="french-line"><span class="fr" tabindex="0" role="button" aria-label="${escape(segment)}" lang="fr" data-item="${escape(item.id)}">${escape(segment)}</span>${audioButton(segment)}</div>`).join("")}
      <p class="translation"${hideTranslation ? " hidden" : ""}>${escape(item.en)}</p>
      ${dayLabel ? `<a class="meta" href="#day/${item.day}">Day ${item.day}</a>` : ""}
    </div>
    <button class="icon entry-options${isSaved(item) ? " saved" : ""}" type="button" data-options="${escape(item.id)}" title="Flashcard options" aria-label="Flashcard options for ${escape(item.fr)}">${isSaved(item) ? checkIcon : cardIcon}</button>
  </div>`;
}
const panel = (title, rows, info = "") => `<section class="panel"><div class="section-head"><h2>${title}</h2>${info ? `<p>${info}</p>` : ""}</div>${rows.map(item => entry(item)).join("")}</section>`;

function lesson() {
  const day = course[route.day - 1];
  const week = groups.findIndex(([, first, last]) => route.day >= first && route.day <= last) + 1;
  view.innerHTML = `
    <section class="hero">
      <p class="eyebrow">Week ${week} · Day ${route.day} of 30</p>
      <h1>${escape(day.title)}</h1>
      <p>${escape(day.goal)}</p>
    </section>
    <div class="study-grid">
      <div>
        ${panel("Vocabulary", day.items.filter(item => item.type === "V"))}
        ${panel("Useful phrases", day.items.filter(item => item.type === "P"))}
        ${panel("Practice sentences", day.items.filter(item => item.type === "S"))}
        <section class="panel">
          <div class="section-head"><h2>Listen and recall</h2><p>Play the French line and choose its meaning.</p></div>
          <div id="quiz"></div>
        </section>
      </div>
      <div class="coach-column">
        <section class="coach"><p class="eyebrow">15 minutes</p><h2>Today’s practice</h2>
          <p>Listen and repeat for five minutes. Spend five minutes recalling the lines, then five minutes speaking through the situation.</p>
        </section>
        <section class="coach"><p class="eyebrow">Teacher’s notes</p><h2>Speak it aloud</h2>
          <p>${escape(day.coach)}</p><a class="button" href="#situations/${route.day}">Practice this situation</a>
        </section>
      </div>
    </div>
    <div class="lesson-controls">
      <div class="action-row">
        ${route.day > 1 ? `<a class="button" href="#day/${route.day - 1}">Previous lesson</a>` : ""}
        ${route.day < 30 ? `<a class="button" href="#day/${route.day + 1}">Next lesson</a>` : ""}
      </div>
      <button class="button" id="complete" type="button"></button>
    </div>`;
  quiz(0);
  showProgress();
}

function quiz(index) {
  const challenge = course[route.day - 1].items.filter(item => item.type !== "R");
  const box = $("#quiz");
  if (index >= challenge.length) {
    box.innerHTML = `<p class="hint">You’ve practiced all ${challenge.length} items.</p><button class="button" type="button" data-quiz="0">Practice again</button>`;
    return;
  }
  const target = challenge[index];
  const related = challenge.filter(item => item.type === target.type && item.id !== target.id && item.en !== target.en);
  const review = [...items.values()].filter(item => item.type === target.type && item.day === Math.max(1, route.day - 1) && item.en !== target.en);
  const alternatives = [...new Set([...related, ...review].map(item => item.en))].slice(0, 3);
  const position = (route.day + index) % (alternatives.length + 1);
  alternatives.splice(position, 0, target.en);
  box.innerHTML = `
    <p class="meta">Question ${index + 1} of ${challenge.length}</p>
    <div class="french-line"><details><summary>Read the French</summary><span class="fr" tabindex="0" role="button" lang="fr" data-item="${target.id}">${escape(target.fr)}</span></details>${audioButton(target.fr)}</div>
    ${alternatives.map((option, i) => `<button class="button choice" type="button" data-choice="${i === position}">${escape(option)}</button>`).join("")}
    <p class="quiz-result" aria-live="polite"></p>
    <button class="button" type="button" hidden data-quiz="${index + 1}">Next question</button>`;
}

function daySelect(id, all = false) {
  return `<select id="${id}" aria-label="Filter by lesson">${all ? '<option value="">All lessons</option>' : ""}
    ${course.map((day, i) => `<option value="${i + 1}" ${!all && i + 1 === route.day ? "selected" : ""}>Day ${i + 1} · ${escape(day.title)}</option>`).join("")}
  </select>`;
}

function library(section) {
  const descriptions = {
    vocabulary: "Find the words you need at the counter, in the demo or when it’s time to talk price.",
    phrases: "Short expressions to greet someone, answer naturally and leave politely.",
    sentences: "Ready-to-use lines for questions, demonstrations, objections and the sale."
  };
  view.innerHTML = `
    <header class="page-head"><h1>${sections[section]}</h1><p>${descriptions[section]}</p></header>
    <div class="filterbar">
      <input type="search" id="search" aria-label="Search French or English" placeholder="Search French or English">
      ${daySelect("library-day", true)}
    </div>
    <section class="panel" aria-label="Study items">
      <p class="results-count" id="results-count" aria-live="polite"></p>
      <div id="results"></div>
    </section>`;
  filterLibrary();
}

function filterLibrary() {
  const query = normalize($("#search").value);
  const day = Number($("#library-day").value);
  const matches = itemGroups[route.section].filter(item => (!day || item.day === day)
    && normalize(item.fr + " " + item.en).includes(query));
  $("#results-count").textContent = matches.length + (matches.length === 1 ? " item" : " items");
  $("#results").innerHTML = matches.map(item => entry(item, { dayLabel: true })).join("")
    || '<p class="empty">No results. Try a different word or lesson.</p>';
}

function situation() {
  const day = course[route.day - 1];
  view.innerHTML = `
    <header class="page-head"><h1>Situations</h1><p>Take the seller’s role and practice responding out loud.</p></header>
    <div class="filterbar">${daySelect("situation-day")}</div>
    <div class="study-grid">
      <div>
        <section class="panel">
          <div class="section-head"><p class="eyebrow">Day ${route.day}</p><h2>${escape(day.title)}</h2><p>${escape(day.goal)}</p></div>
          <div class="action-row scenario-controls">
            <button type="button" class="button primary" id="role-practice" aria-pressed="true">Role-play</button>
            <button type="button" class="button" id="role-model" aria-pressed="false">Full dialogue</button>
            <button type="button" class="button" id="role-translate" aria-pressed="true">Hide English</button>
          </div>
          <div id="scene"></div>
        </section>
        <div class="lesson-controls"><a class="button" href="#day/${route.day}">Return to lesson</a></div>
      </div>
      <div class="coach-column"><section class="coach"><p class="eyebrow">Speaking practice</p><h2>At the counter</h2><p>${escape(day.coach)}</p></section></div>
    </div>`;
  scenario(false);
}
function scenario(model) {
  const lines = course[route.day - 1].items.filter(item => item.type === "R");
  const practice = $("#role-practice");
  const full = $("#role-model");
  practice.classList.toggle("primary", !model);
  full.classList.toggle("primary", model);
  practice.setAttribute("aria-pressed", String(!model));
  full.setAttribute("aria-pressed", String(model));
  const hideTranslation = $("#role-translate").getAttribute("aria-pressed") === "false";
  $("#scene").innerHTML = lines.map(item => model || item.role === "Shopkeeper"
    ? entry(item, { hideTranslation })
    : `<div class="prompt"><p>Take your turn. Say your reply aloud.</p>
        <button class="button" type="button" data-reveal="${item.id}">Reveal model reply</button>
        <div id="reply-${item.id}" hidden>${entry(item, { hideTranslation })}</div>
       </div>`).join("");
}

function deck() {
  const all = Object.values(saved.deck).sort((a, b) => a.due - b.due || a.fr.localeCompare(b.fr, "fr"));
  return flashMode === "all" ? all : all.filter(card => card.due <= Date.now());
}
function flashcards() {
  const all = Object.values(saved.deck);
  const due = all.filter(card => card.due <= Date.now()).length;
  const cards = deck();
  flashIndex = cards.length ? ((flashIndex % cards.length) + cards.length) % cards.length : 0;
  const card = cards[flashIndex];
  const item = card ? (lookup.get(normalize(card.fr)) || { id: "custom", ...card }) : null;
  view.innerHTML = `
    <header class="page-head"><h1>Flashcards</h1><p>Recall the meaning before flipping the card. Your deck and progress stay in this browser.</p></header>
    <div class="action-row">
      <button class="button ${flashMode === "due" ? "primary" : ""}" type="button" data-mode="due" aria-pressed="${flashMode === "due"}">Due today (${due})</button>
      <button class="button ${flashMode === "all" ? "primary" : ""}" type="button" data-mode="all" aria-pressed="${flashMode === "all"}">All cards (${all.length})</button>
      <button class="button" id="seed" type="button">Add Day ${route.day} vocabulary</button>
    </div>
    ${card ? `<section class="flash-card">
      <p class="meta">Card ${flashIndex + 1} of ${cards.length}</p>
      ${entry(item, { hideTranslation: !flashRevealed })}
      ${!flashRevealed
        ? '<button class="button primary" id="flip" type="button">Show meaning</button>'
        : '<div class="action-row"><button class="button" type="button" data-grade="again">Practice again soon</button><button class="button primary" type="button" data-grade="good">I knew it</button></div>'}
      </section>
      <div class="action-row" aria-label="Flashcard navigation">
        <button class="button" type="button" data-card-step="-1" ${cards.length < 2 ? "disabled" : ""}>Previous card</button>
        <button class="button" type="button" data-card-step="1" ${cards.length < 2 ? "disabled" : ""}>Next card</button>
      </div>`
    : `<section class="flash-card"><h2>${all.length ? "You’re caught up" : "Build your deck"}</h2><p class="hint">
      ${all.length ? "Switch to All cards to keep practicing." : "Select French text in a lesson or study tab to add it. You can also add the current lesson’s vocabulary in one click."}</p></section>`}`;
}

function storeCard(item) {
  const id = deckKey(item.fr);
  if (!saved.deck[id]) saved.deck[id] = { fr: item.fr, en: item.en, due: Date.now(), streak: 0 };
}
function itemFrom(id) {
  if (id === "custom" && route.section === "flashcards") return deck()[flashIndex];
  return items.get(id);
}
function pickItem(item, selection = "") {
  if (!item) return;
  const selected = selection.trim();
  if (selected && normalize(selected) !== normalize(item.fr)) {
    const direct = lookup.get(normalize(selected));
    const existing = saved.deck[deckKey(selected)];
    item = direct || existing || { fr: selected, en: "" };
  }
  currentItem = item;
  $("#selection-action").hidden = true;
  $("#item-label").textContent = item.fr;
  $("#item-meaning").textContent = item.en;
  $("#custom-meaning").hidden = Boolean(item.en);
  $("#definition").required = !item.en;
  $("#definition").value = "";
  $("#item-save").textContent = isSaved(item) ? "Remove from flashcards" : "Add to flashcards";
  itemDialog.showModal();
}
function updateButtons() {
  for (const button of view.querySelectorAll("[data-options]")) {
    const item = itemFrom(button.dataset.options);
    if (!item) continue;
    const active = isSaved(item);
    button.classList.toggle("saved", active);
    button.innerHTML = active ? checkIcon : cardIcon;
  }
}

const frenchVoice = voice => /^fr[-_]FR$/i.test(voice.lang);
function voices() {
  return (window.speechSynthesis?.getVoices() || []).filter(frenchVoice);
}
function refreshVoices() {
  const available = voices();
  const select = $("#voice");
  select.disabled = !available.length;
  select.innerHTML = available.length
    ? '<option value="">Automatic · French (France)</option>' + available.map(voice => `<option value="${escape(voice.voiceURI)}">${escape(voice.name)}</option>`).join("")
    : '<option value="">No French voice detected</option>';
  if (available.some(voice => voice.voiceURI === saved.voice)) select.value = saved.voice;
  $("#speed").value = saved.speed;
}
function stopSpeech() {
  speechSession++;
  hostedAudio.pause();
  hostedAudio.onended = hostedAudio.onerror = null;
  window.speechSynthesis?.cancel();
  if (playing) playing.removeAttribute("data-playing");
  playing = null;
}
function speak(text, button) {
  const restart = playing !== button;
  stopSpeech();
  if (!restart) return;
  const session = speechSession;
  playing = button;
  button.setAttribute("data-playing", "");
  const onEnd = () => {
    if (session !== speechSession) return;
    button.removeAttribute("data-playing");
    playing = null;
  };
  const path = Object.hasOwn(clips, text) ? clips[text] : "";
  if (path) {
    hostedAudio.src = path;
    hostedAudio.playbackRate = Number(saved.speed);
    hostedAudio.onended = onEnd;
    hostedAudio.play().catch(() => {
      if (session === speechSession) speakWithDevice(text, onEnd, session);
    });
  } else speakWithDevice(text, onEnd, session);
}
function speakWithDevice(text, onEnd, session) {
  if (!window.speechSynthesis || !window.SpeechSynthesisUtterance) {
    notify("Audio is unavailable on this device.");
    onEnd();
    return;
  }
  const available = voices();
  const preferred = available.find(voice => voice.voiceURI === saved.voice)
    || available.find(voice => /premium|enhanced|natural|neural/i.test(voice.name))
    || available.find(voice => voice.default)
    || available[0];
  const utterance = new SpeechSynthesisUtterance(text);
  // Let the browser resolve a French voice by locale if the voice list has not loaded yet.
  utterance.lang = "fr-FR";
  if (preferred) utterance.voice = preferred;
  utterance.rate = Number(saved.speed);
  utterance.onend = onEnd;
  utterance.onerror = event => {
    utterance.onend();
    if (session === speechSession && event.error !== "interrupted" && event.error !== "canceled") {
      notify("Audio is unavailable. Check that a French (France) voice is installed, then try again.");
    }
  };
  window.speechSynthesis.speak(utterance);
}
window.speechSynthesis?.addEventListener("voiceschanged", refreshVoices);

function closeMenu() {
  $("#sidebar").removeAttribute("data-open");
  $("#menu-button").setAttribute("aria-expanded", "false");
}
function render(moveFocus = false) {
  stopSpeech();
  $("#selection-action").hidden = true;
  route = readRoute();
  saved.last = route.day;
  persist();
  navigation();
  if (route.section === "day") lesson();
  else if (route.section === "situations") situation();
  else if (route.section === "flashcards") {
    flashIndex = 0;
    flashRevealed = false;
    flashcards();
  } else library(route.section);
  document.title = (route.section === "day" ? "Day " + route.day + " · " + course[route.day - 1].title : sections[route.section]) + " | Bonjour Commerce";
  if (moveFocus) {
    closeMenu();
    window.scrollTo(0, 0);
    $("#main").focus({ preventScroll: true });
    const currentTab = $("#tabs a[aria-current]");
    const tabsRect = $("#tabs").getBoundingClientRect();
    const tabRect = currentTab.getBoundingClientRect();
    if (tabRect.left < tabsRect.left || tabRect.right > tabsRect.right) {
      currentTab.scrollIntoView({ block: "nearest", inline: "nearest" });
    }
  }
}

view.addEventListener("input", event => {
  if (event.target.id === "search") filterLibrary();
});
view.addEventListener("change", event => {
  if (event.target.id === "library-day") filterLibrary();
  if (event.target.id === "situation-day") go("situations", event.target.value);
});
view.addEventListener("keydown", event => {
  if (event.target.matches(".fr") && (event.key === "Enter" || event.key === " ")) {
    event.preventDefault();
    event.target.click();
  }
});
view.addEventListener("click", event => {
  const target = event.target.closest("button, .fr");
  if (!target) return;
  const { dataset, id } = target;
  if (dataset.audio) speak(dataset.audio, target);
  if (dataset.options) pickItem(itemFrom(dataset.options));
  if (dataset.item) {
    const selection = window.getSelection();
    const text = selection && target.contains(selection.anchorNode) && target.contains(selection.focusNode)
      ? selection.toString().slice(0, 240) : "";
    pickItem(itemFrom(dataset.item), text);
  }
  if (id === "complete") {
    saved.complete = saved.complete.includes(route.day) ? saved.complete.filter(day => day !== route.day) : [...saved.complete, route.day];
    persist();
    showProgress();
  }
  if (dataset.quiz) quiz(Number(dataset.quiz));
  if (dataset.choice) {
    const correct = dataset.choice === "true";
    $(".quiz-result").textContent = correct ? "Correct. Say the French line aloud once more." : "Try again. You can replay the audio.";
    target.classList.toggle("correct", correct);
    target.classList.toggle("incorrect", !correct);
    if (correct) {
      for (const option of $("#quiz").querySelectorAll(".choice")) option.disabled = true;
      const next = $("[data-quiz]");
      next.hidden = false;
      next.focus();
    }
  }
  if (id === "role-practice" || id === "role-model") scenario(id === "role-model");
  if (id === "role-translate") {
    const show = target.getAttribute("aria-pressed") !== "true";
    target.setAttribute("aria-pressed", String(show));
    target.textContent = show ? "Hide English" : "Show English";
    for (const translation of $("#scene").querySelectorAll(".translation")) translation.hidden = !show;
  }
  if (dataset.reveal) {
    const reply = $("#reply-" + dataset.reveal);
    reply.hidden = !reply.hidden;
    target.textContent = reply.hidden ? "Reveal model reply" : "Hide model reply";
  }
  if (id === "seed") {
    for (const item of course[route.day - 1].items.filter(item => item.type === "V")) storeCard(item);
    persist();
    flashcards();
    notify("Day " + route.day + " vocabulary is in your deck.");
  }
  if (dataset.mode || dataset.cardStep) {
    if (dataset.mode) {
      flashMode = dataset.mode;
      flashIndex = 0;
    } else flashIndex += Number(dataset.cardStep);
    flashRevealed = false;
    flashcards();
    $(dataset.mode ? '[data-mode="' + dataset.mode + '"]' : '[data-card-step="' + dataset.cardStep + '"]')?.focus();
  }
  if (id === "flip") {
    flashRevealed = true;
    flashcards();
    $('[data-grade="again"]')?.focus();
  }
  if (dataset.grade) {
    const card = deck()[flashIndex];
    const good = dataset.grade === "good";
    card.streak = good ? card.streak + 1 : 0;
    const interval = good ? (2 ** Math.min(card.streak - 1, 4)) * 86400000 : 600000;
    card.due = Date.now() + interval;
    persist();
    flashRevealed = false;
    flashcards();
    $("#flip")?.focus();
    notify(good ? "Scheduled for a later review." : "Scheduled to return in 10 minutes.");
  }
});

$("#item-form").addEventListener("submit", event => {
  event.preventDefault();
  const id = deckKey(currentItem.fr);
  if (saved.deck[id]) {
    delete saved.deck[id];
    notify("Removed from your flashcards.");
  } else {
    const en = currentItem.en || $("#definition").value.trim();
    if (!en) return;
    storeCard({ ...currentItem, en });
    notify("Added to your flashcards.");
  }
  persist();
  itemDialog.close();
  if (route.section === "flashcards") {
    flashRevealed = false;
    flashcards();
  } else updateButtons();
});
$("#item-close").addEventListener("click", () => itemDialog.close());
$("#item-play").addEventListener("click", event => speak(currentItem.fr, event.currentTarget));
$("#audio-settings").addEventListener("click", () => {
  refreshVoices();
  settings.showModal();
});
$("#voice").addEventListener("change", event => {
  saved.voice = event.target.value;
  persist();
});
$("#speed").addEventListener("change", event => {
  saved.speed = event.target.value;
  persist();
});
$("#preview-voice").addEventListener("click", event => speak("Bonjour ! Vous avez une minute ?", event.currentTarget));
settings.addEventListener("close", stopSpeech);
itemDialog.addEventListener("close", stopSpeech);
$("#menu-button").addEventListener("click", () => {
  const opened = $("#sidebar").toggleAttribute("data-open");
  $("#menu-button").setAttribute("aria-expanded", String(opened));
});
$("#chapters").addEventListener("click", event => {
  if (event.target.closest(".day-link")) closeMenu();
});
document.addEventListener("keydown", event => { if (event.key === "Escape") closeMenu(); });
document.addEventListener("selectionchange", () => {
  const selection = window.getSelection();
  const origin = selection?.anchorNode?.parentElement?.closest(".fr");
  const text = selection?.toString().trim().slice(0, 240);
  highlighted = origin && text && origin.contains(selection.focusNode) && !itemDialog.open
    ? { id: origin.dataset.item, text } : null;
  $("#selection-action").hidden = !highlighted;
});
$("#selection-action").addEventListener("pointerdown", event => event.preventDefault());
$("#selection-action").addEventListener("click", () => {
  if (highlighted) pickItem(itemFrom(highlighted.id), highlighted.text);
});
window.addEventListener("hashchange", () => {
  if (location.hash !== "#main") render(true);
});

render();
