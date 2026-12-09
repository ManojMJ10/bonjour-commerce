"use client";

import { useEffect, useRef, useState } from "react";
import { Mic, Square } from "lucide-react";

export function RecordingPractice() {
  const recorder = useRef<MediaRecorder | null>(null);
  const objectURL = useRef<string | null>(null);
  const alive = useRef(true);
  const [phase, setPhase] = useState<"idle" | "requesting" | "recording">("idle");
  const [clip, setClip] = useState("");
  const [seconds, setSeconds] = useState(0);
  const [error, setError] = useState("");
  const limit = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
      const active = recorder.current;
      if (active && active.state !== "inactive") active.stop();
      active?.stream.getTracks().forEach((track) => track.stop());
      if (limit.current) clearTimeout(limit.current);
      if (objectURL.current) URL.revokeObjectURL(objectURL.current);
    };
  }, []);

  useEffect(() => {
    if (phase !== "recording") return;
    const timer = setInterval(() => setSeconds((value) => value + 1), 1000);
    return () => clearInterval(timer);
  }, [phase]);

  async function record() {
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") {
      setError("Microphone recording is unavailable in this browser.");
      return;
    }
    setPhase("requesting");
    setError("");
    let stream: MediaStream | undefined;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (!alive.current) {
        stream.getTracks().forEach((track) => track.stop());
        return;
      }
      const media = new MediaRecorder(stream);
      recorder.current = media;
      const chunks: Blob[] = [];
      media.ondataavailable = ({ data }) => { if (data.size) chunks.push(data); };
      media.onstop = () => {
        if (limit.current) clearTimeout(limit.current);
        media.stream.getTracks().forEach((track) => track.stop());
        if (!alive.current) return;
        if (objectURL.current) URL.revokeObjectURL(objectURL.current);
        if (chunks.length) {
          objectURL.current = URL.createObjectURL(new Blob(chunks, { type: media.mimeType }));
          setClip(objectURL.current);
        } else {
          objectURL.current = null;
          setClip("");
          setError("No recording was captured. Check the microphone and try again.");
        }
        setPhase("idle");
      };
      media.onerror = () => {
        if (alive.current) setError("The microphone stopped unexpectedly.");
      };
      media.start();
      setSeconds(0);
      setPhase("recording");
      limit.current = setTimeout(() => { if (media.state === "recording") media.stop(); }, 60_000);
    } catch {
      stream?.getTracks().forEach((track) => track.stop());
      if (alive.current) {
        setError("Microphone access was unavailable. Check this site’s permissions or connect a microphone.");
        setPhase("idle");
      }
    }
  }

  return <section className="recording">
    <h3>Record yourself</h3>
    <p className="muted text-sm">Compare your recording with the model. Recordings stay in this dialog. Automatic pronunciation assessment is unavailable in this version.</p>
    {phase === "recording"
      ? <button className="btn small" type="button" onClick={() => recorder.current?.stop()}><Square size={15} /> Stop recording</button>
      : <button className="btn small" type="button" disabled={phase === "requesting"} onClick={record}>
        <Mic size={15} /> {phase === "requesting" ? "Requesting microphone" : clip ? "Record again" : "Start recording"}
      </button>}
    {phase === "recording" && <p role="status" className="muted text-sm">Recording · {seconds}s</p>}
    {error && <p role="alert" className="muted text-sm">{error}</p>}
    {clip && phase === "idle" && <audio src={clip} aria-label="Your pronunciation recording" controls preload="metadata" />}
  </section>;
}
