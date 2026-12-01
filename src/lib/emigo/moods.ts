/** Mood vocabulary shared by the web panel, the API and the Android client. */
import type { MoodId } from "./types";

export const MOODS: MoodId[] = ["radiant", "good", "steady", "tired", "low"];

export const MOOD_LABELS: Record<MoodId, string> = {
  radiant: "Radiant",
  good: "Good",
  steady: "Steady",
  tired: "Tired",
  low: "Low",
};

export const PROMPTS = [
  "What made you smile today?",
  "Where would we go tomorrow if distance didn't exist?",
  "One small thing you'd have liked to share today.",
  "A song that felt like us this week.",
  "What are you looking forward to this month?",
  "Something you're carrying that I could help with.",
  "Describe our next reunion in one sentence.",
  "A memory of us you replayed today.",
  "What do you need a little more of from me lately?",
  "The best part of your morning.",
  "Something new you noticed about yourself.",
  "A tiny plan for our next call.",
  "What would make this week gentler for you?",
  "A photo you'd send me right now, described in words.",
];
