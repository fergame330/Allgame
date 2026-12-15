"use client";

import { create } from "zustand";
import { PARTICLES } from "./particles";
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
  { id: "form-H", title: "Formar um átomo de hidrogênio", hint: "Próton + elétron abaixo de 13,6 eV (atalho 'Átomos'). O elétron vira nuvem!" },
  { id: "form-HD", title: "Formar átomos de deutério e trítio", hint: "Dêuteron ou tríton + elétron, abaixo de 13,6 eV." },
  { id: "form-antiH", title: "Criar anti-hidrogênio", hint: "Antipróton + pósitron, abaixo de 13,6 eV. Como no CERN!" },
  { id: "decay-t", title: "Ver o trítio decair", hint: "Meia-vida de 12,32 anos: use os botões +1 ano / +10 anos na aba Tempo." },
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
    get().toast(`📦 ${PARTICLES[e.kind].name} guardado no inventário`);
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
    const s = get();
    for (const ev of events) {
      if (ev.type === "formed" && ev.kind) {
        const k = ev.kind;
        if (!s.unlocked.includes(k) && !get().unlocked.includes(k)) {
          set((st) => ({ unlocked: [...st.unlocked, k] }));
          get().toast(`🔓 Nova descoberta: ${PARTICLES[k].name}!`, k, true);
        } else {
          get().toast(ev.text, k);
        }
        if (k === "p") get().completeMission("form-p");
        if (k === "n") get().completeMission("form-n");
        if (k === "p~") get().completeMission("form-p~");
        if (k === "n~") get().completeMission("form-n~");
        if (PARTICLES[k].category === "meson") get().completeMission("form-meson");
        if (k === "deut") get().completeMission("form-deut");
        if (k === "trit") get().completeMission("form-trit");
        if (k === "H1") get().completeMission("form-H");
        if (k === "H2" || k === "H3") get().completeMission("form-HD");
        if (k === "H1~") get().completeMission("form-antiH");
      } else if (ev.type === "annihilated") {
        get().toast(ev.text, ev.kind);
        get().completeMission("annihilate");
      } else if (ev.type === "melted") {
        get().toast(ev.text, ev.kind);
        if (ev.kind && PARTICLES[ev.kind]?.quarks) get().completeMission("melt");
      } else if (ev.type === "decayed") {
        if (ev.kind === "n" || ev.kind === "n~") get().completeMission("decay-n");
        if (ev.kind === "trit" || ev.kind === "H3" || ev.kind === "trit~" || ev.kind === "H3~") get().completeMission("decay-t");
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
