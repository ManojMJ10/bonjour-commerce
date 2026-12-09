"use client";

import { useEffect, useRef, useState } from "react";
import { BookOpen, ChartNoAxesColumn, Check, ChevronDown, ClipboardCheck, CreditCard, Flame, GalleryVerticalEnd, House, Languages, Layers3, Menu, MessageCircle, Moon, PanelLeftClose, PanelLeftOpen, Search, Settings, Sun, TextQuote, Volume2, X } from "lucide-react";
import { cardKey, groups, lessons, numberLabel, type Expression } from "@/lib/course";
import { activeStreak, browserProgress, dateKey, emptyProgress, reviewCard, STORAGE_KEY, type Progress } from "@/lib/progress";
import { browserSpeech, type Speed } from "@/lib/speech";
import { Flashcards, LessonView, Library, Situations } from "./activities";
import { AudioControls, French, Modal, SelectionAction, StudyContext, StudyDialog } from "./study";
import { Exams, GrammarLibrary, Overview, ProductDemo, ProgressPage, SearchPage } from "./workspace-views";

const tabs = [
  { id: "day", label: "Lesson", icon: BookOpen },
  { id: "vocabulary", label: "Vocabulary", icon: Languages },
  { id: "sentences", label: "Sentences", icon: TextQuote },
  { id: "phrases", label: "Phrases", icon: GalleryVerticalEnd },
  { id: "situations", label: "Situations", icon: MessageCircle },
  { id: "flashcards", label: "Flashcards", icon: Layers3 },
] as const;
const workspace = [
  { id: "dashboard", label: "Dashboard", icon: House },
  { id: "grammar", label: "Grammar library", icon: BookOpen },
  { id: "demo", label: "Product demo", icon: CreditCard },
  { id: "exams", label: "Daily examinations", icon: ClipboardCheck },
  { id: "progress", label: "Progress tracker", icon: ChartNoAxesColumn },
] as const;
type Section = typeof tabs[number]["id"] | typeof workspace[number]["id"] | "search";
type Route = { section: Section; day: number };
const firstRoute: Route = { section: "dashboard", day: 1 };

function readRoute(progress: Progress): Route {
  const [id, number] = window.location.hash.slice(1).split("/");
  const section = id === "search" ? "search" : [...tabs, ...workspace].find((tab) => tab.id === id)?.id
    ?? (progress.visited ? "day" : "dashboard");
  const day = number === undefined ? progress.last : Number(number);
  return { section, day: Math.min(lessons.length, Number.isInteger(day) && day >= 1 ? day : 1) };
}

export function Dashboard() {
  const [route, setRoute] = useState(firstRoute);
  const [progress, setProgress] = useState(emptyProgress);
  const progressRef = useRef(emptyProgress);
  const [drawer, setDrawer] = useState(false);
  const [settings, setSettings] = useState<"audio" | "learning" | null>(null);
  const [item, setItem] = useState<Expression | null>(null);
  const [playing, setPlaying] = useState<{ text: string; speed: Speed; paused: boolean } | null>(null);
  const [notice, setNotice] = useState("");
  const messageTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const speechId = useRef(0);
  const routeRef = useRef(firstRoute);
  const reminderSent = useRef("");
  const [today, setToday] = useState<Date | null>(null);

  function announce(message: string) {
    setNotice(message);
    if (messageTimer.current) clearTimeout(messageTimer.current);
    messageTimer.current = setTimeout(() => setNotice(""), 6000);
  }

  useEffect(() => {
    function hydrate() {
      const stored = browserProgress.read();
      const next = readRoute(stored);
      const current = next.section === "day" && (next.day !== stored.last || !stored.visited)
        ? { ...stored, last: next.day, visited: true } : stored;
      progressRef.current = current;
      setProgress(current);
      if (current !== stored) {
        try { browserProgress.write(current); } catch { announce("Your browser could not save your place."); }
      }
      routeRef.current = next;
      setRoute(next);
      setToday(new Date());
    }
    function onRoute() {
      const current = progressRef.current;
      const next = readRoute(current);
      routeRef.current = next;
      setRoute(next);
      setDrawer(false);
      setItem(null);
      setPlaying(null);
      speechId.current += 1;
      browserSpeech.stop();
      if (next.section === "day" && (current.last !== next.day || !current.visited)) {
        const updated = { ...current, last: next.day, visited: true };
        progressRef.current = updated;
        setProgress(updated);
        try { browserProgress.write(updated); } catch { announce("Your browser could not save your place."); }
      }
    }
    const frame = window.requestAnimationFrame(hydrate);
    window.addEventListener("hashchange", onRoute);
    function onStorage(event: StorageEvent) {
      if (event.key !== STORAGE_KEY && event.key !== null) return;
      const current = browserProgress.read();
      progressRef.current = current;
      setProgress(current);
    }
    window.addEventListener("storage", onStorage);
    return () => {
      window.cancelAnimationFrame(frame);
      window.removeEventListener("hashchange", onRoute);
      window.removeEventListener("storage", onStorage);
      if (messageTimer.current) clearTimeout(messageTimer.current);
      browserSpeech.stop();
    };
  }, []);

  useEffect(() => {
    if (!drawer) return;
    function closeOnEscape(event: KeyboardEvent) {
      if (event.key === "Escape") setDrawer(false);
    }
    window.addEventListener("keydown", closeOnEscape);
    return () => window.removeEventListener("keydown", closeOnEscape);
  }, [drawer]);


  useEffect(() => {
    document.documentElement.dataset.theme = progress.theme;
    document.documentElement.dataset.font = progress.size;
  }, [progress.theme, progress.size]);

  useEffect(() => {
    let scrollTimer: ReturnType<typeof setTimeout>;
    let lastInput = Date.now();
    let checkpoint = Date.now();
    const onInput = () => { lastInput = Date.now(); };
    function persist(next: Progress) {
      progressRef.current = next;
      try { browserProgress.write(next); } catch { /* The active session remains usable. */ }
    }
    function saveScroll({ section, day }: Route, position: number) {
      if (section !== "day") return;
      const current = progressRef.current;
      persist({ ...current, scroll: { ...current.scroll, [day]: position } });
    }
    function onScroll() {
      onInput();
      clearTimeout(scrollTimer);
      const route = routeRef.current;
      const position = window.scrollY;
      scrollTimer = setTimeout(() => saveScroll(route, position), 250);
    }
    function track() {
      const time = Date.now();
      const elapsed = Math.round(Math.min(time - checkpoint, 30_000) / 1000);
      checkpoint = time;
      const current = progressRef.current;
      const date = new Date(time);
      const key = dateKey(date);
      setToday(date);
      const studySection = tabs.some((tab) => tab.id === routeRef.current.section);
      if (studySection && elapsed > 0 && !document.hidden && time - lastInput < 120_000) {
        const updated = { ...current, activity: { ...current.activity, [key]: (current.activity[key] ?? 0) + elapsed } };
        persist(updated);
        setProgress(updated);
      }
      const clock = [date.getHours(), date.getMinutes()].map((value) => String(value).padStart(2, "0")).join(":");
      if (current.reminder === clock && reminderSent.current !== key) {
        reminderSent.current = key;
        announce("It’s time for your French practice.");
        if ("Notification" in window && Notification.permission === "granted") {
          try { new Notification("Bonjour Commerce", { body: "It’s time for your French practice." }); } catch { /* In-app reminder is visible. */ }
        }
      }
    }
    const onPageHide = () => saveScroll(routeRef.current, window.scrollY);
    const timer = setInterval(track, 15_000);
    window.addEventListener("pointerdown", onInput);
    window.addEventListener("keydown", onInput);
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("pagehide", onPageHide);
    return () => {
      clearTimeout(scrollTimer);
      clearInterval(timer);
      window.removeEventListener("pointerdown", onInput);
      window.removeEventListener("keydown", onInput);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("pagehide", onPageHide);
    };
  }, []);

  useEffect(() => {
    const frame = requestAnimationFrame(() => window.scrollTo(0, route.section === "day"
      ? progressRef.current.scroll[route.day] ?? 0 : 0));
    return () => cancelAnimationFrame(frame);
  }, [route.section, route.day]);

  function update(transform: (previous: Progress) => Progress, studyEvent = false) {
    const changed = transform(progressRef.current);
    const key = dateKey(new Date());
    const next = studyEvent ? { ...changed, activity: {
      ...changed.activity, [key]: changed.activity[key] ?? 0,
    } } : changed;
    progressRef.current = next;
    setProgress(next);
    try {
      browserProgress.write(next);
      return true;
    } catch {
      announce("Your browser could not save this change. It will last for this session.");
      return false;
    }
  }

  function go(section: Section, day: number) {
    window.location.hash = section + "/" + day;
  }

  function play(text: string, speed: Speed, repeat = 1) {
    const id = ++speechId.current;
    browserSpeech.stop();
    if (repeat === 1 && playing?.text === text && playing.speed === speed) {
      setPlaying(null);
      return;
    }
    setPlaying({ text, speed, paused: false });
    function speak(remaining: number) {
      const current = progressRef.current;
      browserSpeech.play(text, speed, current.voice, (error) => {
        if (id !== speechId.current) return;
        if (!error && remaining > 1) { speak(remaining - 1); return; }
        setPlaying(null);
        if (error) announce(error);
      }, current.rate);
    }
    speak(repeat);
  }

  function togglePause() {
    if (!playing) return;
    if (playing.paused) browserSpeech.resume();
    else browserSpeech.pause();
    setPlaying({ ...playing, paused: !playing.paused });
  }

  function study(expression: Expression) {
    setItem(progressRef.current.deck[cardKey(expression.fr)] ?? expression);
  }

  const { day, section } = route;
  const routeKey = section + "/" + day;
  const lesson = lessons[day - 1];
  const complete = progress.complete.includes(day);
  const saved = (fr: string) => Boolean(progress.deck[cardKey(fr)]);
  function saveScore(score: number) {
    update((previous) => ({ ...previous, best: { ...previous.best,
      [day]: Math.max(score, previous.best[day] ?? 0) },
    }), true);
  }

  return <StudyContext.Provider value={{ play, togglePause, playing, study, saved, notice, english: progress.english }}>
    <a className="skip" href="#course-main" onClick={(event) => {
      event.preventDefault();
      document.getElementById("course-main")?.focus();
    }}>Skip to learning area</a>
    {drawer && <button className="scrim" onClick={() => setDrawer(false)} aria-label="Close lesson sidebar" />}
    <div className={"shell " + (progress.collapsed ? "is-collapsed " : "") + (drawer ? "drawer-open" : "")}>
      <aside className="sidebar" id="lesson-sidebar" aria-label="Lesson sidebar">
        <a className="brand" href="#dashboard" onClick={() => setDrawer(false)}>
          <span className="brand-mark"><BookOpen size={23} strokeWidth={2} /></span>
          <span>Bonjour <strong>Commerce</strong><small>FRENCH FOR BUSINESS</small></span>
        </a>
        <button className="icon-btn mobile-close" onClick={() => setDrawer(false)} aria-label="Close lessons"><X size={20} /></button>
        <div className="course-progress">
          <div className="flex items-center justify-between gap-2"><strong>Course progress</strong><span>{progress.complete.length} / 30</span></div>
          <progress aria-label="Completed lessons" max={30} value={progress.complete.length} />
        </div>
        <div className="sidebar-scroll">
          <nav className="workspace-nav" aria-label="Workspace">
            {workspace.map(({ id, label, icon: Icon }) => <a key={id}
              href={"#" + id + "/" + day} aria-current={section === id ? "page" : undefined} onClick={() => setDrawer(false)}>
              <Icon size={17} />{label}
            </a>)}
          </nav>
          <nav className="lesson-nav" aria-label="Course lessons">
          {groups.filter((group) => group.first <= lessons.length).map((group, index) =>
            <LessonGroup key={group.first} group={group} index={index} day={day} complete={progress.complete}
              close={() => setDrawer(false)} />,
          )}
          </nav>
        </div>
      </aside>

      <div className="workspace">
        <header className="topbar">
          <div className="flex min-w-0 items-center gap-3">
            <button type="button" className="icon-btn desktop-toggle" aria-label={progress.collapsed ? "Expand lessons" : "Collapse lessons"}
              aria-expanded={!progress.collapsed} aria-controls="lesson-sidebar"
              onClick={() => update((previous) => ({ ...previous, collapsed: !previous.collapsed }))}>
              {progress.collapsed ? <PanelLeftOpen size={21} /> : <PanelLeftClose size={21} />}
            </button>
            <button type="button" className="icon-btn mobile-toggle" aria-label="Open lessons" aria-expanded={drawer}
              aria-controls="lesson-sidebar" onClick={() => setDrawer(!drawer)}><Menu size={21} /></button>
            <span className="top-title">{section === "day" ? "Day " + day + " · " + lesson.title : "Learning dashboard"}</span>
          </div>
          <div className="top-controls">
            <span className="header-completion" title="Course completion">{Math.round(progress.complete.length / 30 * 100)}% complete</span>
            <span className="streak-label" title="Study streak"><Flame size={17} /> {today ? activeStreak(progress, today) : 0} days</span>
            <a className="icon-btn" href={"#search/" + day} title="Search the course" aria-label="Search the course"><Search size={18} /></a>
            <button type="button" className="icon-btn" onClick={() => update((previous) => ({
              ...previous, theme: previous.theme === "light" ? "dark" : "light",
            }))} aria-label={progress.theme === "light" ? "Use dark mode" : "Use light mode"}
              title={progress.theme === "light" ? "Use dark mode" : "Use light mode"}>
              {progress.theme === "light" ? <Moon size={18} /> : <Sun size={18} />}
            </button>
            <button type="button" className="icon-btn" onClick={() => setSettings("audio")} title="Audio settings" aria-label="Audio settings"><Volume2 size={18} /></button>
            <button type="button" className="icon-btn" onClick={() => setSettings("learning")} title="Learning settings" aria-label="Learning settings"><Settings size={18} /></button>
          </div>
        </header>
        <main className="main" id="course-main" tabIndex={-1}>
          <nav className="tabs" aria-label="Study sections">
            {tabs.map(({ id, label, icon: Icon }) => <a key={id} href={"#" + id + "/" + day}
              aria-current={id === section ? "page" : undefined}><Icon size={17} />{label}</a>)}
          </nav>
          <div className="content" key={routeKey}>
            {section === "dashboard" && <Overview progress={progress} now={today} />}
            {section === "progress" && <ProgressPage progress={progress} now={today} />}
            {section === "grammar" && <GrammarLibrary day={day} change={(number) => go("grammar", number)} />}
            {section === "demo" && <ProductDemo />}
            {section === "search" && <SearchPage />}
            {section === "exams" && <Exams day={day} change={(number) => go("exams", number)} progress={progress} record={saveScore} />}
            {section === "day" && <LessonView lesson={lesson} day={day} complete={complete} best={progress.best[day]}
              markComplete={() => update((previous) => ({ ...previous, complete: complete
                ? previous.complete.filter((number) => number !== day) : [...previous.complete, day] }), true)}
              record={saveScore} checklist={progress.checklist[day] ?? []}
              toggle={(step) => update((previous) => {
                const current = previous.checklist[day] ?? [];
                const next = current.includes(step) ? current.filter((entry) => entry !== step) : [...current, step];
                return { ...previous, checklist: { ...previous.checklist, [day]: next } };
              }, true)}
              change={(number) => go("day", number)} />}
            {(section === "vocabulary" || section === "phrases" || section === "sentences") && <Library section={section} progress={progress} />}
            {section === "situations" && <Situations day={day} change={(number) => go("situations", number)} />}
            {section === "flashcards" && <Flashcards cards={Object.values(progress.deck)} review={(card, rating) => {
              const key = cardKey(card.fr);
              const success = update((previous) => ({ ...previous, deck: { ...previous.deck, [key]: reviewCard(card, rating) },
                recalled: rating === "good" || rating === "easy" ? [...new Set([...previous.recalled, key])] : previous.recalled,
              }), true);
              if (success) announce(rating === "again" ? "This card will be due again in 10 minutes." : "Review saved.");
            }} />}
          </div>
        </main>
      </div>
    </div>
    <SelectionAction key={routeKey} route={routeKey} />
    {item && <StudyDialog key={item.fr} item={item} close={() => setItem(null)} save={(expression) => {
      const key = cardKey(expression.fr);
      const success = update((previous) => ({ ...previous, deck: { ...previous.deck, [key]: {
        ...(previous.deck[key] ?? { due: Date.now(), streak: 0 }), ...expression,
      } } }));
      setItem(null);
      if (success) announce("Saved to flashcards.");
    }} remove={(fr) => {
      const success = update((previous) => {
        const deck = { ...previous.deck };
        delete deck[cardKey(fr)];
        return { ...previous, deck };
      });
      setItem(null);
      if (success) announce("Flashcard removed.");
    }} />}
    {settings === "audio" && <AudioSettings close={() => setSettings(null)} voice={progress.voice} rate={progress.rate}
      change={(voice) => update((previous) => ({ ...previous, voice }))}
      setRate={(rate) => update((previous) => ({ ...previous, rate }))} />}
    {settings === "learning" && <LearningSettings progress={progress} close={() => setSettings(null)}
      change={(patch) => update((previous) => ({ ...previous, ...patch }))} />}
    <div className="toast" role="status" aria-live="polite">{notice}</div>
  </StudyContext.Provider>;
}

function LessonGroup({ group, index, day, complete, close }: {
  group: typeof groups[number]; index: number; day: number; complete: number[]; close: () => void;
}) {
  const relevant = day >= group.first && day <= group.last;
  const [override, setOverride] = useState<{ day: number; open: boolean } | null>(null);
  const expanded = override?.day === day ? override.open : relevant;
  return <section className="lesson-group">
    <button className="group-toggle" aria-expanded={expanded} aria-controls={"module-" + index}
      onClick={() => setOverride({ day, open: !expanded })}>
      <span><small>WEEK {index + 1}</small><strong>{group.title}</strong></span>
      <ChevronDown size={16} aria-hidden="true" />
    </button>
    <div id={"module-" + index} hidden={!expanded}>
      {lessons.slice(group.first - 1, group.last).map((lesson, offset) => {
        const number = group.first + offset;
        const done = complete.includes(number);
        return <a className="day-link" key={number} href={"#day/" + number} onClick={close}
          aria-label={"Day " + number + ", " + lesson.title + (done ? ", completed" : "")}
          aria-current={day === number ? "page" : undefined}>
          <span className="day-number">{numberLabel(number)}</span><span>{lesson.title}</span>
          {done && <Check size={16} className="day-check" />}
        </a>;
      })}
    </div>
  </section>;
}

function AudioSettings({ close, voice, rate, change, setRate }: {
  close: () => void; voice: string; rate: number; change: (voice: string) => void; setRate: (rate: number) => void;
}) {
  const [voices, setVoices] = useState(() => browserSpeech.voices());
  useEffect(() => {
    if (!("speechSynthesis" in window)) return;
    const update = () => setVoices(browserSpeech.voices());
    window.speechSynthesis.addEventListener("voiceschanged", update);
    return () => window.speechSynthesis.removeEventListener("voiceschanged", update);
  }, []);
  const sample = "Bonjour, je peux vous aider ?";
  return <Modal title="Audio settings" close={close}>
    <p className="muted my-4">Playback uses the voices installed on your device. The default prefers French (France).</p>
    {!voices.length && <p className="muted mb-4">No French voice was listed. You can try the browser default or enable French in your device’s speech settings.</p>}
    <label className="grid gap-2">French voice
      <select value={voices.some((entry) => entry.voiceURI === voice) ? voice : ""} onChange={(event) => change(event.target.value)}>
        <option value="">Automatic · French (France) preferred</option>
        {voices.map((entry) => <option value={entry.voiceURI} key={entry.voiceURI}>{entry.name} ({entry.lang})</option>)}
      </select>
    </label>
    <label className="grid gap-1 mt-4">Normal playback speed <output>{rate.toFixed(2)}×</output>
      <input type="range" min="0.8" max="1.2" step="0.05" value={rate} onChange={(event) => setRate(Number(event.target.value))} />
    </label>
    <p className="row-french mt-4"><French>{sample}</French><AudioControls fr={sample} /></p>
  </Modal>;
}

function LearningSettings({ progress, close, change }: {
  progress: Progress; close: () => void; change: (patch: Partial<Progress>) => void;
}) {
  const [time, setTime] = useState(progress.reminder || "19:00");
  return <Modal title="Learning settings" close={close}>
    <div className="settings-fields">
      <label className="grid gap-2">Display name
        <input value={progress.name} onChange={(event) => change({ name: event.target.value })} maxLength={60} placeholder="Your name" />
      </label>
      <label className="grid gap-2">Text size
        <select value={progress.size} onChange={(event) => change({ size: event.target.value === "large" ? "large" : "standard" })}>
          <option value="standard">Standard</option><option value="large">Large</option>
        </select>
      </label>
      <label className="checklist-item"><input type="checkbox" checked={progress.english}
        onChange={(event) => change({ english: event.target.checked })} /> Show English translations</label>
      <hr />
      <h3>Daily study reminder</h3>
      <p className="muted text-sm">Reminders run while this site is open in your browser.</p>
      <label className="grid gap-2">Reminder time
        <input type="time" value={time} onChange={(event) => setTime(event.target.value)} />
      </label>
      <div className="flex flex-wrap gap-2">
        <button className="btn primary" disabled={!time} onClick={() => {
          change({ reminder: time });
          if ("Notification" in window && Notification.permission === "default") {
            void Notification.requestPermission().catch(() => undefined);
          }
        }}>{progress.reminder ? "Update reminder" : "Enable reminder"}</button>
        {progress.reminder && <button className="btn" onClick={() => change({ reminder: "" })}>Turn reminder off</button>}
      </div>
      {progress.reminder && <p className="muted text-sm" role="status">Reminder enabled for {progress.reminder} local time.</p>}
    </div>
  </Modal>;
}
