"use client";

import { Canvas, ThreeEvent, useFrame, useThree } from "@react-three/fiber";
import { OrbitControls } from "@react-three/drei";
import { useMemo, useRef } from "react";
import * as THREE from "three";
import { COLOR_HEX, ColorCharge, def } from "@/game/particles";
import { CHAMBER_RADIUS, isBallistic, sim, T_CRITICAL, Vec3 } from "@/game/sim";
import { SPEEDS, useGame } from "@/game/store";

const sphereGeo = new THREE.SphereGeometry(1, 22, 16);
const lowSphereGeo = new THREE.SphereGeometry(1, 12, 8);
const ringGeo = new THREE.TorusGeometry(1, 0.09, 6, 28);
const thinRingGeo = new THREE.TorusGeometry(1, 0.003, 4, 96);

/** Nuvem de probabilidade do orbital 1s: densidade ∝ r² e^(-2r/a). */
const CLOUD_N = 520;
const cloudPos = new Float32Array(CLOUD_N * 3);
const cloudGeo = new THREE.BufferGeometry();
cloudGeo.setAttribute("position", new THREE.BufferAttribute(cloudPos, 3));
function samplePoint(i: number) {
  // r ~ Gamma(3): soma de 3 exponenciais (a/2 = 0.3)
  let r = -0.3 * Math.log(Math.random() * Math.random() * Math.random() + 1e-9);
  if (r > 1.7) r = 1.7 * Math.random();
  const z = Math.random() * 2 - 1;
  const t = Math.random() * Math.PI * 2;
  const s = Math.sqrt(1 - z * z);
  cloudPos[i * 3] = r * s * Math.cos(t);
  cloudPos[i * 3 + 1] = r * s * Math.sin(t);
  cloudPos[i * 3 + 2] = r * z;
}
for (let i = 0; i < CLOUD_N; i++) samplePoint(i);
function resampleCloud(count: number) {
  for (let k = 0; k < count; k++) samplePoint(Math.floor(Math.random() * CLOUD_N));
  cloudGeo.attributes.position.needsUpdate = true;
}

const CLUSTER_OFFSETS: [number, number, number][][] = [
  [[0, 0, 0]],
  [[-0.21, 0, 0], [0.21, 0, 0]],
  [[-0.21, -0.12, 0], [0.21, -0.12, 0], [0, 0.23, 0.05]],
];

function NucleonCluster({ nucleons, scale = 1 }: { nucleons: string[]; scale?: number }) {
  const offs = CLUSTER_OFFSETS[Math.min(nucleons.length, 3) - 1];
  return (
    <group scale={scale}>
      {nucleons.map((n, i) => {
        const c = def(n).color;
        return (
          <mesh key={i} geometry={sphereGeo} position={offs[i]} scale={0.25}>
            <meshStandardMaterial color={c} emissive={c} emissiveIntensity={0.35} roughness={0.4} />
          </mesh>
        );
      })}
    </group>
  );
}

function nucleonsOf(kind: string): string[] {
  const d = def(kind);
  return d.nucleons ?? [kind];
}

/** marca o último toque numa partícula, para o fundo ignorar o clique */
let lastParticleTouch = 0;
function markTouch() {
  lastParticleTouch = performance.now();
}
function touchedRecently() {
  return performance.now() - lastParticleTouch < 400;
}
function setEnabled(obj: unknown, enabled: boolean) {
  if (obj) (obj as { enabled: boolean }).enabled = enabled;
}

function SimLoop() {
  useFrame((_, delta) => {
    const s = useGame.getState();
    if (!s.paused) sim.advance(Math.min(delta, 0.1) * SPEEDS[s.speedIndex]);
    const ev = sim.drainEvents();
    if (ev.length) s.handleEvents(ev);
    s.sync();
  });
  return null;
}

interface ViewData {
  group: THREE.Group;
  halo?: THREE.MeshStandardMaterial;
  inner?: THREE.Group;
  lastC?: ColorCharge;
}

function ParticleView({
  id,
  kind,
  cols,
  gluonColors,
  register,
}: {
  id: number;
  kind: string;
  cols?: ColorCharge[];
  gluonColors?: [ColorCharge, ColorCharge];
  register: (id: number, v: ViewData | null) => void;
}) {
  const d = def(kind);
  const selected = useGame((s) => s.selected.includes(id));
  const { camera, controls } = useThree();
  const data = useRef<ViewData | null>(null);
  const drag = useRef<{ x: number; y: number; moved: boolean; dragging: boolean } | null>(null);
  const plane = useMemo(() => new THREE.Plane(), []);
  const anti = d.category.startsWith("anti") || kind.endsWith("~");
  const hadron = !!d.quarks;
  const nucleus = !!d.nucleons;
  const atom = !!d.nucleus;
  const isQ = d.category === "quark" || d.category === "antiquark";
  const r = d.radius;

  const setControls = (enabled: boolean) => setEnabled(controls, enabled);

  const onDown = (e: ThreeEvent<PointerEvent>) => {
    if (isBallistic(kind)) return;
    e.stopPropagation();
    markTouch();
    const tool = useGame.getState().tool;
    drag.current = { x: e.clientX, y: e.clientY, moved: false, dragging: tool === "move" };
    if (tool === "move") {
      (e.target as unknown as Element).setPointerCapture(e.pointerId);
      setControls(false);
      const ent = sim.get(id);
      if (ent) {
        const n = camera.getWorldDirection(new THREE.Vector3()).negate();
        plane.setFromNormalAndCoplanarPoint(n, new THREE.Vector3(...ent.p));
      }
    }
  };

  const onMove = (e: ThreeEvent<PointerEvent>) => {
    const dr = drag.current;
    if (!dr || !dr.dragging) return;
    e.stopPropagation();
    if (!dr.moved && Math.hypot(e.clientX - dr.x, e.clientY - dr.y) > 6) {
      dr.moved = true;
      sim.pinned.add(id);
    }
    if (!dr.moved) return;
    const hit = e.ray.intersectPlane(plane, new THREE.Vector3());
    const ent = sim.get(id);
    if (hit && ent) {
      const lim = CHAMBER_RADIUS - r;
      if (hit.length() > lim) hit.setLength(lim);
      ent.p = [hit.x, hit.y, hit.z];
      ent.v = [0, 0, 0];
    }
  };

  const onUp = (e: ThreeEvent<PointerEvent>) => {
    const dr = drag.current;
    if (!dr) return;
    e.stopPropagation();
    drag.current = null;
    sim.pinned.delete(id);
    setControls(true);
    try {
      (e.target as unknown as Element).releasePointerCapture(e.pointerId);
    } catch {
      // ignorado
    }
    const moved = dr.moved || Math.hypot(e.clientX - dr.x, e.clientY - dr.y) > 8;
    if (moved) return;
    const st = useGame.getState();
    const ent = sim.get(id);
    if (st.tool === "pulse" && ent) sim.pulse(ent.p);
    else if (st.tool === "pair" && ent) sim.spawnPair(st.pairKind, ent.p);
    else st.select(id, st.tool === "select");
  };

  const color = d.color;
  return (
    <group
      ref={(g) => {
        if (g) {
          if (data.current) data.current.group = g;
          else data.current = { group: g };
          register(id, data.current);
        } else register(id, null);
      }}
      onPointerDown={onDown}
      onPointerMove={onMove}
      onPointerUp={onUp}
      onPointerCancel={onUp}
      onClick={(e) => e.stopPropagation()}
    >
      {atom ? (
        <>
          <NucleonCluster nucleons={nucleonsOf(d.nucleus!)} scale={0.75} />
          <group
            ref={(g) => {
              if (g && data.current) data.current.inner = g;
            }}
          >
            <points geometry={cloudGeo}>
              <pointsMaterial
                color={d.lepton === "e+" ? "#ff7ad9" : "#7cf9ff"}
                size={0.055}
                transparent
                opacity={0.75}
                depthWrite={false}
                blending={THREE.AdditiveBlending}
              />
            </points>
          </group>
          <mesh geometry={lowSphereGeo} scale={r}>
            <meshBasicMaterial color={color} transparent opacity={0.05} depthWrite={false} />
          </mesh>
        </>
      ) : nucleus ? (
        <group
          ref={(g) => {
            if (g && data.current) data.current.inner = g;
          }}
        >
          <NucleonCluster nucleons={d.nucleons!} scale={r / 0.55} />
        </group>
      ) : hadron ? (
        <>
          <mesh geometry={sphereGeo} scale={r}>
            <meshStandardMaterial
              color={color}
              transparent
              opacity={0.28}
              roughness={0.3}
              emissive={color}
              emissiveIntensity={0.25}
              depthWrite={false}
            />
          </mesh>
          <group
            ref={(g) => {
              if (g && data.current) data.current.inner = g;
            }}
          >
            {(cols ?? []).map((c, i) => {
              const n = cols!.length;
              const a = (i / n) * Math.PI * 2;
              const q = d.quarks![i];
              const qd = def(q);
              return (
                <group key={i} position={[Math.cos(a) * r * 0.45, Math.sin(a) * r * 0.45, 0]}>
                  <mesh geometry={lowSphereGeo} scale={0.15}>
                    <meshStandardMaterial color={qd.color} emissive={COLOR_HEX[c]} emissiveIntensity={0.9} />
                  </mesh>
                </group>
              );
            })}
          </group>
        </>
      ) : (
        <mesh geometry={isBallistic(kind) ? lowSphereGeo : sphereGeo} scale={r}>
          <meshStandardMaterial
            color={color}
            emissive={color}
            emissiveIntensity={isBallistic(kind) ? 1.4 : 0.35}
            roughness={0.35}
            metalness={0.1}
          />
        </mesh>
      )}
      {anti && (
        <mesh geometry={lowSphereGeo} scale={r * 1.12}>
          <meshBasicMaterial color="#ffffff" wireframe transparent opacity={0.35} />
        </mesh>
      )}
      {(isQ || gluonColors) && (
        <mesh geometry={ringGeo} scale={r * 1.35}>
          <meshStandardMaterial
            ref={(m) => {
              if (m && data.current) data.current.halo = m;
            }}
            color={COLOR_HEX[gluonColors ? gluonColors[0] : "r"]}
            emissive={COLOR_HEX[gluonColors ? gluonColors[0] : "r"]}
            emissiveIntensity={1}
          />
        </mesh>
      )}
      {gluonColors && (
        <mesh geometry={ringGeo} scale={r * 1.75}>
          <meshStandardMaterial color={COLOR_HEX[gluonColors[1]]} emissive={COLOR_HEX[gluonColors[1]]} emissiveIntensity={1} />
        </mesh>
      )}
      {selected && (
        <mesh geometry={ringGeo} scale={r * 1.9}>
          <meshBasicMaterial color="#ffffff" />
        </mesh>
      )}
    </group>
  );
}

function Particles() {
  const version = useGame((s) => s.version);
  const views = useRef(new Map<number, ViewData>());
  const list = useMemo(
    () =>
      sim.entities.map((e) => ({
        id: e.id,
        kind: e.kind,
        cols: e.cols,
        gluon: e.kind === "g" && e.c && e.c2 ? ([e.c, e.c2] as [ColorCharge, ColorCharge]) : undefined,
        v: version,
      })),
    [version],
  );

  useFrame((state) => {
    const t = state.clock.elapsedTime;
    resampleCloud(40);
    for (const e of sim.entities) {
      const v = views.current.get(e.id);
      if (!v) continue;
      v.group.position.set(e.p[0], e.p[1], e.p[2]);
      const f = e.flash ?? 0;
      v.group.scale.setScalar(1 + f * 0.7);
      if (v.inner) v.inner.rotation.set(t * 1.7 + e.id, t * 1.1, t * 0.6);
      if (v.halo && e.c && e.kind !== "g" && v.lastC !== e.c) {
        v.lastC = e.c;
        v.halo.color.set(COLOR_HEX[e.c]);
        v.halo.emissive.set(COLOR_HEX[e.c]);
      }
      v.group.children.forEach((c) => {
        if ((c as THREE.Mesh).geometry === ringGeo) c.lookAt(state.camera.position);
      });
    }
  });

  const register = (id: number, v: ViewData | null) => {
    if (v) views.current.set(id, v);
    else views.current.delete(id);
  };

  return (
    <>
      {list.map((it) => (
        <ParticleView key={it.id} id={it.id} kind={it.kind} cols={it.cols} gluonColors={it.gluon} register={register} />
      ))}
    </>
  );
}

const MAX_SEG = 700;
const tubeGeo = new THREE.BufferGeometry();
const tubePos = new Float32Array(MAX_SEG * 6);
const tubeCol = new Float32Array(MAX_SEG * 6);
tubeGeo.setAttribute("position", new THREE.BufferAttribute(tubePos, 3));
tubeGeo.setAttribute("color", new THREE.BufferAttribute(tubeCol, 3));
tubeGeo.setDrawRange(0, 0);
const tmpColor = new THREE.Color();

function updateTubes(mat: THREE.LineBasicMaterial | null) {
  const colored = sim.entities.filter((e) => def(e.kind).colored);
  let n = 0;
  for (let i = 0; i < colored.length && n < MAX_SEG; i++) {
    for (let j = i + 1; j < colored.length && n < MAX_SEG; j++) {
      const a = colored[i];
      const b = colored[j];
      const dx = a.p[0] - b.p[0];
      const dy = a.p[1] - b.p[1];
      const dz = a.p[2] - b.p[2];
      if (dx * dx + dy * dy + dz * dz > 2.4 * 2.4) continue;
      tubePos.set(a.p, n * 6);
      tubePos.set(b.p, n * 6 + 3);
      tmpColor.set(COLOR_HEX[a.c ?? "r"]);
      tubeCol.set([tmpColor.r, tmpColor.g, tmpColor.b], n * 6);
      tmpColor.set(COLOR_HEX[b.c ?? "r"]);
      tubeCol.set([tmpColor.r, tmpColor.g, tmpColor.b], n * 6 + 3);
      n++;
    }
  }
  tubeGeo.setDrawRange(0, n * 2);
  tubeGeo.attributes.position.needsUpdate = true;
  tubeGeo.attributes.color.needsUpdate = true;
  if (mat) mat.opacity = sim.params.temperature > T_CRITICAL ? 0.2 : 0.75;
}

function FluxTubes() {
  const show = useGame((s) => s.showTubes || s.fieldView === "strong");
  const mat = useRef<THREE.LineBasicMaterial>(null);
  useFrame(() => {
    if (show) updateTubes(mat.current);
  });
  if (!show) return null;
  return (
    <lineSegments geometry={tubeGeo} frustumCulled={false}>
      <lineBasicMaterial ref={mat} vertexColors transparent opacity={0.75} />
    </lineSegments>
  );
}

const GRID_N = 44;
const GRID_SIZE = 15;
const gridGeo = new THREE.PlaneGeometry(GRID_SIZE, GRID_SIZE, GRID_N, GRID_N);
gridGeo.rotateX(-Math.PI / 2);
gridGeo.setAttribute("color", new THREE.BufferAttribute(new Float32Array(gridGeo.attributes.position.count * 3), 3));

function updateGrid(view: "strong" | "em" | "higgs") {
  const p = gridGeo.attributes.position as THREE.BufferAttribute;
  const c = gridGeo.attributes.color as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i);
    const z = p.getZ(i);
    const edge = Math.max(0, 1 - Math.hypot(x, z) / (GRID_SIZE * 0.55));
    const v = sim.potential(view, x, 0, z) * edge;
    let y = 0;
    if (view === "strong") {
      y = Math.max(-3.2, v * 1.3);
      const k = Math.min(1, -v * 0.6);
      tmpColor.setRGB(0.25 + 0.75 * k, 0.12 + 0.2 * k, 0.35 + 0.35 * k);
    } else if (view === "em") {
      y = Math.max(-3, Math.min(3, v * 1.2));
      const k = Math.min(1, Math.abs(v) * 0.8);
      if (v >= 0) tmpColor.setRGB(0.25 + 0.75 * k, 0.25, 0.3 - 0.1 * k);
      else tmpColor.setRGB(0.2, 0.3 + 0.3 * k, 0.4 + 0.6 * k);
    } else {
      y = Math.max(-3, v * 1.6);
      const k = Math.min(1, -v * 0.7);
      tmpColor.setRGB(0.55 + 0.45 * k, 0.45 + 0.4 * k, 0.1);
    }
    p.setY(i, y - 0.01);
    c.setXYZ(i, tmpColor.r, tmpColor.g, tmpColor.b);
  }
  p.needsUpdate = true;
  c.needsUpdate = true;
}

function FieldGrid() {
  const view = useGame((s) => s.fieldView);
  const frame = useRef(0);
  useFrame(() => {
    if (view === "none") return;
    frame.current++;
    if (frame.current % 2 === 0) updateGrid(view);
  });
  if (view === "none") return null;
  return (
    <mesh geometry={gridGeo}>
      <meshBasicMaterial vertexColors wireframe transparent opacity={0.55} />
    </mesh>
  );
}

function Chamber() {
  const temp = useGame((s) => s.params.temperature);
  const hot = Math.min(1, Math.max(0, (temp - 80) / 260));
  const color = new THREE.Color().setRGB(0.15 + hot * 0.7, 0.25 - hot * 0.1, 0.55 - hot * 0.4);
  return (
    <group>
      <mesh geometry={sphereGeo} scale={CHAMBER_RADIUS}>
        <meshBasicMaterial color={color} transparent opacity={0.07} side={THREE.BackSide} depthWrite={false} />
      </mesh>
      <mesh geometry={thinRingGeo} scale={CHAMBER_RADIUS} rotation={[Math.PI / 2, 0, 0]}>
        <meshBasicMaterial color={color} transparent opacity={0.5} />
      </mesh>
    </group>
  );
}

/** Esfera de fundo que recebe toques no espaço vazio. */
function Background() {
  const { camera } = useThree();
  const onClick = (e: ThreeEvent<MouseEvent>) => {
    if (touchedRecently()) return;
    if (e.delta > 8) return;
    const st = useGame.getState();
    const n = camera.getWorldDirection(new THREE.Vector3()).negate();
    const plane = new THREE.Plane().setFromNormalAndCoplanarPoint(n, new THREE.Vector3(0, 0, 0));
    const hit = e.ray.intersectPlane(plane, new THREE.Vector3());
    if (!hit) return;
    if (hit.length() > CHAMBER_RADIUS - 0.5) hit.setLength(CHAMBER_RADIUS - 0.5);
    const p: Vec3 = [hit.x, hit.y, hit.z];
    if (st.tool === "pulse") sim.pulse(p);
    else if (st.tool === "pair") sim.spawnPair(st.pairKind, p);
    else st.clearSelection();
  };
  return (
    <mesh geometry={lowSphereGeo} scale={40} onClick={onClick}>
      <meshBasicMaterial color="#04050b" side={THREE.BackSide} />
    </mesh>
  );
}

/** Camada de rótulos em DOM puro (posicionada a cada quadro, sem React). */
let labelLayer: HTMLDivElement | null = null;
const labelEls = new Map<number, HTMLSpanElement>();
const projVec = new THREE.Vector3();

function setLabelLayer(el: HTMLDivElement | null) {
  labelLayer = el;
  if (!el) labelEls.clear();
}

function updateLabels(camera: THREE.Camera, w: number, h: number, show: boolean) {
  const layer = labelLayer;
  if (!layer) return;
  const seen = new Set<number>();
  if (show) {
    for (const e of sim.entities) {
      if (isBallistic(e.kind)) continue;
      const d = def(e.kind);
      projVec.set(e.p[0], e.p[1] + d.radius + 0.3, e.p[2]).project(camera);
      let el = labelEls.get(e.id);
      if (!el) {
        el = document.createElement("span");
        el.className = "absolute left-0 top-0 whitespace-nowrap text-[11px] font-semibold leading-none text-white/90";
        el.style.textShadow = "0 0 4px #000, 0 0 2px #000";
        el.textContent = d.label ?? d.symbol;
        el.dataset.id = String(e.id);
        layer.appendChild(el);
        labelEls.set(e.id, el);
      }
      seen.add(e.id);
      if (projVec.z > 1) {
        el.style.display = "none";
        continue;
      }
      el.style.display = "";
      const x = (projVec.x * 0.5 + 0.5) * w;
      const y = (-projVec.y * 0.5 + 0.5) * h;
      el.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) translate(-50%, -50%)`;
    }
  }
  for (const [id, el] of labelEls) {
    if (!seen.has(id)) {
      el.remove();
      labelEls.delete(id);
    }
  }
}

function Labels() {
  const show = useGame((s) => s.showLabels);
  useFrame((state) => updateLabels(state.camera, state.size.width, state.size.height, show));
  return null;
}

export default function Scene() {
  return (
    <div className="absolute inset-0">
      <Canvas
        camera={{ position: [0, 5, 15], fov: 50, near: 0.1, far: 200 }}
        dpr={[1, 2]}
        gl={{ antialias: true, powerPreference: "high-performance" }}
        className="touch-none"
      >
        <color attach="background" args={["#04050b"]} />
        <ambientLight intensity={0.55} />
        <pointLight position={[8, 10, 8]} intensity={120} />
        <pointLight position={[-8, -6, -4]} intensity={50} color="#6a7bff" />
        <SimLoop />
        <Background />
        <Chamber />
        <FieldGrid />
        <FluxTubes />
        <Particles />
        <Labels />
        <OrbitControls makeDefault enablePan={false} enableDamping minDistance={4} maxDistance={32} />
      </Canvas>
      <div ref={setLabelLayer} className="pointer-events-none absolute inset-0 overflow-hidden" />
    </div>
  );
}
