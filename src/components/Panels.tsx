"use client";

import { useState } from "react";
import {
  def,
  FIELD_INFO,
  FieldId,
  fmtCharge,
  fmtMass,
  PALETTE_GROUPS,
  getDef,
} from "@/game/particles";
import { clockToParts, formatClock, formatTemp, partsToClock, ScheduledAction, sim, T_CRITICAL } from "@/game/sim";
import { FieldView, MISSIONS, useGame } from "@/game/store";
import { parseKind } from "@/game/elements";
import { Btn } from "./Hud";

function Chip({ id, onClick, locked }: { id: string; onClick: () => void; locked?: boolean }) {
  const d = def(id);
  const anti = d.category.startsWith("anti");
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex flex-col items-center gap-0.5 rounded-xl bg-white/5 p-1.5 active:scale-95"
    >
      <span
        className={`flex h-10 w-10 items-center justify-center rounded-full text-sm font-bold ${
          locked ? "bg-white/10 text-white/40" : "text-slate-950"
        } ${anti && !locked ? "ring-2 ring-white/70 ring-offset-1 ring-offset-slate-900" : ""}`}
        style={locked ? undefined : { background: d.color }}
      >
        {locked ? "?" : d.symbol}
      </span>
      <span className="line-clamp-1 text-[10px] text-white/70">{locked ? "???" : d.name.replace(/^(Quark|Antiquark) /, "")}</span>
    </button>
  );
}

const RECIPES: { id: string; ingredients: string[] }[] = [
  { id: "p", ingredients: ["u", "u", "d", "g"] },
  { id: "n", ingredients: ["u", "d", "d", "g"] },
  { id: "p~", ingredients: ["u~", "u~", "d~", "g"] },
  { id: "n~", ingredients: ["u~", "d~", "d~", "g"] },
  { id: "pi+", ingredients: ["u", "d~", "g"] },
  { id: "Z1A2", ingredients: ["p", "n"] },
  { id: "Z1A3", ingredients: ["p", "n", "n"] },
  { id: "Z1A1e1", ingredients: ["p", "e-"] },
  { id: "Z1A2e1", ingredients: ["p", "n", "e-"] },
  { id: "Z1A1e1~", ingredients: ["p~", "e+"] },
  { id: "Z2A4", ingredients: ["Z1A2", "Z1A2"] },
  { id: "Z6A12", ingredients: ["Z2A4", "Z2A4", "Z2A4"] },
  { id: "Z8A16", ingredients: ["Z6A12", "Z2A4"] },
];

function ParticlesPanel() {
  const setInfoKind = useGame((s) => s.setInfoKind);
  const unlocked = useGame((s) => s.unlocked);
  const elements = useGame((s) => s.elements);
  return (
    <div className="space-y-3">
      <p className="text-xs text-white/60">
        Toque numa partícula fundamental para ver detalhes, explorar os campos dela e criá-la no laboratório.
      </p>
      {PALETTE_GROUPS.map((g) => (
        <div key={g.title}>
          <h3 className="mb-1 text-xs font-bold uppercase tracking-wide text-cyan-300">{g.title}</h3>
          <div className="grid grid-cols-6 gap-1">
            {g.ids.map((id) => (
              <Chip key={id} id={id} onClick={() => setInfoKind(id)} />
            ))}
          </div>
        </div>
      ))}
      <div>
        <h3 className="mb-1 text-xs font-bold uppercase tracking-wide text-amber-300">Receitas</h3>
        <div className="space-y-1">
          {RECIPES.map((r) => {
            const pk = parseKind(r.id);
            const known = unlocked.includes(r.id) || (!!pk && pk.z >= 1 && !!elements[pk.z]?.includes(pk.a));
            const d = def(r.id);
            return (
              <div key={r.id} className="flex items-center gap-2 rounded-xl bg-white/5 p-2">
                <span className="w-24 text-xs font-bold">{known ? `${d.name} (${d.symbol})` : `??? (${d.symbol})`}</span>
                <span className="flex-1 text-xs text-white/70">
                  {r.ingredients.map((k) => def(k).symbol).join(" + ")}
                </span>
                <Btn
                  className="text-xs"
                  title="Criar os ingredientes juntos no laboratório"
                  onClick={() => {
                    const c = sim.randomPoint(2.5);
                    r.ingredients.forEach((k, i) => {
                      const a = (i / r.ingredients.length) * Math.PI * 2;
                      sim.spawn(k, [c[0] + Math.cos(a) * 1.4, c[1] + Math.sin(a) * 1.4, c[2]]);
                    });
                  }}
                >
                  Ingredientes
                </Btn>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

function Slider({
  label,
  value,
  min,
  max,
  step,
  onChange,
  suffix,
  marker,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  onChange: (v: number) => void;
  suffix?: string;
  marker?: { at: number; label: string };
}) {
  return (
    <label className="block">
      <div className="flex justify-between text-xs">
        <span className="font-semibold">{label}</span>
        <span className="font-mono text-cyan-200">
          {value}
          {suffix}
        </span>
      </div>
      <div className="relative">
        <input
          type="range"
          min={min}
          max={max}
          step={step}
          value={value}
          onChange={(e) => onChange(Number(e.target.value))}
          className="w-full accent-cyan-400"
        />
        {marker && (
          <span
            className="pointer-events-none absolute -bottom-2 -translate-x-1/2 text-[9px] text-orange-300"
            style={{ left: `${((marker.at - min) / (max - min)) * 100}%` }}
          >
            ▲{marker.label}
          </span>
        )}
      </div>
    </label>
  );
}

function FieldsPanel() {
  const params = useGame((s) => s.params);
  const setParam = useGame((s) => s.setParam);
  const fieldView = useGame((s) => s.fieldView);
  const setFieldView = useGame((s) => s.setFieldView);
  const showTubes = useGame((s) => s.showTubes);
  const setShowTubes = useGame((s) => s.setShowTubes);
  const showLabels = useGame((s) => s.showLabels);
  const setShowLabels = useGame((s) => s.setShowLabels);
  const resetAll = useGame((s) => s.resetAll);
  const [open, setOpen] = useState<FieldId | null>("strong");

  const fieldKeys: FieldId[] = ["strong", "em", "weak", "higgs"];
  const viewable: Record<FieldId, FieldView | null> = { strong: "strong", em: "em", weak: null, higgs: "higgs" };

  return (
    <div className="space-y-3">
      <div className="space-y-1.5">
        {fieldKeys.map((f) => {
          const info = FIELD_INFO[f];
          const v = viewable[f];
          return (
            <div key={f} className="rounded-xl bg-white/5 p-2">
              <button type="button" className="flex w-full items-center gap-2 text-left" onClick={() => setOpen(open === f ? null : f)}>
                <span className="h-3 w-3 rounded-full" style={{ background: info.color }} />
                <span className="flex-1 text-sm font-bold">{info.name}</span>
                <span className="text-[10px] text-white/50">{info.boson}</span>
                <span className="text-white/50">{open === f ? "▾" : "▸"}</span>
              </button>
              {open === f && (
                <div className="mt-1.5 space-y-2 text-xs text-white/75">
                  <p>{info.text}</p>
                  <p className="text-white/50">Interage com: {info.couples}</p>
                  {v ? (
                    <Btn active={fieldView === v} onClick={() => setFieldView(fieldView === v ? "none" : v)} className="w-full">
                      {fieldView === v ? "👁️ Distorção visível (toque para ocultar)" : "👁️ Ver distorção do campo"}
                    </Btn>
                  ) : (
                    <p className="rounded-lg bg-amber-400/10 p-1.5 text-amber-200">
                      O campo fraco não tem um potencial visível de longo alcance: observe-o pelos decaimentos (nêutrons, múons, quarks pesados, W e Z).
                    </p>
                  )}
                  {f === "strong" && (
                    <Slider label="Acoplamento forte (αs)" value={params.strong} min={0} max={3} step={0.1} suffix="x" onChange={(x) => setParam("strong", x)} />
                  )}
                  {f === "em" && (
                    <Slider label="Acoplamento EM (α)" value={params.em} min={0} max={3} step={0.1} suffix="x" onChange={(x) => setParam("em", x)} />
                  )}
                  {f === "higgs" && (
                    <Slider label="Valor do campo de Higgs" value={params.higgs} min={0} max={2} step={0.1} suffix="x" onChange={(x) => setParam("higgs", x)} />
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>

      <div className="rounded-xl bg-white/5 p-2">
        <TemperatureControl value={params.temperature} onChange={(x) => setParam("temperature", x)} />
      </div>

      <div className="grid grid-cols-2 gap-1.5">
        <Btn onClick={() => sim.pulse([0, 0, 0], 8)}>💫 Pulso central</Btn>
        <Btn onClick={() => sim.collapse()}>🗜️ Comprimir</Btn>
        <Btn active={showTubes} onClick={() => setShowTubes(!showTubes)}>
          🌸 Tubos de cor
        </Btn>
        <Btn active={showLabels} onClick={() => setShowLabels(!showLabels)}>
          🏷️ Rótulos
        </Btn>
        <Btn
          onClick={() => {
            [...sim.entities].forEach((e) => sim.remove(e.id));
            useGame.getState().sync();
          }}
        >
          🧹 Esvaziar lab
        </Btn>
        <Btn
          onClick={() => {
            if (confirm("Reiniciar tudo? Descobertas e inventário serão apagados.")) resetAll();
          }}
        >
          ♻️ Reiniciar jogo
        </Btn>
      </div>
    </div>
  );
}

const T_MIN_LOG = -6; // 1 eV
const T_MAX_LOG = Math.log10(400);
const ERAS: { label: string; T: number; text: string }[] = [
  { label: "🔥 Plasma", T: 300, text: "Quarks e glúons livres" },
  { label: "⚛️ Hádrons", T: 110, text: "Quarks se ligam (< 155 MeV)" },
  { label: "🧲 Núcleos", T: 1, text: "Deutério e trítio (< 2,2 MeV)" },
  { label: "☁️ Átomos", T: 5e-6, text: "Elétron preso em nuvem (< 13,6 eV)" },
];

function TemperatureControl({ value, onChange }: { value: number; onChange: (v: number) => void }) {
  const pos = ((Math.log10(Math.max(value, 1e-6)) - T_MIN_LOG) / (T_MAX_LOG - T_MIN_LOG)) * 1000;
  const mark = (T: number) => `${((Math.log10(T) - T_MIN_LOG) / (T_MAX_LOG - T_MIN_LOG)) * 100}%`;
  const state =
    value > T_CRITICAL
      ? "🔥 Plasma de quarks e glúons: hádrons derretem e quarks ficam livres."
      : value > 2.224
        ? "⚛️ Confinamento: quarks se ligam em hádrons. Quente demais para núcleos."
        : value > 13.6e-6
          ? "🧲 Núcleos estáveis: próton + nêutron formam deutério. Elétrons ainda livres (íons)."
          : "☁️ Frio o bastante para átomos: o elétron é capturado e vira nuvem de probabilidade.";
  return (
    <div>
      <div className="flex justify-between text-xs">
        <span className="font-semibold">🌡️ Temperatura do laboratório</span>
        <span className="font-mono text-cyan-200">{formatTemp(value)}</span>
      </div>
      <div className="relative pb-3">
        <input
          type="range"
          min={0}
          max={1000}
          step={1}
          value={Math.round(pos)}
          onChange={(e) => {
            const lg = T_MIN_LOG + (Number(e.target.value) / 1000) * (T_MAX_LOG - T_MIN_LOG);
            onChange(Number(Math.pow(10, lg).toPrecision(3)));
          }}
          className="w-full accent-cyan-400"
        />
        {[
          { T: T_CRITICAL, l: "155 MeV" },
          { T: 2.224, l: "2,2 MeV" },
          { T: 13.6e-6, l: "13,6 eV" },
        ].map((m) => (
          <span
            key={m.l}
            className={`pointer-events-none absolute bottom-0 whitespace-nowrap text-[9px] text-orange-300 ${
              m.T > 100 ? "-translate-x-[85%]" : "-translate-x-1/2"
            }`}
            style={{ left: mark(m.T) }}
          >
            ▲{m.l}
          </span>
        ))}
      </div>
      <div className="mt-2 grid grid-cols-4 gap-1">
        {ERAS.map((e) => (
          <button
            key={e.label}
            type="button"
            onClick={() => onChange(e.T)}
            className="rounded-lg bg-white/10 px-1 py-1.5 text-[10px] font-semibold leading-tight active:scale-95"
            title={e.text}
          >
            {e.label}
          </button>
        ))}
      </div>
      <p className="mt-2 text-[11px] text-white/60">{state}</p>
    </div>
  );
}

const ACTIONS: { id: ScheduledAction; label: string }[] = [
  { id: "temperature", label: "🌡️ Mudar temperatura" },
  { id: "pulse", label: "💫 Pulso de campo" },
  { id: "collapse", label: "🗜️ Comprimir laboratório" },
  { id: "pause", label: "⏸ Pausar o tempo" },
];

function NumField({ label, value, onChange, w = "w-12" }: { label: string; value: number; onChange: (v: number) => void; w?: string }) {
  return (
    <label className="flex flex-col items-center text-[10px] text-white/50">
      {label}
      <input
        type="number"
        inputMode="numeric"
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className={`${w} rounded-lg bg-white/10 px-1 py-1 text-center font-mono text-sm text-white`}
      />
    </label>
  );
}

function TimePanel() {
  const clock = useGame((s) => s.clock);
  const toast = useGame((s) => s.toast);
  const sync = useGame((s) => s.sync);
  const [parts, setParts] = useState(() => clockToParts(sim.clock));
  const [action, setAction] = useState<ScheduledAction>("temperature");
  const [actionValue, setActionValue] = useState(200);
  const [, refresh] = useState(0);
  const c = formatClock(clock);

  const jump = (s: number) => {
    sim.advance(s, true);
    sync();
  };
  const back = (s: number) => {
    if (!sim.rewind(s)) toast("Não há estado salvo tão antigo");
    sync();
  };
  const target = partsToClock(parts);

  return (
    <div className="space-y-3">
      <div className="rounded-xl bg-white/5 p-2 text-center">
        <div className="font-mono text-2xl font-bold text-cyan-300">{c.time}</div>
        <div className="font-mono text-xs text-white/60">Dia {c.date}</div>
      </div>

      <div>
        <h3 className="mb-1 text-xs font-bold uppercase text-cyan-300">⏭ Avançar</h3>
        <div className="grid grid-cols-3 gap-1">
          <Btn onClick={() => jump(1)}>+1 s</Btn>
          <Btn onClick={() => jump(10)}>+10 s</Btn>
          <Btn onClick={() => jump(60)}>+1 min</Btn>
          <Btn onClick={() => jump(900)}>+15 min</Btn>
          <Btn onClick={() => jump(3600)}>+1 h</Btn>
          <Btn onClick={() => jump(86400)}>+1 dia</Btn>
          <Btn onClick={() => jump(30 * 86400)}>+1 mês</Btn>
          <Btn onClick={() => jump(365.25 * 86400)}>+1 ano</Btn>
          <Btn onClick={() => jump(10 * 365.25 * 86400)}>+10 anos</Btn>
        </div>
      </div>

      <div>
        <h3 className="mb-1 text-xs font-bold uppercase text-cyan-300">⏪ Retroceder (estados salvos)</h3>
        <div className="grid grid-cols-4 gap-1">
          <Btn onClick={() => back(1)}>−1 s</Btn>
          <Btn onClick={() => back(5)}>−5 s</Btn>
          <Btn onClick={() => back(30)}>−30 s</Btn>
          <Btn onClick={() => back(300)}>−5 min</Btn>
        </div>
        <p className="mt-1 text-[10px] text-white/50">
          O jogo guarda um estado por segundo de jogo ({sim.snapshots.length} salvos). Saltos grandes guardam menos estados.
        </p>
      </div>

      <div className="rounded-xl bg-white/5 p-2">
        <h3 className="mb-1 text-xs font-bold uppercase text-cyan-300">📅 Definir data e hora</h3>
        <div className="flex flex-wrap justify-center gap-1">
          <NumField label="dia" value={parts.day} onChange={(v) => setParts({ ...parts, day: v })} w="w-10" />
          <NumField label="mês" value={parts.month} onChange={(v) => setParts({ ...parts, month: v })} w="w-10" />
          <NumField label="ano" value={parts.year} onChange={(v) => setParts({ ...parts, year: Math.max(1, v) })} w="w-14" />
          <NumField label="h" value={parts.hour} onChange={(v) => setParts({ ...parts, hour: v })} w="w-10" />
          <NumField label="min" value={parts.minute} onChange={(v) => setParts({ ...parts, minute: v })} w="w-10" />
          <NumField label="s" value={parts.second} onChange={(v) => setParts({ ...parts, second: v })} w="w-10" />
        </div>
        <div className="mt-2 grid grid-cols-2 gap-1">
          <Btn onClick={() => setParts(clockToParts(sim.clock))}>Agora</Btn>
          <Btn
            onClick={() => {
              const r = sim.setTime(target);
              if (r === "none") toast("Não há estado salvo antes dessa data");
              else if (target - clock > 3600) toast("Salto grande: a física foi simulada em passos largos");
              sync();
            }}
          >
            🎯 Ir para
          </Btn>
        </div>

        <h4 className="mb-1 mt-3 text-[11px] font-bold text-amber-300">⏰ Agendar reação nessa data/hora</h4>
        <div className="flex gap-1">
          <select
            value={action}
            onChange={(e) => setAction(e.target.value as ScheduledAction)}
            className="flex-1 rounded-lg bg-white/10 px-1 py-2 text-xs text-white"
          >
            {ACTIONS.map((a) => (
              <option key={a.id} value={a.id} className="bg-slate-900">
                {a.label}
              </option>
            ))}
          </select>
          {action === "temperature" && (
            <input
              type="number"
              step="any"
              title="Temperatura em MeV (ex.: 0.000005 = 5 eV)"
              value={actionValue}
              onChange={(e) => setActionValue(Number(e.target.value))}
              className="w-16 rounded-lg bg-white/10 px-1 text-center font-mono text-xs text-white"
            />
          )}
        </div>
        <Btn
          className="mt-1 w-full"
          onClick={() => {
            if (target <= sim.clock) {
              toast("Escolha uma data/hora no futuro");
              return;
            }
            sim.scheduleAction(target, action, action === "temperature" ? actionValue : undefined);
            toast("⏰ Reação agendada");
            refresh((x) => x + 1);
          }}
        >
          Agendar
        </Btn>
        {sim.schedule.length > 0 && (
          <ul className="mt-2 space-y-1">
            {sim.schedule.map((s) => {
              const f = formatClock(s.time);
              return (
                <li key={s.id} className="flex items-center gap-1 rounded-lg bg-black/30 px-2 py-1 text-[11px]">
                  <span className="flex-1">
                    {f.date} {f.time} · {ACTIONS.find((a) => a.id === s.action)?.label}
                    {s.value !== undefined ? ` (${formatTemp(s.value)})` : ""}
                  </span>
                  <button
                    type="button"
                    className="text-white/50"
                    onClick={() => {
                      sim.schedule = sim.schedule.filter((x) => x.id !== s.id);
                      refresh((x) => x + 1);
                    }}
                  >
                    ✕
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      <div className="rounded-xl bg-white/5 p-2">
        <div className="flex items-center justify-between">
          <h3 className="text-xs font-bold uppercase text-cyan-300">📌 Pontos salvos</h3>
          <Btn
            className="text-xs"
            onClick={() => {
              const f = formatClock(sim.clock);
              sim.addCheckpoint(`${f.date} ${f.time}`);
              toast("📌 Ponto salvo");
              useGame.getState().save();
              refresh((x) => x + 1);
            }}
          >
            + Salvar agora
          </Btn>
        </div>
        {sim.checkpoints.length === 0 ? (
          <p className="mt-1 text-[11px] text-white/50">Salve um ponto antes de experimentos arriscados para poder voltar a ele.</p>
        ) : (
          <ul className="mt-1 space-y-1">
            {[...sim.checkpoints].reverse().map((cp) => (
              <li key={cp.id} className="flex items-center gap-1 rounded-lg bg-black/30 px-2 py-1 text-[11px]">
                <span className="flex-1 font-mono">{cp.label}</span>
                <Btn
                  className="min-h-7 text-[11px]"
                  onClick={() => {
                    sim.restoreCheckpoint(cp.id);
                    sync();
                    toast("⏪ Voltou ao ponto salvo");
                  }}
                >
                  Voltar aqui
                </Btn>
                <button
                  type="button"
                  className="px-1 text-white/50"
                  onClick={() => {
                    sim.checkpoints = sim.checkpoints.filter((x) => x.id !== cp.id);
                    refresh((x) => x + 1);
                  }}
                >
                  ✕
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

function InventoryPanel() {
  const inventory = useGame((s) => s.inventory);
  const place = useGame((s) => s.place);
  const setInfoKind = useGame((s) => s.setInfoKind);
  const entries = Object.entries(inventory);
  return (
    <div className="space-y-2">
      <p className="text-xs text-white/60">
        Selecione uma partícula no laboratório e toque em <b>📦 Guardar</b> para trazê-la para cá. Itens guardados não decaem.
      </p>
      {entries.length === 0 && <p className="py-6 text-center text-sm text-white/40">Inventário vazio</p>}
      {entries.map(([kind, count]) => {
        const d = getDef(kind);
        if (!d) return null;
        return (
          <div key={kind} className="flex items-center gap-2 rounded-xl bg-white/5 p-2">
            <button
              type="button"
              onClick={() => setInfoKind(kind)}
              className="flex h-10 w-10 items-center justify-center rounded-full text-sm font-bold text-slate-950"
              style={{ background: d.color }}
            >
              {d.symbol}
            </button>
            <div className="flex-1">
              <div className="text-sm font-bold">{d.name}</div>
              <div className="text-[11px] text-white/60">
                × {count} · carga {fmtCharge(d.charge)} · {fmtMass(d.mass)}
              </div>
            </div>
            <Btn onClick={() => place(kind)}>Colocar</Btn>
          </div>
        );
      })}
    </div>
  );
}

const CODEX = ["p", "n", "p~", "n~", "pi+", "pi-", "pi0", "K+", "K-", "K0", "Lambda", "Delta++", "Delta-", "Sigma+", "Sigma-", "Xi0", "Xi-", "Omega-", "Jpsi", "Upsilon"];

function DiscoveriesPanel() {
  const missions = useGame((s) => s.missions);
  const unlocked = useGame((s) => s.unlocked);
  const setInfoKind = useGame((s) => s.setInfoKind);
  const extra = unlocked.filter((k) => !CODEX.includes(k) && !parseKind(k));
  return (
    <div className="space-y-3">
      <div>
        <h3 className="mb-1 text-xs font-bold uppercase text-amber-300">
          Missões ({missions.length}/{MISSIONS.length})
        </h3>
        <ul className="space-y-1">
          {MISSIONS.map((m) => {
            const done = missions.includes(m.id);
            return (
              <li key={m.id} className={`rounded-xl p-2 text-xs ${done ? "bg-emerald-500/15" : "bg-white/5"}`}>
                <div className="font-bold">
                  {done ? "✅" : "⬜"} {m.title}
                </div>
                {!done && <div className="text-white/55">{m.hint}</div>}
              </li>
            );
          })}
        </ul>
      </div>
      <div>
        <h3 className="mb-1 text-xs font-bold uppercase text-cyan-300">
          Hádrons descobertos ({unlocked.length})
        </h3>
        <div className="grid grid-cols-5 gap-1">
          {[...CODEX, ...extra].map((k) => (
            <Chip key={k} id={k} locked={!unlocked.includes(k)} onClick={() => unlocked.includes(k) && setInfoKind(k)} />
          ))}
        </div>
      </div>
    </div>
  );
}

export function PanelSheet() {
  const panel = useGame((s) => s.panel);
  const setPanel = useGame((s) => s.setPanel);
  if (!panel) return null;
  const titles = {
    particles: "🧪 Partículas fundamentais",
    fields: "🌀 Campos e laboratório",
    time: "⏳ Controle do tempo",
    inventory: "📦 Inventário",
    discoveries: "🏆 Descobertas",
  } as const;
  return (
    <div className="pointer-events-auto flex max-h-[52dvh] w-full flex-col rounded-2xl bg-slate-950/90 text-white shadow-2xl ring-1 ring-white/10 backdrop-blur">
      <div className="flex items-center justify-between border-b border-white/10 px-3 py-2">
        <h2 className="text-sm font-bold">{titles[panel]}</h2>
        <button type="button" onClick={() => setPanel(null)} className="px-2 text-white/60" aria-label="Fechar painel">
          ✕
        </button>
      </div>
      <div className="overflow-y-auto overscroll-contain p-3">
        {panel === "particles" && <ParticlesPanel />}
        {panel === "fields" && <FieldsPanel />}
        {panel === "time" && <TimePanel />}
        {panel === "inventory" && <InventoryPanel />}
        {panel === "discoveries" && <DiscoveriesPanel />}
      </div>
    </div>
  );
}
