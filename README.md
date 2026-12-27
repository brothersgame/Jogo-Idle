# Idle RPG Novo

Jogo idle/ARPG isométrico 3D em React + TypeScript + Three.js (WebGL),
com arte e nomes originais. Combate híbrido manual + Auto-Hunt.

## Como correr

Pré-requisito: Node.js 18+.

```bash
npm install
npm run dev
```

Abre o endereço que o Vite mostrar (normalmente http://localhost:5173).

Build de produção:

```bash
npm run build
npm run preview
npm test          # testes Vitest (core do jogo)
npm run typecheck # tsc --noEmit
```

Servidor base (opcional, esqueleto para multiplayer futuro):

```bash
npm run server
# http://localhost:3001/health
```

## Controlos

- **WASD / setas** — mover (8 direções)
- **Clique no chão** — mover para o ponto; clique num monstro para o selecionar
- **1–4** — habilidades da classe
- **Q** — poção de vitalidade
- **E** — girar a câmera isométrica (o botão na HUD gira nos dois sentidos)
- **Scroll do rato** — zoom
- **Auto-Hunt** — caça automática (ligado por omissão)

## Conteúdo

- 6 classes: Guerreiro, Arqueiro, Mago, Assassino, Invocador, Paladino
  (4 habilidades cada, troca de classe no painel Herói)
- 3 zonas: Bosque Crepuscular (Nv.1+), Ruínas de Cinza (Nv.6+),
  Fenda Vulcânica (Nv.12+), cada uma com monstros e um chefe
- Equipamentos com raridades Comum → Mítico, mochila, equipar e forjar (+N)
- Profissões: Mineração, Herborismo e Ferraria (coleta ao passar perto dos nós)
- Atributos (STR/AGI/INT/VIT), progresso offline (máx. 4h) e save em localStorage
- HUD: barras HP/MP/EXP, alvo selecionado, minimapa, log de combate,
  habilidades com cooldown, painéis Herói/Mochila/Forja/Mapas

## Modelos 3D (.glb)

Coloca os modelos em `public/assets/models/` com estes nomes:

- `warrior.glb`, `archer.glb`, `mage.glb`, `assassin.glb`,
  `summoner.glb`, `paladin.glb`
- `monster_wolf.glb`, `monster_golem.glb`, `boss_abyssal.glb`

O `src/engine/AssetLoader.ts` já tem o pipeline GLTFLoader: se o `.glb`
da classe existir, ele é usado no herói; caso contrário, o motor usa o
rig 3D articulado de fallback (sem quebrar). Os nomes de monstros estão
reservados para a mesma troca quando os modelos existirem.

Pastas de assets: `public/assets/models/`, `public/assets/textures/`,
`public/assets/icons/`, `public/assets/design/`.

### Texturas de terreno e artes de referência

- `public/assets/textures/`: `ground_forest.jpg`, `ground_ruins.jpg`,
  `ground_abyss.jpg` (`1024×1024`, seamless, carregadas automaticamente por
  `IsoWorldRenderer.ts` com `RepeatWrapping` e fallback para cor sólida)
- `public/assets/design/`: `env_forest_iso.jpg`, `env_ruins_iso.jpg`,
  `env_abyss_iso.jpg` (conceitos isométricos das 3 zonas) e
  `classes_design_sheet.jpg` (referência visual das 6 classes para os `.glb`)

## Estrutura

```
src/
  core/     types.ts, catalog.ts (classes/zonas/monstros/itens), gameState.ts
  engine/   IsoWorldRenderer.ts (Three.js isométrico), AssetLoader.ts (GLTF)
  ui/       HUD.tsx
  App.tsx   loop de gameplay (combate, Auto-Hunt, coleta, offline)
server/     index.js (esqueleto HTTP /health)
public/     assets/models|textures|icons
```

## Notas

- O save fica em `localStorage` na chave `idle_rpg_novo_save_v1`
  (apagar essa chave recomeça o jogo).
- Sem modelos .glb, personagens e monstros são rigs 3D articulados
  feitos por código — é o fallback previsto, não um erro.
