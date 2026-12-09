"use client";

import { useState } from "react";
import { ArrowDownToLine, Check, Printer, RotateCcw } from "lucide-react";
import { assessments, formatWritten, lessons, themes, type Lesson } from "@/lib/course";
import { AudioControls, ExpressionRow, French } from "./study";

const drills = [
  ["listen", "Listening & dictation"],
  ["build", "Build the sentence"],
  ["fill", "Fill the gap"],
  ["match", "Match vocabulary"],
] as const;
type Drill = typeof drills[number][0];

export function Practice({ lesson, day }: { lesson: Lesson; day: number }) {
  const [mode, setMode] = useState<Drill>("listen");
  const sentences = lesson.items.filter((item) => item.type === "S");
  const words = lesson.items.filter((item) => item.type === "V").slice(0, 3);
  const target = sentences[day % 3];
  return <section className="practice">
    <div className="dialogue-actions" aria-label="Exercise type">
      {drills.map(([id, label]) => <button key={id} type="button" className="btn small" aria-pressed={mode === id}
        onClick={() => setMode(id)}>{label}</button>)}
    </div>
    {mode === "match" ? <Match key={day} items={words} /> : <SentenceDrill key={mode + day} item={target} mode={mode} />}
  </section>;
}

type Phrase = { fr: string; en: string };

function SentenceDrill({ item, mode }: { item: Phrase; mode: Exclude<Drill, "match"> }) {
  const [text, setText] = useState("");
  const [sequence, setSequence] = useState<number[]>([]);
  const [result, setResult] = useState<"correct" | "incorrect" | null>(null);
  const tokens = item.fr.split(/\s+/u);
  const index = Math.min(2, tokens.length - 1);
  const answer = mode === "fill" ? tokens[index] : item.fr;
  const display = tokens.map((token, position) => position === index ? "____" : token).join(" ");
  const bank = tokens.map((word, position) => ({ word, position })).sort((a, b) => a.word.localeCompare(b.word));
  const attempt = mode === "build" ? sequence.map((number) => tokens[number]).join(" ") : text;

  return <form className="grid gap-3" onSubmit={(event) => {
    event.preventDefault();
    setResult(formatWritten(attempt) === formatWritten(answer) ? "correct" : "incorrect");
  }}>
    {mode === "listen" && <div className="row-french">
      <strong>Listen, then write what you hear.</strong><AudioControls fr={item.fr} label="dictation prompt" />
    </div>}
    {mode !== "listen" && <p><strong>English</strong> {item.en}</p>}
    {mode === "build" ? <>
      <div className="word-bank answer-bank" aria-label="Your sentence">
        {sequence.length === 0 && <span className="muted">Choose words to build your sentence.</span>}
        {sequence.map((position) => <button type="button" className="btn small" lang="fr" key={position}
          onClick={() => { setSequence(sequence.filter((entry) => entry !== position)); setResult(null); }}>
          {tokens[position]}
        </button>)}
      </div>
      <div className="word-bank" aria-label="Available words">
        {bank.map(({ word, position }) => <button type="button" className="btn small" key={position} lang="fr"
          disabled={sequence.includes(position)} onClick={() => { setSequence([...sequence, position]); setResult(null); }}>
          {word}
        </button>)}
      </div>
    </> : <>
      {mode === "fill" && <French>{display}</French>}
      <label className="grid gap-2">Your French answer
        <input lang="fr" autoComplete="off" spellCheck={false} value={text}
          onChange={(event) => { setText(event.target.value); setResult(null); }} />
      </label>
    </>}
    <div className="flex flex-wrap gap-2">
      <button className="btn primary" type="submit" disabled={!attempt.trim()}>Check answer</button>
      {result && <button className="btn" type="button" onClick={() => { setResult(null); setText(""); setSequence([]); }}>
        <RotateCcw size={15} /> Try again
      </button>}
    </div>
    {result && <div role="status" className="practice-result">
      <strong>{result === "correct" ? "Correct" : "Compare your answer with the model"}</strong>
      <ExpressionRow item={item} showEnglish />
    </div>}
  </form>;
}

function Match({ items }: { items: Phrase[] }) {
  const [answers, setAnswers] = useState<string[]>([]);
  const [checked, setChecked] = useState(false);
  const meanings = items.map((item) => item.en).sort();
  const correct = items.filter((item, index) => item.en === answers[index]).length;
  return <form className="grid gap-3" onSubmit={(event) => { event.preventDefault(); setChecked(true); }}>
    <p>Choose the English meaning for each French expression.</p>
    {items.map((item, index) => <div key={item.fr} className="match-row">
      <div className="row-french"><French>{item.fr}</French><AudioControls fr={item.fr} /></div>
      <select aria-label={"Meaning of " + item.fr} value={answers[index] ?? ""} onChange={(event) => {
        const next = [...answers];
        next[index] = event.target.value;
        setAnswers(next);
        setChecked(false);
      }}>
        <option value="">Choose a meaning</option>
        {meanings.map((meaning) => <option key={meaning}>{meaning}</option>)}
      </select>
      {checked && <p className="muted text-sm">{item.en === answers[index] ? "Correct" : "Correct meaning: " + item.en}</p>}
    </div>)}
    <button className="btn primary justify-self-start" disabled={items.some((_, index) => !answers[index])}>Check matches</button>
    {checked && <p role="status">{correct} of {items.length} matched correctly.</p>}
  </form>;
}

const ordinary = [
  ["review", "Reviewed the vocabulary and model phrases"],
  ["audio", "Listened and repeated aloud"],
  ["role", "Practiced the seller’s role"],
  ["exam", "Completed the daily quiz"],
];
const capstone = [
  ["hello", "Opened and checked the timing"],
  ["manager", "Found the decision-maker"],
  ["discovery", "Asked a discovery question"],
  ["demo", "Explained or demonstrated the card"],
  ["price", "Stated the price and terms clearly"],
  ["close", "Confirmed the outcome and next step"],
];

export function LessonChecklist({ day, done, toggle }: {
  day: number; done: string[]; toggle: (key: string) => void;
}) {
  const isFinal = day === lessons.length;
  const tasks = isFinal ? capstone : ordinary;
  return <div className="grid gap-2">
    {assessments.includes(day) && <p className="muted">
      {isFinal
        ? "Run three visits aloud: a sale, an agreed follow-up, and a refusal. Check the skills you demonstrated, then repeat the ones you missed."
        : "Run the dialogue from memory. Ask a partner to change the shopkeeper’s reply, or choose another situation after your first pass."}
    </p>}
    {tasks.map(([key, label]) => <label key={key} className="checklist-item">
      <input type="checkbox" checked={done.includes(key)} onChange={() => toggle(key)} />{label}
    </label>)}
    <p className="muted text-sm"><Check size={16} className="inline mr-1" />{tasks.filter(([key]) => done.includes(key)).length} of {tasks.length} steps checked</p>
  </div>;
}

export function ExportControls({ lesson, day }: { lesson: Lesson; day: number }) {
  function download() {
    const cell = (value: string) => '"' + value.replaceAll('"', '""') + '"';
    const rows = [["French", "English", "Topic"], ...lesson.items.filter((item) => item.type !== "R")
      .map((item) => [item.fr, item.en, themes[day - 1]])];
    const csv = rows.map((row) => row.map(cell).join(",")).join("\r\n");
    const url = URL.createObjectURL(new Blob(["\uFEFF", csv], { type: "text/csv;charset=utf-8" }));
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = "bonjour-commerce-day-" + day + ".csv";
    anchor.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  return <div className="flex flex-wrap gap-2 no-print">
    <button className="btn small" type="button" onClick={download}><ArrowDownToLine size={16} /> Download revision sheet</button>
    <button className="btn small" type="button" onClick={() => window.print()}><Printer size={16} /> Print lesson</button>
  </div>;
}
