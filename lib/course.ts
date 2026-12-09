import week1 from "../content/week-1.json";
import week2 from "../content/week-2.json";
import week3 from "../content/week-3.json";
import week4 from "../content/week-4.json";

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

export const themes = [
  "Greetings & politeness", "Introductions", "Shop types & titles", "Numbers & prices",
  "Questions", "Common responses", "First visit review", "Review cards", "NFC technology",
  "QR codes", "Google reviews", "Business benefits", "Product demonstration", "Demo review",
  "Customer interactions", "Shop managers", "Business needs", "Sales expressions", "Prices & discounts",
  "Customer objections", "Sales role-play", "Negotiation", "Technical questions", "Comparing options",
  "Customization & delivery", "Closing", "Payment & orders", "Follow-up", "Advanced practice", "Final examination",
];
export const uniqueItems = [...new Map([...allItems].reverse().map((item) => [item.type + ":" + cardKey(item.fr), item])).values()].reverse();
export const interpretations = new Map(uniqueItems.map((item) => [cardKey(item.fr), item]));
export const assessments = [7, 14, 21, 30];
export function formatWritten(text: string) {
  return text.toLowerCase().normalize("NFC").replace(/[’‘]/g, "'").replace(/[^\p{L}\p{N}\s'-]/gu, "").replace(/\s+/gu, " ").trim();
}

export function usageFor(fr: string) {
  const item = interpretations.get(cardKey(fr));
  const vocabulary = item?.type === "V";
  const article = fr.toLowerCase().match(/^(un|une|le|la)\s+/u)?.[1];
  const gender = vocabulary && article ? (article === "un" || article === "le" ? "Masculine" : "Feminine") : undefined;
  const search = normalize(fr.replace(/^(un|une|le|la|les|des)\s+/iu, "").replace(/^l[’']/iu, ""));
  const examples = item ? lessons[item.day - 1].items : [];
  const example = vocabulary
    ? examples.find((entry) => (entry.type === "S" || entry.type === "R") && normalize(entry.fr).includes(search))
    : undefined;
  return { item, gender, example, theme: item ? themes[item.day - 1] : undefined };
}
