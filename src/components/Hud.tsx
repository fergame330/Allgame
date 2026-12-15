"use client";

import { useEffect, useState } from "react";
import {
  baryonIdFor,
  COLOR_HEX,
  COLOR_NAME,
  def,
  fmtCharge,
  fmtMass,
  mesonIdFor,
  PARTICLES,
} from "@/game/particles";
import { formatClock, formatTemp, isQuark, sim, T_CRITICAL } from "@/game/sim";
import { Panel, SPEEDS, Tool, useGame } from "@/game/store";

export function Btn({
  children,
  onClick,
  active,
  className = "",
  title,
  disabled,
}: {
  children: React.ReactNode;
  onClick?: () => void;
  active?: boolean;
  className?: string;
  title?: string;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      title={title}
      aria-label={title}
      disabled={disabled}
      onClick={onClick}
      className={`flex min-h-10 min-w-10 items-center justify-center rounded-xl px-2 text-sm font-semibold transition active:scale-95 disabled:opacity-40 ${
        active ? "bg-cyan-400 text-slate-950" : "bg-white/10 text-white hover:bg-white/20"
      } ${className}`}
    >
      {children}
    </button>
  );
}

export function TopBar() {
  const clock = useGame((s) => s.clock);
  const paused = useGame((s) => s.paused);
  const speedIndex = useGame((s) => s.speedIndex);
  const togglePause = useGame((s) => s.togglePause);
  const setSpeedIndex = useGame((s) => s.setSpeedIndex);
  const togglePanel = useGame((s) => s.togglePanel);
  const temp = useGame((s) => s.params.temperature);
  const toast = useGame((s) => s.toast);
  const c = formatClock(clock);

  return (
    <div className="pointer-events-auto flex items-center gap-1.5 rounded-2xl bg-slate-950/75 p-1.5 shadow-lg ring-1 ring-white/10 backdrop-blur">
      <button
        type="button"
        onClick={() => togglePanel("time")}
        className="flex min-w-[92px] flex-col items-start rounded-xl px-2 py-0.5 text-left active:bg-white/10"
        title="Abrir painel de tempo"
      >
        <span className="font-mono text-[15px] font-bold leading-tight text-cyan-300">{c.time}</span>
        <span className="font-mono text-[10px] leading-tight text-white/60">{c.date}</span>
      </button>
      <Btn
        title="Voltar ao estado anterior"
        onClick={() => {
          if (!sim.rewind(1)) toast("Nenhum estado anterior salvo");
          useGame.getState().sync();
        }}
      >
        ⏪
      </Btn>
      <Btn title={paused ? "Continuar" : "Pausar"} onClick={togglePause} active={paused}>
        {paused ? "▶" : "⏸"}
      </Btn>
      <Btn title="Mais devagar" onClick={() => setSpeedIndex(speedIndex - 1)} disabled={speedIndex === 0}>
        −
      </Btn>
      <span className="w-11 text-center font-mono text-xs font-bold text-white">{SPEEDS[speedIndex]}x</span>
      <Btn title="Mais rápido" onClick={() => setSpeedIndex(speedIndex + 1)} disabled={speedIndex === SPEEDS.length - 1}>
        +
      </Btn>
      <Btn
        title="Avançar 10 segundos"
        onClick={() => {
          sim.advance(10, true);
          useGame.getState().sync();
        }}
      >
        ⏭
      </Btn>
      <div
        className={`ml-auto hidden rounded-lg px-2 py-1 text-[11px] font-bold sm:block ${
          temp > T_CRITICAL ? "bg-orange-500/30 text-orange-200" : "bg-sky-500/20 text-sky-200"
        }`}
      >
        {formatTemp(temp)}
      </div>
    </div>
  );
}

const TOOLS: { id: Tool; icon: string; label: string }[] = [
  { id: "move", icon: "✋", label: "Mover" },
  { id: "select", icon: "☑️", label: "Selecionar" },
  { id: "pulse", icon: "💫", label: "Pulso" },
  { id: "pair", icon: "⚛️", label: "Criar par" },
];

export function ToolBar() {
  const tool = useGame((s) => s.tool);
  const setTool = useGame((s) => s.setTool);
  const fieldView = useGame((s) => s.fieldView);
  const setFieldView = useGame((s) => s.setFieldView);
  const pairKind = useGame((s) => s.pairKind);
  const views = ["none", "strong", "em", "higgs"] as const;
  const viewIcon = { none: "🔲", strong: "🌸", em: "⚡", higgs: "🟡" } as const;
  return (
    <div className="pointer-events-auto flex flex-col gap-1 rounded-2xl bg-slate-950/70 p-1 ring-1 ring-white/10 backdrop-blur">
      {TOOLS.map((t) => (
        <button
          key={t.id}
          type="button"
          onClick={() => setTool(t.id)}
          className={`flex w-12 flex-col items-center rounded-xl py-1 text-[9px] font-semibold transition active:scale-95 ${
            tool === t.id ? "bg-cyan-400 text-slate-950" : "bg-white/10 text-white"
          }`}
        >
          <span className="text-base leading-none">{t.icon}</span>
          {t.id === "pair" ? `Par ${def(pairKind).symbol}` : t.label}
        </button>
      ))}
      <button
        type="button"
        onClick={() => setFieldView(views[(views.indexOf(fieldView) + 1) % views.length])}
        className="flex w-12 flex-col items-center rounded-xl bg-white/10 py-1 text-[9px] font-semibold text-white active:scale-95"
        title="Trocar visualização de campo"
      >
        <span className="text-base leading-none">{viewIcon[fieldView]}</span>
        {fieldView === "none" ? "Campo" : fieldView === "strong" ? "Forte" : fieldView === "em" ? "EM" : "Higgs"}
      </button>
    </div>
  );
}

const TABS: { id: Exclude<Panel, null>; icon: string; label: string }[] = [
  { id: "particles", icon: "🧪", label: "Partículas" },
  { id: "fields", icon: "🌀", label: "Campos" },
  { id: "time", icon: "⏳", label: "Tempo" },
  { id: "inventory", icon: "📦", label: "Inventário" },
  { id: "discoveries", icon: "🏆", label: "Descobertas" },
];

export function TabBar() {
  const panel = useGame((s) => s.panel);
  const togglePanel = useGame((s) => s.togglePanel);
  const invCount = useGame((s) => Object.values(s.inventory).reduce((a, b) => a + b, 0));
  return (
    <nav className="pointer-events-auto grid grid-cols-5 gap-1 rounded-2xl bg-slate-950/80 p-1 ring-1 ring-white/10 backdrop-blur">
      {TABS.map((t) => (
        <button
          key={t.id}
          type="button"
          onClick={() => togglePanel(t.id)}
          className={`relative flex flex-col items-center rounded-xl py-1.5 text-[10px] font-semibold transition active:scale-95 ${
            panel === t.id ? "bg-cyan-400 text-slate-950" : "text-white/80"
          }`}
        >
          <span className="text-lg leading-none">{t.icon}</span>
          {t.label}
          {t.id === "inventory" && invCount > 0 && (
            <span className="absolute right-1 top-0.5 rounded-full bg-pink-500 px-1.5 text-[9px] text-white">{invCount}</span>
          )}
        </button>
      ))}
    </nav>
  );
}

export function Toasts() {
  const toasts = useGame((s) => s.toasts);
  const dismiss = useGame((s) => s.dismissToast);
  return (
    <div className="pointer-events-none flex flex-col items-center gap-1.5">
      {toasts.map((t) => (
        <button
          type="button"
          key={t.id}
          onClick={() => dismiss(t.id)}
          className={`pointer-events-auto max-w-[72vw] animate-[toast_.25s_ease-out] rounded-xl px-3 py-1.5 text-center text-xs font-medium shadow-lg ring-1 backdrop-blur ${
            t.highlight
              ? "bg-amber-400/90 text-slate-950 ring-amber-200"
              : "bg-slate-900/85 text-white ring-white/10"
          }`}
        >
          {t.text}
        </button>
      ))}
    </div>
  );
}

/** Prevê o que as partículas selecionadas formariam. */
const NUCLEAR_RECIPES: Record<string, string> = {
  "n+p": "deut",
  "n+n+p": "trit",
  "deut+n": "trit",
  "n~+p~": "deut~",
  "n~+n~+p~": "trit~",
  "deut~+n~": "trit~",
  "e-+p": "H1",
  "deut+e-": "H2",
  "e-+trit": "H3",
  "e++p~": "H1~",
  "deut~+e+": "H2~",
  "e++trit~": "H3~",
};

function predict(kinds: string[]): string | null {
  const key = kinds.filter((k) => k !== "g").sort().join("+");
  const nuc = NUCLEAR_RECIPES[key];
  if (nuc) {
    const d = PARTICLES[nuc];
    const atom = !!d.nucleus;
    return `Forma: ${d.name} (${d.symbol}) · precisa de temperatura abaixo de ${atom ? "13,6 eV" : "2,2 MeV"}${
      key === "n+n+p" || key === "n~+n~+p~" ? " (primeiro forma o dêuteron, depois o tríton)" : ""
    }`;
  }
  const qs = kinds.filter((k) => isQuark(k));
  const hasGlue = kinds.includes("g");
  if (qs.some((k) => k[0] === "t")) return "O quark top decai antes de formar hádrons.";
  if (qs.length === 3) {
    const anti = qs.map((k) => k.endsWith("~"));
    if (anti.every((a) => a === anti[0])) {
      const id = baryonIdFor(qs.map((k) => k.replace("~", "")), anti[0]);
      const d = PARTICLES[id];
      if (d) return `Forma: ${d.name} (${d.symbol})${hasGlue ? "" : " · precisa de um glúon perto"}`;
    }
    return "Misture só quarks OU só antiquarks para um bárion.";
  }
  if (qs.length === 2) {
    const [a, b] = qs;
    if (a.endsWith("~") !== b.endsWith("~")) {
      const q = a.endsWith("~") ? b : a;
      const aq = a.endsWith("~") ? a : b;
      const id = mesonIdFor(q, aq);
      const d = PARTICLES[id];
      if (q === aq.replace("~", ""))
        return hasGlue ? `Forma: ${d?.name ?? "méson"}` : "Sem glúon: vão se aniquilar em fótons!";
      if (d) return `Forma: ${d.name} (${d.symbol})${hasGlue ? "" : " · precisa de um glúon perto"}`;
    }
    return "Dois quarks sozinhos não formam nada estável: falta um terceiro.";
  }
  return null;
}

export function SelectionCard() {
  const selected = useGame((s) => s.selected);
  const storeEntity = useGame((s) => s.store);
  const clearSelection = useGame((s) => s.clearSelection);
  const setInfoKind = useGame((s) => s.setInfoKind);
  const [, force] = useState(0);
  useEffect(() => {
    if (!selected.length) return;
    const t = setInterval(() => force((x) => x + 1), 500);
    return () => clearInterval(t);
  }, [selected.length]);

  const ents = selected.map((id) => sim.get(id)).filter((e): e is NonNullable<typeof e> => !!e);
  if (!ents.length) return null;

  if (ents.length === 1) {
    const e = ents[0];
    const d = def(e.kind);
    return (
      <div className="pointer-events-auto w-full rounded-2xl bg-slate-950/85 p-3 text-white shadow-xl ring-1 ring-white/10 backdrop-blur">
        <div className="flex items-start gap-3">
          <div
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-lg font-bold text-slate-950"
            style={{ background: d.color, boxShadow: e.c ? `0 0 0 3px ${COLOR_HEX[e.c]}` : undefined }}
          >
            {d.symbol}
          </div>
          <div className="min-w-0 flex-1">
            <div className="font-bold">{d.name}</div>
            <div className="text-[11px] text-white/70">
              carga {fmtCharge(d.charge)} · {fmtMass(d.mass)} · spin {d.spin}
              {e.c && ` · cor ${COLOR_NAME[e.c]}`}
            </div>
            {d.life !== undefined && (
              <div className="mt-1 h-1.5 w-full overflow-hidden rounded bg-white/10">
                <div className="h-full bg-amber-400" style={{ width: `${Math.min(100, (e.age / d.life) * 100)}%` }} />
              </div>
            )}
            {d.life !== undefined && (
              <div className="text-[10px] text-amber-200/80">
                decai em ~{Math.max(0, d.life - e.age).toFixed(0)} s de jogo → {d.decay?.map((k) => def(k).symbol).join(" + ") ?? "escapa"}
              </div>
            )}
          </div>
          <button type="button" onClick={clearSelection} className="text-white/50" aria-label="Fechar">
            ✕
          </button>
        </div>
        <div className="mt-2 flex gap-1.5">
          <Btn className="flex-1" onClick={() => setInfoKind(e.kind)}>
            ℹ️ Detalhes
          </Btn>
          <Btn className="flex-1" onClick={() => storeEntity(e.id)}>
            📦 Guardar
          </Btn>
          <Btn
            className="flex-1"
            onClick={() => {
              sim.remove(e.id);
              useGame.getState().sync();
            }}
          >
            🗑️ Remover
          </Btn>
        </div>
      </div>
    );
  }

  const kinds = ents.map((e) => e.kind);
  const pred = predict(kinds);
  return (
    <div className="pointer-events-auto w-full rounded-2xl bg-slate-950/85 p-3 text-white shadow-xl ring-1 ring-white/10 backdrop-blur">
      <div className="flex items-center justify-between">
        <div className="text-sm font-bold">{ents.length} selecionadas</div>
        <button type="button" onClick={clearSelection} className="text-white/50" aria-label="Limpar seleção">
          ✕
        </button>
      </div>
      <div className="mt-1 flex flex-wrap gap-1">
        {ents.map((e) => (
          <span
            key={e.id}
            className="rounded-full px-2 py-0.5 text-xs font-bold text-slate-950"
            style={{ background: def(e.kind).color, outline: e.c ? `2px solid ${COLOR_HEX[e.c]}` : undefined }}
          >
            {def(e.kind).symbol}
          </span>
        ))}
      </div>
      {pred && <div className="mt-1.5 text-xs text-cyan-200">{pred}</div>}
      <div className="mt-2 flex gap-1.5">
        <Btn
          className="flex-1"
          onClick={() => {
            sim.gather(ents.map((e) => e.id));
          }}
        >
          🧲 Aproximar
        </Btn>
        <Btn
          className="flex-1"
          onClick={() => {
            const c = ents[0].p;
            const g = sim.spawn("g", [c[0] + 0.2, c[1] + 0.2, c[2]]);
            if (g) useGame.getState().select(g.id, true);
          }}
        >
          ➕ Glúon
        </Btn>
        <Btn
          className="flex-1"
          onClick={() => {
            ents.forEach((e) => sim.remove(e.id));
            clearSelection();
          }}
        >
          🗑️
        </Btn>
      </div>
      <div className="mt-1.5 text-[10px] text-white/50">Dica: pause o tempo, aproxime e despause para a ligação acontecer.</div>
    </div>
  );
}
