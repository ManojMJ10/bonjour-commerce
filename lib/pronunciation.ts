import ipa from "@/content/pronunciation.json";

const pronunciation: Record<string, string> = ipa;

export function phonetics(fr: string) {
  return pronunciation[fr];
}

export function pronunciationTip(fr: string) {
  const text = phonetics(fr);
  if (!text) return "Start slowly, then match the rhythm of the normal-speed audio.";
  if (/[ɑɛɔœ]̃/u.test(text)) return "For the nasal vowel, let air flow through your nose. Listen before adding a separate n or m sound.";
  if (text.includes("ʁ")) return "Listen to the French r and repeat it gently at the back of your mouth.";
  if (text.includes("y")) return "The French u sound uses rounded lips. Keep your tongue in the position you use for ee.";
  return "Say the words in one short group. Listen to the pauses and try the same rhythm at normal speed.";
}
