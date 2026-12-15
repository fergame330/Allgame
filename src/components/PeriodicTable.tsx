"use client";

import { useState } from "react";
import {
  bindingEnergy,
  configAnomaly,
  element,
  ELEMENTS,
  formatConfig,
  actualConfig,
  formatHalfLife,
  halfLife,
  isotopesOf,
  IsotopeRow,
  isStable,
  modeLabel,
  modesOf,
  NAMES_PT,
  ORIGIN_INFO,
  originsOf,
  routesTo,
  SERIES,
  shortConfig,
  sup,
  valenceBoxes,
} from "@/game/elements";
import { useGame } from "@/game/store";

function position(z: number): { row: number; col: number } {
  const el = element(z)!;
  if (z >= 57 && z <= 71) return { row: 9, col: z - 57 + 3 };
  if (z >= 89 && z <= 103) return { row: 10, col: z - 89 + 3 };
  return { row: el.p, col: el.g ?? 3 };
}

function Tile({ z, known, onClick }: { z: number; known: boolean; onClick: () => void }) {
  const el = element(z)!;
  const color = SERIES[el.ser]?.color ?? "#64748b";
  const { row, col } = position(z);
  return (
    <button
      type="button"
      onClick={onClick}
      data-z={z}
      aria-label={known ? `${NAMES_PT[z]} (${z})` : `Elemento ${z} (desconhecido)`}
      style={{ gridRow: row, gridColumn: col, background: known ? color : undefined }}
      className={`relative flex aspect-square flex-col items-center justify-center rounded-[3px] leading-none sm:rounded-[5px] transition active:scale-90 ${
        known ? "text-slate-950 shadow" : "bg-white/[0.06] text-white/35 ring-1 ring-white/10"
      }`}
    >
      <span className="absolute left-[2px] top-[1px] text-[min(1.5vw,7px)] font-semibold opacity-70">{z}</span>
      <span className="mt-[0.6vw] text-[min(2.7vw,13px)] font-bold sm:mt-0">{known ? el.s : "?"}</span>
    </button>
  );
}

function OrbitalBoxes({ z }: { z: number }) {
  const subs = valenceBoxes(z);
  return (
    <div className="flex flex-wrap gap-2">
      {subs.map((s) => {
        const boxes = Array.from({ length: s.boxes }, (_, i) => {
          // regra de Hund: primeiro um elétron em cada caixa, depois emparelha
          const up = s.electrons > i ? 1 : 0;
          const down = s.electrons - s.boxes > i ? 1 : 0;
          return up + down;
        });
        return (
          <div key={s.shell} className="text-center">
            <div className="flex">
              {boxes.map((n, i) => (
                <span key={i} className="flex h-6 w-5 items-center justify-center border border-white/40 text-[11px] leading-none text-cyan-200 first:rounded-l last:rounded-r">
                  {n === 2 ? "↑↓" : n === 1 ? "↑" : ""}
                </span>
              ))}
            </div>
            <div className="mt-0.5 text-[10px] text-white/60">{s.shell}</div>
          </div>
        );
      })}
    </div>
  );
}

const K = (k: number | null) => (k == null ? "—" : `${(k - 273.15).toFixed(1)} °C`);
const COUNTRY_PT: Record<string, string> = {
  Austria: "Áustria", Denmark: "Dinamarca", England: "Inglaterra", Finland: "Finlândia", France: "França",
  Germany: "Alemanha", "Great Britain": "Grã-Bretanha", Italy: "Itália", Japan: "Japão", Romania: "Romênia",
  Russia: "Rússia", Scotland: "Escócia", Spain: "Espanha", Sweden: "Suécia", Switzerland: "Suíça",
  USSR: "URSS", "United States": "Estados Unidos",
};
const placePt = (dl: string) => dl.split("/").map((x) => COUNTRY_PT[x.trim()] ?? x).join(" / ");
const byPt = (by: string | null) => (by == null ? "—" : /known to the ancients/i.test(by) ? "Conhecido desde a Antiguidade" : by);

function phaseAt25(mp: number | null, bp: number | null) {
  const T = 298.15;
  if (mp == null) {
    if (bp == null) return "desconhecido (meia-vida curta demais)";
    return T < bp ? "🧊 sólido (sublima)" : "💨 gasoso";
  }
  if (T < mp) return "🧊 sólido";
  if (bp != null && T < bp) return "💧 líquido";
  return "💨 gasoso";
}

function IsotopeLine({ z, r, known }: { z: number; r: IsotopeRow; known: boolean }) {
  const [open, setOpen] = useState(false);
  const modes = modesOf(r);
  const be = bindingEnergy(z, r[0]);
  return (
    <li className={`rounded-lg ${known ? "bg-emerald-500/15" : "bg-white/5"}`}>
      <button type="button" onClick={() => setOpen(!open)} className="flex w-full items-center gap-2 px-2 py-1 text-left text-[11px]">
        <span className="w-14 font-mono font-bold">
          {sup(r[0])}
          {element(z)!.s}
        </span>
        <span className={`flex-1 ${isStable(r) ? "text-emerald-300" : "text-amber-200"}`}>{formatHalfLife(halfLife(r))}</span>
        <span className="w-12 text-right text-white/60">{r[3] ? `${r[3]}%` : ""}</span>
        <span className="w-4 text-white/50">{known ? "✅" : open ? "▾" : "▸"}</span>
      </button>
      {open && (
        <div className="space-y-1 px-2 pb-2 text-[11px] text-white/75">
          {modes.length > 0 && (
            <div>
              Decaimento:{" "}
              {modes
                .slice(0, 3)
                .map((m) => `${modeLabel(m.mode)}${m.pct != null ? ` ${m.pct}%` : ""}`)
                .join(" · ")}
            </div>
          )}
          {be != null && r[0] > 1 && <div>Energia de ligação: {(be / r[0]).toFixed(3)} MeV por núcleon</div>}
          <div className="font-semibold text-cyan-200">Como formar no jogo:</div>
          <ul className="list-disc pl-4">
            {routesTo(z, r[0]).map((t) => (
              <li key={t}>{t}</li>
            ))}
            {routesTo(z, r[0]).length === 0 && <li>Use o acelerador (⚡) com dois núcleos cuja soma dê Z = {z}.</li>}
          </ul>
        </div>
      )}
    </li>
  );
}

function Detail({ z, onBack }: { z: number; onBack: () => void }) {
  const known = useGame((s) => s.elements[z]);
  const neutral = useGame((s) => s.neutralAtoms.includes(z));
  const [all, setAll] = useState(false);
  const el = element(z)!;
  const series = SERIES[el.ser];
  const isos = isotopesOf(z);
  const stable = isos.filter(isStable);
  const longest = [...isos].sort((a, b) => halfLife(b) - halfLife(a))[0];
  const best = stable.sort((a, b) => b[3] - a[3])[0] ?? longest;
  const anomaly = configAnomaly(z);
  const origins = originsOf(z);
  const shown = all ? isos : isos.filter((r) => isStable(r) || halfLife(r) > 3600 || known?.includes(r[0]));

  if (!known) {
    return (
      <div className="space-y-3">
        <button type="button" onClick={onBack} className="text-xs text-cyan-300">
          ← Tabela
        </button>
        <div className="flex items-center gap-3">
          <div className="flex h-16 w-16 items-center justify-center rounded-xl bg-white/10 text-3xl font-bold text-white/40">?</div>
          <div>
            <div className="text-lg font-bold">Elemento desconhecido</div>
            <div className="text-xs text-white/60">
              Z = {z} · período {el.p}
              {el.g ? ` · grupo ${el.g}` : ""}
            </div>
          </div>
        </div>
        <p className="text-xs text-white/70">
          Forme qualquer núcleo com {z} próton{z > 1 ? "s" : ""} para revelar este elemento.
        </p>
        <div className="rounded-xl bg-white/5 p-2 text-xs">
          <div className="mb-1 font-bold text-amber-300">💡 Dicas</div>
          <ul className="list-disc space-y-0.5 pl-4 text-white/75">
            {routesTo(z, best[0]).map((t) => (
              <li key={t}>{t.replace(new RegExp(`${el.s}\\b`, "g"), "?")}</li>
            ))}
          </ul>
          <div className="mt-2 text-white/60">
            Na natureza: {origins.map((o) => `${ORIGIN_INFO[o].icon} ${ORIGIN_INFO[o].name}`).join(" · ")}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <button type="button" onClick={onBack} className="text-xs text-cyan-300">
        ← Tabela
      </button>
      <div className="flex items-center gap-3">
        <div className="flex h-16 w-16 flex-col items-center justify-center rounded-xl text-slate-950" style={{ background: series.color }}>
          <span className="text-[10px] font-semibold">{z}</span>
          <span className="text-2xl font-bold leading-none">{el.s}</span>
          <span className="text-[9px]">{el.w?.toFixed(3)}</span>
        </div>
        <div className="flex-1">
          <div className="text-lg font-bold leading-tight">{NAMES_PT[z]}</div>
          <div className="text-xs" style={{ color: series.color }}>
            {series.name}
          </div>
          <div className="text-[11px] text-white/60">
            Período {el.p}
            {el.g ? ` · grupo ${el.g}` : ""} · bloco {el.blk}
            {neutral ? " · ☁️ átomo neutro formado" : " · só íons/núcleos até agora"}
          </div>
        </div>
      </div>

      <div className="rounded-xl bg-white/5 p-2">
        <div className="text-xs font-bold text-cyan-300">Configuração eletrônica</div>
        <div className="mt-1 font-mono text-sm">{shortConfig(z)}</div>
        <div className="font-mono text-[10px] text-white/50">{formatConfig(actualConfig(z))}</div>
        <div className="mt-2">
          <OrbitalBoxes z={z} />
        </div>
        {anomaly && (
          <div className="mt-2 rounded-lg bg-amber-400/10 p-2 text-[11px] text-amber-100">
            <div className="font-bold">⚠️ Anomalia (não segue a regra de Madelung)</div>
            <div className="font-mono text-[10px]">Previsto: {anomaly.predicted}</div>
            <div className="font-mono text-[10px]">Real: {anomaly.actual}</div>
            <div className="mt-1">{anomaly.why}</div>
          </div>
        )}
      </div>

      <div className="grid grid-cols-2 gap-1 text-[11px]">
        {[
          ["Estado a 25 °C", phaseAt25(el.mp, el.bp)],
          ["Massa atômica", el.w ? `${el.w} u` : "—"],
          ["Ponto de fusão", K(el.mp)],
          ["Ponto de ebulição", K(el.bp)],
          ["Densidade", el.d != null ? `${el.d} g/cm³` : "—"],
          ["Eletronegatividade", el.en != null ? `${el.en} (Pauling)` : "—"],
          ["Raio atômico", el.ar != null ? `${el.ar} pm` : "—"],
          ["1ª ionização", el.ie[0] != null ? `${el.ie[0]} eV` : "—"],
          ["Afinidade eletrônica", el.ea != null ? `${el.ea} eV` : "—"],
          ["Radioativo", el.rad ? "sim (nenhum isótopo estável)" : "não"],
          ["Descoberta", el.dy ? `${el.dy}${el.dl ? `, ${placePt(el.dl)}` : ""}` : "Antiguidade"],
          ["Descobridores", byPt(el.by)],
        ].map(([k, v]) => (
          <div key={k} className="rounded-lg bg-white/5 px-2 py-1">
            <div className="text-white/50">{k}</div>
            <div className="font-semibold">{v}</div>
          </div>
        ))}
      </div>

      <div className="rounded-xl bg-white/5 p-2 text-[11px]">
        <div className="mb-1 text-xs font-bold text-cyan-300">Origem no universo</div>
        {origins.map((o) => (
          <div key={o} className="mb-1">
            <b>
              {ORIGIN_INFO[o].icon} {ORIGIN_INFO[o].name}:
            </b>{" "}
            <span className="text-white/70">{ORIGIN_INFO[o].text}</span>
          </div>
        ))}
      </div>

      <div className="rounded-xl bg-white/5 p-2">
        <div className="flex items-center justify-between">
          <div className="text-xs font-bold text-cyan-300">
            Isótopos ({known.length} de {isos.length} formados · {stable.length} estáve{stable.length === 1 ? "l" : "is"})
          </div>
          <button type="button" className="text-[11px] text-cyan-300" onClick={() => setAll(!all)}>
            {all ? "só principais" : "ver todos"}
          </button>
        </div>
        <ul className="mt-1 space-y-1">
          {shown.map((r) => (
            <IsotopeLine key={r[0]} z={z} r={r} known={known.includes(r[0])} />
          ))}
        </ul>
        {!stable.length && (
          <p className="mt-1 text-[11px] text-amber-200/80">
            Nenhum isótopo estável. O mais duradouro: {sup(longest[0])}
            {el.s}, {formatHalfLife(halfLife(longest))}.
          </p>
        )}
      </div>
    </div>
  );
}

export function PeriodicTable() {
  const open = useGame((s) => s.tableOpen);
  const z = useGame((s) => s.tableZ);
  const elements = useGame((s) => s.elements);
  const close = useGame((s) => s.closeTable);
  const openTable = useGame((s) => s.openTable);
  if (!open) return null;
  const count = Object.keys(elements).length;
  return (
    <div className="pointer-events-auto fixed inset-0 z-40 flex flex-col bg-slate-950/95 text-white backdrop-blur">
      <div className="flex items-center justify-between border-b border-white/10 px-3 pb-2 pt-[max(0.5rem,env(safe-area-inset-top))]">
        <div>
          <h2 className="text-base font-bold">⚛️ Tabela Periódica</h2>
          <div className="text-[11px] text-white/60">
            {count} de 118 elementos descobertos
          </div>
        </div>
        <button type="button" onClick={close} className="px-2 text-xl text-white/60" aria-label="Fechar tabela">
          ✕
        </button>
      </div>
      <div className="h-1 w-full bg-white/5">
        <div className="h-full bg-cyan-400 transition-all" style={{ width: `${(count / 118) * 100}%` }} />
      </div>
      <div className="flex-1 overflow-y-auto overscroll-contain p-3 pb-[max(1rem,env(safe-area-inset-bottom))]">
        {z ? (
          <Detail z={z} onBack={() => openTable(null)} />
        ) : (
          <>
            <div className="-mx-2 pb-2">
              <div className="grid grid-cols-[repeat(18,minmax(0,1fr))] gap-[2px] sm:gap-[3px]" style={{ gridTemplateRows: "repeat(10, auto)" }}>
                {ELEMENTS.map((e) => (
                  <Tile key={e.z} z={e.z} known={!!elements[e.z]} onClick={() => openTable(e.z)} />
                ))}
                <div style={{ gridRow: 8, gridColumn: "1 / 19" }} className="h-2" />
              </div>
            </div>
            <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-[10px] text-white/70">
              {Object.values(SERIES).map((s) => (
                <span key={s.name} className="flex items-center gap-1">
                  <span className="h-2.5 w-2.5 rounded-sm" style={{ background: s.color }} />
                  {s.name}
                </span>
              ))}
            </div>
            <p className="mt-3 text-[11px] text-white/60">
              Toque num elemento para ver propriedades, configuração eletrônica, isótopos e como formá-lo. Elementos
              com <b>?</b> ainda não foram descobertos, mas mostram dicas.
            </p>
          </>
        )}
      </div>
    </div>
  );
}
