import type { ClassDef, ClassId, EquipSlot, ItemKind, ItemTemplate, MonsterTemplate, Rarity, ZoneDef } from './types';

/** Filtro da mochila de um item: VFX explícito, armas (principal+secundária), resto armadura/acessório. */
export function itemKind(item: ItemTemplate): ItemKind {
  if (item.kind) return item.kind;
  return item.slot === 'weapon' || item.slot === 'offhand' ? 'weapon' : 'armor';
}
/** Item pode ser equipado pela classe ativa? (sem classes = todas) */
export function itemFitsClass(item: ItemTemplate, classId: ClassId): boolean {
  return !item.classes || item.classes.includes(classId);
}
/** Rótulos dos slots do paperdoll (mapeamento dos slots do save). */
export const SLOT_LABELS: Record<EquipSlot, string> = {
  helmet: 'Cabeça', armor: 'Peito', gloves: 'Mãos', legs: 'Pernas', boots: 'Pés',
  weapon: 'Arma principal', offhand: 'Arma secundária', amulet: 'Relíquia', ring: 'Anel',
};

export const RARITY_COLORS: Record<Rarity, string> = {
  common: '#9ca3af', uncommon: '#22c55e', rare: '#3b82f6',
  epic: '#a855f7', legendary: '#f59e0b', mythic: '#ef4444',
};
export const RARITY_MULT: Record<Rarity, number> = {
  common: 1.0, uncommon: 1.25, rare: 1.6, epic: 2.1, legendary: 2.8, mythic: 3.6,
};
export const RARITY_LABELS: Record<Rarity, string> = {
  common: 'Comum', uncommon: 'Incomum', rare: 'Raro',
  epic: 'Épico', legendary: 'Lendário', mythic: 'Mítico',
};

const skill = (
  id: string, key: string, name: string, description: string, cooldown: number,
  manaCost: number, damageMult: number, range: number, color: string,
  extra: Partial<{ aoeRadius: number; healPct: number; summon: boolean; fxRow: number; fxMode: 'projectile' | 'impact' | 'aoe' | 'self' }> = {},
) => ({ id, key, name, description, cooldown, manaCost, damageMult, range, color, ...extra });

export const CLASSES: Record<ClassId, ClassDef> = {
  warrior: {
    id: 'warrior', name: 'Guerreiro', role: 'Vanguarda & Golpes Pesados',
    primaryColor: '#b91c1c', accentColor: '#fbbf24', attackRange: 2.4,
    baseStats: { maxHp: 320, maxMp: 90, atk: 28, def: 18, spd: 5.2, critChance: 0.12, critDamage: 1.65 },
    skills: [
      skill('w1', '1', 'Corte Sísmico', 'Golpe frontal devastador.', 3.5, 12, 1.85, 2.8, '#f59e0b', { fxRow: 3, fxMode: 'impact' }),
      skill('w2', '2', 'Redemoinho de Aço', 'Dano em área ao redor.', 6, 22, 1.6, 3.4, '#ef4444', { aoeRadius: 3.6, fxRow: 2, fxMode: 'aoe' }),
      skill('w3', '3', 'Grito de Guerra', 'Recupera vigor em combate.', 10, 20, 0.5, 2.5, '#fbbf24', { healPct: 0.25, fxRow: 0, fxMode: 'self' }),
      skill('w4', '4', 'Execução Imperial', 'Impacto massivo no alvo.', 14, 35, 3.1, 3.2, '#dc2626', { fxRow: 1, fxMode: 'impact' }),
    ],
  },
  archer: {
    id: 'archer', name: 'Arqueiro', role: 'Atirador de Precisão & Mobilidade',
    primaryColor: '#15803d', accentColor: '#a3e635', attackRange: 8.5,
    baseStats: { maxHp: 230, maxMp: 120, atk: 32, def: 10, spd: 6.2, critChance: 0.22, critDamage: 1.9 },
    skills: [
      skill('a1', '1', 'Disparo Perfurante', 'Flecha de alta velocidade.', 3, 14, 1.9, 9, '#84cc16', { fxRow: 2, fxMode: 'projectile' }),
      skill('a2', '2', 'Chuva de Flechas', 'Bombardeio em área.', 6.5, 25, 1.65, 9, '#22c55e', { aoeRadius: 4, fxRow: 1, fxMode: 'aoe' }),
      skill('a3', '3', 'Passo do Vento', 'Foco e recuperação rápida.', 9, 18, 1.1, 8.5, '#bef264', { healPct: 0.18, fxRow: 3, fxMode: 'self' }),
      skill('a4', '4', 'Flecha Solar', 'Disparo crítico concentrado.', 13, 36, 3.2, 10, '#facc15', { fxRow: 0, fxMode: 'projectile' }),
    ],
  },
  mage: {
    id: 'mage', name: 'Mago', role: 'Destruição Elemental & Área',
    primaryColor: '#1d4ed8', accentColor: '#38bdf8', attackRange: 8,
    baseStats: { maxHp: 200, maxMp: 180, atk: 38, def: 8, spd: 5.4, critChance: 0.18, critDamage: 1.85 },
    skills: [
      skill('m1', '1', 'Esfera Ígnea', 'Projétil arcano explosivo.', 3.2, 18, 2, 8.5, '#f97316', { fxRow: 0, fxMode: 'projectile' }),
      skill('m2', '2', 'Nova Glacial', 'Congela e fere inimigos próximos.', 6, 28, 1.75, 6.5, '#38bdf8', { aoeRadius: 4.2, fxRow: 1, fxMode: 'aoe' }),
      skill('m3', '3', 'Barreira Etérea', 'Converte mana em vitalidade.', 10, 26, 0.6, 7, '#60a5fa', { healPct: 0.24, fxRow: 3, fxMode: 'self' }),
      skill('m4', '4', 'Tempestade Astral', 'Descarga arcana máxima.', 14, 48, 3.5, 9, '#818cf8', { aoeRadius: 3.8, fxRow: 2, fxMode: 'aoe' }),
    ],
  },
  assassin: {
    id: 'assassin', name: 'Assassino', role: 'Explosão Crítica & Furtividade',
    primaryColor: '#374151', accentColor: '#c084fc', attackRange: 2.2,
    baseStats: { maxHp: 225, maxMp: 130, atk: 35, def: 11, spd: 6.6, critChance: 0.28, critDamage: 2.1 },
    skills: [
      skill('s1', '1', 'Corte Sombrio', 'Ataque duplo letal.', 2.8, 14, 1.95, 2.6, '#a855f7', { fxRow: 0, fxMode: 'impact' }),
      skill('s2', '2', 'Lâminas Venenosas', 'Golpe circular tóxico.', 5.5, 22, 1.65, 3, '#10b981', { aoeRadius: 3.2, fxRow: 3, fxMode: 'aoe' }),
      skill('s3', '3', 'Passo das Sombras', 'Drena essência vital.', 9, 20, 1.4, 3, '#c084fc', { healPct: 0.22, fxRow: 1, fxMode: 'self' }),
      skill('s4', '4', 'Sentença Abissal', 'Golpe crítico devastador.', 12.5, 34, 3.4, 2.8, '#7e22ce', { fxRow: 2, fxMode: 'impact' }),
    ],
  },
  summoner: {
    id: 'summoner', name: 'Invocador', role: 'Pactos Sombrios & Espíritos',
    primaryColor: '#581c87', accentColor: '#e879f9', attackRange: 7.5,
    baseStats: { maxHp: 220, maxMp: 170, atk: 33, def: 10, spd: 5.5, critChance: 0.16, critDamage: 1.8 },
    skills: [
      skill('u1', '1', 'Lança de Almas', 'Disparo espiritual concentrado.', 3, 16, 1.85, 8, '#d946ef', { fxRow: 2, fxMode: 'projectile' }),
      skill('u2', '2', 'Chamado do Abismo', 'Invoca guardião espectral.', 8, 30, 1.7, 7.5, '#a855f7', { summon: true, fxRow: 0, fxMode: 'self' }),
      skill('u3', '3', 'Sifão Vital', 'Absorve energia do alvo.', 8.5, 22, 1.35, 7.5, '#4ade80', { healPct: 0.26, fxRow: 1, fxMode: 'self' }),
      skill('u4', '4', 'Ruptura Necrótica', 'Explosão de energia sombria.', 14, 44, 3.3, 8.5, '#9333ea', { aoeRadius: 4, fxRow: 3, fxMode: 'aoe' }),
    ],
  },
  paladin: {
    id: 'paladin', name: 'Paladino', role: 'Guardião Sagrado & Sustentação',
    primaryColor: '#b45309', accentColor: '#fde047', attackRange: 2.5,
    baseStats: { maxHp: 310, maxMp: 130, atk: 27, def: 20, spd: 5.3, critChance: 0.14, critDamage: 1.7 },
    skills: [
      skill('p1', '1', 'Golpe Radiante', 'Impacto imbuído de luz.', 3.4, 15, 1.8, 2.8, '#fde047', { fxRow: 0, fxMode: 'impact' }),
      skill('p2', '2', 'Consagração', 'Solo sagrado que fere inimigos.', 6.5, 24, 1.55, 3.5, '#facc15', { aoeRadius: 3.8, fxRow: 3, fxMode: 'aoe' }),
      skill('p3', '3', 'Luz Restauradora', 'Cura profunda imediata.', 8.5, 25, 0.4, 3, '#fef08a', { healPct: 0.34, fxRow: 2, fxMode: 'self' }),
      skill('p4', '4', 'Julgamento Divino', 'Martelo celestial no alvo.', 13.5, 38, 3, 4.5, '#f59e0b', { fxRow: 1, fxMode: 'impact' }),
    ],
  },
};

export const ZONES: ZoneDef[] = [
  { id: 'forest', name: 'Bosque Crepuscular', minLevel: 1, groundColor: '#24351f', fogColor: '#3d2766', ambientColor: '#7a6ba8', lightColor: '#ffd9a0' },
  { id: 'ruins', name: 'Ruínas de Cinza', minLevel: 6, groundColor: '#2c2620', fogColor: '#14110f', ambientColor: '#57534e', lightColor: '#fed7aa' },
  { id: 'abyss', name: 'Fenda Vulcânica', minLevel: 12, groundColor: '#261414', fogColor: '#120808', ambientColor: '#7f1d1d', lightColor: '#fca5a5' },
];

export const MONSTERS: MonsterTemplate[] = [
  { id: 'wolf', name: 'Lobo Sombrio', zoneId: 'forest', level: 1, maxHp: 110, atk: 12, def: 4, exp: 28, gold: 14, color: '#4b5563', scale: 0.95, aggroRange: 6, attackRange: 1.9 },
  { id: 'boar', name: 'Javali de Espinhos', zoneId: 'forest', level: 3, maxHp: 185, atk: 18, def: 7, exp: 46, gold: 24, color: '#5c4033', scale: 1.1, aggroRange: 6, attackRange: 2 },
  { id: 'ent_boss', name: 'Guardião Musgoso (Chefe)', zoneId: 'forest', level: 5, isBoss: true, maxHp: 560, atk: 32, def: 13, exp: 180, gold: 95, color: '#14532d', scale: 1.75, aggroRange: 8, attackRange: 2.6 },
  { id: 'skeleton', name: 'Sentinela Ossudo', zoneId: 'ruins', level: 6, maxHp: 290, atk: 28, def: 11, exp: 78, gold: 42, color: '#d6d3d1', scale: 1.05, aggroRange: 7, attackRange: 2.1 },
  { id: 'scorpion', name: 'Escorpião de Obsidiana', zoneId: 'ruins', level: 9, maxHp: 420, atk: 38, def: 16, exp: 115, gold: 64, color: '#78350f', scale: 1.25, aggroRange: 7, attackRange: 2.2 },
  { id: 'warden_boss', name: 'Arconte Caído (Chefe)', zoneId: 'ruins', level: 11, isBoss: true, maxHp: 1150, atk: 56, def: 22, exp: 390, gold: 210, color: '#7c2d12', scale: 1.85, aggroRange: 9, attackRange: 2.8 },
  { id: 'imp', name: 'Diabrete Ígneo', zoneId: 'abyss', level: 12, maxHp: 540, atk: 48, def: 18, exp: 155, gold: 88, color: '#b91c1c', scale: 1.05, aggroRange: 8, attackRange: 2.2 },
  { id: 'golem', name: 'Colosso de Magma', zoneId: 'abyss', level: 15, maxHp: 820, atk: 64, def: 26, exp: 230, gold: 130, color: '#450a0a', scale: 1.4, aggroRange: 8, attackRange: 2.4 },
  { id: 'ignis_boss', name: 'Soberano Abissal (Chefe)', zoneId: 'abyss', level: 18, isBoss: true, maxHp: 2200, atk: 92, def: 34, exp: 760, gold: 420, color: '#dc2626', scale: 2, aggroRange: 10, attackRange: 3.1 },
];

export const ITEM_POOL: ItemTemplate[] = [
  { id: 'blade_iron', name: 'Lâmina Forjada', slot: 'weapon', rarity: 'common', levelReq: 1, atk: 9, classes: ['warrior', 'paladin', 'assassin'] },
  { id: 'shield_oak', name: 'Broquel Reforçado', slot: 'offhand', rarity: 'common', levelReq: 1, def: 6, hp: 25, classes: ['warrior', 'paladin'] },
  { id: 'helm_leather', name: 'Elmo de Batedor', slot: 'helmet', rarity: 'uncommon', levelReq: 2, def: 7, hp: 35 },
  { id: 'armor_chain', name: 'Cota de Malha Sombria', slot: 'armor', rarity: 'rare', levelReq: 4, def: 14, hp: 75, classes: ['warrior', 'paladin'] },
  { id: 'gloves_hunter', name: 'Manoplas de Precisão', slot: 'gloves', rarity: 'uncommon', levelReq: 3, atk: 6, crit: 0.04, classes: ['archer', 'assassin'] },
  { id: 'greaves_moss', name: 'Grevas Musgosas', slot: 'legs', rarity: 'uncommon', levelReq: 3, def: 8, hp: 40 },
  { id: 'boots_wind', name: 'Botas do Crepúsculo', slot: 'boots', rarity: 'rare', levelReq: 5, def: 8, hp: 45 },
  { id: 'ring_void', name: 'Anel do Abismo', slot: 'ring', rarity: 'epic', levelReq: 7, atk: 16, crit: 0.07, range: 0.5, classes: ['mage', 'summoner'] },
  { id: 'amulet_sun', name: 'Amuleto Solar Antigo', slot: 'amulet', rarity: 'legendary', levelReq: 10, atk: 24, def: 14, hp: 140, crit: 0.09, range: 0.5, classes: ['mage', 'paladin', 'summoner'] },
  { id: 'sigil_flame', name: 'Sigilo de Chamas Vivas', slot: 'amulet', rarity: 'epic', levelReq: 6, atk: 14, crit: 0.05, kind: 'vfx', classes: ['mage', 'summoner'] },
  { id: 'rune_storm', name: 'Runa da Tempestade', slot: 'ring', rarity: 'rare', levelReq: 5, atk: 10, crit: 0.04, range: 0.4, kind: 'vfx', classes: ['mage', 'archer', 'summoner'] },
];
