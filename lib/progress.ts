import { cardKey, type Expression } from "./course";

export type Rating = "again" | "hard" | "good" | "easy";
export type Card = Expression & { due: number; streak: number; rating?: Rating };
export type Progress = {
  last: number;
  complete: number[];
  deck: Record<string, Card>;
  voice: string;
  rate: number;
  best: Record<number, number>;
  collapsed: boolean;
  activity: Record<string, number>;
  scroll: Record<string, number>;
  theme: "light" | "dark";
  size: "standard" | "large";
  english: boolean;
  name: string;
  visited: boolean;
  reminder: string;
  checklist: Record<number, string[]>;
  recalled: string[];
};

export interface ProgressStore {
  read(): Progress;
  write(progress: Progress): void;
}

export const emptyProgress: Progress = {
  last: 1, complete: [], deck: {}, voice: "", rate: 1, best: {}, collapsed: false,
  activity: {}, scroll: {}, theme: "light", size: "standard", english: true, name: "",
  visited: false, reminder: "", checklist: {}, recalled: [],
};

export const STORAGE_KEY = "bonjour-commerce-v1";

export const browserProgress: ProgressStore = {
  read() {
    try {
      const parsed = JSON.parse(window.localStorage.getItem(STORAGE_KEY) ?? "{}") ?? {};
      return {
        last: Number.isInteger(parsed.last) && parsed.last >= 1 && parsed.last <= 30 ? parsed.last : 1,
        complete: Array.isArray(parsed.complete)
          ? [...new Set<number>(parsed.complete.filter((day: unknown) =>
            typeof day === "number" && Number.isInteger(day) && day >= 1 && day <= 30))]
          : [],
        deck: Object.fromEntries(Object.values(parsed.deck ?? {}).filter(isCard)
          .map((card) => [cardKey(card.fr), card])),
        voice: typeof parsed.voice === "string" ? parsed.voice : "",
        rate: typeof parsed.rate === "number" && parsed.rate >= 0.8 && parsed.rate <= 1.2 ? parsed.rate : 1,
        best: Object.fromEntries(Array.from({ length: 30 }, (_, index) => {
          const day = index + 1;
          const score = parsed.best?.[day];
          return [day, Number.isInteger(score) && score >= 0 && score <= 100 ? score : undefined];
        }).filter(([, score]) => score !== undefined)),
        collapsed: parsed.collapsed === true,
        activity: numberMap(parsed.activity),
        scroll: numberMap(parsed.scroll),
        theme: parsed.theme === "dark" ? "dark" : "light",
        size: parsed.size === "large" ? "large" : "standard",
        english: parsed.english !== false,
        name: typeof parsed.name === "string" ? parsed.name.slice(0, 60) : "",
        visited: typeof parsed.visited === "boolean" ? parsed.visited : Object.hasOwn(parsed, "last"),
        reminder: typeof parsed.reminder === "string" && /^\d{2}:\d{2}$/u.test(parsed.reminder) ? parsed.reminder : "",
        checklist: Object.fromEntries(Object.entries(parsed.checklist ?? {}).flatMap(([day, list]) => {
          return /^\d{1,2}$/u.test(day) && Array.isArray(list) && list.every((part) => typeof part === "string")
            ? [[Number(day), list as string[]] as const] : [];
        })),
        recalled: Array.isArray(parsed.recalled)
          ? parsed.recalled.filter((entry: unknown): entry is string => typeof entry === "string") : [],
      };
    } catch {
      return emptyProgress;
    }
  },
  write(progress) {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(progress));
  },
};

function isCard(value: unknown): value is Card {
  if (typeof value !== "object" || value === null) return false;
  const item = value as Partial<Card>;
  return typeof item.fr === "string" && item.fr.trim() !== "" && typeof item.en === "string"
    && typeof item.due === "number" && Number.isFinite(item.due)
    && typeof item.streak === "number" && Number.isInteger(item.streak) && item.streak >= 0;
}

export function reviewCard(card: Card, rating: Rating): Card {
  const streak = rating === "again" ? 0 : card.streak + 1;
  const days = 2 ** Math.min(Math.max(0, streak - 1), 4);
  const delay = { again: 600_000, hard: 43_200_000, good: days * 86_400_000, easy: days * 345_600_000 }[rating];
  return { ...card, due: Date.now() + delay, streak, rating };
}

function numberMap(source: unknown): Record<string, number> {
  return source !== null && typeof source === "object"
    ? Object.fromEntries(Object.entries(source).filter(([, value]) =>
      typeof value === "number" && Number.isFinite(value) && value >= 0,
    ))
    : {};
}

export function dateKey(date: Date) {
  return [date.getFullYear(), date.getMonth() + 1, date.getDate()]
    .map((number) => String(number).padStart(2, "0")).join("-");
}

export function activeStreak(progress: Progress, now: Date) {
  const date = new Date(now);
  if (!Object.hasOwn(progress.activity, dateKey(date))) date.setDate(date.getDate() - 1);
  let count = 0;
  while (Object.hasOwn(progress.activity, dateKey(date))) {
    count += 1;
    date.setDate(date.getDate() - 1);
  }
  return count;
}
