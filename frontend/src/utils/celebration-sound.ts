// Celebration sound — synthesized via Web Audio API.
// No external file needed. Plays a cheerful 5-note arpeggio + sparkle.
// On native (Expo Go / standalone) this is a no-op for now; Darya gets it on web (the PWA).
import { Platform } from "react-native";

let _played = false;

export function resetCelebration() {
  _played = false;
}

export function playCelebration() {
  if (_played) return;
  _played = true;

  if (Platform.OS !== "web") return; // PWA / Safari path only

  try {
    // @ts-ignore - web-only
    const Ctx = (globalThis as any).AudioContext || (globalThis as any).webkitAudioContext;
    if (!Ctx) return;
    const ctx = new Ctx();

    // Safari iOS: resume context if suspended (it usually is on first user interaction)
    if (ctx.state === "suspended") {
      ctx.resume().catch(() => {});
    }

    const now = ctx.currentTime;

    // Master gain to keep things soft (not jarring)
    const master = ctx.createGain();
    master.gain.value = 0.18;
    master.connect(ctx.destination);

    // Helper: play a note with a soft attack/decay envelope
    const note = (freq: number, start: number, duration: number, type: OscillatorType = "sine") => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.value = freq;
      // Envelope
      gain.gain.setValueAtTime(0.0001, now + start);
      gain.gain.exponentialRampToValueAtTime(0.9, now + start + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + start + duration);
      osc.connect(gain);
      gain.connect(master);
      osc.start(now + start);
      osc.stop(now + start + duration + 0.05);
    };

    // C major ascending arpeggio: C5, E5, G5, C6, E6 — feels celebratory
    note(523.25, 0.00, 0.28); // C5
    note(659.25, 0.12, 0.28); // E5
    note(783.99, 0.24, 0.28); // G5
    note(1046.5, 0.36, 0.34); // C6
    note(1318.5, 0.50, 0.55); // E6

    // Sparkle layer — high triangle tones for shimmer
    note(2093.0, 0.18, 0.18, "triangle"); // C7 ping
    note(2637.0, 0.42, 0.18, "triangle"); // E7 ping
    note(3135.96, 0.66, 0.30, "triangle"); // G7 fade

    // Soft cleanup (close context after ~2s to free resources)
    setTimeout(() => {
      try { ctx.close(); } catch {}
    }, 2200);
  } catch {
    // Silently ignore — audio is a nice-to-have, never block the visual
  }
}
