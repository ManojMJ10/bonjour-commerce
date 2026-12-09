import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";

const lessons = [1, 2, 3, 4].flatMap((week) =>
  JSON.parse(readFileSync(new URL("../content/week-" + week + ".json", import.meta.url), "utf8")),
);
const lines = new Set(lessons.flatMap((lesson) => [
  ...lesson.items, ...lesson.grammar.examples, ...lesson.quiz.options,
].map((item) => item.fr)));
const pronunciation = Object.fromEntries([...lines].sort().map((line) => {
  const spoken = execFileSync("espeak-ng", ["-q", "-v", "fr-fr", "--ipa=1", "--stdin"], { input: line, encoding: "utf8" });
  return [line, spoken.trim().replace(/\s+/gu, " ")];
}));
writeFileSync(new URL("../content/pronunciation.json", import.meta.url),
  JSON.stringify(pronunciation, null, 2) + "\n");
