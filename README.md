# Do Quark ao Cosmos · v1.0-alpha

Jogo de laboratório em que você parte das partículas mais fundamentais e vai construindo estruturas cada vez maiores.
Nesta alpha: **partículas do Modelo Padrão → hádrons → hidrogênio e seus isótopos** (prótons/íon H⁺, nêutrons, deutério, trítio, átomos com o elétron como nuvem de probabilidade, e as versões de antimatéria).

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
- **Hidrogênio e isótopos**: próton sozinho = íon H⁺; p + n → dêuteron (²H⁺); dêuteron + n → tríton (³H⁺, meia-vida 12,32 anos → hélio-3). Núcleo + elétron → átomo (¹H, ²H, ³H) com o elétron desenhado como nuvem de probabilidade do orbital 1s. Anti-hidrogênio também.
- **Todos os 118 elementos e 3 084 isótopos** (massas, meias-vidas, modos de decaimento e abundâncias reais da NUBASE/mendeleev):
  - fusão de núcleos (barreira de Coulomb com tunelamento), captura de nêutron, próton e alfa; D+D → ⁴He, triplo-alfa → ¹²C;
  - decaimentos β⁻, β⁺, captura eletrônica, α, emissão de p/n, fissão espontânea e decaimento de cluster;
  - ferramentas nucleares: +1 nêutron, rajada de nêutrons (processo r) e acelerador de íons pesados para os superpesados (ex.: ²⁴⁹Cf + ⁴⁸Ca → oganessônio, Z = 118);
  - captura de elétrons até formar átomos neutros, com nuvens por camada (K, L, M…).
- **Tabela periódica** (botão ⚛️): começa cheia de **?** e revela cada elemento ao ser formado, com configuração eletrônica (diagrama de orbitais e anomalias como Cr, Cu, Pd, Au, Lr), propriedades, origem cósmica, isótopos com meia-vida e receitas de formação. Elementos ainda desconhecidos mostram dicas.
- **Temperatura em escala logarítmica** (1 eV a 400 MeV) com atalhos por era: plasma (> 155 MeV), hádrons, núcleos (< 2,2 MeV), átomos (< 13,6 eV). Acima de cada limiar as estruturas se desfazem.
- **Aniquilação** matéria + antimatéria, **decaimentos** (nêutron livre vive ~15 min de jogo).
- **Tempo**: pausar, velocidade (0,1x–10x), avançar (+1 s até +10 anos), retroceder para estados salvos, definir data/hora (o relógio começa em 1/1/1 00:00:00), agendar reações e pontos salvos.
- **Inventário** para guardar partículas, **descobertas** e **missões**. Progresso salvo no aparelho (localStorage).

## Estrutura

- `src/game/particles.ts`: catálogo de partículas, hádrons e campos (núcleos e átomos gerados sob demanda)
- `src/game/elements.ts` + `src/game/data/elements.json`: dados de elementos/isótopos, configurações e receitas
- `scripts/build_nuclear_data.py`: gera o JSON a partir do pacote `mendeleev` (Python)
- `src/game/sim.ts`: motor da simulação (forças, reações, tempo, snapshots)
- `src/game/store.ts`: estado da interface (zustand)
- `src/components/Scene.tsx`: cena 3D
- `src/components/Hud.tsx`, `Panels.tsx`, `InfoModal.tsx`, `PeriodicTable.tsx`: interface
