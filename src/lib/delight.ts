"use client";

import confetti from "canvas-confetti";

const AREA_COLORS = ["#7C6FD6", "#E0894F", "#5E9A78", "#F2C14E", "#F4A7B9"];

/** A light, short burst: a reward, not a party. Skipped when the user prefers reduced motion. */
export function celebrate() {
  void confetti({
    particleCount: 70,
    spread: 70,
    startVelocity: 32,
    gravity: 1.1,
    ticks: 160,
    scalar: 0.9,
    origin: { y: 0.65 },
    colors: AREA_COLORS,
    disableForReducedMotion: true,
  });
}

const pick = <T,>(list: T[], seed: string) => {
  let h = 0;
  for (const c of seed) h = (h * 31 + c.charCodeAt(0)) | 0;
  return list[Math.abs(h) % list.length];
};

/** Same line all day (seeded by date), different tomorrow. */
export const morningLine = (date: string) =>
  pick(
    [
      "Three things. That's all today needs from you.",
      "Clear head, short list. You've got this.",
      "Pick what matters. Let the rest wait its turn.",
      "Small steps still move you forward.",
      "One thing at a time, it all adds up.",
      "Your future self will thank you for today.",
    ],
    date,
  );

export const allDoneLine = (date: string) =>
  pick(
    [
      "Top 3 done. The rest of the day is a bonus. 🌿",
      "All three, done. Go enjoy something.",
      "That's a full day's win. Well done.",
      "Mind clear, list clear. Nice work. ✨",
      "Done and done and done. 🎉",
    ],
    date,
  );

export const progressLine = (done: number, total: number) => {
  if (done === 0) return "Start with the first one. Just that.";
  if (done === total - 1) return "One left. Almost there.";
  return "Nice. Keep the rhythm going.";
};
