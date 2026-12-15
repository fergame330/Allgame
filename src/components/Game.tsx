"use client";

import dynamic from "next/dynamic";
import { useEffect, useState } from "react";
import { useGame } from "@/game/store";
import { PanelSheet } from "./Panels";
import { InfoModal } from "./InfoModal";
import { PeriodicTable } from "./PeriodicTable";
import { SelectionCard, TabBar, Toasts, ToolBar, TopBar } from "./Hud";

const Scene = dynamic(() => import("./Scene"), { ssr: false });

function Intro({ onClose }: { onClose: () => void }) {
  return (
    <div className="pointer-events-auto fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
      <div className="max-w-sm rounded-2xl bg-slate-900 p-5 text-white shadow-2xl ring-1 ring-white/10">
        <h1 className="text-xl font-bold">⚛️ Do Quark ao Cosmos</h1>
        <p className="text-xs text-cyan-300">v1.0-alpha · Laboratório de partículas</p>
        <ul className="mt-3 space-y-1.5 text-sm text-white/85">
          <li>✋ <b>Arraste</b> partículas com o dedo. Arraste o fundo para girar a câmera, pinça para zoom.</li>
          <li>⏸ <b>Pause o tempo</b>, junte os quarks e despause para eles se ligarem.</li>
          <li>🧪 <b>Próton</b> = u + u + d com um <b>glúon</b> por perto.</li>
          <li>☑️ Use <b>Selecionar</b> + <b>🧲 Aproximar</b> para montar rápido.</li>
          <li>🌀 Explore os <b>campos</b>, a temperatura e o Higgs.</li>
        </ul>
        <button
          type="button"
          onClick={onClose}
          className="mt-4 w-full rounded-xl bg-cyan-400 py-2.5 font-bold text-slate-950 active:scale-95"
        >
          Entrar no laboratório
        </button>
      </div>
    </div>
  );
}

export default function Game() {
  const hydrate = useGame((s) => s.hydrate);
  const save = useGame((s) => s.save);
  const [intro, setIntro] = useState(false);

  useEffect(() => {
    hydrate();
    if (!localStorage.getItem("allgame-intro-seen")) {
      const t = setTimeout(() => setIntro(true), 0);
      return () => clearTimeout(t);
    }
  }, [hydrate]);

  useEffect(() => {
    const t = setInterval(save, 5000);
    const onHide = () => {
      if (document.visibilityState === "hidden") save();
    };
    document.addEventListener("visibilitychange", onHide);
    window.addEventListener("pagehide", save);
    return () => {
      clearInterval(t);
      document.removeEventListener("visibilitychange", onHide);
      window.removeEventListener("pagehide", save);
    };
  }, [save]);

  return (
    <main className="fixed inset-0 overflow-hidden bg-[#04050b] text-white">
      <div className="absolute inset-0 isolate">
        <Scene />
      </div>

      <div className="pointer-events-none absolute inset-x-0 top-0 z-20 flex flex-col items-center gap-2 p-2 pt-[max(0.5rem,env(safe-area-inset-top))]">
        <TopBar />
        <Toasts />
      </div>

      <div className="pointer-events-none absolute left-2 top-[calc(max(0.5rem,env(safe-area-inset-top))+4.25rem)] z-10">
        <ToolBar />
      </div>

      <div className="pointer-events-none absolute inset-x-0 bottom-0 z-20 mx-auto flex max-w-xl flex-col gap-2 p-2 pb-[max(0.5rem,env(safe-area-inset-bottom))]">
        <SelectionCard />
        <PanelSheet />
        <TabBar />
      </div>

      <InfoModal />
      <PeriodicTable />
      {intro && (
        <Intro
          onClose={() => {
            localStorage.setItem("allgame-intro-seen", "1");
            setIntro(false);
          }}
        />
      )}
    </main>
  );
}
