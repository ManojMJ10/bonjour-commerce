"use client";

import { useEffect, useRef, useState } from "react";
import { BookOpen, Check, ChevronDown, GalleryVerticalEnd, Languages, Layers3, Menu, MessageCircle, PanelLeftClose, PanelLeftOpen, TextQuote, Volume2, X } from "lucide-react";
import { cardKey, groups, lessons, numberLabel, type Expression } from "@/lib/course";
import { browserProgress, emptyProgress, reviewCard, type Progress } from "@/lib/progress";
import { browserSpeech, type Speed } from "@/lib/speech";
import { Flashcards, LessonView, Library, Situations } from "./activities";
import { AudioControls, French, Modal, SelectionAction, StudyContext, StudyDialog } from "./study";

const tabs = [
  { id: "day", label: "Lesson", icon: BookOpen },
  { id: "vocabulary", label: "Vocabulary", icon: Languages },
  { id: "sentences", label: "Sentences", icon: TextQuote },
  { id: "phrases", label: "Phrases", icon: GalleryVerticalEnd },
  { id: "situations", label: "Situations", icon: MessageCircle },
  { id: "flashcards", label: "Flashcards", icon: Layers3 },
] as const;
type Section = typeof tabs[number]["id"];
type Route = { section: Section; day: number };
const firstRoute: Route = { section: "day", day: 1 };

function readRoute(last: number): Route {
  const [id, number] = window.location.hash.slice(1).split("/");
  const section = tabs.find((tab) => tab.id === id)?.id ?? "day";
  const day = number === undefined ? last : Number(number);
  return { section, day: Math.min(lessons.length, Number.isInteger(day) && day >= 1 ? day : 1) };
}

export function Dashboard() {
  const [route, setRoute] = useState(firstRoute);
  const [progress, setProgress] = useState(emptyProgress);
  const progressRef = useRef(emptyProgress);
  const [drawer, setDrawer] = useState(false);
  const [settings, setSettings] = useState(false);
  const [item, setItem] = useState<Expression | null>(null);
  const [playing, setPlaying] = useState<{ text: string; speed: Speed } | null>(null);
  const [notice, setNotice] = useState("");
  const messageTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const speechId = useRef(0);

  function announce(message: string) {
    setNotice(message);
    if (messageTimer.current) clearTimeout(messageTimer.current);
    messageTimer.current = setTimeout(() => setNotice(""), 6000);
  }

  useEffect(() => {
    function hydrate() {
      const current = browserProgress.read();
      progressRef.current = current;
      setProgress(current);
      setRoute(readRoute(current.last));
    }
    function onRoute() {
      const current = progressRef.current;
      const next = readRoute(current.last);
      setRoute(next);
      setDrawer(false);
      setItem(null);
      setPlaying(null);
      speechId.current += 1;
      browserSpeech.stop();
      if (current.last !== next.day) {
        const updated = { ...current, last: next.day };
        progressRef.current = updated;
        setProgress(updated);
        try { browserProgress.write(updated); } catch { announce("Your browser could not save your place."); }
      }
      window.scrollTo(0, 0);
    }
    const frame = window.requestAnimationFrame(hydrate);
    window.addEventListener("hashchange", onRoute);
    function onStorage(event: StorageEvent) {
      if (event.key === "bonjour-commerce-v1" || event.key === null) hydrate();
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

  function update(transform: (previous: Progress) => Progress) {
    const next = transform(progressRef.current);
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

  function play(text: string, speed: Speed) {
    const id = ++speechId.current;
    browserSpeech.stop();
    if (playing?.text === text && playing.speed === speed) {
      setPlaying(null);
      return;
    }
    setPlaying({ text, speed });
    browserSpeech.play(text, speed, progressRef.current.voice, (error) => {
      if (id !== speechId.current) return;
      setPlaying(null);
      if (error) announce(error);
    });
  }

  function study(expression: Expression) {
    setItem(progressRef.current.deck[cardKey(expression.fr)] ?? expression);
  }

  const { day, section } = route;
  const routeKey = section + "/" + day;
  const lesson = lessons[day - 1];
  const complete = progress.complete.includes(day);
  const saved = (fr: string) => Boolean(progress.deck[cardKey(fr)]);

  return <StudyContext.Provider value={{ play, playing, study, saved }}>
    <a className="skip" href="#course-main" onClick={(event) => {
      event.preventDefault();
      document.getElementById("course-main")?.focus();
    }}>Skip to learning area</a>
    {drawer && <button className="scrim" onClick={() => setDrawer(false)} aria-label="Close lesson sidebar" />}
    <div className={"shell " + (progress.collapsed ? "is-collapsed " : "") + (drawer ? "drawer-open" : "")}>
      <aside className="sidebar" id="lesson-sidebar" aria-label="Lesson sidebar">
        <a className="brand" href="#day/1" onClick={() => setDrawer(false)}>
          <span className="brand-mark"><BookOpen size={23} strokeWidth={2} /></span>
          <span>Bonjour <strong>Commerce</strong><small>FRENCH FOR BUSINESS</small></span>
        </a>
        <button className="icon-btn mobile-close" onClick={() => setDrawer(false)} aria-label="Close lessons"><X size={20} /></button>
        <div className="course-progress">
          <div className="flex items-center justify-between gap-2"><strong>Course progress</strong><span>{progress.complete.length} / 30</span></div>
          <progress aria-label="Completed lessons" max={30} value={progress.complete.length} />
        </div>
        <nav className="lesson-nav" aria-label="Course lessons">
          {groups.filter((group) => group.first <= lessons.length).map((group, index) =>
            <LessonGroup key={group.first} group={group} index={index} day={day} complete={progress.complete}
              close={() => setDrawer(false)} />,
          )}
        </nav>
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
            <span className="top-title">Learning dashboard</span>
          </div>
          <button type="button" className="btn audio-settings" onClick={() => setSettings(true)}><Volume2 size={17} /> Audio settings</button>
        </header>
        <main className="main" id="course-main" tabIndex={-1}>
          <nav className="tabs" aria-label="Study sections">
            {tabs.map(({ id, label, icon: Icon }) => <a key={id} href={"#" + id + "/" + day}
              aria-current={id === section ? "page" : undefined}><Icon size={17} />{label}</a>)}
          </nav>
          <div className="content" key={routeKey}>
            {section === "day" && <LessonView lesson={lesson} day={day} complete={complete} best={progress.best[day]}
              markComplete={() => update((previous) => ({ ...previous, complete: complete
                ? previous.complete.filter((number) => number !== day) : [...previous.complete, day] }))}
              record={(score) => update((previous) => ({ ...previous, best: { ...previous.best,
                [day]: Math.max(score, previous.best[day] ?? 0) } }))}
              change={(number) => go("day", number)} />}
            {(section === "vocabulary" || section === "phrases" || section === "sentences") && <Library section={section} />}
            {section === "situations" && <Situations day={day} change={(number) => go("situations", number)} />}
            {section === "flashcards" && <Flashcards cards={Object.values(progress.deck)} review={(card, remembered) => {
              const success = update((previous) => ({ ...previous, deck: { ...previous.deck, [cardKey(card.fr)]: reviewCard(card, remembered) } }));
              if (success) announce(remembered ? "Review saved." : "This card will be due again in 10 minutes.");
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
    {settings && <AudioSettings close={() => setSettings(false)} voice={progress.voice}
      change={(voice) => update((previous) => ({ ...previous, voice }))} />}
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

function AudioSettings({ close, voice, change }: { close: () => void; voice: string; change: (voice: string) => void }) {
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
    <p className="row-french mt-4"><French>{sample}</French><AudioControls fr={sample} /></p>
  </Modal>;
}
