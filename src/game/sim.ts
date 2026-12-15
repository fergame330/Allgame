import {
  antiId,
  baryonIdFor,
  ColorCharge,
  def,
  mesonIdFor,
  PARTICLES,
} from "./particles";

export type Vec3 = [number, number, number];

export interface Entity {
  id: number;
  kind: string;
  p: Vec3;
  v: Vec3;
  age: number;
  /** carga de cor (quarks/antiquarks) ou cor do glúon */
  c?: ColorCharge;
  /** anticor do glúon */
  c2?: ColorCharge;
  /** cores dos constituintes (hádrons) */
  cols?: ColorCharge[];
  /** tempo restante de brilho (efeito visual) */
  flash?: number;
}

export interface SimParams {
  /** temperatura do laboratório, MeV */
  temperature: number;
  /** multiplicador do acoplamento forte */
  strong: number;
  /** multiplicador do acoplamento eletromagnético */
  em: number;
  /** valor do campo de Higgs (1 = universo real) */
  higgs: number;
}

export type ScheduledAction = "temperature" | "pulse" | "collapse" | "pause";

export interface Scheduled {
  id: number;
  time: number;
  action: ScheduledAction;
  value?: number;
}

export interface Checkpoint {
  id: number;
  label: string;
  clock: number;
  data: string;
}

export type SimEventType =
  | "formed"
  | "annihilated"
  | "decayed"
  | "melted"
  | "scheduled"
  | "info";

export interface SimEvent {
  type: SimEventType;
  kind?: string;
  text: string;
}

interface StateData {
  entities: Entity[];
  clock: number;
  nextId: number;
  params: SimParams;
}

export const CHAMBER_RADIUS = 7;
export const T_CRITICAL = 155; // MeV — transição de confinamento
const BIND_DIST = 1.15;
const GLUE_DIST = 1.9;
const STRING_RANGE = 3.2;
const LIGHT_SPEED = 7;
const MAX_ENTITIES = 260;
const SNAPSHOT_EVERY = 1; // segundos de jogo
const MAX_SNAPSHOTS = 600;

const QUARK_COLORS: ColorCharge[] = ["r", "g", "b"];
const ANTI_COLORS: ColorCharge[] = ["ar", "ag", "ab"];

const rand = (a: number, b: number) => a + Math.random() * (b - a);
const gauss = () => {
  const u = 1 - Math.random();
  const v = Math.random();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
};
const pick = <T,>(arr: T[]) => arr[Math.floor(Math.random() * arr.length)];

function len(v: Vec3) {
  return Math.hypot(v[0], v[1], v[2]);
}
function dist(a: Vec3, b: Vec3) {
  return Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
}
function randomDir(): Vec3 {
  const z = rand(-1, 1);
  const t = rand(0, Math.PI * 2);
  const r = Math.sqrt(1 - z * z);
  return [r * Math.cos(t), r * Math.sin(t), z];
}

export function isQuark(kind: string) {
  const d = PARTICLES[kind];
  return !!d && (d.category === "quark" || d.category === "antiquark");
}
export function isBallistic(kind: string) {
  return kind === "photon" || kind.startsWith("nu");
}
function isHadron(kind: string) {
  const c = PARTICLES[kind]?.category;
  return c === "baryon" || c === "antibaryon" || c === "meson";
}
function flavorOf(kind: string) {
  return kind.replace("~", "");
}

export function defaultParams(): SimParams {
  return { temperature: 110, strong: 1, em: 1, higgs: 1 };
}

export class Simulation {
  entities: Entity[] = [];
  clock = 0;
  nextId = 1;
  params: SimParams = defaultParams();
  schedule: Scheduled[] = [];
  checkpoints: Checkpoint[] = [];
  snapshots: { clock: number; data: string }[] = [];
  /** muda quando o conjunto de entidades muda (para o React re-renderizar) */
  version = 0;
  pinned = new Set<number>();
  private events: SimEvent[] = [];
  private lastSnapshot = -Infinity;
  private recolorTimer = 0;

  constructor() {
    this.reset();
  }

  // ---------------- Estado ----------------
  reset() {
    this.entities = [];
    this.clock = 0;
    this.nextId = 1;
    this.params = defaultParams();
    this.schedule = [];
    this.snapshots = [];
    this.lastSnapshot = -Infinity;
    // laboratório inicial: alguns quarks e glúons
    const start = ["u", "u", "d", "d", "u", "d", "g", "g", "g", "g", "e-"];
    for (const k of start) this.spawn(k, this.randomPoint(4));
    this.takeSnapshot(true);
    this.bump();
  }

  private bump() {
    this.version++;
  }

  serialize(): string {
    const data: StateData = {
      entities: this.entities,
      clock: this.clock,
      nextId: this.nextId,
      params: this.params,
    };
    return JSON.stringify(data);
  }

  load(json: string) {
    const data = JSON.parse(json) as StateData;
    this.entities = data.entities.filter((e) => PARTICLES[e.kind]);
    this.clock = data.clock;
    this.nextId = data.nextId;
    this.params = { ...defaultParams(), ...data.params };
    this.pinned.clear();
    this.bump();
  }

  exportSave() {
    return {
      state: this.serialize(),
      schedule: this.schedule,
      checkpoints: this.checkpoints,
    };
  }

  importSave(save: { state: string; schedule?: Scheduled[]; checkpoints?: Checkpoint[] }) {
    this.load(save.state);
    this.schedule = save.schedule ?? [];
    this.checkpoints = save.checkpoints ?? [];
    this.snapshots = [];
    this.lastSnapshot = -Infinity;
    this.takeSnapshot(true);
  }

  drainEvents(): SimEvent[] {
    const e = this.events;
    this.events = [];
    return e;
  }

  private emit(ev: SimEvent) {
    if (this.events.length < 50) this.events.push(ev);
  }

  // ---------------- Criação ----------------
  randomPoint(r = 3): Vec3 {
    const d = randomDir();
    const k = Math.cbrt(Math.random()) * r;
    return [d[0] * k, d[1] * k, d[2] * k];
  }

  spawn(kind: string, p?: Vec3, v?: Vec3, extra?: Partial<Entity>): Entity | null {
    if (this.entities.length >= MAX_ENTITIES) {
      this.emit({ type: "info", text: "Laboratório cheio! Remova algumas partículas." });
      return null;
    }
    const d = def(kind);
    const e: Entity = {
      id: this.nextId++,
      kind,
      p: p ? [...p] : this.randomPoint(3),
      v: v ? [...v] : [0, 0, 0],
      age: 0,
      flash: 0.6,
      ...extra,
    };
    if (d.category === "quark" && !e.c) e.c = pick(QUARK_COLORS);
    if (d.category === "antiquark" && !e.c) e.c = pick(ANTI_COLORS);
    if (kind === "g" && !e.c) {
      const i = Math.floor(Math.random() * 3);
      let j = Math.floor(Math.random() * 3);
      if (j === i) j = (j + 1) % 3;
      e.c = QUARK_COLORS[i];
      e.c2 = ANTI_COLORS[j];
    }
    if (d.quarks && !e.cols) {
      e.cols =
        d.category === "meson"
          ? (() => {
              const i = Math.floor(Math.random() * 3);
              return [QUARK_COLORS[i], ANTI_COLORS[i]];
            })()
          : d.category === "antibaryon"
            ? [...ANTI_COLORS]
            : [...QUARK_COLORS];
    }
    if (isBallistic(kind) && len(e.v) < 0.1) {
      const dir = randomDir();
      e.v = [dir[0] * LIGHT_SPEED, dir[1] * LIGHT_SPEED, dir[2] * LIGHT_SPEED];
    }
    this.entities.push(e);
    this.bump();
    return e;
  }

  spawnPair(kind: string, center?: Vec3) {
    const anti = antiId(kind);
    const c = center ?? this.randomPoint(2.5);
    const dir = randomDir();
    const off = 0.5;
    const a = this.spawn(kind, [c[0] + dir[0] * off, c[1] + dir[1] * off, c[2] + dir[2] * off], [dir[0] * 1.5, dir[1] * 1.5, dir[2] * 1.5]);
    if (anti !== kind || kind === "g" || kind === "photon") {
      this.spawn(anti, [c[0] - dir[0] * off, c[1] - dir[1] * off, c[2] - dir[2] * off], [-dir[0] * 1.5, -dir[1] * 1.5, -dir[2] * 1.5]);
    }
    return a;
  }

  remove(id: number) {
    const i = this.entities.findIndex((e) => e.id === id);
    if (i >= 0) {
      this.entities.splice(i, 1);
      this.pinned.delete(id);
      this.bump();
    }
  }

  get(id: number) {
    return this.entities.find((e) => e.id === id);
  }

  // ---------------- Ferramentas ----------------
  /** Aproxima as partículas selecionadas em torno do centro delas. */
  gather(ids: number[]) {
    const es = ids.map((id) => this.get(id)).filter(Boolean) as Entity[];
    if (es.length === 0) return;
    const c: Vec3 = [0, 0, 0];
    for (const e of es) for (let k = 0; k < 3; k++) c[k] += e.p[k] / es.length;
    const r = es.length <= 1 ? 0 : 0.42;
    es.forEach((e, i) => {
      const a = (i / es.length) * Math.PI * 2;
      e.p = [c[0] + Math.cos(a) * r, c[1] + Math.sin(a) * r, c[2] + (i % 2 ? 0.1 : -0.1)];
      e.v = [0, 0, 0];
    });
  }

  pulse(center: Vec3, strength = 6) {
    for (const e of this.entities) {
      const d: Vec3 = [e.p[0] - center[0], e.p[1] - center[1], e.p[2] - center[2]];
      const r = len(d) + 0.3;
      if (r > 4.5) continue;
      const k = (strength * (1 - r / 4.5)) / r;
      e.v[0] += d[0] * k;
      e.v[1] += d[1] * k;
      e.v[2] += d[2] * k;
    }
  }

  collapse() {
    for (const e of this.entities) {
      if (isBallistic(e.kind)) continue;
      e.p = [e.p[0] * 0.35, e.p[1] * 0.35, e.p[2] * 0.35];
      e.v = [0, 0, 0];
    }
  }

  // ---------------- Tempo ----------------
  takeSnapshot(force = false) {
    if (!force && this.clock - this.lastSnapshot < SNAPSHOT_EVERY) return;
    this.lastSnapshot = this.clock;
    this.snapshots.push({ clock: this.clock, data: this.serialize() });
    if (this.snapshots.length > MAX_SNAPSHOTS) {
      // mantém o primeiro (início) e descarta os mais antigos depois dele
      this.snapshots.splice(1, 1);
    }
  }

  /** Volta para o estado salvo anterior (ou um passo de `seconds` atrás). */
  rewind(seconds = 1): boolean {
    const target = this.clock - seconds;
    return this.restoreBefore(target);
  }

  restoreBefore(target: number): boolean {
    const candidates = [
      ...this.snapshots.map((s) => ({ ...s, cp: false })),
      ...this.checkpoints.map((c) => ({ clock: c.clock, data: c.data, cp: true })),
    ]
      .filter((s) => s.clock <= target + 1e-6)
      .sort((a, b) => b.clock - a.clock);
    const s = candidates[0];
    if (!s) return false;
    this.load(s.data);
    this.snapshots = this.snapshots.filter((x) => x.clock <= s.clock + 1e-6);
    this.lastSnapshot = s.clock;
    return true;
  }

  restoreCheckpoint(id: number) {
    const cp = this.checkpoints.find((c) => c.id === id);
    if (!cp) return;
    this.load(cp.data);
    this.snapshots = this.snapshots.filter((x) => x.clock <= cp.clock + 1e-6);
    this.lastSnapshot = cp.clock;
  }

  addCheckpoint(label: string) {
    const id = Date.now();
    this.checkpoints.push({ id, label, clock: this.clock, data: this.serialize() });
    if (this.checkpoints.length > 20) this.checkpoints.shift();
  }

  /** Define o relógio: avança simulando, ou volta ao estado salvo mais próximo. */
  setTime(target: number): "forward" | "back" | "none" {
    if (target >= this.clock) {
      this.advance(target - this.clock, true);
      return "forward";
    }
    if (!this.restoreBefore(target)) return "none";
    if (target > this.clock) this.advance(target - this.clock, true);
    return "back";
  }

  scheduleAction(time: number, action: ScheduledAction, value?: number) {
    this.schedule.push({ id: Date.now() + Math.random(), time, action, value });
    this.schedule.sort((a, b) => a.time - b.time);
  }

  /** Avança `dt` segundos de jogo. `jump` = salto grande (passos grossos). */
  advance(dt: number, jump = false) {
    if (dt <= 0) return;
    const maxStep = 1 / 30;
    const steps = Math.min(Math.ceil(dt / maxStep), jump ? 1500 : 40);
    const ageDt = dt / steps;
    const physDt = Math.min(ageDt, maxStep);
    for (let s = 0; s < steps; s++) {
      this.runSchedule(this.clock + ageDt);
      this.physics(physDt);
      this.reactions(physDt);
      this.ages(ageDt);
      this.clock += ageDt;
      this.takeSnapshot();
    }
  }

  private runSchedule(until: number) {
    while (this.schedule.length && this.schedule[0].time <= until) {
      const s = this.schedule.shift()!;
      switch (s.action) {
        case "temperature":
          this.params.temperature = s.value ?? this.params.temperature;
          this.emit({ type: "scheduled", text: `⏰ Temperatura ajustada para ${s.value} MeV` });
          break;
        case "pulse":
          this.pulse([0, 0, 0], 8);
          this.emit({ type: "scheduled", text: "⏰ Pulso de campo disparado" });
          break;
        case "collapse":
          this.collapse();
          this.emit({ type: "scheduled", text: "⏰ Compressão do laboratório" });
          break;
        case "pause":
          this.emit({ type: "scheduled", kind: "pause", text: "⏰ Tempo pausado (agendado)" });
          break;
      }
    }
  }

  // ---------------- Física ----------------
  inertia(e: Entity): number {
    const d = def(e.kind);
    if (isHadron(e.kind)) return 1.6 + Math.log10(d.mass) * 0.35;
    if (e.kind === "g") return 0.45;
    return 0.5 + this.params.higgs * Math.log10(1 + d.mass) * 0.55;
  }

  private physics(h: number) {
    const es = this.entities;
    const n = es.length;
    const T = this.params.temperature;
    const confined = T <= T_CRITICAL;
    const conf = confined ? 1 : Math.max(0.12, 1 - (T - T_CRITICAL) / 60);
    const kEM = 3.2 * this.params.em;
    const sigma = 2.6 * this.params.strong * conf;

    const acc: number[] = new Array(n * 3).fill(0);
    const inv: number[] = es.map((e) => 1 / this.inertia(e));
    const defs = es.map((e) => def(e.kind));

    for (let i = 0; i < n; i++) {
      const a = es[i];
      const da = defs[i];
      if (isBallistic(a.kind)) continue;
      for (let j = i + 1; j < n; j++) {
        const b = es[j];
        const db = defs[j];
        if (isBallistic(b.kind)) continue;
        const dx = b.p[0] - a.p[0];
        const dy = b.p[1] - a.p[1];
        const dz = b.p[2] - a.p[2];
        const r2 = dx * dx + dy * dy + dz * dz;
        if (r2 > 49) continue;
        const r = Math.sqrt(r2) + 1e-6;
        let f = 0; // positivo = atrai
        // eletromagnetismo
        if (da.charge !== 0 && db.charge !== 0) {
          f -= (kEM * da.charge * db.charge) / (r2 + 0.08);
        }
        // força forte (tubo de fluxo de cor)
        const bothColored = da.colored && db.colored;
        if (bothColored && r < STRING_RANGE) {
          const fall = r < 2.2 ? 1 : 1 - (r - 2.2) / (STRING_RANGE - 2.2);
          f += sigma * fall;
        }
        // núcleo duro
        const core = bothColored ? 0.48 : (da.radius + db.radius) * 0.95;
        if (r < core) f -= (core - r) * 45;
        if (f === 0) continue;
        const fx = (dx / r) * f;
        const fy = (dy / r) * f;
        const fz = (dz / r) * f;
        acc[i * 3] += fx * inv[i];
        acc[i * 3 + 1] += fy * inv[i];
        acc[i * 3 + 2] += fz * inv[i];
        acc[j * 3] -= fx * inv[j];
        acc[j * 3 + 1] -= fy * inv[j];
        acc[j * 3 + 2] -= fz * inv[j];
      }
    }

    const thermal = Math.sqrt(T / 100) * 2.4;
    const damp = Math.exp(-1.4 * h);
    const R = CHAMBER_RADIUS;
    const toRemove: number[] = [];
    const higgsSpeed = 6 + (1 - Math.min(1, this.params.higgs)) * 6;

    for (let i = 0; i < n; i++) {
      const e = es[i];
      if (e.flash) e.flash = Math.max(0, e.flash - h);
      if (this.pinned.has(e.id)) {
        e.v = [0, 0, 0];
        continue;
      }
      if (isBallistic(e.kind)) {
        e.p[0] += e.v[0] * h;
        e.p[1] += e.v[1] * h;
        e.p[2] += e.v[2] * h;
        if (len(e.p) > R + 1.5) toRemove.push(e.id);
        continue;
      }
      const ti = thermal * inv[i];
      e.v[0] = (e.v[0] + (acc[i * 3] + gauss() * ti) * h) * damp;
      e.v[1] = (e.v[1] + (acc[i * 3 + 1] + gauss() * ti) * h) * damp;
      e.v[2] = (e.v[2] + (acc[i * 3 + 2] + gauss() * ti) * h) * damp;
      const sp = len(e.v);
      if (sp > higgsSpeed) {
        const k = higgsSpeed / sp;
        e.v = [e.v[0] * k, e.v[1] * k, e.v[2] * k];
      }
      e.p[0] += e.v[0] * h;
      e.p[1] += e.v[1] * h;
      e.p[2] += e.v[2] * h;
      const rr = len(e.p);
      const lim = R - defs[i].radius;
      if (rr > lim) {
        const nx = e.p[0] / rr;
        const ny = e.p[1] / rr;
        const nz = e.p[2] / rr;
        e.p = [nx * lim, ny * lim, nz * lim];
        const vn = e.v[0] * nx + e.v[1] * ny + e.v[2] * nz;
        if (vn > 0) {
          e.v[0] -= 1.8 * vn * nx;
          e.v[1] -= 1.8 * vn * ny;
          e.v[2] -= 1.8 * vn * nz;
        }
      }
    }
    if (toRemove.length) {
      this.entities = this.entities.filter((e) => !toRemove.includes(e.id));
      this.bump();
    }
  }

  // ---------------- Reações ----------------
  private reactions(h: number) {
    const T = this.params.temperature;
    const confined = T <= T_CRITICAL;
    const used = new Set<number>();
    const removed: number[] = [];
    const created: Entity[] = [];

    // 1) troca de cor por glúons (visual + físico)
    this.recolorTimer += h;
    if (this.recolorTimer > 0.4) {
      this.recolorTimer = 0;
      const gluons = this.entities.filter((e) => e.kind === "g");
      for (const q of this.entities) {
        if (!isQuark(q.kind)) continue;
        const g = gluons.find((g) => dist(g.p, q.p) < 1.0);
        if (!g || Math.random() > 0.5) continue;
        const anti = def(q.kind).category === "antiquark";
        const pool = anti ? ANTI_COLORS : QUARK_COLORS;
        q.c = pick(pool.filter((c) => c !== q.c));
        q.flash = 0.25;
      }
    }

    // 2) derretimento (desconfinamento)
    if (!confined) {
      const rate = (T - T_CRITICAL) / 40;
      for (const e of this.entities) {
        const d = def(e.kind);
        if (!d.quarks || used.has(e.id) || this.pinned.has(e.id)) continue;
        if (Math.random() < rate * h) {
          used.add(e.id);
          removed.push(e.id);
          d.quarks.forEach((q, i) => {
            const dir = randomDir();
            created.push(
              this.make(q, [e.p[0] + dir[0] * 0.35, e.p[1] + dir[1] * 0.35, e.p[2] + dir[2] * 0.35], [dir[0] * 2 + e.v[0], dir[1] * 2 + e.v[1], dir[2] * 2 + e.v[2]], { c: e.cols?.[i] }),
            );
          });
          created.push(this.make("g", [...e.p], [0, 0, 0]));
          this.emit({ type: "melted", kind: e.kind, text: `🔥 ${d.name} derreteu em plasma de quarks e glúons` });
        }
      }
    }

    const es = this.entities;
    const quarks = es.filter((e) => isQuark(e.kind) && e.kind[0] !== "t");
    const gluons = es.filter((e) => e.kind === "g");
    const findGlue = (c: Vec3) =>
      gluons.find((g) => !used.has(g.id) && dist(g.p, c) < GLUE_DIST);

    // 3) formação de bárions (qqq) e mésons (q q̄)
    if (confined) {
      for (const a of quarks) {
        if (used.has(a.id)) continue;
        const aAnti = a.kind.endsWith("~");
        const near = quarks.filter(
          (b) => b.id !== a.id && !used.has(b.id) && dist(a.p, b.p) < BIND_DIST,
        );
        // bárion
        const same = near.filter((b) => b.kind.endsWith("~") === aAnti);
        let formed = false;
        outer: for (let i = 0; i < same.length; i++) {
          for (let j = i + 1; j < same.length; j++) {
            const b = same[i];
            const c = same[j];
            if (dist(b.p, c.p) > BIND_DIST) continue;
            const center: Vec3 = [
              (a.p[0] + b.p[0] + c.p[0]) / 3,
              (a.p[1] + b.p[1] + c.p[1]) / 3,
              (a.p[2] + b.p[2] + c.p[2]) / 3,
            ];
            const g = findGlue(center);
            if (!g) continue;
            const fl = [a, b, c].map((x) => flavorOf(x.kind));
            const kind = baryonIdFor(fl, aAnti);
            if (!PARTICLES[kind]) continue;
            const recolored = new Set([a.c, b.c, c.c]).size < 3;
            [a, b, c, g].forEach((x) => {
              used.add(x.id);
              removed.push(x.id);
            });
            const v: Vec3 = [
              (a.v[0] + b.v[0] + c.v[0]) / 3,
              (a.v[1] + b.v[1] + c.v[1]) / 3,
              (a.v[2] + b.v[2] + c.v[2]) / 3,
            ];
            created.push(this.make(kind, center, v, { flash: 1.2 }));
            this.emit({
              type: "formed",
              kind,
              text: `✨ ${def(kind).name} formado! (${fl.join(aAnti ? "̄ " : " ")}${aAnti ? "̄" : ""} + glúon${recolored ? ", cores ajustadas para ficar neutro" : ""})`,
            });
            formed = true;
            break outer;
          }
        }
        if (formed) continue;
        // méson
        const opp = near.filter((b) => b.kind.endsWith("~") !== aAnti);
        for (const b of opp) {
          const q = aAnti ? b : a;
          const aq = aAnti ? a : b;
          const center: Vec3 = [(a.p[0] + b.p[0]) / 2, (a.p[1] + b.p[1]) / 2, (a.p[2] + b.p[2]) / 2];
          const g = findGlue(center);
          if (!g) continue;
          const kind = mesonIdFor(q.kind, aq.kind);
          if (!PARTICLES[kind]) continue;
          [a, b, g].forEach((x) => {
            used.add(x.id);
            removed.push(x.id);
          });
          created.push(this.make(kind, center, [(a.v[0] + b.v[0]) / 2, (a.v[1] + b.v[1]) / 2, (a.v[2] + b.v[2]) / 2], { flash: 1 }));
          this.emit({ type: "formed", kind, text: `✨ ${def(kind).name} formado! (${q.kind} + ${aq.kind.replace("~", "̄")})` });
          break;
        }
      }
    }

    // 4) aniquilação matéria + antimatéria
    for (let i = 0; i < es.length; i++) {
      const a = es[i];
      if (used.has(a.id) || isBallistic(a.kind) || a.kind === "g") continue;
      const da = def(a.kind);
      for (let j = i + 1; j < es.length; j++) {
        const b = es[j];
        if (used.has(b.id) || isBallistic(b.kind) || b.kind === "g") continue;
        const db = def(b.kind);
        const contact = (da.radius + db.radius) * 0.85;
        if (dist(a.p, b.p) > contact) continue;
        const conj = antiId(a.kind) === b.kind && a.kind !== b.kind;
        const baryonPair =
          (da.category === "baryon" && db.category === "antibaryon") ||
          (da.category === "antibaryon" && db.category === "baryon");
        if (!conj && !baryonPair) continue;
        used.add(a.id);
        used.add(b.id);
        removed.push(a.id, b.id);
        const c: Vec3 = [(a.p[0] + b.p[0]) / 2, (a.p[1] + b.p[1]) / 2, (a.p[2] + b.p[2]) / 2];
        let products: string[];
        if (da.category === "baryon" || da.category === "antibaryon") {
          const q = Math.round(da.charge + db.charge);
          products = ["pi+", "pi-", "pi0"];
          for (let k = 0; k < Math.abs(q); k++) products.push(q > 0 ? "pi+" : "pi-");
        } else {
          products = ["photon", "photon"];
        }
        products.forEach((k) => {
          const dir = randomDir();
          const sp = isBallistic(k) ? LIGHT_SPEED : 3;
          created.push(this.make(k, [c[0] + dir[0] * 0.3, c[1] + dir[1] * 0.3, c[2] + dir[2] * 0.3], [dir[0] * sp, dir[1] * sp, dir[2] * sp], { flash: 0.8 }));
        });
        this.emit({
          type: "annihilated",
          kind: a.kind,
          text: `💥 ${da.name} + ${db.name} se aniquilaram → ${products.map((k) => def(k).symbol).join(" ")}`,
        });
        break;
      }
    }

    if (removed.length || created.length) {
      const rm = new Set(removed);
      this.entities = this.entities.filter((e) => !rm.has(e.id));
      for (const id of removed) this.pinned.delete(id);
      this.entities.push(...created);
      this.bump();
    }
  }

  private make(kind: string, p: Vec3, v: Vec3, extra?: Partial<Entity>): Entity {
    const d = def(kind);
    const e: Entity = { id: this.nextId++, kind, p, v, age: 0, flash: 0.6, ...extra };
    if (d.category === "quark" && !e.c) e.c = pick(QUARK_COLORS);
    if (d.category === "antiquark" && !e.c) e.c = pick(ANTI_COLORS);
    if (kind === "g" && !e.c) {
      e.c = pick(QUARK_COLORS);
      e.c2 = pick(ANTI_COLORS);
    }
    if (d.quarks && !e.cols) {
      e.cols =
        d.category === "meson"
          ? ["r", "ar"]
          : d.category === "antibaryon"
            ? [...ANTI_COLORS]
            : [...QUARK_COLORS];
    }
    return e;
  }

  private ages(dt: number) {
    let changed = false;
    // laço: decaimentos em cascata durante saltos grandes
    for (let pass = 0; pass < 6; pass++) {
      const created: Entity[] = [];
      const removed = new Set<number>();
      for (const e of this.entities) {
        if (pass === 0) e.age += dt;
        const d = def(e.kind);
        if (d.life === undefined || e.age < d.life) continue;
        if (this.pinned.has(e.id)) continue;
        removed.add(e.id);
        if (!d.decay) continue; // fóton / neutrino escapa
        const over = e.age - d.life;
        d.decay.forEach((k) => {
          const dir = randomDir();
          const sp = isBallistic(k) ? LIGHT_SPEED : 2.5;
          const p: Vec3 = [e.p[0] + dir[0] * 0.3, e.p[1] + dir[1] * 0.3, e.p[2] + dir[2] * 0.3];
          const child = this.make(k, p, [dir[0] * sp + e.v[0], dir[1] * sp + e.v[1], dir[2] * sp + e.v[2]], { flash: 0.8 });
          child.age = over;
          if (isQuark(e.kind) && isQuark(k)) child.c = e.c;
          created.push(child);
        });
        this.emit({
          type: "decayed",
          kind: e.kind,
          text: `☢️ ${d.name} decaiu → ${d.decay.map((k) => def(k).symbol).join(" + ")}`,
        });
      }
      if (!removed.size) break;
      changed = true;
      this.entities = this.entities.filter((e) => !removed.has(e.id));
      this.entities.push(...created);
    }
    if (changed) this.bump();
  }

  // ---------------- Campos (para visualização) ----------------
  /** Potencial do campo escolhido num ponto (valor adimensional). */
  potential(field: "strong" | "em" | "higgs", x: number, y: number, z: number): number {
    let v = 0;
    const T = this.params.temperature;
    const conf = T <= T_CRITICAL ? 1 : 0.3;
    for (const e of this.entities) {
      if (isBallistic(e.kind)) continue;
      const d = def(e.kind);
      const dx = e.p[0] - x;
      const dy = e.p[1] - y;
      const dz = e.p[2] - z;
      const r = Math.sqrt(dx * dx + dy * dy + dz * dz);
      if (field === "strong") {
        if (d.colored) v -= (1.1 * this.params.strong * conf) / (r + 0.45);
        else if (d.quarks) v -= (0.6 * this.params.strong) / (r * r * 2 + 0.5); // cor neutra: só campo residual curto
      } else if (field === "em") {
        if (d.charge !== 0) v += (1.2 * this.params.em * d.charge) / (r + 0.35);
      } else {
        const coupling = isHadron(e.kind) ? 0.12 : Math.log10(1 + d.mass) / 5;
        v -= (coupling * this.params.higgs * 1.6) / (r + 0.5);
      }
    }
    return v;
  }
}

/** Relógio do jogo: 1/1/0001 00:00:00 + segundos */
const BASE_MS = (() => {
  const d = new Date(0);
  d.setUTCFullYear(1, 0, 1);
  d.setUTCHours(0, 0, 0, 0);
  return d.getTime();
})();

export function clockToParts(seconds: number) {
  const d = new Date(BASE_MS + Math.floor(seconds * 1000));
  return {
    year: d.getUTCFullYear(),
    month: d.getUTCMonth() + 1,
    day: d.getUTCDate(),
    hour: d.getUTCHours(),
    minute: d.getUTCMinutes(),
    second: d.getUTCSeconds(),
  };
}

export function partsToClock(p: { year: number; month: number; day: number; hour: number; minute: number; second: number }) {
  const d = new Date(0);
  d.setUTCFullYear(p.year, p.month - 1, p.day);
  d.setUTCHours(p.hour, p.minute, p.second, 0);
  return (d.getTime() - BASE_MS) / 1000;
}

const pad = (n: number, l = 2) => String(n).padStart(l, "0");

export function formatClock(seconds: number) {
  const p = clockToParts(seconds);
  return {
    date: `${p.day}/${p.month}/${p.year}`,
    time: `${pad(p.hour)}:${pad(p.minute)}:${pad(p.second)}`,
  };
}

/** Instância única da simulação (fora do React). */
export const sim = new Simulation();

if (typeof window !== "undefined") {
  (window as unknown as { __sim: Simulation }).__sim = sim;
}
