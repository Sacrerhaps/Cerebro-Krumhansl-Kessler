import { useEffect, useMemo, useRef, useState } from "react";
import TorusScene from "./components/TorusScene";
import UnrolledMap from "./components/UnrolledMap";
import ProfileChart from "./components/ProfileChart";
import { indexAt, parseChromaSequence, smoothChroma, type ChromaSequence } from "./lib/chroma";
import { useClock } from "./lib/clock";
import { PROFILE_SETS, argmax, keyName, keyScores24, topMargin, type ProfileId } from "./lib/keyProfiles";
import { NOTE_NAMES } from "./lib/keyProfiles";
import { SEATS, centerOfEffect, colRoot, orbitPath, toDegrees } from "./lib/torus";

const BASE = import.meta.env.BASE_URL;

function fmt(t: number) {
  const m = Math.floor(t / 60);
  const s = Math.floor(t % 60);
  return `${m}:${s.toString().padStart(2, "0")}`;
}

export default function App() {
  const [seq, setSeq] = useState<ChromaSequence | null>(null);
  const [audioUrl, setAudioUrl] = useState<string | null>(`${BASE}demo/demo.m4a`);
  const [sourceName, setSourceName] = useState("synthetic demo (C major to D major)");
  const [error, setError] = useState<string | null>(null);
  const [profile, setProfile] = useState<ProfileId>("krumhansl");
  const [window_, setWindow] = useState(1);
  const [liveSurface, setLiveSurface] = useState(true);
  const [hover, setHover] = useState<number | null>(null);
  const [t, setT] = useState(0);
  const objectUrl = useRef<string | null>(null);

  useEffect(() => {
    fetch(`${BASE}demo/chroma.json`)
      .then((r) => r.text())
      .then((txt) => setSeq(parseChromaSequence(txt)))
      .catch((e) => setError(String(e.message ?? e)));
  }, []);

  const profiles = PROFILE_SETS[profile];
  const duration = seq ? seq.beats[seq.beats.length - 1] + (seq.beats.length > 1 ? seq.beats[seq.beats.length - 1] - seq.beats[seq.beats.length - 2] : 1) : 0;
  const clock = useClock(audioUrl, duration);

  const frames = useMemo(() => (seq ? smoothChroma(seq.chroma, window_).map((c) => keyScores24(c, profiles)) : []), [seq, window_, profiles]);
  const path = useMemo(() => orbitPath(frames), [frames]);
  const overall = useMemo(() => {
    if (!seq) return new Array(24).fill(0);
    const mean = new Array(12).fill(0);
    for (const c of seq.chroma) c.forEach((x, k) => (mean[k] += x / seq.chroma.length));
    return keyScores24(mean, profiles);
  }, [seq, profiles]);

  // time as React state, 10 times a second, for the readout and the surface heat
  useEffect(() => {
    const id = setInterval(() => setT(clock.now()), 100);
    return () => clearInterval(id);
  }, [clock]);

  const i = seq ? indexAt(seq.beats, t) : -1;
  const frameScores = i >= 0 && i < frames.length ? frames[i] : null;
  const shown = liveSurface && frameScores ? frameScores : overall;
  const point = i >= 0 && i < path.length ? path[i] : null;
  const orbit = useMemo(() => (seq ? { path, times: seq.beats } : null), [seq, path]);

  const onChromaFile = async (f: File | undefined) => {
    if (!f) return;
    try {
      setSeq(parseChromaSequence(await f.text()));
      setSourceName(f.name);
      setError(null);
      setAudioUrl(null);
    } catch (e) {
      setError((e as Error).message);
    }
  };

  const onAudioFile = (f: File | undefined) => {
    if (!f) return;
    if (objectUrl.current) URL.revokeObjectURL(objectUrl.current);
    objectUrl.current = URL.createObjectURL(f);
    setAudioUrl(objectUrl.current);
  };

  const info = hover != null ? SEATS[hover] : null;
  const nearestCol = point ? ((Math.round(toDegrees(point.th) / 30) % 12) + 12) % 12 : null;

  return (
    <div className="app">
      <header className="top">
        <div>
          <h1>Cerebro Krumhansl-Kessler</h1>
          <p className="sub">Key evidence on a torus. Source: {sourceName}.</p>
        </div>
        <div className="controls">
          <label>
            Profiles
            <select value={profile} onChange={(e) => setProfile(e.target.value as ProfileId)}>
              <option value="krumhansl">Krumhansl-Kessler</option>
              <option value="shaath">Sha&apos;ath</option>
            </select>
          </label>
          <label>
            Window {window_} {window_ === 1 ? "frame" : "frames"}
            <input type="range" min={1} max={8} value={window_} onChange={(e) => setWindow(parseInt(e.target.value, 10))} />
          </label>
          <label>
            Surface
            <select value={liveSurface ? "live" : "overall"} onChange={(e) => setLiveSurface(e.target.value === "live")}>
              <option value="live">current frame</option>
              <option value="overall">whole piece</option>
            </select>
          </label>
          <label className="file">
            Chroma JSON
            <input type="file" accept="application/json,.json" onChange={(e) => onChromaFile(e.target.files?.[0])} />
          </label>
          <label className="file">
            Audio (optional)
            <input type="file" accept="audio/*" onChange={(e) => onAudioFile(e.target.files?.[0])} />
          </label>
        </div>
      </header>

      {error ? <p className="error">{error}</p> : null}

      <section className="stage">
        <TorusScene scores={shown} orbit={orbit} now={clock.now} onHover={setHover} />
        <div className="readout">
          <div>
            {info ? `${info.name}: ${shown[info.idx].toFixed(3)}` : `best: ${keyName(argmax(shown))} ${Math.max(...shown).toFixed(3)} (margin ${topMargin(shown).toFixed(3)})`}
          </div>
          <div>
            {point && i >= 0 && seq
              ? `frame ${i + 1}/${seq.beats.length}, R ${point.R.toFixed(2)}, theta ${toDegrees(point.th).toFixed(0)} deg, nearest meridian ${NOTE_NAMES[colRoot(nearestCol!)]}`
              : "press play to move the orbit"}
          </div>
        </div>
        <div className="hint">drag to rotate, scroll to zoom</div>
      </section>

      <div className="transport">
        <button onClick={clock.toggle} disabled={!seq}>
          {clock.playing ? "Pause" : "Play"}
        </button>
        <span className="time">{fmt(t)}</span>
        <input type="range" min={0} max={duration || 1} step={0.05} value={Math.min(t, duration || 1)} onChange={(e) => { const v = parseFloat(e.target.value); clock.seek(v); setT(v); }} />
        <span className="time">{fmt(duration)}</span>
      </div>

      <section className="figs">
        <h2>Unrolled</h2>
        <UnrolledMap scores={shown} point={point} />
        <h2>Scores</h2>
        <ProfileChart scores={shown} />
      </section>

      <section className="notes">
        <p>
          Each frame of chroma is correlated with 24 key profiles. The torus surface is lit by those 24 scores. The moving
          point is their weighted center, averaged as directions because the surface wraps. R near 1 means the evidence sits
          on one meridian. R near 0 means it is spread around the circle of fifths.
        </p>
      </section>
    </div>
  );
}
