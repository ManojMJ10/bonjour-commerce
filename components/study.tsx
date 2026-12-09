"use client";

import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { Bookmark, BookmarkCheck, Square, Turtle, Volume2, X } from "lucide-react";
import { normalize, lookup, type Expression } from "@/lib/course";
import type { Speed } from "@/lib/speech";

type StudyActions = {
  play: (text: string, speed: Speed) => void;
  playing: { text: string; speed: Speed } | null;
  study: (item: Expression) => void;
  saved: (text: string) => boolean;
};

export const StudyContext = createContext<StudyActions | null>(null);

export function AudioControls({ fr }: { fr: string }) {
  const { play, playing } = useContext(StudyContext)!;
  return <span className="audio-controls">
    {(["normal", "slow"] as const).map((speed) => {
      const active = playing?.text === fr && playing.speed === speed;
      const Icon = active ? Square : speed === "normal" ? Volume2 : Turtle;
      const label = (active ? "Stop" : speed === "normal" ? "Play" : "Play slowly") + " " + fr;
      return <button key={speed} type="button" className="icon-btn audio"
        onClick={() => play(fr, speed)} aria-label={label} title={label}>
        <Icon size={17} aria-hidden="true" />
      </button>;
    })}
  </span>;
}

export function French({ children }: { children: string }) {
  return <span className="french" lang="fr" data-french>{children}</span>;
}

export function ExpressionRow({ item, day, showEnglish = true }: {
  item: Expression; day?: number; showEnglish?: boolean;
}) {
  const { study, saved } = useContext(StudyContext)!;
  const isSaved = saved(item.fr);
  const Icon = isSaved ? BookmarkCheck : Bookmark;
  return <div className="expression-row">
    <div className="min-w-0">
      <div className="row-french"><French>{item.fr}</French><AudioControls fr={item.fr} /></div>
      {(showEnglish || day) && <div className="expression-meta">
        {showEnglish && <span>{item.en}</span>}
        {day && <span className="day-tag">Day {day}</span>}
      </div>}
    </div>
    <button className="icon-btn bookmark" type="button" onClick={() => study(item)}
      aria-label={"Study " + item.fr} title={isSaved ? "Saved to flashcards" : "Study or save to flashcards"}>
      <Icon size={18} aria-hidden="true" />
    </button>
  </div>;
}

export function Modal({ title, children, close }: { title: string; children: ReactNode; close: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current;
    const previousFocus = document.activeElement;
    dialog?.showModal();
    return () => {
      dialog?.close();
      if (previousFocus instanceof HTMLElement && previousFocus.isConnected) previousFocus.focus();
    };
  }, []);
  return <dialog ref={ref} aria-labelledby="modal-heading" onCancel={(event) => {
    event.preventDefault();
    close();
  }} onClick={(event) => { if (event.target === event.currentTarget) close(); }}>
    <div className="modal-body">
      <header className="flex items-center justify-between gap-4">
        <h2 id="modal-heading">{title}</h2>
        <button type="button" className="icon-btn" onClick={close} aria-label="Close dialog"><X size={20} /></button>
      </header>
      {children}
    </div>
  </dialog>;
}

export function StudyDialog({ item, close, save, remove }: {
  item: Expression; close: () => void; save: (item: Expression) => void; remove: (fr: string) => void;
}) {
  const { saved } = useContext(StudyContext)!;
  const [english, setEnglish] = useState(item.en);
  const isSaved = saved(item.fr);
  return <Modal title="Study expression" close={close}>
    <p className="row-french my-5"><French>{item.fr}</French><AudioControls fr={item.fr} /></p>
    <form className="grid gap-4" onSubmit={(event) => {
      event.preventDefault();
      save({ fr: item.fr, en: english.trim() });
    }}>
      <label className="grid gap-2" htmlFor="card-meaning">English meaning</label>
      <input id="card-meaning" value={english} onChange={(event) => setEnglish(event.target.value)} maxLength={250}
        placeholder="Add your own translation" required />
      <div className="flex flex-wrap gap-2">
        <button className="btn primary" type="submit" disabled={!english.trim()}>
          {isSaved ? "Update flashcard" : "Add to flashcards"}
        </button>
        {isSaved && <button className="btn" type="button" onClick={() => remove(item.fr)}>Remove flashcard</button>}
      </div>
    </form>
  </Modal>;
}

function readSelection(): Expression | null {
  const selection = window.getSelection();
  const fr = selection?.toString().replace(/\s+/gu, " ").trim() ?? "";
  if (!selection || !fr || !/\p{L}/u.test(fr) || fr.length > 240) return null;
  const ancestor = selection.getRangeAt(0).commonAncestorContainer;
  const element = ancestor instanceof Element ? ancestor : ancestor.parentElement;
  if (!element?.closest("[data-french]") || element.closest("dialog")) return null;
  const known = lookup.get(normalize(fr.replace(/[.!?…]+$/u, "")));
  return { fr, en: known?.en ?? "" };
}

export function SelectionAction({ route }: { route: string }) {
  const { study } = useContext(StudyContext)!;
  const [selection, setSelection] = useState<Expression | null>(null);
  useEffect(() => {
    const onSelection = () => setSelection(readSelection());
    document.addEventListener("selectionchange", onSelection);
    return () => document.removeEventListener("selectionchange", onSelection);
  }, []);
  return selection && <button key={route} className="btn primary selection-action" type="button"
    onPointerDown={(event) => event.preventDefault()} onClick={() => {
      study(selection);
      window.getSelection()?.removeAllRanges();
      setSelection(null);
    }}><Bookmark size={17} /> Study selected text</button>;
}
