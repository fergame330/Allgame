# Do Quark ao Cosmos · v1.0-alpha

Jogo de laboratório em que você parte das partículas mais fundamentais e vai construindo estruturas cada vez maiores.
Nesta alpha: **partículas do Modelo Padrão → hádrons** (prótons, nêutrons, antiprótons, antinêutrons, mésons…).

Feito com Next.js, React, TypeScript, Tailwind, React Three Fiber (3D simples). Pensado primeiro para celular.

## Rodando

```bash
npm install
npm run dev      # http://localhost:3000
npm run build && npm start
npm run lint
```

## O que já tem

- **17 partículas fundamentais + antipartículas**: 6 quarks, 6 léptons, glúon, fóton, W±, Z, Higgs, com massa, carga, spin, carga de cor, vida real e decaimentos.
- **Formação de hádrons**: 3 quarks (ou 3 antiquarks) + glúon por perto → bárion (p, n, Δ, Λ, Σ, Ξ, Ω…). Quark + antiquark + glúon → méson (π, K, J/ψ, Υ…).
- **Campos**: forte (tubos de fluxo de cor), eletromagnético, fraco (decaimentos) e Higgs, com visualização da distorção numa grade 3D e controles de acoplamento.
- **Temperatura**: acima de 155 MeV os hádrons derretem em plasma de quarks e glúons.
- **Aniquilação** matéria + antimatéria, **decaimentos** (nêutron livre vive ~15 min de jogo).
- **Tempo**: pausar, velocidade (0,1x–10x), avançar (+1 s até +1 dia), retroceder para estados salvos, definir data/hora (o relógio começa em 1/1/1 00:00:00), agendar reações e pontos salvos.
- **Inventário** para guardar partículas, **descobertas** e **missões**. Progresso salvo no aparelho (localStorage).

## Estrutura

- `src/game/particles.ts`: catálogo de partículas, hádrons e campos
- `src/game/sim.ts`: motor da simulação (forças, reações, tempo, snapshots)
- `src/game/store.ts`: estado da interface (zustand)
- `src/components/Scene.tsx`: cena 3D
- `src/components/Hud.tsx`, `Panels.tsx`, `InfoModal.tsx`: interface
