// Tabela periódica e dados nucleares (gerados por scripts/build_nuclear_data.py).
import raw from "./data/elements.json";

export interface ElementData {
  z: number;
  s: string;
  en_name: string;
  cfg: string;
  blk: string;
  g: number | null;
  p: number;
  ser: number;
  w: number | null;
  d: number | null;
  en: number | null;
  ar: number | null;
  ea: number | null;
  mp: number | null;
  bp: number | null;
  dy: number | null;
  dl: string | null;
  by: string | null;
  col: string | null;
  ie: (number | null)[];
  rad: number;
}

/** [A, massa (u), meia-vida (s, -1 = estável), abundância %, modos "B-:100,A:", S_min (MeV)] */
export type IsotopeRow = [number, number, number, number, string, number];

const DATA = raw as unknown as { elements: ElementData[]; isotopes: Record<string, IsotopeRow[]> };

export const ELEMENTS: ElementData[] = DATA.elements;
const ISO: Record<number, Map<number, IsotopeRow>> = {};
for (const [z, rows] of Object.entries(DATA.isotopes)) {
  ISO[Number(z)] = new Map(rows.map((r) => [r[0], r]));
}

export const NAMES_PT = [
  "", "Hidrogênio", "Hélio", "Lítio", "Berílio", "Boro", "Carbono", "Nitrogênio", "Oxigênio", "Flúor", "Neônio",
  "Sódio", "Magnésio", "Alumínio", "Silício", "Fósforo", "Enxofre", "Cloro", "Argônio", "Potássio", "Cálcio",
  "Escândio", "Titânio", "Vanádio", "Cromo", "Manganês", "Ferro", "Cobalto", "Níquel", "Cobre", "Zinco",
  "Gálio", "Germânio", "Arsênio", "Selênio", "Bromo", "Criptônio", "Rubídio", "Estrôncio", "Ítrio", "Zircônio",
  "Nióbio", "Molibdênio", "Tecnécio", "Rutênio", "Ródio", "Paládio", "Prata", "Cádmio", "Índio", "Estanho",
  "Antimônio", "Telúrio", "Iodo", "Xenônio", "Césio", "Bário", "Lantânio", "Cério", "Praseodímio", "Neodímio",
  "Promécio", "Samário", "Európio", "Gadolínio", "Térbio", "Disprósio", "Hólmio", "Érbio", "Túlio", "Itérbio",
  "Lutécio", "Háfnio", "Tântalo", "Tungstênio", "Rênio", "Ósmio", "Irídio", "Platina", "Ouro", "Mercúrio",
  "Tálio", "Chumbo", "Bismuto", "Polônio", "Astato", "Radônio", "Frâncio", "Rádio", "Actínio", "Tório",
  "Protactínio", "Urânio", "Netúnio", "Plutônio", "Amerício", "Cúrio", "Berquélio", "Califórnio", "Einstênio", "Férmio",
  "Mendelévio", "Nobélio", "Laurêncio", "Rutherfórdio", "Dúbnio", "Seabórgio", "Bóhrio", "Hássio", "Meitnério", "Darmstádtio",
  "Roentgênio", "Copernício", "Nihônio", "Fleróvio", "Moscóvio", "Livermório", "Tenesso", "Oganessônio",
];

export const SERIES: Record<number, { name: string; color: string }> = {
  1: { name: "Não metais", color: "#4ade80" },
  2: { name: "Gases nobres", color: "#c084fc" },
  3: { name: "Metais alcalinos", color: "#f87171" },
  4: { name: "Metais alcalinoterrosos", color: "#fb923c" },
  5: { name: "Semimetais", color: "#2dd4bf" },
  6: { name: "Halogênios", color: "#facc15" },
  7: { name: "Outros metais", color: "#94a3b8" },
  8: { name: "Metais de transição", color: "#f472b6" },
  9: { name: "Lantanídeos", color: "#a78bfa" },
  10: { name: "Actinídeos", color: "#818cf8" },
};

// ---------------- Origem cósmica (nucleossíntese) ----------------
export type Origin = "bb" | "cr" | "lm" | "ms" | "wd" | "ns" | "dc" | "hm";
export const ORIGIN_INFO: Record<Origin, { icon: string; name: string; text: string }> = {
  bb: { icon: "💥", name: "Big Bang", text: "Formado nos primeiros 3 minutos do universo, quando ele esfriou abaixo de ~1 MeV." },
  cr: { icon: "☄️", name: "Raios cósmicos", text: "Partículas muito rápidas quebram núcleos de C, N e O no espaço (espalação)." },
  lm: { icon: "🌟", name: "Estrelas de baixa massa (processo s)", text: "Gigantes vermelhas capturam nêutrons devagar; decaimentos β⁻ sobem o número atômico um a um." },
  ms: { icon: "🔥", name: "Estrelas massivas e supernovas", text: "Fusão em camadas (He → C → O → Si → Fe) e a explosão final." },
  wd: { icon: "⚪", name: "Anãs brancas explodindo (supernova Ia)", text: "A explosão termonuclear produz muito ferro, níquel e manganês." },
  ns: { icon: "🌀", name: "Fusão de estrelas de nêutrons (processo r)", text: "Rajadas enormes de nêutrons capturados em segundos, depois muitos decaimentos β⁻." },
  dc: { icon: "☢️", name: "Decaimento radioativo", text: "Só existe na natureza porque é produzido continuamente pelo decaimento de urânio e tório." },
  hm: { icon: "🧪", name: "Sintético (laboratório/reator)", text: "Feito por humanos em reatores nucleares ou aceleradores de partículas." },
};

// origem principal de cada elemento (adaptado do quadro de nucleossíntese de J. Johnson)
const ORIGIN_STR =
  "bb|bb,lm|bb,cr,lm|cr|cr|lm,ms|lm,ms|ms|ms,lm|ms|ms|ms|ms|ms,wd|ms|ms,wd|ms,wd|ms,wd|ms,wd|ms,wd|" + // 1-20
  "ms|ms,wd|ms,wd|wd,ms|wd,ms|wd,ms|ms,wd|wd,ms|ms|ms,lm|ms,lm|ms,lm|ms,lm|ms,lm|ms,ns|ms,lm|lm,ms,ns|lm,ms|lm,ms|lm,ms|" + // 21-40
  "lm,ms|lm,ns|hm|ns,lm|ns,lm|ns,lm|ns,lm|lm,ns|lm,ns|lm,ns|ns,lm|ns|ns|ns,lm|ns,lm|lm,ns|lm,ns|lm,ns|ns,lm|lm,ns|" + // 41-60
  "hm|ns,lm|ns|ns,lm|ns|ns|ns|ns|ns,lm|ns,lm|ns,lm|lm,ns|ns,lm|lm,ns|ns|ns|ns|ns|ns|lm,ns|" + // 61-80
  "lm,ns|lm,ns|lm,ns|dc|dc|dc|dc|dc|dc|ns|dc|ns|hm|hm|hm|hm|hm|hm|hm|hm|" + // 81-100
  "hm|hm|hm|hm|hm|hm|hm|hm|hm|hm|hm|hm|hm|hm|hm|hm|hm|hm"; // 101-118
const ORIGINS: Origin[][] = ["", ...ORIGIN_STR.split("|")].map((s) => (s ? (s.split(",") as Origin[]) : []));
export const originsOf = (z: number): Origin[] => ORIGINS[z] ?? ["hm"];

// ---------------- Isótopos ----------------
export function element(z: number): ElementData | undefined {
  return ELEMENTS[z - 1];
}
export function isotope(z: number, a: number): IsotopeRow | undefined {
  return ISO[z]?.get(a);
}
export function isotopesOf(z: number): IsotopeRow[] {
  return [...(ISO[z]?.values() ?? [])].sort((x, y) => x[0] - y[0]);
}
export const isStable = (r: IsotopeRow) => r[2] < 0;
/** meia-vida em segundos (Infinity = estável) */
export const halfLife = (r: IsotopeRow) => (r[2] < 0 ? Infinity : r[2]);

export function modesOf(r: IsotopeRow): { mode: string; pct: number | null }[] {
  if (!r[4]) return [];
  return r[4].split(",").map((s) => {
    const i = s.lastIndexOf(":");
    const v = s.slice(i + 1);
    return { mode: s.slice(0, i), pct: v === "" ? null : Number(v) };
  });
}

const COMMON = new Set(["B-", "B+", "EC", "A", "SF", "n", "p", "2n", "2p", "B-n", "B+p", "2B-", "2B+", "e+", "IT"]);
/** escolhe o modo de decaimento (sorteia entre os ramos principais conhecidos) */
export function pickMode(r: IsotopeRow): string | null {
  const ms = modesOf(r).filter((m) => COMMON.has(m.mode) || /^\d+[A-Z][a-z]?$/.test(m.mode));
  if (!ms.length) return null;
  const main = ms[0];
  const branches = ms.filter((m) => COMMON.has(m.mode) && (m.pct ?? 0) >= 1);
  if (branches.length > 1) {
    const total = branches.reduce((s, m) => s + (m.pct ?? 0), 0);
    let x = Math.random() * total;
    for (const b of branches) {
      x -= b.pct ?? 0;
      if (x <= 0) return b.mode;
    }
  }
  return main.mode;
}

export const MODE_NAME: Record<string, string> = {
  "B-": "β⁻ (nêutron → próton + e⁻ + ν̄)",
  "B+": "β⁺ (próton → nêutron + e⁺ + ν)",
  "e+": "β⁺ (emissão de pósitron)",
  EC: "captura eletrônica (p + e⁻ → n + ν)",
  A: "α (emite um núcleo de hélio-4)",
  SF: "fissão espontânea",
  n: "emissão de nêutron",
  "2n": "emissão de 2 nêutrons",
  p: "emissão de próton",
  "2p": "emissão de 2 prótons",
  "B-n": "β⁻ seguido de nêutron",
  "B+p": "β⁺ seguido de próton",
  "2B-": "duplo β⁻",
  "2B+": "duplo β⁺",
  IT: "transição isomérica (γ)",
};
export const modeLabel = (m: string) => MODE_NAME[m] ?? (/^\d+[A-Z]/.test(m) ? `decaimento de aglomerado (${m})` : m);

const U_MEV = 931.49410242;
const M_N = 1.00866491595;
const M_H1 = 1.00782503207;
/** energia de ligação total (MeV) a partir da massa atômica */
export function bindingEnergy(z: number, a: number): number | null {
  const r = isotope(z, a);
  if (!r) return null;
  return (z * M_H1 + (a - z) * M_N - r[1]) * U_MEV;
}
/** limiar de fotodesintegração: menor energia de separação (n, p ou α) */
export function separationThreshold(z: number, a: number): number {
  return isotope(z, a)?.[5] ?? 0.05;
}
/** barreira de Coulomb efetiva em temperatura (MeV) para fundir Z1 + Z2 */
export function coulombBarrierT(z1: number, z2: number): number {
  if (z1 === 0 || z2 === 0) return 0;
  return 1.3e-3 * Math.pow(z1 * z2, 1.3);
}
/** energia de ionização (MeV) para remover um elétron do íon de carga q */
export function ionizationMeV(z: number, q: number): number {
  const v = element(z)?.ie[q];
  if (v != null) return v * 1e-6;
  // estimativa hidrogenoide para estágios sem dados
  return 13.6e-6 * Math.pow(q + 1, 1.6);
}

// ---------------- IDs de entidades genéricas ----------------
/** núcleo: "Z6A12" (antimatéria: sufixo ~). Próton = "p", nêutron = "n". */
export function nucId(z: number, a: number, anti = false): string {
  const base = z === 1 && a === 1 ? "p" : z === 0 && a === 1 ? "n" : `Z${z}A${a}`;
  return anti ? base + "~" : base;
}
/** íon/átomo com k elétrons: "Z6A12e6" */
export function ionId(z: number, a: number, k: number, anti = false): string {
  if (k <= 0) return nucId(z, a, anti);
  return `Z${z}A${a}e${k}` + (anti ? "~" : "");
}
export interface Parsed {
  z: number;
  a: number;
  k: number;
  anti: boolean;
}
export function parseKind(kind: string): Parsed | null {
  const anti = kind.endsWith("~");
  const k = anti ? kind.slice(0, -1) : kind;
  if (k === "p") return { z: 1, a: 1, k: 0, anti };
  if (k === "n") return { z: 0, a: 1, k: 0, anti };
  const m = /^Z(\d+)A(\d+)(?:e(\d+))?$/.exec(k);
  if (!m) return null;
  return { z: Number(m[1]), a: Number(m[2]), k: m[3] ? Number(m[3]) : 0, anti };
}

const SUP: Record<string, string> = { "0": "⁰", "1": "¹", "2": "²", "3": "³", "4": "⁴", "5": "⁵", "6": "⁶", "7": "⁷", "8": "⁸", "9": "⁹", "+": "⁺", "-": "⁻" };
export const sup = (s: string | number) => String(s).split("").map((c) => SUP[c] ?? c).join("");

// ---------------- Configuração eletrônica ----------------
const ORDER = ["1s", "2s", "2p", "3s", "3p", "4s", "3d", "4p", "5s", "4d", "5p", "6s", "4f", "5d", "6p", "7s", "5f", "6d", "7p"];
const CAP: Record<string, number> = { s: 2, p: 6, d: 10, f: 14 };
const NOBLE: Record<string, number> = { He: 2, Ne: 10, Ar: 18, Kr: 36, Xe: 54, Rn: 86 };

export type Occupancy = Record<string, number>;

export function madelung(n: number): Occupancy {
  const occ: Occupancy = {};
  let left = n;
  for (const sh of ORDER) {
    if (left <= 0) break;
    const c = Math.min(CAP[sh[1]], left);
    occ[sh] = c;
    left -= c;
  }
  return occ;
}

/** configuração real (com núcleo de gás nobre expandido) */
export function actualConfig(z: number): Occupancy {
  const el = element(z);
  if (!el) return madelung(z);
  let occ: Occupancy = {};
  for (const tok of el.cfg.split(/\s+/)) {
    const core = /^\[(\w+)\]$/.exec(tok);
    if (core) {
      occ = { ...actualConfig(NOBLE[core[1]]) };
      continue;
    }
    const m = /^(\d[spdf])(\d*)$/.exec(tok);
    if (m) occ[m[1]] = m[2] ? Number(m[2]) : 1;
  }
  return occ;
}

const sortShells = (o: Occupancy) =>
  Object.keys(o)
    .filter((k) => o[k] > 0)
    .sort((a, b) => Number(a[0]) - Number(b[0]) || "spdf".indexOf(a[1]) - "spdf".indexOf(b[1]));

export function formatConfig(o: Occupancy): string {
  return sortShells(o)
    .map((k) => `${k}${sup(o[k])}`)
    .join(" ");
}

/** forma abreviada com o gás nobre anterior: [Ar] 3d⁵ 4s¹ */
export function shortConfig(z: number): string {
  const el = element(z);
  if (!el) return "";
  return el.cfg.replace(/(\d[spdf])(\d*)/g, (_, sh, n) => `${sh}${sup(n || "1")}`);
}

export function configAnomaly(z: number): { predicted: string; actual: string; why: string } | null {
  const a = actualConfig(z);
  const p = madelung(z);
  const keys = new Set([...Object.keys(a), ...Object.keys(p)]);
  let diff = false;
  for (const k of keys) if ((a[k] ?? 0) !== (p[k] ?? 0)) diff = true;
  if (!diff) return null;
  const blk = element(z)?.blk;
  let why = "As energias dos orbitais envolvidos são muito próximas; a repulsão entre os elétrons muda a ordem prevista.";
  const dFull = Object.entries(a).some(([k, v]) => k[1] === "d" && (v === 5 || v === 10));
  if (z >= 103) why = "Efeitos relativísticos: elétrons internos se movem a uma fração enorme da velocidade da luz, encolhendo orbitais s e p e mudando a ordem de preenchimento.";
  else if (blk === "d" && dFull) why = "Um elétron do orbital s 'migra' para o d, deixando-o meio cheio (d⁵) ou cheio (d¹⁰): essa simetria reduz a repulsão e a energia de troca torna o átomo mais estável.";
  else if (blk === "f" || z === 57 || z === 89) why = "Os orbitais 4f/5d (ou 5f/6d) têm energias quase iguais; um elétron vai para o d em vez do f.";
  else if (blk === "d") why = "Nos metais de transição pesados, 4d/5s (ou 5d/6s) estão quase degenerados; a configuração de menor energia não segue a regra de Madelung.";
  return { predicted: formatConfig(p), actual: formatConfig(a), why };
}

/** elétrons por camada (n) para k elétrons — íons perdem primeiro os de maior n */
export function shellCounts(z: number, k: number): number[] {
  const occ = actualConfig(z);
  const shells = sortShells(occ);
  let remove = Math.max(0, z - k);
  const o = { ...occ };
  const byRemoval = [...shells].sort(
    (x, y) => Number(y[0]) - Number(x[0]) || "spdf".indexOf(y[1]) - "spdf".indexOf(x[1]),
  );
  for (const sh of byRemoval) {
    if (remove <= 0) break;
    const r = Math.min(o[sh], remove);
    o[sh] -= r;
    remove -= r;
  }
  const out: number[] = [];
  for (const sh of shells) {
    const n = Number(sh[0]);
    out[n - 1] = (out[n - 1] ?? 0) + o[sh];
  }
  return Array.from(out, (v) => v ?? 0);
}

/** subcamadas de valência para o diagrama de caixas (regra de Hund) */
export function valenceBoxes(z: number): { shell: string; electrons: number; boxes: number }[] {
  const el = element(z);
  if (!el) return [];
  const occ = actualConfig(z);
  const coreTok = /^\[(\w+)\]/.exec(el.cfg);
  const core = coreTok ? actualConfig(NOBLE[coreTok[1]]) : {};
  return sortShells(occ)
    .filter((k) => (core[k] ?? 0) !== occ[k])
    .map((k) => ({ shell: k, electrons: occ[k], boxes: CAP[k[1]] / 2 }));
}

// ---------------- Rotas de formação ----------------
const fmtIso = (z: number, a: number) => (z === 0 ? "n" : z === 1 && a === 1 ? "p" : `${sup(a)}${element(z)?.s ?? "?"}`);

export function formatHalfLife(s: number): string {
  if (!isFinite(s)) return "estável";
  const Y = 31557600;
  if (s >= Y * 1e9) return `${(s / Y / 1e9).toPrecision(3)} bilhões de anos`;
  if (s >= Y * 1e6) return `${(s / Y / 1e6).toPrecision(3)} milhões de anos`;
  if (s >= Y * 1e3) return `${(s / Y / 1e3).toPrecision(3)} mil anos`;
  if (s >= Y) return `${(s / Y).toPrecision(3)} anos`;
  if (s >= 86400) return `${(s / 86400).toPrecision(3)} dias`;
  if (s >= 3600) return `${(s / 3600).toPrecision(3)} h`;
  if (s >= 60) return `${(s / 60).toPrecision(3)} min`;
  if (s >= 1) return `${s.toPrecision(3)} s`;
  if (s >= 1e-3) return `${(s * 1e3).toPrecision(3)} ms`;
  if (s >= 1e-6) return `${(s * 1e6).toPrecision(3)} µs`;
  if (s >= 1e-9) return `${(s * 1e9).toPrecision(3)} ns`;
  return `${s.toExponential(1).replace("e", "×10^")} s`;
}

function fmtT(T: number) {
  if (T <= 0) return "qualquer temperatura";
  const n = (x: number) => Number(x.toPrecision(2)).toLocaleString("pt-BR");
  if (T >= 1) return `≥ ${n(T)} MeV`;
  return `≥ ${n(T * 1000)} keV`;
}

const BEAMS: [number, number][] = [
  [20, 48], [22, 50], [24, 54], [26, 58], [28, 64], [30, 70], [10, 22], [8, 18], [6, 12], [5, 11], [12, 26], [16, 34], [18, 40],
];

/** sugestões de como formar o isótopo no jogo */
export function routesTo(z: number, a: number): string[] {
  const out: string[] = [];
  const has = (zz: number, aa: number) => !!isotope(zz, aa) || (zz === 1 && aa === 1);
  if (z === 1 && a === 2) out.push("p + n → ²H + γ  (abaixo de 2,2 MeV)", "p + p → ²H + e⁺ + ν  (fusão próton-próton, ≥ 1,3 keV)");
  if (z === 2 && a === 4) out.push("²H + ²H → ⁴He", "²H + ³H → ⁵He → ⁴He + n  (fusão D-T)", "³He + ³He → ⁴He + 2p (cadeia pp)");
  if (z === 6 && a === 12) out.push("⁴He + ⁴He → ⁸Be; ⁸Be + ⁴He → ¹²C  (processo triplo-alfa, ≥ 7 keV, rápido!)");
  if (has(z, a - 1) && z >= 1) out.push(`${fmtIso(z, a - 1)} + n → ${fmtIso(z, a)}  (captura de nêutron, qualquer temperatura)`);
  if (z >= 3 && has(z - 2, a - 4)) out.push(`${fmtIso(z - 2, a - 4)} + ⁴He → ${fmtIso(z, a)}  (captura alfa, ${fmtT(coulombBarrierT(z - 2, 2))})`);
  if (z >= 2 && has(z - 1, a - 1)) out.push(`${fmtIso(z - 1, a - 1)} + p → ${fmtIso(z, a)}  (captura de próton, ${fmtT(coulombBarrierT(z - 1, 1))})`);
  const fromB = isotope(z - 1, a);
  if (fromB && modesOf(fromB)[0]?.mode.startsWith("B-")) out.push(`${fmtIso(z - 1, a)} decai por β⁻ → ${fmtIso(z, a)}  (${formatHalfLife(halfLife(fromB))})`);
  const fromBp = isotope(z + 1, a);
  if (fromBp && /^(B\+|EC|e\+)/.test(modesOf(fromBp)[0]?.mode ?? "")) out.push(`${fmtIso(z + 1, a)} decai por β⁺/captura eletrônica → ${fmtIso(z, a)}`);
  const fromA = isotope(z + 2, a + 4);
  if (fromA && modesOf(fromA)[0]?.mode === "A") out.push(`${fmtIso(z + 2, a + 4)} decai por α → ${fmtIso(z, a)}  (${formatHalfLife(halfLife(fromA))})`);
  if (z >= 93) {
    for (const [bz, ba] of BEAMS) {
      const tz = z - bz;
      if (tz < 70) continue;
      const targets = isotopesOf(tz).filter((r) => halfLife(r) > 86400);
      for (const t of targets.sort((x, y) => halfLife(y) - halfLife(x))) {
        const x = t[0] + ba - a;
        if (x >= 0 && x <= 5) {
          out.push(`⚡ Acelerador: ${fmtIso(tz, t[0])} + ${fmtIso(bz, ba)} → ${fmtIso(z, a)}${x ? ` + ${x}n` : ""}`);
          break;
        }
      }
      if (out.filter((s) => s.startsWith("⚡")).length >= 2) break;
    }
  }
  return out.slice(0, 6);
}
