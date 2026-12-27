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
- **1–4** — habilidades da classe (flipbooks VFX por classe)
- **R** — rajada (todas as habilidades prontas em sequência)
- **I** — inventário (paperdoll de 8 slots + mochila 6×5 com filtros)
- **Q** — poção de vitalidade
- **E** — girar a câmera isométrica (o botão na HUD gira nos dois sentidos)
- **Scroll do rato** — zoom
- **Auto-Hunt** — caça automática (ligado por omissão)

## Conteúdo

- 6 classes: Guerreiro, Arqueiro, Mago, Assassino, Invocador, Paladino
  (4 habilidades cada, troca de classe no painel Herói), com sprites 2.5D
  direcionais (idle/walk/attack), retratos e folhas de efeitos próprias
- 3 zonas: Bosque Crepuscular (Nv.1+), Ruínas de Cinza (Nv.6+),
  Fenda Vulcânica (Nv.12+), cada uma com monstros modelados e um chefe;
  terreno Three.js de 100×100 com relevo, clareira central, piso contínuo,
  bordas de ilha e névoa (Bosque com props billboard: árvores retorcidas,
  raízes, troncos e rochas nas margens)
- Espírito do Invocador em flipbook, movimento suavizado com bob no idle
  e recuo curto no hit, marcadores de seleção no chão (sem cubos proxy)
- Equipamentos com raridades Comum → Mítico, mochila 6×5, paperdoll de
  8 slots (head/chest/hands/legs/feet/weaponMain/weaponOff/relic no
  inventário), equipar e forjar (+N), validação de compatibilidade com a
  classe ativa sem apagar itens ao trocar de classe
- Profissões: Mineração, Herborismo e Ferraria (coleta ao passar perto dos nós)
- Atributos (STR/AGI/INT/VIT), progresso offline (máx. 4h) e save em localStorage
- HUD: barras HP/MP/EXP, alvo selecionado, minimapa, log de combate,
  habilidades com cooldown, painéis Herói/Mochila/Forja/Mapas

## Assets

Pastas: `public/assets/models/`, `public/assets/sprites/`,
`public/assets/effects/`, `public/assets/props/`, `public/assets/icons/`,
`public/assets/textures/`, `public/assets/design/`, `public/assets/refs/`.

- `public/assets/textures/`: `ground_forest.jpg`, `ground_ruins.jpg`,
  `ground_abyss.jpg` (`1024×1024`, seamless, carregadas automaticamente por
  `IsoWorldRenderer.ts` com `RepeatWrapping` e fallback para cor sólida)
- `public/assets/design/`: `env_forest_iso.jpg`, `env_ruins_iso.jpg`,
  `env_abyss_iso.jpg` (conceitos isométricos das 3 zonas, mostrados nos
  Mapas) e `classes_design_sheet.jpg` (folha das 6 classes, no Herói)
- `public/assets/sprites/<classe>.png`: folhas transparentes 3×3
  (frente/costas/lateral × idle/walk/attack) das 6 classes
- `public/assets/effects/<classe>.png`: flipbooks 6 frames × 4 linhas
  (uma por habilidade), tocados pelo `VfxFlipbookPlayer` em modo aditivo
- `public/assets/icons/class_<classe>.png`: retratos 128×128
- `public/assets/props/forest_*.png`: props billboard do Bosque
- `public/assets/refs/`: folhas de referência originais (ver o README lá)

> **Nota:** os PNGs de `sprites/`, `effects/`, `icons/`, `props/` e as
> imagens de `refs/` ainda não estão neste repositório — a lista completa,
> com caminhos, tamanhos e sha256, está em
> `public/assets/ASSETS-PENDENTES.md`. Sem eles o jogo corre na mesma:
> herói em rig 3D, VFX genérico, sem props e sem retratos.

## Modelos 3D (.glb)

Coloca os modelos em `public/assets/models/` com estes nomes:

- `warrior.glb`, `archer.glb`, `mage.glb`, `assassin.glb`,
  `summoner.glb`, `paladin.glb`
- `monster_wolf.glb`, `monster_golem.glb`, `boss_abyssal.glb`

O `src/engine/AssetLoader.ts` já tem o pipeline GLTFLoader: se o `.glb`
da classe existir, ele é usado no herói; caso contrário, usa-se o sprite
2.5D (ou o rig 3D articulado, se o sprite também faltar).

## Estrutura

```
src/
  core/     types.ts, catalog.ts (classes/zonas/monstros/itens), gameState.ts
  engine/   IsoWorldRenderer.ts (Three.js isométrico), AssetLoader.ts (GLTF),
            VfxFlipbookPlayer.ts (flipbooks aditivos)
  ui/       HUD.tsx, InventoryModal.tsx (tecla I)
  App.tsx   loop de gameplay (combate, Auto-Hunt, coleta, offline)
  index.css tema da HUD/inventário
server/     index.js (esqueleto HTTP /health)
public/     assets/models|sprites|effects|props|icons|textures|design|refs
```

## Notas

- O save fica em `localStorage` na chave `idle_rpg_novo_save_v1`
  (apagar essa chave recomeça o jogo). Nenhum save vai para o repositório.
- Sem sprites/modelos, personagens e monstros são rigs 3D articulados
  feitos por código — é o fallback previsto, não um erro.
