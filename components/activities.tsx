"use client";

import { useContext, useEffect, useState, type ReactNode } from "react";
import { BookOpen, Check, ChevronLeft, ChevronRight, CircleHelp, ClipboardCheck, Clock3, Layers3, MessageCircle, Search, Shuffle, X } from "lucide-react";
import { allItems, assessments, cardKey, lessons, normalize, themes, uniqueItems, usageFor, type Category, type Expression, type Lesson } from "@/lib/course";
import type { Card, Progress, Rating } from "@/lib/progress";
import { AudioControls, ExpressionRow, French, StudyContext } from "./study";
import { ExportControls, LessonChecklist, Practice } from "./practice";

export function Panel({ title, icon, children, id }: {
  title: string; icon: ReactNode; children: ReactNode; id?: string;
}) {
  return <section className="panel" id={id}>
    <header className="panel-head"><span className="section-icon">{icon}</span><h2>{title}</h2></header>
    {children}
  </section>;
}

export function LessonView({ lesson, day, complete, best, markComplete, record, change, checklist, toggle }: {
  lesson: Lesson; day: number; complete: boolean; best?: number; markComplete: () => void;
  record: (score: number) => void; change: (day: number) => void;
  checklist: string[]; toggle: (step: string) => void;
}) {
  const vocab = lesson.items.filter((item) => item.type === "V");
  const phrases = lesson.items.filter((item) => item.type === "P");
  const sentences = lesson.items.filter((item) => item.type === "S");
  const previous = day > 1 ? lessons[day - 2].items.filter((item) => item.type === "V").slice(0, 3) : [];
  return <>
    <section className="lesson-hero">
      <div className="hero-copy">
        <p className="hero-label"><span /> DAY {String(day).padStart(2, "0")} / 30</p>
        <h1>{lesson.title}</h1>
        <p>{lesson.goal}</p>
        <p className="hero-duration"><Clock3 size={16} /> {lesson.minutes} minutes</p>
        <a href={"#day/" + day} className="btn hero-btn" onClick={(event) => {
          event.preventDefault();
          document.getElementById("lesson-expressions")?.scrollIntoView({ behavior: "smooth" });
        }}>Start lesson <ChevronRight size={17} /></a>
      </div>
      <span className="hero-art" aria-hidden="true"><MessageCircle /><MessageCircle /></span>
    </section>
    <div className="lesson-tools">
      <div className="dialogue-actions">
        {[["lesson-expressions", "Expressions"], ["lesson-practice", "Exercises"], ["lesson-quiz", "Quiz"],
          ["lesson-speaking", "Speaking challenge"]].map(([id, label]) => <button key={id} type="button" className="btn small"
            onClick={() => document.getElementById(id)?.scrollIntoView({ behavior: "smooth" })}>{label}</button>)}
      </div>
      <ExportControls lesson={lesson} day={day} />
    </div>
    <div className="lesson-grid">
      <div className="grid min-w-0 content-start gap-5">
        <Panel title="Key expressions" icon={<BookOpen size={19} />} id="lesson-expressions">
          <p className="panel-intro">Listen at either speed, then say each expression aloud.</p>
          {previous.length > 0 && <details className="study-section">
            <summary>Review yesterday’s words</summary>
            {previous.map((item) => <ExpressionRow key={item.id} item={item} phonetic />)}
          </details>}
          <details className="study-section" open>
            <summary>Vocabulary <span>{vocab.length}</span></summary>
            {vocab.map((item) => <ExpressionRow key={item.id} item={item} phonetic />)}
          </details>
          <details className="study-section">
            <summary>Phrases <span>{phrases.length}</span></summary>
            {phrases.map((item) => <ExpressionRow key={item.id} item={item} />)}
          </details>
          <details className="study-section">
            <summary>Sentences <span>{sentences.length}</span></summary>
            {sentences.map((item) => <ExpressionRow key={item.id} item={item} />)}
          </details>
        </Panel>
        <Panel title="Shop dialogue" icon={<MessageCircle size={19} />}>
          <p className="panel-intro">{lesson.setting} · {lesson.personality} shopkeeper</p>
          <Dialogue lesson={lesson} />
        </Panel>
        <Panel title="Practice exercises" icon={<ClipboardCheck size={19} />} id="lesson-practice">
          <Practice lesson={lesson} day={day} />
        </Panel>
      </div>
      <div className="grid min-w-0 content-start gap-5">
        <Panel title="Grammar" icon={<BookOpen size={19} />}>
          <h3>{lesson.grammar.title}</h3>
          <p className="panel-intro">{lesson.grammar.notes}</p>
          {lesson.grammar.examples.map((item) => <ExpressionRow key={item.fr} item={item} />)}
        </Panel>
        <Panel title="Quick quiz" icon={<CircleHelp size={19} />} id="lesson-quiz">
          <Quiz lesson={lesson} day={day} record={record} best={best} />
        </Panel>
        <Panel title="Practice flashcards" icon={<Layers3 size={19} />}>
          <LessonFlashcards items={[...vocab.slice(0, 4), ...sentences.slice(0, 2)]} />
        </Panel>
        <Panel title="Speaking challenge" icon={<MessageCircle size={19} />} id="lesson-speaking">
          <p className="panel-intro">{lesson.coach}</p>
          <a className="btn small" href={"#situations/" + day}>Open role-play</a>
        </Panel>
        <Panel title="Lesson checklist" icon={<Check size={19} />}>
          <p className="panel-intro">{lesson.goal}</p>
          <LessonChecklist day={day} done={checklist} toggle={toggle} />
        </Panel>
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

export function Quiz({ lesson, day, best, record }: { lesson: Lesson; day: number; best?: number; record: (score: number) => void }) {
  const questions = questionsFor(lesson, day);
  if (assessments.includes(day)) {
    const start = day === 30 ? 1 : day - 6;
    questions.push(...[start, start + 2, day - 1].map((number) =>
      questionsFor(lessons[number - 1], number).at(-1)!,
    ));
  }
  const [index, setIndex] = useState(0);
  const [choice, setChoice] = useState<number | null>(null);
  const [answers, setAnswers] = useState<number[]>([]);
  const right = answers.filter((answer, position) => answer === questions[position].correct).length;
  const question = questions[index];

  if (!question) return <div className="grid gap-3">
    <strong role="status">Quiz complete · {right} of {questions.length} correct</strong>
    {best !== undefined && <p className="muted">Best score {best}%</p>}
    <details className="study-section">
      <summary>Review your answers</summary>
      {questions.map((entry, position) => {
        const correct = entry.choices[entry.correct];
        return <div key={position} className="weekly-result">
          <strong>{position + 1}. {answers[position] === entry.correct ? "Correct" : "Needs review"}</strong>
          {entry.target && <ExpressionRow item={entry.target} showEnglish />}
          {typeof correct === "string" ? <p>{correct}</p> : <ExpressionRow item={correct} showEnglish />}
          {typeof correct !== "string" && <p className="muted text-sm">{entry.feedback}</p>}
        </div>;
      })}
    </details>
    <button className="btn justify-self-start" onClick={() => { setChoice(null); setAnswers([]); setIndex(0); }}>Try again</button>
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
              setAnswers([...answers, optionIndex]);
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
  const context = useContext(StudyContext)!;
  const [english, setEnglish] = useState(context.english);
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

export function Library({ section, progress }: { section: keyof typeof library; progress: Progress }) {
  const [search, setSearch] = useState("");
  const [day, setDay] = useState(0);
  const [status, setStatus] = useState("all");
  const { title, intro, type } = library[section];
  const matches = (day ? allItems : uniqueItems).filter((item) => {
    const key = cardKey(item.fr);
    const card = progress.deck[key];
    const learned = progress.recalled.includes(key);
    const states: Record<string, boolean> = { all: true, learned, saved: Boolean(card),
      difficult: card?.rating === "again" || card?.rating === "hard", new: !learned };
    return item.type === type && (!day || item.day === day) && states[status]
      && normalize(item.fr + " " + item.en).includes(normalize(search));
  });
  return <>
    <ViewHeading title={title} text={intro} />
    <div className="filters">
      <label className="searchbox"><Search size={18} aria-hidden="true" />
        <input type="search" aria-label="Search French or English" placeholder="Search French or English"
          value={search} onChange={(event) => setSearch(event.target.value)} />
      </label>
      <DaySelect day={day} change={setDay} all topics={type === "V"} />
      <select aria-label="Filter by learning status" value={status} onChange={(event) => setStatus(event.target.value)}>
        <option value="all">All learning statuses</option>
        <option value="learned">Recalled correctly</option>
        <option value="saved">Saved to flashcards</option>
        <option value="difficult">Needs revision</option>
        <option value="new">Not yet recalled</option>
      </select>
    </div>
    <section className="panel">
      <p className="muted text-sm" role="status">{matches.length} {matches.length === 1 ? "result" : "results"}</p>
      {matches.map((item) => <ExpressionRow key={item.id} item={item} day={item.day} phonetic={type === "V"} />)}
      {!matches.length && <p className="py-5">Try a different search or lesson.</p>}
    </section>
  </>;
}

export function DaySelect({ day, change, all = false, topics = false }: {
  day: number; change: (day: number) => void; all?: boolean; topics?: boolean;
}) {
  return <select value={day} onChange={(event) => change(Number(event.target.value))} aria-label="Filter by lesson">
    {all && <option value={0}>{topics ? "All topics" : "All lessons"}</option>}
    {lessons.map((lesson, index) => <option key={lesson.title} value={index + 1}>
      Day {index + 1} · {topics ? themes[index] : lesson.title}
    </option>)}
  </select>;
}

export function ViewHeading({ title, text }: { title: string; text: string }) {
  return <header className="view-heading"><h1>{title}</h1><p>{text}</p></header>;
}

export function Situations({ day, change }: { day: number; change: (day: number) => void }) {
  const lesson = lessons[day - 1];
  return <>
    <ViewHeading title="Situations" text="Take the seller’s role and practice responding out loud." />
    <div className="filters"><DaySelect day={day} change={change} /></div>
    <Panel title={lesson.title} icon={<MessageCircle size={20} />}>
      <p className="scene-context">{lesson.setting} · {lesson.personality} shopkeeper</p>
      <p className="panel-intro">{lesson.goal}</p>
      <Dialogue key={day} lesson={lesson} practice />
    </Panel>
  </>;
}

function LessonFlashcards({ items }: { items: Expression[] }) {
  const [index, setIndex] = useState(0);
  const [revealed, setRevealed] = useState(false);
  return <div className="flashcard">
    <p className="muted text-sm">Card {index + 1} of {items.length}</p>
    <ExpressionRow item={items[index]} showEnglish={revealed} phonetic={revealed} />
    <div className="flex flex-wrap gap-2">
      <button className="btn small" aria-expanded={revealed} onClick={() => setRevealed(!revealed)}>
        {revealed ? "Hide translation" : "Show translation"}
      </button>
      <button className="btn small" onClick={() => { setIndex((index + 1) % items.length); setRevealed(false); }}>Next practice card</button>
    </div>
  </div>;
}

const ratings: { id: Rating; label: string }[] = [
  { id: "again", label: "Again" }, { id: "hard", label: "Hard" },
  { id: "good", label: "Good" }, { id: "easy", label: "Easy" },
];

export function Flashcards({ cards, review }: { cards: Card[]; review: (card: Card, rating: Rating) => void }) {
  const [mode, setMode] = useState<"due" | "all">("due");
  const [flipped, setFlipped] = useState(false);
  const [index, setIndex] = useState(0);
  const [day, setDay] = useState(0);
  const [week, setWeek] = useState(0);
  const [difficulty, setDifficulty] = useState("all");
  const [shuffle, setShuffle] = useState<string[]>([]);
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 15_000);
    return () => clearInterval(timer);
  }, []);
  const available = cards.filter((card) => {
    const { item } = usageFor(card.fr);
    const chapter = item ? Math.min(4, Math.ceil(item.day / 7)) : 0;
    return (!day || item?.day === day) && (!week || chapter === week)
      && (difficulty === "all" || difficulty === (card.rating ?? "new"));
  });
  const due = available.filter((card) => card.due <= now);
  const active = mode === "due" ? due : available;
  const queue = shuffle.length ? [...active].sort((a, b) => shuffle.indexOf(a.fr) - shuffle.indexOf(b.fr)) : active;
  const position = queue.length ? index % queue.length : 0;
  const card = queue[position];
  const usage = card && flipped ? usageFor(card.fr) : null;

  function reset() { setFlipped(false); setIndex(0); }
  function move(step: number) {
    setFlipped(false);
    setIndex((position + step + queue.length) % queue.length);
  }

  return <>
    <ViewHeading title="Flashcards" text="Review your saved expressions and recall them before revealing the translation." />
    <Panel title="Your deck" icon={<Layers3 size={19} />}>
      <div className="filters">
        <DaySelect day={day} change={(number) => { setDay(number); reset(); }} all topics />
        <select aria-label="Filter by week" value={week} onChange={(event) => { setWeek(Number(event.target.value)); reset(); }}>
          <option value={0}>All weeks</option>{[1, 2, 3, 4].map((number) => <option key={number} value={number}>Week {number}</option>)}
        </select>
        <select aria-label="Filter by difficulty" value={difficulty} onChange={(event) => { setDifficulty(event.target.value); reset(); }}>
          <option value="all">All difficulties</option><option value="new">New cards</option>
          {ratings.map(({ id, label }) => <option key={id} value={id}>{label}</option>)}
        </select>
      </div>
      <div className="dialogue-actions">
        <button className="btn small" aria-pressed={mode === "due"} onClick={() => { setMode("due"); reset(); }}>Due ({due.length})</button>
        <button className="btn small" aria-pressed={mode === "all"} onClick={() => { setMode("all"); reset(); }}>All cards ({available.length})</button>
        <button className="btn small" disabled={queue.length < 2} onClick={() => {
          const order = queue.map((item) => ({ fr: item.fr, order: Math.random() })).sort((a, b) => a.order - b.order);
          setShuffle(order.map((entry) => entry.fr)); reset();
        }}><Shuffle size={15} /> Shuffle</button>
      </div>
      {card ? <>
        <div className={"flashcard " + (flipped ? "flipped" : "")}>
          <p className="muted text-sm">Card {position + 1} of {queue.length}</p>
          <ExpressionRow item={card} showEnglish={flipped} phonetic={flipped} />
          {usage?.theme && <p className="muted text-sm my-2">{[usage.gender, usage.theme].filter(Boolean).join(" · ")}</p>}
          {usage?.example && <ExpressionRow item={usage.example} showEnglish />}
          <button className="btn" aria-expanded={flipped} onClick={() => setFlipped(!flipped)}>{flipped ? "Hide meaning" : "Reveal meaning"}</button>
        </div>
        <div className="flash-controls">
          <div className="flex flex-wrap gap-2">
            <button className="btn" disabled={queue.length < 2} onClick={() => move(-1)}>Previous card</button>
            <button className="btn" disabled={queue.length < 2} onClick={() => move(1)}>Next card</button>
          </div>
          {flipped && <div className="flex flex-wrap gap-2">
            {ratings.map(({ id, label }) => <button key={id} className={"btn " + (id === "good" ? "primary" : "")}
              onClick={() => {
                if (mode === "all") move(1);
                else { setFlipped(false); setIndex(Math.min(position, Math.max(0, queue.length - 2))); }
                review(card, id);
              }}>{label}</button>)}
          </div>}
        </div>
      </> : <p className="empty">
        {available.length ? "You’re caught up. Choose All cards to keep practicing."
          : cards.length ? "No cards match these filters."
          : "Select French text in a lesson or use an expression’s bookmark button to add your first card."}
      </p>}
    </Panel>
  </>;
}
