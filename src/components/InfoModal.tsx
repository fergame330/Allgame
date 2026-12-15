"use client";

import { antiId, CATEGORY_NAME, def, FIELD_INFO, fmtCharge, fmtMass, PARTICLES } from "@/game/particles";
import { formatTemp } from "@/game/sim";
import { sim } from "@/game/sim";
import { useGame } from "@/game/store";
import { Btn } from "./Hud";

function Row({ k, v }: { k: string; v: React.ReactNode }) {
  return (
    <div className="flex justify-between gap-3 border-b border-white/5 py-1 text-xs">
      <span className="text-white/55">{k}</span>
      <span className="text-right font-medium">{v}</span>
    </div>
  );
}

export function InfoModal() {
  const kind = useGame((s) => s.infoKind);
  const setInfoKind = useGame((s) => s.setInfoKind);
  const setPairKind = useGame((s) => s.setPairKind);
  const setTool = useGame((s) => s.setTool);
  const setFieldView = useGame((s) => s.setFieldView);
  const setPanel = useGame((s) => s.setPanel);
  if (!kind || !PARTICLES[kind]) return null;
  const d = def(kind);
  const anti = antiId(kind);
  const hasAnti = anti !== kind && PARTICLES[anti];
  const close = () => setInfoKind(null);

  return (
    <div className="pointer-events-auto fixed inset-0 z-40 flex items-end justify-center bg-black/50 p-2 sm:items-center" onClick={close}>
      <div
        className="max-h-[85dvh] w-full max-w-md overflow-y-auto rounded-2xl bg-slate-900 p-4 text-white shadow-2xl ring-1 ring-white/10"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-3">
          <div
            className="flex h-14 w-14 items-center justify-center rounded-full text-xl font-bold text-slate-950"
            style={{ background: d.color }}
          >
            {d.symbol}
          </div>
          <div className="flex-1">
            <h2 className="text-lg font-bold leading-tight">{d.name}</h2>
            <p className="text-xs text-cyan-300">{CATEGORY_NAME[d.category]}</p>
          </div>
          <button type="button" onClick={close} className="px-2 text-xl text-white/60" aria-label="Fechar">
            ✕
          </button>
        </div>

        <p className="mt-3 text-sm text-white/85">{d.description}</p>
        <p className="mt-1 text-sm text-amber-200/90">⚙️ Função: {d.role}</p>

        <div className="mt-3">
          <Row k="Massa" v={fmtMass(d.mass)} />
          <Row k="Carga elétrica" v={fmtCharge(d.charge)} />
          <Row k="Spin" v={d.spin} />
          <Row k="Carga de cor" v={d.colored ? (kind === "g" ? "cor + anticor" : "sim (r, g ou b)") : "neutra"} />
          {d.generation && <Row k="Geração" v={`${d.generation}ª`} />}
          {d.quarks && <Row k="Constituintes" v={d.quarks.map((q) => def(q).symbol).join(" ")} />}
          {d.nucleons && <Row k="Núcleons" v={d.nucleons.map((q) => def(q).symbol).join(" + ")} />}
          {d.nucleus && <Row k="Composição" v={`${def(d.nucleus).symbol} + nuvem de ${def(d.lepton!).symbol}`} />}
          {d.binding !== undefined && <Row k="Desfaz-se acima de" v={formatTemp(d.binding)} />}
          <Row k="Vida real" v={d.realLife ?? "estável"} />
          {d.life !== undefined && (
            <Row k="Vida no jogo" v={d.life > 86400 * 365 ? `${(d.life / (86400 * 365.25)).toFixed(2)} anos` : `${d.life} s`} />
          )}
          {d.decay && <Row k="Decai em" v={d.decay.map((k) => def(k).symbol).join(" + ")} />}
          {hasAnti && <Row k="Antipartícula" v={`${def(anti).name} (${def(anti).symbol})`} />}
        </div>

        <h3 className="mt-3 text-xs font-bold uppercase text-cyan-300">Campos com que interage</h3>
        <div className="mt-1 flex flex-wrap gap-1">
          {d.fields.map((f) => (
            <button
              key={f}
              type="button"
              className="rounded-full px-2.5 py-1 text-xs font-semibold text-slate-950"
              style={{ background: FIELD_INFO[f].color }}
              onClick={() => {
                if (f !== "weak") setFieldView(f);
                setPanel("fields");
                close();
              }}
            >
              {FIELD_INFO[f].name}
            </button>
          ))}
        </div>

        {d.fundamental && (
          <div className="mt-4 grid grid-cols-2 gap-1.5">
            <Btn
              onClick={() => {
                sim.spawn(kind);
                close();
              }}
            >
              ➕ Criar
            </Btn>
            <Btn
              onClick={() => {
                sim.spawnPair(kind);
                close();
              }}
            >
              ⚛️ Criar par{hasAnti ? ` + ${def(anti).symbol}` : ""}
            </Btn>
            <Btn
              className="col-span-2"
              onClick={() => {
                setPairKind(kind);
                setTool("pair");
                close();
              }}
            >
              🎯 Excitar o campo tocando no espaço (cria pares de {d.symbol})
            </Btn>
          </div>
        )}
      </div>
    </div>
  );
}
