import { useEffect, useRef, useState } from "react";
import { Ear, Loader2, Mic, Square } from "lucide-react";
import type { Character } from "@/lib/character";
import { answerCharacterQuestion } from "@/lib/voice-assistant";

type VoiceState = "idle" | "listening" | "processing" | "speaking";
const LABELS: Record<VoiceState, string> = {
  idle: "A la orden",
  listening: "Escuchando",
  processing: "Un momento",
  speaking: "Respondiendo",
};

type SpeechResultEvent = { results: ArrayLike<ArrayLike<{ transcript: string }>> };
type SpeechErrorEvent = { error: string };
type BrowserSpeechRecognition = {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((event: SpeechResultEvent) => void) | null;
  onerror: ((event: SpeechErrorEvent) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
};
type BrowserSpeechRecognitionConstructor = new () => BrowserSpeechRecognition;
type SpeechWindow = Window & {
  SpeechRecognition?: BrowserSpeechRecognitionConstructor;
  webkitSpeechRecognition?: BrowserSpeechRecognitionConstructor;
};

export function VoiceButton({ character }: { character: Character }) {
  const [state, setState] = useState<VoiceState>("idle");
  const [notice, setNotice] = useState("Tap the button and ask about your character.");
  const [error, setError] = useState("");
  const recognitionRef = useRef<BrowserSpeechRecognition | null>(null);
  const stateRef = useRef<VoiceState>("idle");

  const updateState = (next: VoiceState) => {
    stateRef.current = next;
    setState(next);
  };

  const speak = (message: string) => {
    if (!("speechSynthesis" in window) || typeof SpeechSynthesisUtterance === "undefined") {
      setNotice(message);
      updateState("idle");
      return;
    }
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(message);
    utterance.lang = navigator.language || "en-US";
    utterance.rate = 1;
    utterance.onend = () => updateState("idle");
    utterance.onerror = () => updateState("idle");
    updateState("speaking");
    window.speechSynthesis.speak(utterance);
  };

  const handleTranscript = (transcript: string) => {
    updateState("processing");
    setError("");
    setNotice(`You said: “${transcript}”`);
    const answer = answerCharacterQuestion(character, transcript);
    if ("error" in answer) {
      setError(answer.error);
      speak(answer.error);
    } else {
      setNotice(answer.text);
      speak(answer.text);
    }
  };

  const startListening = () => {
    const SpeechRecognition = (window as SpeechWindow).SpeechRecognition ?? (window as SpeechWindow).webkitSpeechRecognition;
    if (!SpeechRecognition) {
      const message = "Speech recognition is not available in this browser. Please try the latest version of Chrome on Android.";
      setError(message);
      setNotice(message);
      return;
    }
    if (!("speechSynthesis" in window)) {
      setError("Speech output is not available in this browser.");
    }
    setError("");
    setNotice("Listening. Ask about your hit points, armor class, inventory, level, or spell slots.");
    const recognition = new SpeechRecognition();
    recognition.lang = navigator.language || "en-US";
    recognition.continuous = false;
    recognition.interimResults = false;
    recognition.onresult = (event) => {
      const transcript = event.results[0]?.[0]?.transcript?.trim() ?? "";
      handleTranscript(transcript);
    };
    recognition.onerror = (event) => {
      const messages: Record<string, string> = {
        "not-allowed": "Microphone permission was denied. Allow microphone access in your browser settings.",
        "service-not-allowed": "The browser speech recognition service is unavailable.",
        "no-speech": "I didn't hear anything. Please try again.",
        "audio-capture": "I couldn't access a microphone.",
        network: "The browser speech recognition service needs a network connection or is unavailable.",
      };
      const message = messages[event.error] ?? "I couldn't understand that. Please try again.";
      setError(message);
      setNotice(message);
      updateState("idle");
    };
    recognition.onend = () => {
      if (stateRef.current === "listening") updateState("idle");
    };
    recognitionRef.current = recognition;
    try {
      updateState("listening");
      recognition.start();
    } catch {
      setError("I couldn't start listening. Please try again.");
      setNotice("I couldn't start listening. Please try again.");
      updateState("idle");
    }
  };

  const activate = () => {
    if (state === "listening") {
      recognitionRef.current?.stop();
      updateState("idle");
      return;
    }
    if (state === "speaking") {
      window.speechSynthesis?.cancel();
      updateState("idle");
      return;
    }
    if (state === "processing") return;
    startListening();
  };

  useEffect(() => () => {
    recognitionRef.current?.abort();
    if ("speechSynthesis" in window) window.speechSynthesis.cancel();
  }, []);

  const Icon = state === "listening" ? Ear : state === "processing" || state === "speaking" ? Loader2 : Mic;
  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-0 z-40 flex flex-col items-center gap-2 bg-linear-to-t from-background via-background/95 to-transparent px-4 pb-4 pt-6">
      <div className="pointer-events-auto max-w-md text-center" aria-live="polite" aria-atomic="true">
        <p className="text-sm">{notice}</p>
        {error && <p className="text-sm font-semibold text-destructive">{error}</p>}
      </div>
      <button
        type="button"
        data-state={state}
        aria-label={state === "listening" ? "Stop listening" : state === "speaking" ? "Stop speaking" : "A la orden. Start voice assistant"}
        aria-live="off"
        onClick={activate}
        className="squire-voice pointer-events-auto flex min-h-20 w-full max-w-md items-center justify-center gap-3 font-display text-4xl font-bold sm:text-5xl"
      >
        <Icon aria-hidden className={`size-8 shrink-0 ${state === "processing" || state === "speaking" ? "motion-safe:animate-spin" : ""}`} />
        <span>{state === "listening" ? "Escuchando" : state === "processing" ? "Un momento" : state === "speaking" ? "Respondiendo" : LABELS.idle}</span>
        {state === "listening" && <Square aria-hidden className="size-5" />}
      </button>
    </div>
  );
}
