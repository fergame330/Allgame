// Catálogo de partículas do v1.0-alpha.
// Valores físicos reais (massa em MeV/c², carga em unidades de e).
// Tempos de vida "no jogo" são escalados para serem observáveis.

export type Category =
  | "quark"
  | "antiquark"
  | "lepton"
  | "antilepton"
  | "gauge"
  | "scalar"
  | "baryon"
  | "antibaryon"
  | "meson"
  | "nucleus"
  | "antinucleus"
  | "atom"
  | "antiatom";

export const CATEGORY_NAME: Record<Category, string> = {
  quark: "quark",
  antiquark: "antiquark",
  lepton: "lépton",
  antilepton: "antilépton",
  gauge: "bóson de calibre",
  scalar: "bóson escalar",
  baryon: "bárion (hádron)",
  antibaryon: "antibárion (hádron)",
  meson: "méson (hádron)",
  nucleus: "núcleo atômico / íon",
  antinucleus: "antinúcleo",
  atom: "átomo",
  antiatom: "antiátomo",
};

export type ColorCharge = "r" | "g" | "b" | "ar" | "ag" | "ab";

export interface ParticleDef {
  id: string;
  name: string;
  symbol: string;
  category: Category;
  mass: number; // MeV/c²
  charge: number; // e
  spin: string;
  colored: boolean;
  generation?: number;
  /** cor da esfera */
  color: string;
  radius: number;
  /** vida no jogo (segundos do relógio). undefined = estável */
  life?: number;
  /** vida real (texto) */
  realLife?: string;
  /** produtos de decaimento */
  decay?: string[];
  /** constituintes (hádrons) */
  quarks?: string[];
  /** núcleons (núcleos) */
  nucleons?: string[];
  /** núcleo + lépton (átomos) */
  nucleus?: string;
  lepton?: string;
  /** temperatura (MeV) acima da qual se desfaz */
  binding?: number;
  /** texto do rótulo 3D, se diferente do símbolo */
  label?: string;
  description: string;
  role: string;
  fields: FieldId[];
  /** pode ser criada pela paleta */
  fundamental: boolean;
}

export type FieldId = "strong" | "em" | "weak" | "higgs";

const FLAVORS = ["u", "d", "s", "c", "b", "t"] as const;
export type Flavor = (typeof FLAVORS)[number];

const QUARK_INFO: Record<
  Flavor,
  { name: string; mass: number; charge: number; gen: number; color: string; life?: number; realLife?: string; decayTo?: Flavor }
> = {
  u: { name: "Up", mass: 2.16, charge: 2 / 3, gen: 1, color: "#ff8a3d" },
  d: { name: "Down", mass: 4.7, charge: -1 / 3, gen: 1, color: "#3da5ff" },
  s: { name: "Strange", mass: 93.5, charge: -1 / 3, gen: 2, color: "#b06bff", life: 40, realLife: "~10⁻¹⁰ s (dentro de hádrons)", decayTo: "u" },
  c: { name: "Charm", mass: 1273, charge: 2 / 3, gen: 2, color: "#ff5ab4", life: 15, realLife: "~10⁻¹² s", decayTo: "s" },
  b: { name: "Bottom", mass: 4183, charge: -1 / 3, gen: 3, color: "#42e3a1", life: 10, realLife: "~10⁻¹² s", decayTo: "c" },
  t: { name: "Top", mass: 172570, charge: 2 / 3, gen: 3, color: "#ffd84a", life: 1.5, realLife: "~5×10⁻²⁵ s", decayTo: "b" },
};

export const QUARK_FLAVORS = FLAVORS;

const defs: Record<string, ParticleDef> = {};

function add(d: ParticleDef) {
  defs[d.id] = d;
}

export function antiId(id: string): string {
  if (id === "g" || id === "photon" || id === "Z" || id === "H" || id === "pi0" || id === "eta") return id;
  if (id === "W+") return "W-";
  if (id === "W-") return "W+";
  if (id.endsWith("~")) return id.slice(0, -1);
  const d = defs[id];
  if (d && d.category === "meson" && d.quarks) {
    return mesonIdFor(d.quarks[1].replace("~", ""), d.quarks[0] + "~");
  }
  if (id === "e-") return "e+";
  if (id === "e+") return "e-";
  if (id === "mu-") return "mu+";
  if (id === "mu+") return "mu-";
  if (id === "tau-") return "tau+";
  if (id === "tau+") return "tau-";
  if (id === "pi+") return "pi-";
  if (id === "pi-") return "pi+";
  return id + "~";
}

// ---------- Quarks ----------
for (const f of FLAVORS) {
  const q = QUARK_INFO[f];
  const down = q.charge < 0;
  // decaimento fraco: q -> q' + W  (W+ se o quark sobe de carga... simplificado)
  const wq = q.decayTo ? (down ? "W-" : "W+") : undefined;
  add({
    id: f,
    name: `Quark ${q.name}`,
    symbol: f,
    category: "quark",
    mass: q.mass,
    charge: q.charge,
    spin: "1/2",
    colored: true,
    generation: q.gen,
    color: q.color,
    radius: 0.26,
    life: q.life,
    realLife: q.realLife,
    decay: q.decayTo && wq ? [q.decayTo, wq] : undefined,
    description:
      f === "t"
        ? "O quark mais pesado. Decai tão rápido que nunca forma hádrons."
        : `Quark de ${q.gen}ª geração, carga ${fmtCharge(q.charge)}. Carrega carga de cor (vermelho, verde ou azul).`,
    role:
      f === "u" || f === "d"
        ? "Bloco básico de prótons e nêutrons."
        : "Forma hádrons exóticos e instáveis.",
    fields: ["strong", "em", "weak", "higgs"],
    fundamental: true,
  });
  add({
    id: f + "~",
    name: `Antiquark ${q.name}`,
    symbol: f + "̄",
    category: "antiquark",
    mass: q.mass,
    charge: -q.charge,
    spin: "1/2",
    colored: true,
    generation: q.gen,
    color: q.color,
    radius: 0.26,
    life: q.life,
    realLife: q.realLife,
    decay: q.decayTo && wq ? [q.decayTo + "~", antiId(wq)] : undefined,
    description: `Antipartícula do quark ${q.name}. Carga ${fmtCharge(-q.charge)} e anticor.`,
    role: "Forma antibárions e mésons. Aniquila com seu quark.",
    fields: ["strong", "em", "weak", "higgs"],
    fundamental: true,
  });
}

// ---------- Léptons ----------
const LEPTONS: {
  id: string;
  anti: string;
  name: string;
  sym: string;
  asym: string;
  mass: number;
  charge: number;
  gen: number;
  color: string;
  life?: number;
  realLife?: string;
  decay?: string[];
  neutrino?: boolean;
}[] = [
  { id: "e-", anti: "e+", name: "Elétron", sym: "e⁻", asym: "e⁺", mass: 0.511, charge: -1, gen: 1, color: "#7cf9ff" },
  { id: "mu-", anti: "mu+", name: "Múon", sym: "μ⁻", asym: "μ⁺", mass: 105.66, charge: -1, gen: 2, color: "#5d8bff", life: 12, realLife: "2,2 μs", decay: ["e-", "nue~", "numu"] },
  { id: "tau-", anti: "tau+", name: "Tau", sym: "τ⁻", asym: "τ⁺", mass: 1776.9, charge: -1, gen: 3, color: "#8a5dff", life: 4, realLife: "2,9×10⁻¹³ s", decay: ["mu-", "numu~", "nutau"] },
  { id: "nue", anti: "nue~", name: "Neutrino do elétron", sym: "νₑ", asym: "ν̄ₑ", mass: 0.0000008, charge: 0, gen: 1, color: "#d8d8e8", life: 5, realLife: "estável (escapa do lab)", neutrino: true },
  { id: "numu", anti: "numu~", name: "Neutrino do múon", sym: "ν_μ", asym: "ν̄_μ", mass: 0.00000017, charge: 0, gen: 2, color: "#c4c4dc", life: 5, realLife: "estável (escapa do lab)", neutrino: true },
  { id: "nutau", anti: "nutau~", name: "Neutrino do tau", sym: "ν_τ", asym: "ν̄_τ", mass: 0.0000155, charge: 0, gen: 3, color: "#b0b0d0", life: 5, realLife: "estável (escapa do lab)", neutrino: true },
];

for (const l of LEPTONS) {
  for (const isAnti of [false, true]) {
    add({
      id: isAnti ? l.anti : l.id,
      name: (isAnti ? (l.neutrino ? "Antineutrino" + l.name.slice(8) : l.id === "e-" ? "Pósitron" : "Anti" + l.name.toLowerCase()) : l.name),
      symbol: isAnti ? l.asym : l.sym,
      category: isAnti ? "antilepton" : "lepton",
      mass: l.mass,
      charge: isAnti ? -l.charge : l.charge,
      spin: "1/2",
      colored: false,
      generation: l.gen,
      color: l.color,
      radius: l.neutrino ? 0.12 : 0.18,
      life: l.life,
      realLife: l.realLife,
      decay: l.decay ? (isAnti ? l.decay.map(antiId) : l.decay) : undefined,
      description: l.neutrino
        ? "Quase sem massa e sem carga: só sente a força fraca. Atravessa tudo e escapa do laboratório."
        : `Lépton de ${l.gen}ª geração. Não sente a força forte.`,
      role: l.neutrino ? "Carrega energia e sabor leptônico nos decaimentos fracos." : "Sente o eletromagnetismo e a força fraca.",
      fields: l.neutrino ? ["weak", "higgs"] : ["em", "weak", "higgs"],
      fundamental: true,
    });
  }
}

// ---------- Bósons ----------
add({
  id: "g",
  name: "Glúon",
  symbol: "g",
  category: "gauge",
  mass: 0,
  charge: 0,
  spin: "1",
  colored: true,
  color: "#f2f2f2",
  radius: 0.15,
  description: "Mediador da força forte. Carrega cor e anticor, por isso glúons também se atraem entre si.",
  role: "É a 'cola' dos hádrons: sem glúons por perto, quarks não se ligam.",
  fields: ["strong"],
  fundamental: true,
});
add({
  id: "photon",
  name: "Fóton",
  symbol: "γ",
  category: "gauge",
  mass: 0,
  charge: 0,
  spin: "1",
  colored: false,
  color: "#fff7a8",
  radius: 0.12,
  life: 3,
  realLife: "estável (escapa do lab)",
  description: "Quantum do campo eletromagnético. Viaja à velocidade da luz.",
  role: "Media a força eletromagnética. Surge em aniquilações.",
  fields: ["em"],
  fundamental: true,
});
add({
  id: "W+",
  name: "Bóson W⁺",
  symbol: "W⁺",
  category: "gauge",
  mass: 80369,
  charge: 1,
  spin: "1",
  colored: false,
  color: "#ff6b6b",
  radius: 0.22,
  life: 0.6,
  realLife: "3×10⁻²⁵ s",
  decay: ["e+", "nue"],
  description: "Mediador carregado da força fraca. Muda o sabor dos quarks.",
  role: "Responsável pelos decaimentos (ex.: nêutron → próton).",
  fields: ["weak", "em", "higgs"],
  fundamental: true,
});
add({
  id: "W-",
  name: "Bóson W⁻",
  symbol: "W⁻",
  category: "gauge",
  mass: 80369,
  charge: -1,
  spin: "1",
  colored: false,
  color: "#ff9b6b",
  radius: 0.22,
  life: 0.6,
  realLife: "3×10⁻²⁵ s",
  decay: ["e-", "nue~"],
  description: "Mediador carregado da força fraca (antipartícula do W⁺).",
  role: "Responsável pelos decaimentos fracos.",
  fields: ["weak", "em", "higgs"],
  fundamental: true,
});
add({
  id: "Z",
  name: "Bóson Z",
  symbol: "Z⁰",
  category: "gauge",
  mass: 91188,
  charge: 0,
  spin: "1",
  colored: false,
  color: "#ffb36b",
  radius: 0.22,
  life: 0.6,
  realLife: "3×10⁻²⁵ s",
  decay: ["e-", "e+"],
  description: "Mediador neutro da força fraca.",
  role: "Espalhamento fraco sem trocar sabor.",
  fields: ["weak", "higgs"],
  fundamental: true,
});
add({
  id: "H",
  name: "Bóson de Higgs",
  symbol: "H",
  category: "scalar",
  mass: 125200,
  charge: 0,
  spin: "0",
  colored: false,
  color: "#ffe066",
  radius: 0.24,
  life: 0.8,
  realLife: "1,6×10⁻²² s",
  decay: ["b", "b~"],
  description: "Excitação do campo de Higgs, o campo que dá massa às partículas fundamentais.",
  role: "Decai preferencialmente em par bottom/antibottom.",
  fields: ["higgs"],
  fundamental: true,
});

// ---------- Hádrons ----------
const BARYON_NAMES: Record<string, { id: string; name: string; symbol: string }> = {
  duu: { id: "p", name: "Próton (íon H⁺)", symbol: "p" },
  ddu: { id: "n", name: "Nêutron", symbol: "n" },
  uuu: { id: "Delta++", name: "Delta⁺⁺", symbol: "Δ⁺⁺" },
  ddd: { id: "Delta-", name: "Delta⁻", symbol: "Δ⁻" },
  sdu: { id: "Lambda", name: "Lambda", symbol: "Λ⁰" },
  suu: { id: "Sigma+", name: "Sigma⁺", symbol: "Σ⁺" },
  sdd: { id: "Sigma-", name: "Sigma⁻", symbol: "Σ⁻" },
  ssu: { id: "Xi0", name: "Xi⁰", symbol: "Ξ⁰" },
  ssd: { id: "Xi-", name: "Xi⁻", symbol: "Ξ⁻" },
  sss: { id: "Omega-", name: "Ômega⁻", symbol: "Ω⁻" },
  cdu: { id: "Lambdac", name: "Lambda-c⁺", symbol: "Λc⁺" },
  bdu: { id: "Lambdab", name: "Lambda-b⁰", symbol: "Λb⁰" },
};

const BARYON_MASS: Record<string, number> = {
  p: 938.272,
  n: 939.565,
  "Delta++": 1232,
  "Delta-": 1232,
  Lambda: 1115.7,
  "Sigma+": 1189.4,
  "Sigma-": 1197.4,
  Xi0: 1314.9,
  "Xi-": 1321.7,
  "Omega-": 1672.5,
  Lambdac: 2286.5,
  Lambdab: 5619.6,
};

const MESON_NAMES: Record<string, { id: string; name: string; symbol: string; mass: number }> = {
  "u,d~": { id: "pi+", name: "Píon⁺", symbol: "π⁺", mass: 139.57 },
  "d,u~": { id: "pi-", name: "Píon⁻", symbol: "π⁻", mass: 139.57 },
  "u,u~": { id: "pi0", name: "Píon⁰", symbol: "π⁰", mass: 134.98 },
  "d,d~": { id: "pi0", name: "Píon⁰", symbol: "π⁰", mass: 134.98 },
  "s,s~": { id: "eta", name: "Eta", symbol: "η", mass: 547.9 },
  "u,s~": { id: "K+", name: "Káon⁺", symbol: "K⁺", mass: 493.7 },
  "s,u~": { id: "K-", name: "Káon⁻", symbol: "K⁻", mass: 493.7 },
  "d,s~": { id: "K0", name: "Káon⁰", symbol: "K⁰", mass: 497.6 },
  "s,d~": { id: "K0~", name: "Antikáon⁰", symbol: "K̄⁰", mass: 497.6 },
  "c,c~": { id: "Jpsi", name: "J/psi", symbol: "J/ψ", mass: 3096.9 },
  "b,b~": { id: "Upsilon", name: "Upsilon", symbol: "Υ", mass: 9460.3 },
  "c,u~": { id: "D0", name: "Méson D⁰", symbol: "D⁰", mass: 1864.8 },
  "u,c~": { id: "D0~", name: "Méson D̄⁰", symbol: "D̄⁰", mass: 1864.8 },
  "c,d~": { id: "D+", name: "Méson D⁺", symbol: "D⁺", mass: 1869.7 },
  "d,c~": { id: "D-", name: "Méson D⁻", symbol: "D⁻", mass: 1869.7 },
  "u,b~": { id: "B+", name: "Méson B⁺", symbol: "B⁺", mass: 5279.3 },
  "b,u~": { id: "B-", name: "Méson B⁻", symbol: "B⁻", mass: 5279.3 },
};

const flavorOrder: Record<string, number> = { b: 0, c: 1, s: 2, d: 3, u: 4, t: 5 };
const sortFlavors = (fs: string[]) => [...fs].sort((a, b) => flavorOrder[a] - flavorOrder[b]);

function lighter(f: Flavor): Flavor | undefined {
  return QUARK_INFO[f].decayTo;
}

/** Identificador de bárion a partir de 3 sabores de quark. */
export function baryonIdFor(flavors: string[], anti: boolean): string {
  const key = sortFlavors(flavors).join("");
  const known = BARYON_NAMES[key];
  const base = known ? known.id : "B_" + key;
  return anti ? base + "~" : base;
}

/** Identificador de méson a partir de quark + antiquark. */
export function mesonIdFor(q: string, aq: string): string {
  const key = `${q},${aq}`;
  const known = MESON_NAMES[key];
  return known ? known.id : `M_${q}${aq.replace("~", "")}`;
}

function ensureBaryon(flavors: string[]) {
  const key = sortFlavors(flavors).join("");
  const known = BARYON_NAMES[key];
  const id = known ? known.id : "B_" + key;
  if (defs[id]) return;
  const charge = flavors.reduce((s, f) => s + QUARK_INFO[f as Flavor].charge, 0);
  const mass =
    (known && BARYON_MASS[known.id]) ||
    Math.round(flavors.reduce((s, f) => s + QUARK_INFO[f as Flavor].mass, 0) + 900);
  const ch = Math.round(charge);
  const name = known ? known.name : `Bárion ${key}`;
  const symbol = known ? known.symbol : `B(${key})`;
  // decaimento
  let life: number | undefined;
  let realLife: string | undefined;
  let decay: string[] | undefined;
  const heavy = sortFlavors(flavors).find((f) => f !== "u" && f !== "d") as Flavor | undefined;
  if (id === "n") {
    life = 880;
    realLife = "~880 s (livre)";
    decay = ["p", "e-", "nue~"];
  } else if (id === "Delta++") {
    life = 2;
    realLife = "5,6×10⁻²⁴ s";
    decay = ["p", "pi+"];
  } else if (id === "Delta-") {
    life = 2;
    realLife = "5,6×10⁻²⁴ s";
    decay = ["n", "pi-"];
  } else if (heavy) {
    const idx = flavors.indexOf(heavy);
    const next = [...flavors];
    const lf = lighter(heavy)!;
    next[idx] = lf;
    const qcharge = QUARK_INFO[heavy].charge;
    const w = qcharge < 0 ? ["e-", "nue~"] : ["e+", "nue"];
    life = heavy === "s" ? 30 : 8;
    realLife = heavy === "s" ? "~10⁻¹⁰ s" : "~10⁻¹² s";
    ensureBaryon(next);
    decay = [baryonIdFor(next, false), ...w];
  }
  const qs = sortFlavors(flavors);
  for (const anti of [false, true]) {
    add({
      id: anti ? id + "~" : id,
      name: anti
        ? id === "p"
          ? "Antipróton (íon H̄⁻)"
          : "Anti" + name.charAt(0).toLowerCase() + name.slice(1)
        : name,
      label: id === "p" ? (anti ? "p̄ · H̄⁻" : "p · H⁺") : undefined,
      symbol: anti
        ? symbol.replace(/^(\S)/, "$1̄").replace(/[⁺⁻]/g, (c) => (c === "⁺" ? "⁻" : "⁺"))
        : symbol,
      category: anti ? "antibaryon" : "baryon",
      mass,
      charge: anti ? -ch : ch,
      spin: "1/2",
      colored: false,
      color: anti ? "#c770ff" : id === "p" ? "#ff5d5d" : id === "n" ? "#8fa3b8" : "#ffaa55",
      radius: 0.62,
      life,
      realLife: anti && id === "n" ? "~880 s (livre)" : realLife,
      decay: decay ? (anti ? decay.map(antiId) : decay) : undefined,
      quarks: anti ? qs.map((f) => f + "~") : qs,
      description:
        id === "p"
          ? "Bárion estável (uud). Sozinho, ele É o íon de hidrogênio H⁺. 99% da sua massa vem da energia dos glúons e quarks em movimento, não da massa dos quarks!"
          : id === "n"
            ? "Bárion neutro (udd). Livre, decai em ~15 minutos em próton + elétron + antineutrino."
            : `Bárion formado por ${qs.join("")}. Três quarks com cores diferentes = cor neutra (branco).`,
      role:
        id === "p" || id === "n"
          ? id === "p"
            ? "Núcleo do hidrogênio. Captura um elétron (abaixo de 13,6 eV) e vira átomo; junta com nêutrons (abaixo de 2,2 MeV) e vira deutério/trítio."
            : "Núcleon: junto com um próton forma o deutério (abaixo de 2,2 MeV)."
          : "Hádron exótico, decai pela força fraca ou forte.",
      fields: ["strong", "em", "weak"],
      fundamental: false,
    });
  }
}

function ensureMeson(q: string, aq: string) {
  const id = mesonIdFor(q, aq);
  if (defs[id]) return;
  const qf = q as Flavor;
  const af = aq.replace("~", "") as Flavor;
  const known = MESON_NAMES[`${q},${aq}`];
  const charge = Math.round(QUARK_INFO[qf].charge - QUARK_INFO[af].charge);
  const mass = known ? known.mass : Math.round(QUARK_INFO[qf].mass + QUARK_INFO[af].mass + 300);
  let life = 5;
  let realLife = "~10⁻⁸ s";
  let decay: string[];
  if (id === "pi+") decay = ["mu+", "numu"];
  else if (id === "pi-") decay = ["mu-", "numu~"];
  else if (qf === af) {
    // quarkônio / mésons neutros leves -> fótons ou léptons
    life = 1.5;
    realLife = "~10⁻¹⁷ – 10⁻²⁰ s";
    decay = qf === "c" ? ["e-", "e+"] : qf === "b" ? ["mu-", "mu+"] : ["photon", "photon"];
  } else {
    // decaimento fraco do quark mais pesado
    const heavyIsQ = QUARK_INFO[qf].mass >= QUARK_INFO[af].mass;
    const hf = heavyIsQ ? qf : af;
    const lf = lighter(hf) ?? hf;
    const nq = heavyIsQ ? lf : qf;
    const na = heavyIsQ ? af : lf;
    const hc = heavyIsQ ? QUARK_INFO[hf].charge : -QUARK_INFO[hf].charge;
    const w = hc < 0 ? ["e-", "nue~"] : ["e+", "nue"];
    life = 6;
    realLife = "~10⁻⁸ – 10⁻¹² s";
    ensureMeson(nq, na + "~");
    decay = [mesonIdFor(nq, na + "~"), ...w];
  }
  const name = known ? known.name : `Méson ${q}${af}̄`;
  const symbol = known ? known.symbol : `M(${q}${af}̄)`;
  add({
    id,
    name,
    symbol,
    category: "meson",
    mass,
    charge,
    spin: "0",
    colored: false,
    color: "#5ee0c0",
    radius: 0.45,
    life,
    realLife,
    decay,
    quarks: [q, aq],
    description: `Méson: um quark e um antiquark (${q} + ${af}̄). Cor + anticor = neutro.`,
    role: "Mésons são os mediadores da força nuclear residual entre núcleons.",
    fields: ["strong", "em", "weak"],
    fundamental: false,
  });
  // antimeson
  const aid = mesonIdFor(af, qf + "~");
  if (!defs[aid]) ensureMeson(af, qf + "~");
}

// Gera todos os bárions e mésons possíveis com u, d, s, c, b (top não hadroniza)
const HAD = ["u", "d", "s", "c", "b"];
for (let i = 0; i < HAD.length; i++)
  for (let j = i; j < HAD.length; j++)
    for (let k = j; k < HAD.length; k++) ensureBaryon([HAD[i], HAD[j], HAD[k]]);
for (const a of HAD) for (const b of HAD) ensureMeson(a, b + "~");


// ---------- Núcleos e átomos: hidrogênio e isótopos ----------
const YEAR = 365.25 * 86400;
const TRITIUM_HALF_LIFE = 12.32 * YEAR;
export const ATOM_BINDING = 13.6e-6; // MeV (13,6 eV)
export const DEUTERON_BINDING = 2.224; // MeV

interface NucInfo {
  id: string;
  name: string;
  aname: string;
  symbol: string;
  asymbol: string;
  nucleons: string[];
  mass: number;
  charge: number;
  binding?: number;
  life?: number;
  realLife?: string;
  decay?: string[];
  description: string;
  role: string;
}

const NUCLEI: NucInfo[] = [
  {
    id: "deut",
    name: "Dêuteron (íon D⁺)",
    aname: "Antidêuteron",
    symbol: "²H⁺",
    asymbol: "²H̄⁻",
    nucleons: ["p", "n"],
    mass: 1875.613,
    charge: 1,
    binding: DEUTERON_BINDING,
    description: "Núcleo do deutério: 1 próton + 1 nêutron unidos pela força nuclear (o 'resto' da força forte). Energia de ligação: 2,2 MeV.",
    role: "Primeiro degrau da nucleossíntese. Dentro dele o nêutron fica estável e não decai.",
  },
  {
    id: "trit",
    name: "Tríton (íon T⁺)",
    aname: "Antitríton",
    symbol: "³H⁺",
    asymbol: "³H̄⁻",
    nucleons: ["p", "n", "n"],
    mass: 2808.921,
    charge: 1,
    binding: 6.257,
    life: TRITIUM_HALF_LIFE,
    realLife: "meia-vida 12,32 anos",
    decay: ["He3", "e-", "nue~"],
    description: "Núcleo do trítio: 1 próton + 2 nêutrons. Radioativo: um nêutron vira próton (decaimento beta).",
    role: "Decai em hélio-3. Avance o tempo em anos para ver!",
  },
  {
    id: "He3",
    name: "Hélio-3 (núcleo)",
    aname: "Anti-hélio-3",
    symbol: "³He²⁺",
    asymbol: "³H̄e²⁻",
    nucleons: ["p", "p", "n"],
    mass: 2808.391,
    charge: 2,
    binding: 7.718,
    description: "Núcleo de hélio com 2 prótons e 1 nêutron. Aqui só aparece como produto do decaimento do trítio.",
    role: "O primeiro passo para os elementos (próxima versão).",
  },
];

for (const nu of NUCLEI) {
  for (const anti of [false, true]) {
    add({
      id: anti ? nu.id + "~" : nu.id,
      name: anti ? nu.aname : nu.name,
      symbol: anti ? nu.asymbol : nu.symbol,
      category: anti ? "antinucleus" : "nucleus",
      mass: nu.mass,
      charge: anti ? -nu.charge : nu.charge,
      spin: nu.id === "deut" ? "1" : "1/2",
      colored: false,
      color: anti ? "#c770ff" : "#ff7a5d",
      radius: 0.55 + nu.nucleons.length * 0.12,
      life: nu.life,
      realLife: nu.realLife,
      decay: nu.decay ? (anti ? nu.decay.map(antiId) : nu.decay) : undefined,
      nucleons: anti ? nu.nucleons.map((x) => x + "~") : nu.nucleons,
      binding: nu.binding,
      description: nu.description,
      role: nu.role,
      fields: ["strong", "em", "weak"],
      fundamental: false,
    });
  }
}

const ATOMS: { id: string; name: string; aname: string; symbol: string; asymbol: string; nucleus: string; extra: string; mass: number }[] = [
  { id: "H1", name: "Hidrogênio (prótio)", aname: "Anti-hidrogênio", symbol: "¹H", asymbol: "¹H̄", nucleus: "p", extra: "O átomo mais simples e abundante do universo.", mass: 938.783 },
  { id: "H2", name: "Deutério", aname: "Antideutério", symbol: "²H (D)", asymbol: "²H̄", nucleus: "deut", extra: "Hidrogênio 'pesado': forma a água pesada.", mass: 1876.124 },
  { id: "H3", name: "Trítio", aname: "Antitrítio", symbol: "³H (T)", asymbol: "³H̄", nucleus: "trit", extra: "Hidrogênio radioativo, meia-vida de 12,32 anos.", mass: 2809.432 },
];

for (const a of ATOMS) {
  const nd = defs[a.nucleus];
  for (const anti of [false, true]) {
    add({
      id: anti ? a.id + "~" : a.id,
      name: anti ? a.aname : a.name,
      symbol: anti ? a.asymbol : a.symbol,
      category: anti ? "antiatom" : "atom",
      mass: a.mass,
      charge: 0,
      spin: "—",
      colored: false,
      color: anti ? "#ff7ad9" : "#7cf9ff",
      radius: 1.05,
      life: nd.life,
      realLife: nd.realLife,
      decay: nd.decay ? (anti ? [...nd.decay, "e-"].map(antiId) : [...nd.decay, "e-"]) : undefined,
      nucleus: anti ? a.nucleus + "~" : a.nucleus,
      lepton: anti ? "e+" : "e-",
      binding: ATOM_BINDING,
      description: `${anti ? "Antinúcleo + pósitron" : "Núcleo + elétron"}. O ${anti ? "pósitron" : "elétron"} não orbita como um planeta: ele é uma NUVEM DE PROBABILIDADE (orbital 1s), mais densa perto do núcleo. ${a.extra} (Na escala real a nuvem é ~50.000× maior que o núcleo.)`,
      role: "Energia de ionização: 13,6 eV. Acima dessa temperatura o elétron escapa e sobra o íon.",
      fields: ["em", "weak"],
      fundamental: false,
    });
  }
}

export const PARTICLES = defs;

export function def(id: string): ParticleDef {
  const d = defs[id];
  if (!d) throw new Error("Partícula desconhecida: " + id);
  return d;
}

export function fmtCharge(c: number): string {
  if (Math.abs(c) < 1e-9) return "0";
  const thirds = Math.round(c * 3);
  const sign = thirds > 0 ? "+" : "−";
  const a = Math.abs(thirds);
  if (a % 3 === 0) return `${sign}${a / 3}`;
  return `${sign}${a}/3`;
}

export function fmtMass(m: number): string {
  if (m === 0) return "0";
  if (m < 0.001) return `< 1 eV/c²`;
  if (m < 1) return `${(m * 1000).toFixed(0)} keV/c²`;
  if (m < 1000) return `${m.toFixed(m < 10 ? 2 : 1)} MeV/c²`;
  return `${(m / 1000).toFixed(2)} GeV/c²`;
}

export const PALETTE_GROUPS: { title: string; ids: string[] }[] = [
  { title: "Quarks", ids: ["u", "d", "s", "c", "b", "t"] },
  { title: "Antiquarks", ids: ["u~", "d~", "s~", "c~", "b~", "t~"] },
  { title: "Léptons", ids: ["e-", "mu-", "tau-", "nue", "numu", "nutau"] },
  { title: "Antiléptons", ids: ["e+", "mu+", "tau+", "nue~", "numu~", "nutau~"] },
  { title: "Bósons", ids: ["g", "photon", "W+", "W-", "Z", "H"] },
];

export const COLOR_HEX: Record<ColorCharge, string> = {
  r: "#ff3b3b",
  g: "#35e06a",
  b: "#3b7bff",
  ar: "#22e5e5",
  ag: "#ff4df0",
  ab: "#ffe14d",
};

export const COLOR_NAME: Record<ColorCharge, string> = {
  r: "vermelho",
  g: "verde",
  b: "azul",
  ar: "antivermelho",
  ag: "antiverde",
  ab: "antiazul",
};

export const FIELD_INFO: Record<
  FieldId,
  { name: string; boson: string; color: string; text: string; couples: string }
> = {
  strong: {
    name: "Campo forte (cor)",
    boson: "Glúons (g)",
    color: "#ff5d8f",
    text: "Liga quarks pela carga de cor. A força NÃO diminui com a distância: o campo forma um 'tubo de fluxo' que puxa os quarks de volta (confinamento). Acima de ~155 MeV os hádrons derretem em plasma de quarks e glúons.",
    couples: "quarks, antiquarks, glúons",
  },
  em: {
    name: "Campo eletromagnético",
    boson: "Fótons (γ)",
    color: "#59b8ff",
    text: "Atua sobre carga elétrica. Cargas iguais se repelem, opostas se atraem. A grade mostra o potencial elétrico: vermelho = positivo, azul = negativo.",
    couples: "tudo que tem carga elétrica",
  },
  weak: {
    name: "Campo fraco",
    boson: "W⁺, W⁻, Z⁰",
    color: "#ffb35a",
    text: "Muda o sabor das partículas: é ele que faz um nêutron virar próton, e quarks pesados decaírem em mais leves. Tem alcance curtíssimo porque W e Z são pesados.",
    couples: "todos os férmions",
  },
  higgs: {
    name: "Campo de Higgs",
    boson: "Higgs (H)",
    color: "#ffe066",
    text: "Preenche todo o espaço. Partículas que interagem com ele ganham massa (inércia). Zere o campo e veja os quarks ficarem leves e rápidos, mas prótons continuam pesados: a massa deles vem da energia do campo forte!",
    couples: "quarks, léptons carregados, W, Z",
  },
};
