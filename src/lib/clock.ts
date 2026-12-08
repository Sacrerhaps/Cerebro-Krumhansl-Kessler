// A playback clock for the orbit.
//
// With an audio file the clock follows the audio element, so the orbit stays in step
// with what you hear. Without audio (a chroma file loaded on its own) a timer runs at
// real time instead.
import { useCallback, useEffect, useRef, useState } from "react";

export interface Clock {
  playing: boolean;
  duration: number;
  /** Current time in seconds. Read it inside an animation frame; it does not trigger renders. */
  now: () => number;
  toggle: () => void;
  seek: (t: number) => void;
}

export function useClock(audioUrl: string | null, duration: number): Clock {
  const [playing, setPlaying] = useState(false);
  const audio = useRef<HTMLAudioElement | null>(null);
  const timer = useRef({ base: 0, startedAt: 0 });

  useEffect(() => {
    setPlaying(false);
    timer.current = { base: 0, startedAt: 0 };
    if (!audioUrl) {
      audio.current = null;
      return;
    }
    const a = new Audio(audioUrl);
    a.preload = "auto";
    a.addEventListener("ended", () => setPlaying(false));
    audio.current = a;
    return () => {
      a.pause();
      a.src = "";
      audio.current = null;
    };
  }, [audioUrl]);

  const now = useCallback(() => {
    if (audio.current) return audio.current.currentTime;
    const t = timer.current;
    return t.startedAt ? Math.min(duration, t.base + (performance.now() - t.startedAt) / 1000) : t.base;
  }, [duration]);

  // stop the timer at the end of the data
  useEffect(() => {
    if (!playing || audio.current) return;
    const id = setInterval(() => {
      if (now() >= duration) {
        timer.current = { base: duration, startedAt: 0 };
        setPlaying(false);
      }
    }, 200);
    return () => clearInterval(id);
  }, [playing, duration, now]);

  const toggle = useCallback(() => {
    if (audio.current) {
      if (playing) audio.current.pause();
      else audio.current.play().catch(() => {});
    } else if (playing) {
      timer.current = { base: now(), startedAt: 0 };
    } else {
      const base = timer.current.base >= duration ? 0 : timer.current.base;
      timer.current = { base, startedAt: performance.now() };
    }
    setPlaying(!playing);
  }, [playing, now, duration]);

  const seek = useCallback(
    (t: number) => {
      const x = Math.max(0, Math.min(duration, t));
      if (audio.current) audio.current.currentTime = x;
      else timer.current = { base: x, startedAt: timer.current.startedAt ? performance.now() : 0 };
    },
    [duration],
  );

  return { playing, duration, now, toggle, seek };
}
