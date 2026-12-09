"use client";

import { useState } from "react";
import { BookOpen, CalendarDays, Check, ChevronRight, Clock3, ClipboardCheck, CreditCard, Flame, Layers3, MessageCircle, Nfc, QrCode, Search, Smartphone, Target } from "lucide-react";
import { activeStreak, dateKey, type Progress } from "@/lib/progress";
import { assessments, groups, interpretations, lessons, normalize, uniqueItems } from "@/lib/course";
import { DaySelect, Panel, Quiz, ViewHeading } from "./activities";
import { ExpressionRow } from "./study";
import grammar from "@/content/grammar-reference.json";

export function Overview({ progress }: { progress: Progress }) {
  const [now] = useState(() => new Date());
  const current = lessons[progress.last - 1];
  const percent = Math.round(progress.complete.length / lessons.length * 100);
  const words = progress.recalled.filter((key) => interpretations.get(key)?.type === "V").length;
  const sentences = Object.entries(progress.deck).filter(([key, card]) =>
    interpretations.get(key)?.type === "S" && card.streak >= 2).length;
  const due = Object.values(progress.deck).filter((card) => card.due <= now.getTime()).length;
  const scored = Object.values(progress.best);
  const average = scored.length ? Math.round(scored.reduce((sum, score) => sum + score, 0) / scored.length) + "%" : "—";
  const stats = [
    { label: "Course complete", value: percent + "%", icon: Target },
    { label: "Vocabulary recalled", value: words, icon: BookOpen },
    { label: "Sentences recalled twice", value: sentences, icon: MessageCircle },
    { label: "Day streak", value: activeStreak(progress, now), icon: Flame },
    { label: "Average best score", value: average, icon: ClipboardCheck },
    { label: "Flashcards due", value: due, icon: Layers3 },
  ];
  return <>
    <section className="lesson-hero overview-hero">
      <div className="hero-copy">
        <p className="hero-label"><span /> FRENCH FOR BUSINESS</p>
        <h1>{progress.name ? "Welcome, " + progress.name : "French for Business"}</h1>
        <p>Practice the French you’ll use to sell Google review cards in local shops.</p>
        <a className="btn hero-btn" href={"#day/" + progress.last}>Continue learning <ChevronRight size={17} /></a>
      </div>
      <span className="hero-art" aria-hidden="true"><MessageCircle /><MessageCircle /></span>
    </section>
    <div className="stat-grid">
      {stats.map(({ label, value, icon: Icon }) => <div className="stat panel" key={label}>
        <Icon size={20} aria-hidden="true" /><strong>{value}</strong><span>{label}</span>
      </div>)}
    </div>
    <div className="overview-grid">
      <Panel title="30-day learning calendar" icon={<CalendarDays size={20} />}>
        <p className="panel-intro">Choose a lesson. Completed days are marked with a check.</p>
        {groups.map((group, index) => <div key={group.first} className="calendar-week">
          <h3>Week {index + 1} · {group.title}</h3>
          <div className="calendar-days">
            {lessons.slice(group.first - 1, group.last).map((lesson, offset) => {
              const day = group.first + offset;
              const done = progress.complete.includes(day);
              return <a key={day} href={"#day/" + day} title={lesson.title}
                className={"calendar-day " + (done ? "done" : "")}
                aria-label={"Open day " + day + ", " + lesson.title + (done ? ", completed" : "")}
                aria-current={day === progress.last ? "step" : undefined}>
                <span>{day}</span>{done && <Check size={14} />}
              </a>;
            })}
          </div>
        </div>)}
      </Panel>
      <div className="grid gap-5">
        <Panel title="Current lesson" icon={<BookOpen size={19} />}>
          <p className="day-tag">Day {progress.last}</p><h3 className="my-2">{current.title}</h3>
          <p className="muted">{current.goal}</p>
          <p className="mt-4"><a className="btn" href={due ? "#flashcards/" + progress.last : "#day/" + progress.last}>
            {due ? "Review due flashcards" : "Resume lesson"}
          </a></p>
        </Panel>
        <ProgressSummary progress={progress} now={now} />
      </div>
    </div>
  </>;
}

export function ProgressSummary({ progress, now }: { progress: Progress; now: Date }) {
  const study = Array.from({ length: 7 }, (_, index) => {
    const date = new Date(now);
    date.setDate(now.getDate() - 6 + index);
    const minutes = Math.round((progress.activity[dateKey(date)] ?? 0) / 60);
    return { day: date.toLocaleDateString("en", { weekday: "short" }), minutes };
  });
  const max = Math.max(10, ...study.map((entry) => entry.minutes));
  return <Panel title="Study this week" icon={<Clock3 size={19} />}>
    <p className="panel-intro">{study.reduce((sum, entry) => sum + entry.minutes, 0)} active minutes in the past seven days</p>
    <div className="study-chart" aria-label="Study minutes by day">
      {study.map(({ day, minutes }) => <div key={day} className="study-bar" aria-label={day + ", " + minutes + " minutes"}>
        <span>{minutes}</span><div><i style={{ height: Math.max(2, minutes / max * 100) + "%" }} /></div><small>{day}</small>
      </div>)}
    </div>
    <a className="btn small mt-4" href="#progress">Weekly progress</a>
  </Panel>;
}

export function ProgressPage({ progress }: { progress: Progress }) {
  const [now] = useState(() => new Date());
  return <>
    <ViewHeading title="Progress" text="Track your minutes, completed lessons, and quiz results." />
    <div className="overview-grid">
      <ProgressSummary progress={progress} now={now} />
      <Panel title="Weekly completion" icon={<Target size={19} />}>
        {groups.map((group) => {
          const complete = progress.complete.filter((day) => day >= group.first && day <= group.last).length;
          const results = Object.entries(progress.best).filter(([day]) => Number(day) >= group.first && Number(day) <= group.last);
          const mean = results.length ? Math.round(results.reduce((sum, [, score]) => sum + score, 0) / results.length) + "%" : "No results yet";
          return <div key={group.title} className="weekly-result">
            <h3>{group.title}</h3>
            <progress max={group.last - group.first + 1} value={complete} aria-label={group.title + " completion"} />
            <p className="muted text-sm">{complete} of {group.last - group.first + 1} lessons · Quiz average {mean}</p>
          </div>;
        })}
      </Panel>
    </div>
  </>;
}

export function GrammarLibrary({ day, change }: { day: number; change: (day: number) => void }) {
  const [search, setSearch] = useState("");
  const topic = lessons[day - 1].grammar;
  const query = normalize(search);
  const references = grammar.filter((entry) => normalize(entry.title + " " + entry.notes).includes(query));
  return <>
    <ViewHeading title="Grammar library" text="Find the grammar you need for a particular moment in a shop visit." />
    <div className="filters">
      <SearchField value={search} change={setSearch} label="Search grammar topics" />
      <DaySelect day={day} change={change} />
    </div>
    {query ? <Panel title="Matching topics" icon={<BookOpen size={19} />}>
      {lessons.map((lesson, index) => ({ lesson, day: index + 1 }))
        .filter(({ lesson }) => normalize(lesson.grammar.title + " " + lesson.grammar.notes).includes(query))
        .map(({ lesson, day: number }) => <p key={number} className="weekly-result">
          <button className="btn" onClick={() => { change(number); setSearch(""); }}>Day {number} · {lesson.grammar.title}</button>
        </p>)}
    </Panel> : <Panel title={topic.title} icon={<BookOpen size={19} />}>
      <p className="panel-intro">{topic.notes}</p>
      {topic.examples.map((item) => <ExpressionRow key={item.fr} item={item} />)}
    </Panel>}
    {references.length > 0 && <div className="mt-4"><Panel title="Essential grammar reference" icon={<BookOpen size={19} />}>
      {references.map((entry) => <details className="study-section" key={entry.title}>
        <summary>{entry.title}</summary>
        <p className="panel-intro">{entry.notes}</p>
        {entry.examples.map((item) => <ExpressionRow key={item.fr} item={item} />)}
      </details>)}
    </Panel></div>}
  </>;
}

export function Exams({ day, change, progress, record }: {
  day: number; change: (day: number) => void; progress: Progress; record: (score: number) => void;
}) {
  return <>
    <ViewHeading title="Daily examinations" text="Test vocabulary, listening, and sales decisions. Return to any lesson to review your mistakes." />
    <div className="filters"><DaySelect day={day} change={change} /></div>
    <div className="overview-grid">
      <Panel title={lessons[day - 1].title} icon={<ClipboardCheck size={19} />}>
        <Quiz key={day} lesson={lessons[day - 1]} day={day} record={record} best={progress.best[day]} />
      </Panel>
      <Panel title="Weekly assessments" icon={<Target size={19} />}>
        {assessments.map((number) => <div className="weekly-result flex flex-wrap items-center justify-between gap-2" key={number}>
          <button className="btn small" onClick={() => change(number)}>Day {number} · {number === 30 ? "Final practical" : "Week " + Math.ceil(number / 7)}</button>
          <span className="muted text-sm">{progress.best[number] === undefined ? "Ready to take" : "Best " + progress.best[number] + "%"}</span>
        </div>)}
        <a className="btn small mt-2" href="#day/30">Open the final speaking challenge</a>
      </Panel>
    </div>
  </>;
}

export function SearchPage() {
  const [search, setSearch] = useState("");
  const query = normalize(search);
  const matches = query ? uniqueItems.filter((item) => normalize(item.fr + " " + item.en).includes(query)) : [];
  const found = query ? lessons.map((lesson, index) => ({ lesson, day: index + 1 })).filter(({ lesson }) =>
    normalize(lesson.title + " " + lesson.goal + " " + lesson.grammar.title).includes(query),
  ) : [];
  return <>
    <ViewHeading title="Search the course" text="Find French and English expressions, lessons, and grammar topics." />
    <div className="filters"><SearchField value={search} change={setSearch} label="Search the course" /></div>
    {query && <Panel title="Search results" icon={<Search size={19} />}>
      <p role="status" className="muted text-sm">{found.length} lessons · {matches.length} expressions{matches.length > 60 && " · Showing the first 60"}</p>
      {found.map(({ lesson, day }) => <p className="weekly-result" key={day}><a className="btn small" href={"#day/" + day}>Day {day} · {lesson.title}</a></p>)}
      {matches.slice(0, 60).map((item) => <ExpressionRow key={item.id} item={item} day={item.day} phonetic={item.type === "V"} />)}
    </Panel>}
  </>;
}

export function SearchField({ value, change, label }: { value: string; change: (value: string) => void; label: string }) {
  return <label className="searchbox"><Search size={18} aria-hidden="true" />
    <input type="search" aria-label={label} placeholder={label} value={value} onChange={(event) => change(event.target.value)} />
  </label>;
}

const demonstration = [
  { title: "Present the card", guide: "Show the physical card and point out the NFC area and the printed QR code.", day: 8, icon: CreditCard },
  { title: "Try NFC", guide: "On a compatible phone, unlock the screen and hold the back of the phone near the card. Tap the notification if it appears.", day: 9, icon: Nfc },
  { title: "Try the QR code", guide: "Open the camera, frame the printed code, and tap the link on screen.", day: 10, icon: QrCode },
  { title: "Check the form", guide: "Confirm the business name and stop the demo at the review form. Invite genuine reviews without a reward or rating request.", day: 11, icon: Smartphone },
] as const;

export function ProductDemo() {
  const [step, setStep] = useState(0);
  const current = demonstration[step];
  const picks = lessons[current.day - 1].items.filter((item) => item.type === "S").slice(0, 3);
  const Icon = current.icon;
  return <>
    <ViewHeading title="Product demonstration" text="Practice introducing an NFC and QR review card, step by step." />
    <div className="dialogue-actions">
      {demonstration.map(({ title }, index) => <button key={title} className="btn small" aria-pressed={index === step}
        onClick={() => setStep(index)}>{index + 1}. {title}</button>)}
    </div>
    <Panel title={current.title} icon={<Icon size={20} />}>
      <div className="demo-surface">
        <div className="demo-card" aria-label="Illustration of an NFC and QR review card" role="img">
          <div><Nfc size={24} /><span>REVIEW CARD</span></div>
          <QrCode size={56} aria-hidden="true" />
        </div>
        <p className="panel-intro">{current.guide}</p>
      </div>
      {picks.map((item) => <ExpressionRow key={item.id} item={item} />)}
      {step < demonstration.length - 1 && <button className="btn primary mt-4" onClick={() => setStep(step + 1)}>Next demo step</button>}
      {step === demonstration.length - 1 && <p className="mt-3"><a className="text-link" href="https://support.google.com/business/answer/16816815?hl=en">Google’s review link and QR guidance</a></p>}
    </Panel>
  </>;
}

