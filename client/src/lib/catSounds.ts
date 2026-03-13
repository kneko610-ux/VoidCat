import meowUrl from "@assets/Meow_1772941933225.wav";
import alertMeowUrl from "@assets/Alert_Meow_1772941933225.wav";
import annoyedMeowUrl from "@assets/Annoyed_Meow_1772941933224.wav";
import screamingCatUrl from "@assets/Screaming_Cat_1772941933224.mp3";
import purrMeowUrl from "@assets/Purr-Meow_1772941933224.wav";
import catEatingUrl from "@assets/Cat_Eating_1772941933223.wav";

type SoundId = "meow" | "alert" | "annoyed" | "scream" | "purr" | "eating";

const SOUND_URLS: Record<SoundId, string> = {
  meow: meowUrl,
  alert: alertMeowUrl,
  annoyed: annoyedMeowUrl,
  scream: screamingCatUrl,
  purr: purrMeowUrl,
  eating: catEatingUrl,
};

const MOOD_TO_SOUND: Record<string, SoundId> = {
  neutral: "meow",
  curious: "meow",
  alert: "alert",
  hunting: "alert",
  angry: "annoyed",
  cry: "scream",
  sad: "meow",
  euphoric: "purr",
  fluffy: "purr",
  void: "scream",
  knife: "annoyed",
  long: "meow",
};

const COOLDOWN_MS: Record<string, number> = {
  mood: 5000,
  chat: 4000,
  feed: 0,
};

let muted = false;
let hasInteracted = false;
const lastPlayTimes: Record<string, number> = {};
const audioCache: Partial<Record<SoundId, HTMLAudioElement>> = {};

export function initAudio(): void {
  if (hasInteracted) return;
  hasInteracted = true;
}

if (typeof window !== "undefined") {
  const handler = () => {
    initAudio();
    window.removeEventListener("click", handler);
    window.removeEventListener("touchstart", handler);
    window.removeEventListener("keydown", handler);
  };
  window.addEventListener("click", handler);
  window.addEventListener("touchstart", handler);
  window.addEventListener("keydown", handler);
}

function getAudio(id: SoundId): HTMLAudioElement {
  if (!audioCache[id]) {
    audioCache[id] = new Audio(SOUND_URLS[id]);
    audioCache[id]!.volume = 0.4;
  }
  return audioCache[id]!;
}

function playSound(id: SoundId, trigger: string): void {
  if (muted || !hasInteracted) return;
  const now = Date.now();
  const cooldown = COOLDOWN_MS[trigger] ?? 3000;
  if (cooldown > 0 && now - (lastPlayTimes[trigger] || 0) < cooldown) return;
  lastPlayTimes[trigger] = now;

  const audio = getAudio(id);
  audio.currentTime = 0;
  audio.volume = 0.4;
  audio.play().catch(() => {});
}

export function playForMood(mood: string): void {
  const soundId = MOOD_TO_SOUND[mood] || "meow";
  playSound(soundId, "mood");
}

export function playEating(): void {
  playSound("eating", "feed");
}

export function playMeow(): void {
  playSound("meow", "chat");
}

export function toggleMute(): boolean {
  initAudio();
  muted = !muted;
  return muted;
}

export function isMuted(): boolean {
  return muted;
}

export function setMuted(value: boolean): void {
  muted = value;
}
