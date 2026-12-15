import {
  antiId,
  baryonIdFor,
  ColorCharge,
  def,
  mesonIdFor,
  getDef,
} from "./particles";
import {
  coulombBarrierT,
  element,
  ionId,
  ionizationMeV,
  isotope,
  isotopesOf,
  halfLife,
  nucId,
  parseKind,
  pickMode,
  separationThreshold,
} from "./elements";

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
  /** tempo de vida sorteado (núcleos radioativos) */
  life?: number;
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
  /** não mostrar aviso (ainda conta para descobertas) */
  quiet?: boolean;
  /** modo de decaimento */
  mode?: string;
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
  const d = getDef(kind);
  return !!d && (d.category === "quark" || d.category === "antiquark");
}
export function isBallistic(kind: string) {
  return kind === "photon" || kind.startsWith("nu");
}
/** hádrons, núcleos e átomos: massa vem da força forte, não do Higgs */
function isComposite(kind: string) {
  const d = getDef(kind);
  return !!d && !!(d.quarks || d.nucleons || d.nucleus);
}
export function baryonNumber(kind: string): number {
  const d = getDef(kind);
  if (!d) return 0;
  switch (d.category) {
    case "baryon":
      return 1;
    case "antibaryon":
      return -1;
    case "nucleus":
      return d.nucleons!.length;
    case "antinucleus":
      return -d.nucleons!.length;
    case "atom":
    case "antiatom":
      return baryonNumber(d.nucleus!);
    default:
      return 0;
  }
}
const isChargedLepton = (k: string) => /^(e|mu|tau)[+-]$/.test(k);
/** núcleo "nu" (próton, nêutron ou núcleo sem elétrons) */
function bareNucleus(kind: string) {
  const pk = parseKind(kind);
  return pk && pk.k === 0 ? pk : null;
}
function constituents(kind: string): string[] {
  const pk = parseKind(kind);
  if (pk && !(pk.z === 0 && pk.a === 1) && !(pk.z === 1 && pk.a === 1 && pk.k === 0)) {
    const t = pk.anti ? "~" : "";
    return [
      ...Array(pk.z).fill("p" + t),
      ...Array(pk.a - pk.z).fill("n" + t),
      ...Array(pk.k).fill(pk.anti ? "e+" : "e-"),
    ];
  }
  return [kind];
}
function pionsFor(q: number): string[] {
  if (q > 0) return ["pi+", "pi0", "pi0"];
  if (q < 0) return ["pi-", "pi0", "pi0"];
  return ["pi+", "pi-", "pi0"];
}
/** abaixo disso a força nuclear consegue segurar núcleons (MeV) */
const NUCLEAR_T = 10;
/** vidas mais curtas que isso são esticadas para serem visíveis (s de jogo) */
const MIN_VISIBLE_LIFE = 0.35;
const MAX_PRODUCTS = 14;
const SYMBOL_Z: Record<string, number> = {};
for (let z = 1; z <= 118; z++) {
  const el = element(z);
  if (el) SYMBOL_Z[el.s] = z;
}

/** existe como entidade? (inclui próton e nêutron) */
function nucleusExists(z: number, a: number) {
  if (z === 1 && a === 1) return true;
  if (z === 0 && a === 1) return true;
  return z >= 1 && !!isotope(z, a);
}

/** tempo de vida sorteado (decaimento exponencial) para núcleos/átomos */
function sampleLife(kind: string): number | undefined {
  const pk = parseKind(kind);
  if (!pk || pk.z < 1 || (pk.z === 1 && pk.a === 1)) return undefined;
  const row = isotope(pk.z, pk.a);
  if (!row) return undefined;
  const hl = halfLife(row);
  if (!isFinite(hl)) return undefined;
  const tau = hl / Math.LN2;
  return Math.max(MIN_VISIBLE_LIFE, -tau * Math.log(1 - Math.random()));
}

/** produtos do decaimento de um núcleo/átomo genérico */
function nuclearDecay(kind: string): { products: string[]; mode: string } | null {
  const pk = parseKind(kind);
  if (!pk) return null;
  const row = isotope(pk.z, pk.a);
  if (!row) return null;
  const mode = pickMode(row) ?? "B-";
  const { anti } = pk;
  let { z, a } = pk;
  const out: string[] = [];
  const L = (k: string) => out.push(anti ? antiId(k) : k);
  const N = (zz: number, aa: number) => out.push(nucId(zz, aa, anti));
  let m = mode.replace("EC+B+", "B+");
  if (m === "EC" && pk.k === 0) m = "B+";
  if (m === "B+SF" || m === "B-SF") m = "SF";
  if (m === "B+A") {
    z -= 3;
    a -= 4;
    L("e+");
    L("nue");
    N(2, 4);
  } else if (m === "B-A") {
    z -= 1;
    a -= 4;
    L("e-");
    L("nue~");
    N(2, 4);
  } else if (m === "B+pA") {
    z -= 4;
    a -= 5;
    L("e+");
    L("nue");
    N(1, 1);
    N(2, 4);
  } else if (m === "SF") {
    const z1 = Math.round(z * (0.4 + Math.random() * 0.06));
    const z2 = z - z1;
    const free = 2 + Math.floor(Math.random() * 2);
    const near = (zz: number, target: number) => {
      const isos = isotopesOf(zz);
      let best: number | null = null;
      for (const r of isos) if (r[0] <= target && (best === null || Math.abs(r[0] - target) < Math.abs(best - target))) best = r[0];
      return best;
    };
    const a1 = near(z1, Math.round(((a - free) * z1) / z));
    if (a1 === null) return null;
    const a2 = near(z2, a - free - a1);
    if (a2 === null) return null;
    N(z1, a1);
    N(z2, a2);
    for (let i = 0; i < a - a1 - a2; i++) N(0, 1);
    return { products: out, mode: "SF" };
  } else {
    const cluster = /^(\d+)([A-Z][a-z]?)$/.exec(m);
    if (cluster) {
      const cz = SYMBOL_Z[cluster[2]];
      const ca = Number(cluster[1]);
      z -= cz;
      a -= ca;
      N(cz, ca);
    } else {
      const steps: Record<string, () => void> = {
        "B-": () => { z += 1; L("e-"); L("nue~"); },
        "2B-": () => { z += 2; L("e-"); L("e-"); L("nue~"); L("nue~"); },
        "B+": () => { z -= 1; L("e+"); L("nue"); },
        "e+": () => { z -= 1; L("e+"); L("nue"); },
        "2B+": () => { z -= 2; L("e+"); L("e+"); L("nue"); L("nue"); },
        EC: () => { z -= 1; L("nue"); },
        A: () => { z -= 2; a -= 4; N(2, 4); },
        p: () => { z -= 1; a -= 1; N(1, 1); },
        "2p": () => { z -= 2; a -= 2; N(1, 1); N(1, 1); },
        "3p": () => { z -= 3; a -= 3; N(1, 1); N(1, 1); N(1, 1); },
        n: () => { a -= 1; N(0, 1); },
        "2n": () => { a -= 2; N(0, 1); N(0, 1); },
        "3n": () => { a -= 3; N(0, 1); N(0, 1); N(0, 1); },
        "4n": () => { a -= 4; for (let i = 0; i < 4; i++) N(0, 1); },
        "B-n": () => { z += 1; a -= 1; L("e-"); L("nue~"); N(0, 1); },
        "B-2n": () => { z += 1; a -= 2; L("e-"); L("nue~"); N(0, 1); N(0, 1); },
        "B+p": () => { z -= 2; a -= 1; L("e+"); L("nue"); N(1, 1); },
        "B-p": () => { a -= 1; L("e-"); L("nue~"); N(1, 1); },
        "B-d": () => { a -= 2; L("e-"); L("nue~"); N(1, 2); },
        "B-t": () => { a -= 3; L("e-"); L("nue~"); N(1, 3); },
      };
      (steps[m] ?? steps["B-"])();
    }
  }
  // filha: se não existir na tabela, solta nêutrons até chegar num isótopo existente
  while (a > z && z >= 1 && !nucleusExists(z, a)) {
    a -= 1;
    N(0, 1);
  }
  if (z < 0 || a < 1 || !nucleusExists(z, a)) {
    if (z === 0 && a > 0) for (let i = 0; i < a; i++) N(0, 1);
    else return null;
  } else {
    // a filha herda os elétrons possíveis; o resto sai livre
    const k = Math.min(pk.k - (m === "EC" ? 1 : 0), z);
    out.unshift(ionId(z, a, Math.max(0, k), anti));
    for (let i = 0; i < pk.k - (m === "EC" ? 1 : 0) - Math.max(0, k); i++) L("e-");
  }
  return { products: out, mode: m };
}

/** massa nuclear aproximada (u) para valor Q */
function massU(z: number, a: number) {
  if (z === 0) return 1.00866491595;
  if (z === 1 && a === 1) return 1.00782503207;
  return isotope(z, a)?.[1] ?? z * 1.00782503207 + (a - z) * 1.00866491595;
}
/** agitação térmica em escala logarítmica (1 eV ~ parado, 100 MeV ~ intenso) */
export function agitation(T: number) {
  const x = (Math.log10(Math.max(T, 1e-9)) + 6) / 8;
  return 2.4 * Math.min(1.3, Math.max(0.04, x));
}
export function formatTemp(T: number): string {
  const sig = (v: number) => (v >= 100 ? v.toFixed(0) : v >= 10 ? v.toFixed(1) : v.toFixed(2));
  if (T >= 1) return `${sig(T)} MeV`;
  if (T >= 1e-3) return `${sig(T * 1e3)} keV`;
  return `${sig(T * 1e6)} eV`;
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
  private hintTimer = 0;
  private ionizeTimer = 0;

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
    this.entities = data.entities.filter((e) => getDef(e.kind));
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
    if (e.life === undefined) {
      const l = sampleLife(kind);
      if (l !== undefined) e.life = l;
    }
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

  /** Rajada de nêutrons: captura até `count` nêutrons (processo r/s), parando na linha de gotejamento. */
  neutronBurst(id: number, count: number): number {
    const e = this.get(id);
    if (!e) return 0;
    const pk = parseKind(e.kind);
    if (!pk || pk.z < 1) return 0;
    let a = pk.a;
    let got = 0;
    while (got < count && isotope(pk.z, a + 1) && separationThreshold(pk.z, a + 1) > Math.min(this.params.temperature, NUCLEAR_T)) {
      a++;
      got++;
    }
    if (got === 0) {
      this.emit({ type: "info", text: `💧 ${def(e.kind).symbol} não segura mais nêutrons (linha de gotejamento) ou está quente demais. Espere um decaimento β⁻.` });
      return 0;
    }
    const kind = ionId(pk.z, a, pk.k, pk.anti);
    e.kind = kind;
    e.age = 0;
    e.life = sampleLife(kind);
    e.flash = 1;
    this.bump();
    this.emit({ type: "formed", kind, text: `☢️ ${got} nêutron${got > 1 ? "s" : ""} capturado${got > 1 ? "s" : ""} → ${def(kind).name}` });
    return got;
  }

  /** Acelerador: colide dois núcleos com energia de feixe (ignora a temperatura), evaporando nêutrons. */
  accelerate(ids: number[]): string | null {
    const es = ids.map((id) => this.get(id)).filter((x): x is Entity => !!x);
    if (es.length !== 2) return "Selecione exatamente 2 núcleos/átomos.";
    const [a, b] = es;
    const pa = parseKind(a.kind);
    const pb = parseKind(b.kind);
    if (!pa || !pb || pa.z + pb.z < 2) return "O acelerador funciona com núcleos (ou átomos).";
    if (pa.anti !== pb.anti) return "Matéria e antimatéria se aniquilam, não se fundem!";
    const z = pa.z + pb.z;
    const A = pa.a + pb.a;
    let best: { x: number; hl: number } | null = null;
    for (let x = 0; x <= 5; x++) {
      const r = isotope(z, A - x);
      if (!r) continue;
      const hl = halfLife(r);
      // fusão "quente" costuma evaporar 3-4 nêutrons; prioriza o produto mais duradouro
      if (!best || hl > best.hl * 1.5) best = { x, hl };
    }
    if (!best) return `Nenhum isótopo de Z = ${z} com massa ${A - 5}–${A} existe: o núcleo composto se desfaz na hora.`;
    const c: Vec3 = [(a.p[0] + b.p[0]) / 2, (a.p[1] + b.p[1]) / 2, (a.p[2] + b.p[2]) / 2];
    const anti = pa.anti;
    const freeE = pa.k + pb.k;
    this.remove(a.id);
    this.remove(b.id);
    const kind = nucId(z, A - best.x, anti);
    this.spawn(kind, c, [0, 0, 0], { flash: 1.5 });
    for (let i = 0; i < best.x; i++) {
      const d = randomDir();
      this.spawn(anti ? "n~" : "n", [c[0] + d[0] * 0.8, c[1] + d[1] * 0.8, c[2] + d[2] * 0.8], [d[0] * 4, d[1] * 4, d[2] * 4]);
    }
    for (let i = 0; i < Math.min(freeE, 10); i++) {
      const d = randomDir();
      this.spawn(anti ? "e+" : "e-", [c[0] + d[0] * 1.5, c[1] + d[1] * 1.5, c[2] + d[2] * 1.5], [d[0] * 3, d[1] * 3, d[2] * 3]);
    }
    this.emit({
      type: "formed",
      kind,
      text: `⚡ Acelerador: ${def(a.kind).symbol} + ${def(b.kind).symbol} → ${def(kind).name}${best.x ? ` + ${best.x}n` : ""}`,
    });
    return null;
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
    if (isComposite(e.kind)) return 1.6 + Math.log10(d.mass) * 0.35;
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
    const nucs = es.map((e) => bareNucleus(e.kind));
    const nuclearOn = T < NUCLEAR_T;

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
        // dois núcleos: a temperatura vence a barreira de Coulomb? (tunelamento)
        const na = nucs[i];
        const nb = nucs[j];
        const tunnel =
          nuclearOn &&
          !!na &&
          !!nb &&
          na.anti === nb.anti &&
          na.z + nb.z > 0 &&
          T >= coulombBarrierT(na.z, nb.z);
        // eletromagnetismo
        if (da.charge !== 0 && db.charge !== 0 && !(tunnel && r < 3)) {
          f -= (kEM * da.charge * db.charge) / (r2 + 0.08);
        }
        // força forte (tubo de fluxo de cor)
        const bothColored = da.colored && db.colored;
        if (bothColored && r < STRING_RANGE) {
          const fall = r < 2.2 ? 1 : 1 - (r - 2.2) / (STRING_RANGE - 2.2);
          f += sigma * fall;
        }
        // força nuclear (resíduo da força forte), de curto alcance
        if (tunnel && r < 2.4 + (da.radius + db.radius) * 0.3) {
          f += 2.4 * this.params.strong;
        }
        // "pressão quântica": o elétron não cai no núcleo/íon
        if (isChargedLepton(a.kind) !== isChargedLepton(b.kind) && da.charge * db.charge < 0) {
          const other = isChargedLepton(a.kind) ? db : da;
          if (baryonNumber(other.id) !== 0) {
            const hover = Math.max(1.3, other.radius + 0.4);
            if (r < hover) f -= (hover - r) * 30;
          }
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

    const thermal = agitation(T);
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
            if (!getDef(kind)) continue;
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
          if (!getDef(kind)) continue;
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

    // 3b) núcleos (força nuclear) e átomos (captura de elétrons)
    const nowEs = this.entities;
    this.hintTimer = Math.max(0, this.hintTimer - h);
    const hint = (text: string) => {
      if (this.hintTimer > 0) return;
      this.hintTimer = 15;
      this.emit({ type: "info", text });
    };
    const spray = (kinds: string[], at: Vec3, base: Vec3, speed = 2.5) => {
      for (const k of kinds.slice(0, MAX_PRODUCTS)) {
        const dir = randomDir();
        const sp = isBallistic(k) ? LIGHT_SPEED : speed;
        created.push(this.make(k, [at[0] + dir[0] * 0.5, at[1] + dir[1] * 0.5, at[2] + dir[2] * 0.5], [dir[0] * sp + base[0], dir[1] * sp + base[1], dir[2] * sp + base[2]], { flash: 0.6 }));
      }
    };
    // dissociação: acima da energia de ligação, núcleos perdem núcleons e átomos perdem elétrons
    let ionized = 0;
    for (const e of nowEs) {
      if (used.has(e.id) || this.pinned.has(e.id)) continue;
      const pk = parseKind(e.kind);
      if (!pk || pk.z < 1 || (pk.z === 1 && pk.a === 1 && pk.k === 0)) continue;
      const lep = pk.anti ? "e+" : "e-";
      if (pk.k > 0) {
        const need = ionizationMeV(pk.z, pk.z - pk.k);
        if (T <= need) continue;
        const rate = 0.6 + 2 * Math.log10(T / need);
        if (Math.random() > rate * h) continue;
        used.add(e.id);
        removed.push(e.id);
        created.push(this.make(ionId(pk.z, pk.a, pk.k - 1, pk.anti), [...e.p], [...e.v], { age: e.age, life: e.life }));
        spray([lep], e.p, e.v, 3);
        ionized++;
        continue;
      }
      const thr = separationThreshold(pk.z, pk.a);
      if (T <= thr) continue;
      const rate = 0.4 + 1.5 * Math.log10(T / thr);
      if (Math.random() > rate * h) continue;
      const opts: [number, number, number, number][] = [];
      if (pk.a - pk.z > 0 && nucleusExists(pk.z, pk.a - 1)) opts.push([pk.z, pk.a - 1, 0, 1]);
      if (nucleusExists(pk.z - 1, pk.a - 1) || (pk.z - 1 === 0 && pk.a - 1 === 1)) opts.push([pk.z - 1, pk.a - 1, 1, 1]);
      if (pk.z > 2 && nucleusExists(pk.z - 2, pk.a - 4)) opts.push([pk.z - 2, pk.a - 4, 2, 4]);
      if (!opts.length) continue;
      const [rz, ra, ez, ea] = pick(opts);
      used.add(e.id);
      removed.push(e.id);
      spray([nucId(rz, ra, pk.anti), nucId(ez, ea, pk.anti)], e.p, e.v);
      this.emit({
        type: "melted",
        kind: e.kind,
        text: `🔥 ${def(e.kind).name} se desfez (T > ${formatTemp(thr)}) → ${def(nucId(rz, ra, pk.anti)).symbol} + ${def(nucId(ez, ea, pk.anti)).symbol}`,
      });
    }
    if (ionized) {
      this.ionizeTimer -= h;
      if (this.ionizeTimer <= 0) {
        this.ionizeTimer = 4;
        this.emit({ type: "melted", text: `⚡ Elétrons arrancados: a temperatura passou da energia de ionização` });
      }
    }

    // fusão nuclear, captura de nêutrons e captura de elétrons
    for (let i = 0; i < nowEs.length; i++) {
      const a = nowEs[i];
      if (used.has(a.id)) continue;
      const pa = parseKind(a.kind);
      const la = isChargedLepton(a.kind);
      if (!pa && !la) continue;
      for (let j = i + 1; j < nowEs.length; j++) {
        const b = nowEs[j];
        if (used.has(b.id) || used.has(a.id)) continue;
        const pb = parseKind(b.kind);
        const lb = isChargedLepton(b.kind);
        if (!pb && !lb) continue;
        const da = def(a.kind);
        const db = def(b.kind);
        // --- captura de elétron (forma íons e átomos) ---
        if ((la && pb) || (lb && pa)) {
          const ion = (la ? pb : pa)!;
          const ent = la ? b : a;
          const lep = la ? a : b;
          if (ion.z < 1) continue;
          if (lep.kind !== (ion.anti ? "e+" : "e-")) continue;
          if (ion.k >= ion.z) continue;
          const reach = Math.max(1.5, def(ent.kind).radius + 0.6);
          if (dist(a.p, b.p) > reach) continue;
          const qNew = ion.z - (ion.k + 1);
          const need = ionizationMeV(ion.z, qNew);
          if (T > need) {
            hint(`🌡️ Quente demais para o ${ion.anti ? "pósitron" : "elétron"} ficar preso em ${element(ion.z)?.s}: precisa de menos de ${formatTemp(need)}. Resfrie na aba Campos.`);
            continue;
          }
          const kind = ionId(ion.z, ion.a, ion.k + 1, ion.anti);
          used.add(a.id);
          used.add(b.id);
          removed.push(a.id, b.id);
          created.push(this.make(kind, [...ent.p], [...ent.v], { flash: 1, age: ent.age, life: ent.life }));
          const neutral = qNew === 0;
          this.emit({
            type: "formed",
            kind,
            quiet: !neutral,
            text: neutral
              ? `✨ Átomo de ${def(kind).name} formado! ${ion.z === 1 ? `O ${ion.anti ? "pósitron" : "elétron"} virou uma nuvem de probabilidade` : "Todos os elétrons estão em seus orbitais"} (+γ de ${(need * 1e6).toFixed(1)} eV)`
              : `${def(kind).name}`,
          });
          continue;
        }
        if (!pa || !pb || pa.anti !== pb.anti) continue;
        // --- fusão / captura de nêutron ---
        const bothBare = pa.k === 0 && pb.k === 0;
        const neutronCapture = (pa.z === 0 && pb.z >= 1) || (pb.z === 0 && pa.z >= 1);
        if (!bothBare && !neutronCapture) continue;
        if (pa.z === 0 && pb.z === 0) continue;
        const reach = (da.radius + db.radius) * 1.12;
        if (dist(a.p, b.p) > reach) continue;
        const anti = pa.anti;
        const kElectrons = pa.k + pb.k;
        let z = pa.z + pb.z;
        const A = pa.a + pb.a;
        const extra: string[] = [];
        const pp = pa.z === 1 && pb.z === 1 && pa.a === 1 && pb.a === 1;
        if (pp) {
          // fusão próton-próton: um próton vira nêutron (força fraca)
          z = 1;
          extra.push(anti ? "e-" : "e+", anti ? "nue~" : "nue");
        }
        if (!nucleusExists(z, A)) continue;
        const barrier = coulombBarrierT(pa.z, pb.z);
        if (T < barrier) {
          hint(`🧱 Barreira de Coulomb: ${da.symbol} e ${db.symbol} se repelem. Para fundir precisa de ≥ ${formatTemp(barrier)}.`);
          continue;
        }
        const thr = Math.min(separationThreshold(z, A), NUCLEAR_T);
        if (T > thr && !pp) {
          hint(`🌡️ Quente demais: ${def(nucId(z, A, anti)).name} se desfaria acima de ${formatTemp(thr)}.`);
          continue;
        }
        const kind = ionId(z, A, Math.min(kElectrons, z), anti);
        used.add(a.id);
        used.add(b.id);
        removed.push(a.id, b.id);
        const ma = da.mass;
        const mb = db.mass;
        const v: Vec3 = [
          (a.v[0] * ma + b.v[0] * mb) / (ma + mb),
          (a.v[1] * ma + b.v[1] * mb) / (ma + mb),
          (a.v[2] * ma + b.v[2] * mb) / (ma + mb),
        ];
        const heavier = ma >= mb ? a : b;
        created.push(this.make(kind, [...heavier.p], v, { flash: 1.2 }));
        spray([...extra, "photon"], heavier.p, v);
        const Q = (massU(pa.z, pa.a) + massU(pb.z, pb.a) - massU(z, A)) * 931.494;
        this.emit({
          type: "formed",
          kind,
          text: `✨ ${def(kind).name} formado! (${da.symbol} + ${db.symbol}${neutronCapture ? ", captura de nêutron" : ""}, libera ${Q.toFixed(2)} MeV)`,
        });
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
        const contact = (da.radius + db.radius) * 1.0;
        if (dist(a.p, b.p) > contact) continue;
        const conj = antiId(a.kind) === b.kind && a.kind !== b.kind;
        const ba = baryonNumber(a.kind);
        const bb = baryonNumber(b.kind);
        const heavy = ba * bb < 0;
        // pósitron encontra o elétron de um átomo (ou vice-versa)
        const leptonic =
          !heavy && ((da.lepton && antiId(da.lepton) === b.kind) || (db.lepton && antiId(db.lepton) === a.kind));
        if (!conj && !heavy && !leptonic) continue;
        used.add(a.id);
        used.add(b.id);
        removed.push(a.id, b.id);
        const c: Vec3 = [(a.p[0] + b.p[0]) / 2, (a.p[1] + b.p[1]) / 2, (a.p[2] + b.p[2]) / 2];
        let products: string[] = [];
        if (heavy) {
          // aniquila constituinte por constituinte; o que sobra fica livre
          const A = constituents(a.kind);
          const B = constituents(b.kind);
          const leftA: string[] = [];
          for (const x of A) {
            const xb = baryonNumber(x);
            const idx = B.findIndex((y) => (xb !== 0 ? xb * baryonNumber(y) < 0 : y === antiId(x)));
            if (idx < 0) {
              leftA.push(x);
              continue;
            }
            const y = B.splice(idx, 1)[0];
            if (xb !== 0) products.push(...pionsFor(Math.round(def(x).charge + def(y).charge)));
            else products.push("photon", "photon");
          }
          products.push(...leftA, ...B);
          if (products.length > MAX_PRODUCTS) products = products.slice(0, MAX_PRODUCTS);
        } else if (leptonic) {
          products = [(da.nucleus ?? db.nucleus)!, "photon", "photon"];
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
    if (e.life === undefined) {
      const l = sampleLife(kind);
      if (l !== undefined) e.life = l;
    }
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
        const life = e.life ?? d.life;
        if (life === undefined || e.age < life) continue;
        if (this.pinned.has(e.id)) continue;
        const over = e.age - life;
        if (e.life !== undefined) {
          // núcleo/átomo genérico: decaimento pelos dados reais
          const res = nuclearDecay(e.kind);
          if (!res) {
            e.life = undefined;
            continue;
          }
          removed.add(e.id);
          res.products.slice(0, MAX_PRODUCTS).forEach((k, idx) => {
            const dir = randomDir();
            const sp = idx === 0 ? 0.6 : isBallistic(k) ? LIGHT_SPEED : 3;
            const child = this.make(k, idx === 0 ? [...e.p] : [e.p[0] + dir[0] * 0.5, e.p[1] + dir[1] * 0.5, e.p[2] + dir[2] * 0.5], [dir[0] * sp + e.v[0], dir[1] * sp + e.v[1], dir[2] * sp + e.v[2]], { flash: 0.8 });
            if (child.life !== undefined) child.age = Math.min(over, child.life);
            created.push(child);
          });
          this.emit({
            type: "decayed",
            kind: e.kind,
            mode: res.mode,
            text: `☢️ ${d.symbol} decaiu (${res.mode}) → ${res.products.slice(0, 6).map((k) => def(k).symbol).join(" + ")}${res.products.length > 6 ? " …" : ""}`,
          });
          // a filha também é uma descoberta
          this.emit({ type: "formed", kind: res.products[0], quiet: true, text: "" });
          continue;
        }
        removed.add(e.id);
        if (!d.decay) continue; // fóton / neutrino escapa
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
        const coupling = isComposite(e.kind) ? 0.12 : Math.log10(1 + d.mass) / 5;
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
