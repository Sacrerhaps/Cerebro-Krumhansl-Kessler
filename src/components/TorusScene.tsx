import { useEffect, useMemo, useRef } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import { OrbitControls } from "@react-three/drei";
import * as THREE from "three";
import { indexAt } from "../lib/chroma";
import { argmax } from "../lib/keyProfiles";
import {
  R_TORUS,
  R_TUBE,
  SEATS,
  norm,
  orbitWorldPos,
  seatAngles,
  seatWorldPos,
  type OrbitPoint,
} from "../lib/torus";

const MAJOR = "#e0b45a";
const MINOR = "#d68fb5";
const HEAD = "#fff3e0";
const TAIL = 18;

export interface OrbitData {
  path: OrbitPoint[];
  times: number[];
}

/**
 * Surface heat: each vertex gets the sum of Gaussian bumps centered on the 24 key seats,
 * weighted by the normalized key score. Distances are measured around both circles, so
 * the heat wraps across the seams.
 */
function paintHeat(geo: THREE.TorusGeometry, scores: readonly number[]) {
  const nz = norm(scores);
  const pos = geo.attributes.position;
  const colors = geo.attributes.color as THREE.BufferAttribute;
  const base = new THREE.Color("#0b1118");
  const major = new THREE.Color(MAJOR);
  const minor = new THREE.Color(MINOR);
  const seats = SEATS.map((s) => ({ ...seatAngles(s), v: nz[s.idx], minor: s.minor }));
  const mix = new THREE.Color();
  const out = new THREE.Color();
  const S_TH = 0.42;
  const S_PH = 0.78;
  for (let i = 0; i < pos.count; i++) {
    // the geometry is built in the XY plane and the mesh is rotated by -90 degrees about X
    const wx = pos.getX(i);
    const wy = pos.getZ(i);
    const wz = -pos.getY(i);
    const th = Math.atan2(wz, wx);
    const ph = Math.atan2(wy, Math.sqrt(wx * wx + wz * wz) - R_TORUS);
    let acc = 0;
    let accMinor = 0;
    for (const s of seats) {
      let dth = Math.abs(th - s.th);
      if (dth > Math.PI) dth = 2 * Math.PI - dth;
      let dph = Math.abs(ph - s.ph);
      if (dph > Math.PI) dph = 2 * Math.PI - dph;
      const w = Math.exp(-((dth * dth) / (2 * S_TH * S_TH) + (dph * dph) / (2 * S_PH * S_PH))) * s.v;
      acc += w;
      if (s.minor) accMinor += w;
    }
    const heat = Math.min(1, acc);
    mix.copy(major).lerp(minor, acc > 1e-6 ? accMinor / acc : 0.5);
    // display gamma only; the scores themselves are not altered
    out.copy(base).lerp(mix, Math.pow(heat, 1.45));
    colors.setXYZ(i, out.r, out.g, out.b);
  }
  colors.needsUpdate = true;
}

function labelSprite(text: string, color: string): THREE.Sprite {
  const c = document.createElement("canvas");
  c.width = 160;
  c.height = 72;
  const g = c.getContext("2d")!;
  g.font = "500 42px ui-monospace, Menlo, monospace";
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.shadowColor = "rgba(0,0,0,0.95)";
  g.shadowBlur = 12;
  g.fillStyle = color;
  g.fillText(text, 80, 36);
  const mat = new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false });
  const sp = new THREE.Sprite(mat);
  sp.scale.set(0.4, 0.18, 1);
  return sp;
}

function Orbit({ orbit, now }: { orbit: OrbitData; now: () => number }) {
  const head = useRef<THREE.Mesh>(null);
  const halo = useRef<THREE.Mesh>(null);
  const tail = useRef<(THREE.Mesh | null)[]>([]);

  useFrame(() => {
    const i = indexAt(orbit.times, now());
    const on = i >= 0 && i < orbit.path.length;
    if (head.current) head.current.visible = on;
    if (halo.current) halo.current.visible = on;
    if (!on) {
      for (const m of tail.current) if (m) m.visible = false;
      return;
    }
    const p = orbit.path[i];
    const pos = orbitWorldPos(p);
    if (head.current) {
      head.current.position.set(...pos);
      // a concentrated point (R near 1) is small and sharp; a spread one is larger and fainter
      head.current.scale.setScalar(1 + (1 - p.R) * 1.2);
      (head.current.material as THREE.MeshBasicMaterial).opacity = 0.45 + p.R * 0.55;
    }
    if (halo.current) {
      halo.current.position.set(...pos);
      halo.current.scale.setScalar(1 + (1 - p.R) * 2.6);
      (halo.current.material as THREE.MeshBasicMaterial).opacity = 0.05 + (1 - p.R) * 0.16;
    }
    for (let k = 0; k < TAIL; k++) {
      const m = tail.current[k];
      if (!m) continue;
      const j = i - k - 1;
      if (j < 0) {
        m.visible = false;
        continue;
      }
      m.visible = true;
      m.position.set(...orbitWorldPos(orbit.path[j]));
      const fade = 1 - k / TAIL;
      m.scale.setScalar(0.28 + fade * 0.72);
      (m.material as THREE.MeshBasicMaterial).opacity = fade * fade * 0.5;
    }
  });

  return (
    <group>
      {Array.from({ length: TAIL }, (_, k) => (
        <mesh key={k} ref={(el) => { tail.current[k] = el; }} visible={false}>
          <sphereGeometry args={[0.05, 8, 8]} />
          <meshBasicMaterial color={MAJOR} transparent opacity={0} toneMapped={false} depthWrite={false} />
        </mesh>
      ))}
      <mesh ref={halo} visible={false}>
        <sphereGeometry args={[0.16, 16, 16]} />
        <meshBasicMaterial color={MAJOR} transparent opacity={0} toneMapped={false} depthWrite={false} />
      </mesh>
      <mesh ref={head} visible={false}>
        <sphereGeometry args={[0.075, 16, 16]} />
        <meshBasicMaterial color={HEAD} transparent opacity={1} toneMapped={false} />
      </mesh>
    </group>
  );
}

function Torus({ scores, orbit, now, onHover }: { scores: number[]; orbit: OrbitData | null; now: () => number; onHover: (i: number | null) => void }) {
  const group = useRef<THREE.Group>(null);
  const geo = useMemo(() => {
    const g = new THREE.TorusGeometry(R_TORUS, R_TUBE, 72, 108);
    g.setAttribute("color", new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 3), 3));
    return g;
  }, []);
  const labels = useMemo(() => SEATS.map((s) => labelSprite(s.short, s.minor ? MINOR : MAJOR)), []);
  const winner = argmax(scores);
  const nz = useMemo(() => norm(scores), [scores]);

  useEffect(() => {
    paintHeat(geo, scores);
    labels.forEach((sp, i) => {
      const s = SEATS[i];
      sp.material.opacity = s.idx === winner ? 1 : 0.3 + nz[s.idx] * 0.6;
      sp.position.set(...seatWorldPos(s, 0.22));
    });
  }, [geo, labels, scores, nz, winner]);

  useFrame((_, dt) => {
    if (group.current) group.current.rotation.y += dt * 0.08;
  });

  return (
    <group ref={group}>
      <mesh geometry={geo} rotation={[-Math.PI / 2, 0, 0]}>
        <meshBasicMaterial vertexColors toneMapped={false} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]}>
        <torusGeometry args={[R_TORUS, R_TUBE + 0.004, 24, 48]} />
        <meshBasicMaterial color="#8fc3d0" wireframe transparent opacity={0.16} />
      </mesh>
      {labels.map((sp, i) => (
        <primitive key={i} object={sp} />
      ))}
      {SEATS.map((s) => {
        const v = nz[s.idx];
        return (
          <group key={s.idx} position={seatWorldPos(s, 0.012)}>
            <mesh onPointerOver={() => onHover(s.idx)} onPointerOut={() => onHover(null)}>
              <sphereGeometry args={[0.045 + v * 0.055, 12, 12]} />
              <meshBasicMaterial color={s.minor ? MINOR : MAJOR} transparent opacity={0.35 + v * 0.65} toneMapped={false} />
            </mesh>
            {s.idx === winner && (
              <mesh rotation={[Math.PI / 2, 0, 0]}>
                <torusGeometry args={[0.19, 0.011, 8, 32]} />
                <meshBasicMaterial color="#ffffff" toneMapped={false} />
              </mesh>
            )}
          </group>
        );
      })}
      {orbit && <Orbit orbit={orbit} now={now} />}
    </group>
  );
}

export default function TorusScene(props: { scores: number[]; orbit: OrbitData | null; now: () => number; onHover: (i: number | null) => void }) {
  return (
    <Canvas camera={{ position: [0, 2.6, 5.6], fov: 45 }} dpr={[1, 2]} gl={{ antialias: true }}>
      <color attach="background" args={["#05080d"]} />
      <Torus {...props} />
      <OrbitControls enablePan={false} minDistance={3.2} maxDistance={10} target={[0, -0.3, 0]} />
    </Canvas>
  );
}
