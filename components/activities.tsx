"use client";

import { useEffect, useState, type ReactNode } from "react";
import { BookOpen, Check, ChevronLeft, ChevronRight, CircleHelp, Layers3, MessageCircle, Search, X } from "lucide-react";
import { allItems, lessons, normalize, type Category, type Expression, type Lesson } from "@/lib/course";
import type { Card } from "@/lib/progress";
import { AudioControls, ExpressionRow, French } from "./study";

export function Panel({ title, icon, children, id }: {
  title: string; icon: ReactNode; children: ReactNode; id?: string;
}) {
  return <section className="panel" id={id}>
    <header className="panel-head"><span className="section-icon">{icon}</span><h2>{title}</h2></header>
    {children}
  </section>;
}

export function LessonView({ lesson, day, complete, best, markComplete, record, change }: {
  lesson: Lesson; day: number; complete: boolean; best?: number; markComplete: () => void;
  record: (score: number) => void; change: (day: number) => void;
}) {
  const essential = lesson.items.filter((item) => item.type !== "R");
  return <>
    <section className="lesson-hero">
      <div className="hero-copy">
        <p className="hero-label"><span /> DAY {String(day).padStart(2, "0")} / 30</p>
        <h1>{lesson.title}</h1>
        <p>{lesson.goal}</p>
        <a href={"#day/" + day} className="btn hero-btn" onClick={(event) => {
          event.preventDefault();
          document.getElementById("lesson-expressions")?.scrollIntoView({ behavior: "smooth" });
        }}>Start lesson <ChevronRight size={17} /></a>
      </div>
      <span className="hero-art" aria-hidden="true"><MessageCircle /><MessageCircle /></span>
    </section>
    <div className="lesson-grid">
      <div className="grid min-w-0 content-start gap-5">
        <Panel title="Key expressions" icon={<BookOpen size={19} />} id="lesson-expressions">
          <p className="panel-intro">Listen at either speed, then say each expression aloud.</p>
          {essential.map((item) => <ExpressionRow key={item.id} item={item} />)}
        </Panel>
        <Panel title="Shop dialogue" icon={<MessageCircle size={19} />}>
          <Dialogue lesson={lesson} />
        </Panel>
      </div>
      <div className="grid min-w-0 content-start gap-5">
        <Panel title="Grammar" icon={<BookOpen size={19} />}>
          <h3>{lesson.grammar.title}</h3>
          <p className="panel-intro">{lesson.grammar.notes}</p>
          {lesson.grammar.examples.map((item) => <ExpressionRow key={item.fr} item={item} />)}
        </Panel>
        <Panel title="Quick quiz" icon={<CircleHelp size={19} />}>
          <Quiz lesson={lesson} day={day} record={record} best={best} />
        </Panel>
        <aside className="coach"><h2>Speaking tip</h2><p>{lesson.coach}</p></aside>
      </div>
    </div>
    <div className="lesson-footer">
      <div className="flex flex-wrap gap-2">
        {day > 1 && <button className="btn" onClick={() => change(day - 1)}><ChevronLeft size={17} /> Previous day</button>}
        {day < lessons.length && <button className="btn" onClick={() => change(day + 1)}>Next day <ChevronRight size={17} /></button>}
      </div>
      <button className="btn primary" aria-pressed={complete} onClick={markComplete}>
        <Check size={18} /> {complete ? "Completed" : "Mark complete"}
      </button>
    </div>
  </>;
}

type Question = { prompt: string; target?: Expression; choices: Array<string | Expression>; correct: number; feedback: string };

function questionsFor(lesson: Lesson, day: number): Question[] {
  const items = lesson.items.filter((item) => item.type !== "R");
  const targets = [items.find((item) => item.type === "V")!, items.find((item) => item.type === "P")!,
    items.find((item) => item.type === "S")!];
  const translationQuestions = targets.map((target, index) => {
    const pool = [...items.filter((item) => item.type === target.type), ...items];
    const choices = [...new Set(pool.map((item) => item.en).filter((en) => en !== target.en))].slice(0, 3);
    const correct = (day + index) % (choices.length + 1);
    choices.splice(correct, 0, target.en);
    return { prompt: "What does this mean in English?", target, choices, correct, feedback: target.en };
  });
  return [...translationQuestions, {
    prompt: lesson.quiz.prompt, choices: lesson.quiz.options,
    correct: lesson.quiz.correct, feedback: lesson.quiz.explanation,
  }];
}

function Quiz({ lesson, day, best, record }: { lesson: Lesson; day: number; best?: number; record: (score: number) => void }) {
  const questions = questionsFor(lesson, day);
  const [index, setIndex] = useState(0);
  const [choice, setChoice] = useState<number | null>(null);
  const [right, setRight] = useState(0);
  const question = questions[index];

  if (!question) return <div className="grid gap-3">
    <strong role="status">Quiz complete · {right} of {questions.length} correct</strong>
    {best !== undefined && <p className="muted">Best score {best}%</p>}
    <button className="btn justify-self-start" onClick={() => { setChoice(null); setRight(0); setIndex(0); }}>Try again</button>
  </div>;

  return <div className="grid gap-3">
    <p className="muted text-sm">Question {index + 1} of {questions.length}{best !== undefined && " · Best " + best + "%"}</p>
    <h3>{question.prompt}</h3>
    {question.target && <div className="row-french">
      <French>{question.target.fr}</French><AudioControls fr={question.target.fr} />
    </div>}
    <div className="grid gap-2">
      {question.choices.map((option, optionIndex) => {
        const answered = choice !== null;
        const feedback = answered && optionIndex === question.correct ? "correct" : answered && choice === optionIndex ? "wrong" : "";
        return <div key={typeof option === "string" ? option : option.fr} className={"choice " + feedback}>
          <button type="button" className="choice-button" aria-pressed={choice === optionIndex}
            aria-disabled={answered} onClick={() => {
              if (answered) return;
              setChoice(optionIndex);
              if (optionIndex === question.correct) setRight(right + 1);
            }}>
            <span className="choice-index">{String.fromCharCode(65 + optionIndex)}</span>
            <span>
              {typeof option === "string" ? option : <French>{option.fr}</French>}
              {answered && typeof option !== "string" && <span className="block text-sm muted">{option.en}</span>}
            </span>
            {feedback === "correct" && <Check size={17} aria-label="Correct answer" />}
            {feedback === "wrong" && <X size={17} aria-label="Incorrect answer" />}
          </button>
          {typeof option !== "string" && <AudioControls fr={option.fr} />}
        </div>;
      })}
    </div>
    {choice !== null && <>
      <p className="quiz-feedback" role="status"><strong>{choice === question.correct ? "Correct. " : "Review this one. "}</strong>{question.feedback}</p>
      <button className="btn primary justify-self-start" onClick={() => {
        if (index + 1 === questions.length) record(Math.round(right / questions.length * 100));
        setIndex(index + 1);
        setChoice(null);
      }}>{index + 1 === questions.length ? "See results" : "Next question"}</button>
    </>}
  </div>;
}

export function Dialogue({ lesson, practice = false }: { lesson: Lesson; practice?: boolean }) {
  const [model, setModel] = useState(!practice);
  const [english, setEnglish] = useState(true);
  const [revealed, setRevealed] = useState<string[]>([]);
  return <>
    <div className="dialogue-actions">
      <button className="btn small" aria-pressed={!model} onClick={() => setModel(false)}>Role-play</button>
      <button className="btn small" aria-pressed={model} onClick={() => setModel(true)}>Full dialogue</button>
      <button className="btn small" onClick={() => setEnglish(!english)}>{english ? "Hide English" : "Show English"}</button>
    </div>
    <ol className="dialogue">
      {lesson.items.filter((item) => item.type === "R").map((item) => {
        const yourTurn = item.role === "You";
        const hidden = yourTurn && !model && !revealed.includes(item.id);
        return <li key={item.id} className={yourTurn ? "your-turn" : ""}>
          <p className="role">{yourTurn ? "You · Seller" : item.role}</p>
          {hidden ? <div className="flex flex-wrap items-center gap-2">
            <span>Respond aloud in French.</span>
            <button type="button" className="btn small" onClick={() => setRevealed([...revealed, item.id])}>Reveal reply</button>
          </div> : <ExpressionRow item={item} showEnglish={english} />}
        </li>;
      })}
    </ol>
  </>;
}

const library: Record<"vocabulary" | "sentences" | "phrases", { title: string; intro: string; type: Category }> = {
  vocabulary: { title: "Vocabulary", intro: "Build your word bank for shop visits, demos, and sales.", type: "V" },
  sentences: { title: "Sentences", intro: "Practice complete lines you can use in a conversation.", type: "S" },
  phrases: { title: "Phrases", intro: "Find short expressions for natural, polite exchanges.", type: "P" },
};

export function Library({ section }: { section: keyof typeof library }) {
  const [search, setSearch] = useState("");
  const [day, setDay] = useState(0);
  const { title, intro, type } = library[section];
  const matches = allItems.filter((item) => item.type === type && (!day || item.day === day)
    && normalize(item.fr + " " + item.en).includes(normalize(search)));
  return <>
    <ViewHeading title={title} text={intro} />
    <div className="filters">
      <label className="searchbox"><Search size={18} aria-hidden="true" />
        <input type="search" aria-label="Search French or English" placeholder="Search French or English"
          value={search} onChange={(event) => setSearch(event.target.value)} />
      </label>
      <DaySelect day={day} change={setDay} all />
    </div>
    <section className="panel">
      <p className="muted text-sm" role="status">{matches.length} {matches.length === 1 ? "result" : "results"}</p>
      {matches.map((item) => <ExpressionRow key={item.id} item={item} day={item.day} />)}
      {!matches.length && <p className="py-5">Try a different search or lesson.</p>}
    </section>
  </>;
}

function DaySelect({ day, change, all = false }: { day: number; change: (day: number) => void; all?: boolean }) {
  return <select value={day} onChange={(event) => change(Number(event.target.value))} aria-label="Filter by lesson">
    {all && <option value={0}>All lessons</option>}
    {lessons.map((lesson, index) => <option key={lesson.title} value={index + 1}>
      Day {index + 1} · {lesson.title}
    </option>)}
  </select>;
}

function ViewHeading({ title, text }: { title: string; text: string }) {
  return <header className="view-heading"><h1>{title}</h1><p>{text}</p></header>;
}

export function Situations({ day, change }: { day: number; change: (day: number) => void }) {
  const lesson = lessons[day - 1];
  return <>
    <ViewHeading title="Situations" text="Take the seller’s role and practice responding out loud." />
    <div className="filters"><DaySelect day={day} change={change} /></div>
    <Panel title={lesson.title} icon={<MessageCircle size={20} />}>
      <p className="panel-intro">{lesson.goal}</p>
      <Dialogue key={day} lesson={lesson} practice />
    </Panel>
  </>;
}

export function Flashcards({ cards, review }: { cards: Card[]; review: (card: Card, remembered: boolean) => void }) {
  const [mode, setMode] = useState<"due" | "all">("due");
  const [flipped, setFlipped] = useState(false);
  const [index, setIndex] = useState(0);
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 15_000);
    return () => clearInterval(timer);
  }, []);
  const due = cards.filter((card) => card.due <= now);
  const queue = mode === "due" ? due : cards;
  const position = queue.length ? index % queue.length : 0;
  const card = queue[position];

  function move(step: number) {
    setFlipped(false);
    setIndex((position + step + queue.length) % queue.length);
  }

  return <>
    <ViewHeading title="Flashcards" text="Review the French you’ve saved and make it easier to recall in conversation." />
    <Panel title="Your deck" icon={<Layers3 size={19} />}>
      <div className="dialogue-actions">
        <button className="btn small" aria-pressed={mode === "due"} onClick={() => { setMode("due"); setIndex(0); setFlipped(false); }}>Due ({due.length})</button>
        <button className="btn small" aria-pressed={mode === "all"} onClick={() => { setMode("all"); setIndex(0); setFlipped(false); }}>All cards ({cards.length})</button>
      </div>
      {card ? <>
        <div className="flashcard">
          <p className="muted text-sm">Card {position + 1} of {queue.length}</p>
          <ExpressionRow item={card} showEnglish={flipped} />
          <button className="btn" aria-expanded={flipped} onClick={() => setFlipped(!flipped)}>{flipped ? "Hide meaning" : "Reveal meaning"}</button>
        </div>
        <div className="flash-controls">
          <div className="flex flex-wrap gap-2">
            <button className="btn" disabled={queue.length < 2} onClick={() => move(-1)}>Previous card</button>
            <button className="btn" disabled={queue.length < 2} onClick={() => move(1)}>Next card</button>
          </div>
          {flipped && <div className="flex flex-wrap gap-2">
            {([false, true] as const).map((remembered) => <button key={String(remembered)}
              className={"btn " + (remembered ? "primary" : "")} onClick={() => {
                if (mode === "all") move(1);
                else { setFlipped(false); setIndex(Math.min(position, Math.max(0, queue.length - 2))); }
                review(card, remembered);
              }}>{remembered ? "Got it" : "Again"}</button>)}
          </div>}
        </div>
      </> : <p className="empty">
        {cards.length ? "You’re caught up. Choose All cards to keep practicing." : "Select French text in a lesson or use an expression’s bookmark button to add your first card."}
      </p>}
    </Panel>
  </>;
}
