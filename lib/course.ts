import week1 from "@/content/week-1.json";
import week2 from "@/content/week-2.json";
import week3 from "@/content/week-3.json";
import week4 from "@/content/week-4.json";

export type Category = "V" | "P" | "S" | "R";
export type Expression = { fr: string; en: string };
export type Item = Expression & { id: string; type: Category; role?: string };
export type Lesson = {
  title: string;
  setting: string;
  personality: string;
  minutes: number;
  goal: string;
  coach: string;
  items: Item[];
  grammar: { title: string; notes: string; examples: Expression[] };
  quiz: { prompt: string; options: Expression[]; correct: number; explanation: string };
};

export const lessons = [...week1, ...week2, ...week3, ...week4] as Lesson[];
export const allItems = lessons.flatMap((lesson, index) =>
  lesson.items.map((item) => ({ ...item, day: index + 1 })),
);
export const groups = [
  { title: "French foundations", first: 1, last: 7 },
  { title: "Product presentation", first: 8, last: 14 },
  { title: "Sales conversations", first: 15, last: 21 },
  { title: "Negotiation & closing", first: 22, last: 30 },
];
export const normalize = (value: string) =>
  value.normalize("NFD").replace(/\p{Diacritic}/gu, "").replace(/[’‘]/g, "'").toLowerCase().trim();
export const cardKey = (fr: string) => "fr:" + normalize(fr);
export const lookup = new Map(
  [...allItems, ...lessons.flatMap((lesson) => lesson.grammar.examples)]
    .reverse().map((item) => [normalize(item.fr.replace(/[.!?…]+$/u, "")), item]),
);
export const numberLabel = (day: number) => String(day).padStart(2, "0");
