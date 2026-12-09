export type Speed = "normal" | "slow";

export interface SpeechProvider {
  voices(): SpeechSynthesisVoice[];
  play(text: string, speed: Speed, voiceURI: string, finished: (error?: string) => void, rate?: number): void;
  pause(): void;
  resume(): void;
  stop(): void;
}

const locale = (voice: SpeechSynthesisVoice) => voice.lang.toLowerCase().replace(/_/g, "-");

export const browserSpeech: SpeechProvider = {
  voices() {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return [];
    return window.speechSynthesis.getVoices().filter((voice) => locale(voice).startsWith("fr"))
      .sort((a, b) => Number(locale(b) === "fr-fr") - Number(locale(a) === "fr-fr"));
  },
  play(text, speed, voiceURI, finished, rate = 1) {
    if (!("speechSynthesis" in window) || !("SpeechSynthesisUtterance" in window)) {
      finished("This browser does not support speech playback.");
      return;
    }
    const voices = this.voices();
    const voice = voices.find((entry) => entry.voiceURI === voiceURI) ?? voices.find((entry) => locale(entry) === "fr-fr");
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = voice?.lang.replace(/_/g, "-") ?? "fr-FR";
    utterance.rate = speed === "slow" ? 0.72 : rate;
    if (voice) utterance.voice = voice;
    utterance.onend = () => finished();
    utterance.onerror = (event) => {
      if (event.error === "interrupted" || event.error === "canceled") return;
      finished("French playback is unavailable. Enable a French (France) voice in your device settings and try again.");
    };
    try {
      window.speechSynthesis.speak(utterance);
    } catch {
      finished("Speech playback could not start on this device.");
    }
  },
  pause() {
    if ("speechSynthesis" in window) window.speechSynthesis.pause();
  },
  resume() {
    if ("speechSynthesis" in window) window.speechSynthesis.resume();
  },
  stop() {
    if ("speechSynthesis" in window) window.speechSynthesis.cancel();
  },
};
