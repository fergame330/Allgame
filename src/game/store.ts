"use client";

import { create } from "zustand";
import { def, getDef } from "./particles";
import { element, NAMES_PT, parseKind } from "./elements";
import { sim, SimEvent } from "./sim";

export type Tool = "move" | "select" | "pulse" | "pair" | "camera";
export type FieldView = "none" | "strong" | "em" | "higgs";
export type Panel = "particles" | "fields" | "time" | "inventory" | "discoveries" | null;

export const SPEEDS = [0.1, 0.25, 0.5, 1, 2, 5, 10];

export interface Toast {
  id: number;
  text: string;
  kind?: string;
  highlight?: boolean;
}

export interface Mission {
  id: string;
  title: string;
  hint: string;
}

export const MISSIONS: Mission[] = [
  { id: "form-p", title: "Formar um próton", hint: "Junte u + u + d com um glúon por perto (temperatura abaixo de 155 MeV)." },
  { id: "form-n", title: "Formar um nêutron", hint: "Junte u + d + d com um glúon por perto." },
  { id: "form-p~", title: "Formar um antipróton", hint: "Junte ū + ū + d̄ com um glúon." },
  { id: "form-n~", title: "Formar um antinêutron", hint: "Junte ū + d̄ + d̄ com um glúon." },
  { id: "form-meson", title: "Formar um méson", hint: "Quark + antiquark de sabores diferentes + glúon (ex.: u + d̄ = π⁺)." },
  { id: "annihilate", title: "Ver uma aniquilação", hint: "Encoste uma partícula na sua antipartícula." },
  { id: "melt", title: "Derreter um hádron", hint: "Suba a temperatura acima de 155 MeV na aba Campos." },
  { id: "decay-n", title: "Ver um nêutron decair", hint: "Nêutrons livres vivem ~15 min. Avance o tempo!" },
  { id: "higgs0", title: "Desligar o campo de Higgs", hint: "Zere o Higgs na aba Campos e veja o que muda." },
  { id: "form-deut", title: "Formar deutério (núcleo)", hint: "Próton + nêutron encostados, abaixo de 2,2 MeV (atalho 'Núcleos' na aba Campos)." },
  { id: "form-trit", title: "Formar trítio (núcleo)", hint: "Dêuteron + nêutron, abaixo de 2,2 MeV." },
  { id: "form-He4", title: "Formar hélio-4", hint: "²H + ²H ou ²H + ³H (fusão D-T) na era dos núcleos (~1 MeV)." },
  { id: "form-H", title: "Formar um átomo de hidrogênio", hint: "Próton + elétron abaixo de 13,6 eV (atalho 'Átomos'). O elétron vira nuvem!" },
  { id: "form-HD", title: "Formar átomos de deutério e trítio", hint: "Dêuteron ou tríton + elétron, abaixo de 13,6 eV." },
  { id: "form-antiH", title: "Criar anti-hidrogênio", hint: "Antipróton + pósitron, abaixo de 13,6 eV. Como no CERN!" },
  { id: "decay-t", title: "Ver o trítio decair", hint: "Meia-vida de 12,32 anos: use os botões +1 ano / +10 anos na aba Tempo." },
  { id: "form-C12", title: "Processo triplo-alfa: carbono-12", hint: "⁴He + ⁴He → ⁸Be (vive pouquíssimo!) e mais um ⁴He → ¹²C. Faça com 3 alfas juntas, ≥ 7 keV." },
  { id: "form-O16", title: "Formar oxigênio-16", hint: "¹²C + ⁴He (captura alfa)." },
  { id: "form-Fe56", title: "Chegar ao ferro-56", hint: "O núcleo mais 'econômico': fusões param aqui. Use capturas alfa/nêutron e decaimentos." },
  { id: "alpha", title: "Ver um decaimento alfa", hint: "Núcleos pesados (Po, Ra, U...) emitem ⁴He." },
  { id: "fission", title: "Ver uma fissão espontânea", hint: "Núcleos muito pesados (Cf, Fm...) se partem em dois." },
  { id: "synthetic", title: "Criar um elemento sintético (Z > 92)", hint: "Rajada de nêutrons no urânio ou o acelerador (⚡) com dois núcleos." },
  { id: "elements-10", title: "Descobrir 10 elementos", hint: "Veja a Tabela Periódica para dicas de cada um." },
  { id: "elements-50", title: "Descobrir 50 elementos", hint: "Processo s: capture nêutrons e avance o tempo para os β⁻." },
  { id: "elements-118", title: "Completar a tabela periódica", hint: "Todos os 118!" },
];

interface GameStore {
  paused: boolean;
  speedIndex: number;
  tool: Tool;
  fieldView: FieldView;
  panel: Panel;
  selected: number[];
  infoKind: string | null;
  showLabels: boolean;
  showTubes: boolean;
  pairKind: string;
  /** hádrons/partículas descobertos (formados) */
  unlocked: string[];
  /** elementos descobertos: Z → números de massa formados */
  elements: Record<number, number[]>;
  /** Z dos elementos que já formaram átomo neutro */
  neutralAtoms: number[];
  tableOpen: boolean;
  tableZ: number | null;
  inventory: Record<string, number>;
  missions: string[];
  toasts: Toast[];
  version: number;
  clock: number;
  params: typeof sim.params;
  hydrated: boolean;

  setPaused: (p: boolean) => void;
  togglePause: () => void;
  setSpeedIndex: (i: number) => void;
  setTool: (t: Tool) => void;
  setFieldView: (f: FieldView) => void;
  setPanel: (p: Panel) => void;
  togglePanel: (p: Exclude<Panel, null>) => void;
  select: (id: number, additive: boolean) => void;
  clearSelection: () => void;
  setInfoKind: (k: string | null) => void;
  setShowLabels: (v: boolean) => void;
  setShowTubes: (v: boolean) => void;
  setPairKind: (k: string) => void;
  setParam: <K extends keyof typeof sim.params>(k: K, v: number) => void;
  store: (id: number) => void;
  place: (kind: string) => void;
  openTable: (z?: number | null) => void;
  closeTable: () => void;
  discover: (kind: string) => void;
  toast: (text: string, kind?: string, highlight?: boolean) => void;
  dismissToast: (id: number) => void;
  completeMission: (id: string) => void;
  handleEvents: (events: SimEvent[]) => void;
  sync: () => void;
  resetAll: () => void;
  hydrate: () => void;
  save: () => void;
}

const SAVE_KEY = "allgame-micro-v1";
let toastId = 1;

export const useGame = create<GameStore>((set, get) => ({
  paused: false,
  speedIndex: 3,
  tool: "move",
  fieldView: "none",
  panel: null,
  selected: [],
  infoKind: null,
  showLabels: true,
  showTubes: true,
  pairKind: "u",
  unlocked: [],
  elements: {},
  neutralAtoms: [],
  tableOpen: false,
  tableZ: null,
  inventory: {},
  missions: [],
  toasts: [],
  version: 0,
  clock: 0,
  params: { ...sim.params },
  hydrated: false,

  setPaused: (paused) => set({ paused }),
  togglePause: () => set((s) => ({ paused: !s.paused })),
  setSpeedIndex: (speedIndex) => set({ speedIndex: Math.max(0, Math.min(SPEEDS.length - 1, speedIndex)) }),
  setTool: (tool) => set({ tool }),
  setFieldView: (fieldView) => set({ fieldView }),
  setPanel: (panel) => set({ panel }),
  togglePanel: (p) => set((s) => ({ panel: s.panel === p ? null : p })),
  select: (id, additive) =>
    set((s) => {
      if (!additive) return { selected: s.selected.length === 1 && s.selected[0] === id ? [] : [id] };
      return {
        selected: s.selected.includes(id) ? s.selected.filter((x) => x !== id) : [...s.selected, id].slice(-6),
      };
    }),
  clearSelection: () => set({ selected: [] }),
  setInfoKind: (infoKind) => set({ infoKind }),
  setShowLabels: (showLabels) => set({ showLabels }),
  setShowTubes: (showTubes) => set({ showTubes }),
  setPairKind: (pairKind) => set({ pairKind }),
  setParam: (k, v) => {
    sim.params[k] = v;
    set({ params: { ...sim.params } });
    if (k === "higgs" && v === 0) get().completeMission("higgs0");
  },
  store: (id) => {
    const e = sim.get(id);
    if (!e) return;
    sim.remove(id);
    set((s) => ({
      inventory: { ...s.inventory, [e.kind]: (s.inventory[e.kind] ?? 0) + 1 },
      selected: s.selected.filter((x) => x !== id),
    }));
    get().toast(`📦 ${def(e.kind).name} guardado no inventário`);
    get().save();
  },
  place: (kind) => {
    const inv = get().inventory;
    if (!inv[kind]) return;
    const e = sim.spawn(kind, sim.randomPoint(1.5));
    if (!e) return;
    const next = { ...inv, [kind]: inv[kind] - 1 };
    if (next[kind] <= 0) delete next[kind];
    set({ inventory: next });
    get().save();
  },
  openTable: (z = null) => set({ tableOpen: true, tableZ: z }),
  closeTable: () => set({ tableOpen: false }),
  discover: (kind) => {
    const pk = parseKind(kind);
    if (!pk || pk.z < 1 || pk.anti) return;
    const s = get();
    const known = s.elements[pk.z];
    const els = { ...s.elements };
    let changed = false;
    if (!known) {
      els[pk.z] = [pk.a];
      changed = true;
      get().toast(`🧪 Novo elemento: ${NAMES_PT[pk.z]} (${element(pk.z)?.s}, Z = ${pk.z})! Veja na Tabela Periódica.`, kind, true);
    } else if (!known.includes(pk.a)) {
      els[pk.z] = [...known, pk.a].sort((x, y) => x - y);
      changed = true;
      get().toast(`🔓 Novo isótopo: ${NAMES_PT[pk.z]}-${pk.a}`, kind);
    }
    if (changed) {
      set({ elements: els });
      const n = Object.keys(els).length;
      if (n >= 10) get().completeMission("elements-10");
      if (n >= 50) get().completeMission("elements-50");
      if (n >= 118) get().completeMission("elements-118");
      if (pk.z > 92) get().completeMission("synthetic");
    }
    if (pk.k === pk.z && !s.neutralAtoms.includes(pk.z)) set({ neutralAtoms: [...get().neutralAtoms, pk.z] });
    if (pk.z === 1 && pk.a === 2) get().completeMission("form-deut");
    if (pk.z === 1 && pk.a === 3) get().completeMission("form-trit");
    if (pk.z === 2 && pk.a === 4) get().completeMission("form-He4");
    if (pk.z === 6 && pk.a === 12) get().completeMission("form-C12");
    if (pk.z === 8 && pk.a === 16) get().completeMission("form-O16");
    if (pk.z === 26 && pk.a === 56) get().completeMission("form-Fe56");
    if (pk.z === 1 && pk.k === 1 && pk.a === 1) get().completeMission("form-H");
    if (pk.z === 1 && pk.k === 1 && pk.a > 1) get().completeMission("form-HD");
  },
  toast: (text, kind, highlight) => {
    const t = { id: toastId++, text, kind, highlight };
    set((s) => ({ toasts: [...s.toasts, t].slice(-4) }));
    setTimeout(() => get().dismissToast(t.id), highlight ? 5000 : 3200);
  },
  dismissToast: (id) => set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })),
  completeMission: (id) => {
    if (get().missions.includes(id)) return;
    const m = MISSIONS.find((x) => x.id === id);
    set((s) => ({ missions: [...s.missions, id] }));
    if (m) get().toast(`🏆 Missão concluída: ${m.title}`, undefined, true);
  },
  handleEvents: (events) => {
    for (const ev of events) {
      if (ev.type === "formed" && ev.kind) {
        const k = ev.kind;
        const d = getDef(k);
        if (!d) continue;
        const generic = !!parseKind(k) && k !== "n" && k !== "n~";
        if (k === "Z1A1e1~") get().completeMission("form-antiH");
        if (generic) {
          if (k !== "p" && k !== "p~") get().discover(k);
          if (k === "p") get().discover("p");
          if (!ev.quiet && ev.text) get().toast(ev.text, k);
          if (k !== "p" && k !== "p~") continue;
        }
        if (!get().unlocked.includes(k)) {
          set((st) => ({ unlocked: [...st.unlocked, k] }));
          get().toast(`🔓 Nova descoberta: ${d.name}!`, k, true);
        } else if (!ev.quiet && ev.text) {
          get().toast(ev.text, k);
        }
        if (k === "p") get().completeMission("form-p");
        if (k === "n") get().completeMission("form-n");
        if (k === "p~") get().completeMission("form-p~");
        if (k === "n~") get().completeMission("form-n~");
        if (d.category === "meson") get().completeMission("form-meson");
      } else if (ev.type === "annihilated") {
        get().toast(ev.text, ev.kind);
        get().completeMission("annihilate");
      } else if (ev.type === "melted") {
        get().toast(ev.text, ev.kind);
        if (ev.kind && getDef(ev.kind)?.quarks) get().completeMission("melt");
      } else if (ev.type === "decayed") {
        if (ev.kind === "n" || ev.kind === "n~") get().completeMission("decay-n");
        if (ev.kind && /^Z1A3(e1)?~?$/.test(ev.kind)) get().completeMission("decay-t");
        if (ev.mode === "A") get().completeMission("alpha");
        if (ev.mode === "SF") get().completeMission("fission");
        get().toast(ev.text, ev.kind);
      } else if (ev.type === "scheduled") {
        if (ev.kind === "pause") set({ paused: true });
        get().toast(ev.text, undefined, true);
      } else {
        get().toast(ev.text);
      }
    }
  },
  sync: () => {
    const s = get();
    const selected = s.selected.filter((id) => sim.get(id));
    const patch: Partial<GameStore> = {};
    if (s.version !== sim.version) patch.version = sim.version;
    if (Math.floor(s.clock) !== Math.floor(sim.clock)) patch.clock = sim.clock;
    if (selected.length !== s.selected.length) patch.selected = selected;
    if (Object.keys(patch).length) set(patch);
  },
  resetAll: () => {
    sim.reset();
    sim.checkpoints = [];
    set({
      unlocked: [],
      elements: {},
      neutralAtoms: [],
      inventory: {},
      missions: [],
      selected: [],
      params: { ...sim.params },
      clock: sim.clock,
      version: sim.version,
    });
    if (typeof window !== "undefined") localStorage.removeItem(SAVE_KEY);
  },
  hydrate: () => {
    if (get().hydrated || typeof window === "undefined") return;
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      if (raw) {
        const data = JSON.parse(raw);
        if (data.sim) sim.importSave(data.sim);
        set({
          unlocked: data.unlocked ?? [],
          elements: data.elements ?? {},
          neutralAtoms: data.neutralAtoms ?? [],
          inventory: data.inventory ?? {},
          missions: data.missions ?? [],
          showLabels: data.showLabels ?? true,
        });
      }
    } catch {
      // save corrompido: começa do zero
    }
    set({ hydrated: true, params: { ...sim.params }, clock: sim.clock, version: sim.version });
  },
  save: () => {
    if (typeof window === "undefined" || !get().hydrated) return;
    const s = get();
    try {
      localStorage.setItem(
        SAVE_KEY,
        JSON.stringify({
          sim: sim.exportSave(),
          unlocked: s.unlocked,
          elements: s.elements,
          neutralAtoms: s.neutralAtoms,
          inventory: s.inventory,
          missions: s.missions,
          showLabels: s.showLabels,
        }),
      );
    } catch {
      // armazenamento cheio: ignora
    }
  },
}));
