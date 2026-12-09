import { cardKey, type Expression } from "./course";

export type Card = Expression & { due: number; streak: number };
export type Progress = {
  last: number;
  complete: number[];
  deck: Record<string, Card>;
  voice: string;
  best: Record<number, number>;
  collapsed: boolean;
};

export interface ProgressStore {
  read(): Progress;
  write(progress: Progress): void;
}

export const emptyProgress: Progress = {
  last: 1, complete: [], deck: {}, voice: "", best: {}, collapsed: false,
};

const key = "bonjour-commerce-v1";

export const browserProgress: ProgressStore = {
  read() {
    try {
      const parsed = JSON.parse(window.localStorage.getItem(key) ?? "{}") ?? {};
      return {
        last: Number.isInteger(parsed.last) && parsed.last >= 1 && parsed.last <= 30 ? parsed.last : 1,
        complete: Array.isArray(parsed.complete)
          ? [...new Set<number>(parsed.complete.filter((day: unknown) =>
            typeof day === "number" && Number.isInteger(day) && day >= 1 && day <= 30))]
          : [],
        deck: Object.fromEntries(Object.values(parsed.deck ?? {}).filter(isCard)
          .map((card) => [cardKey(card.fr), card])),
        voice: typeof parsed.voice === "string" ? parsed.voice : "",
        best: Object.fromEntries(Array.from({ length: 30 }, (_, index) => {
          const day = index + 1;
          const score = parsed.best?.[day];
          return [day, Number.isInteger(score) && score >= 0 && score <= 100 ? score : undefined];
        }).filter(([, score]) => score !== undefined)),
        collapsed: parsed.collapsed === true,
      };
    } catch {
      return emptyProgress;
    }
  },
  write(progress) {
    window.localStorage.setItem(key, JSON.stringify(progress));
  },
};

function isCard(value: unknown): value is Card {
  if (typeof value !== "object" || value === null) return false;
  const item = value as Partial<Card>;
  return typeof item.fr === "string" && item.fr.trim() !== "" && typeof item.en === "string"
    && typeof item.due === "number" && Number.isFinite(item.due)
    && typeof item.streak === "number" && Number.isInteger(item.streak) && item.streak >= 0;
}

export function reviewCard(card: Card, remembered: boolean): Card {
  const streak = remembered ? card.streak + 1 : 0;
  const delay = remembered ? (2 ** Math.min(streak - 1, 4)) * 86_400_000 : 600_000;
  return { ...card, due: Date.now() + delay, streak };
}
