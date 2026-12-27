import { CLASSES, ITEM_POOL, MONSTERS, RARITY_MULT, ZONES } from './catalog';
import type { ClassId, EquipSlot, InventoryItem, Rarity, ResourceNode, VfxEvent, WorldEntity } from './types';

export interface PlayerSave {
  name: string; classId: ClassId; level: number; exp: number; gold: number;
  statPoints: number;
  bonusStats: { str: number; agi: number; int: number; vit: number };
  equipped: Partial<Record<EquipSlot, InventoryItem>>;
  inventory: InventoryItem[];
  professions: { mining: number; herbalism: number; smithing: number };
  materials: { ironOre: number; arcaneHerb: number };
  kills: number; zoneId: string; lastSavedAt: number;
}

const SAVE_KEY = 'idle_rpg_novo_save_v1';

export function createInitialSave(name = 'Aventureiro', classId: ClassId = 'warrior'): PlayerSave {
  return {
    name, classId, level: 1, exp: 0, gold: 120, statPoints: 0,
    bonusStats: { str: 0, agi: 0, int: 0, vit: 0 },
    equipped: {},
    inventory: ITEM_POOL[0] ? [{ ...ITEM_POOL[0], uid: 'starter_weapon', upgradeLevel: 0 }] : [],
    professions: { mining: 1, herbalism: 1, smithing: 1 },
    materials: { ironOre: 2, arcaneHerb: 2 },
    kills: 0, zoneId: 'forest', lastSavedAt: Date.now(),
  };
}

const EQUIP_SLOTS: EquipSlot[] = [
  'weapon', 'offhand', 'helmet', 'armor', 'gloves', 'legs', 'boots', 'ring', 'amulet',
];
const RARITIES: Rarity[] = ['common', 'uncommon', 'rare', 'epic', 'legendary', 'mythic'];

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/** Inteiro >= 0; valores inválidos/negativos caem para o fallback. */
function toNonNegativeInt(value: unknown, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0
    ? Math.floor(value)
    : fallback;
}

function sanitizeItem(value: unknown): InventoryItem | null {
  if (!isRecord(value)) return null;
  if (typeof value.uid !== 'string' || value.uid.length === 0) return null;
  if (typeof value.id !== 'string' || value.id.length === 0) return null;
  if (typeof value.slot !== 'string' || !EQUIP_SLOTS.includes(value.slot as EquipSlot)) return null;
  const item: InventoryItem = {
    id: value.id,
    name: typeof value.name === 'string' && value.name.length > 0 ? value.name : value.id,
    slot: value.slot as EquipSlot,
    rarity: RARITIES.includes(value.rarity as Rarity) ? (value.rarity as Rarity) : 'common',
    levelReq: Math.max(1, toNonNegativeInt(value.levelReq, 1)),
    uid: value.uid,
    upgradeLevel: toNonNegativeInt(value.upgradeLevel, 0),
  };
  for (const key of ['atk', 'def', 'hp', 'crit', 'range'] as const) {
    const stat = value[key];
    if (typeof stat === 'number' && Number.isFinite(stat)) item[key] = stat;
  }
  if (value.kind === 'weapon' || value.kind === 'armor' || value.kind === 'vfx') item.kind = value.kind;
  if (Array.isArray(value.classes)) {
    const classes = value.classes.filter(
      (c): c is ClassId => typeof c === 'string' && c in CLASSES,
    );
    if (classes.length > 0) item.classes = classes;
  }
  if (typeof value.stack === 'number' && Number.isFinite(value.stack) && value.stack > 1) {
    item.stack = Math.floor(value.stack);
  }
  return item;
}

/**
 * Carrega o save de forma robusta: JSON inválido/não-objeto devolve os
 * defaults; campos inválidos caem para os defaults sem apagar o progresso
 * válido restante (save parcial/corrompido é recuperado campo a campo).
 */
export function loadSave(): PlayerSave {
  const defaults = createInitialSave();
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return defaults;
    const parsed: unknown = JSON.parse(raw);
    if (!isRecord(parsed)) return defaults;

    const bonus = isRecord(parsed.bonusStats) ? parsed.bonusStats : {};
    const professions = isRecord(parsed.professions) ? parsed.professions : {};
    const materials = isRecord(parsed.materials) ? parsed.materials : {};

    const inventory = Array.isArray(parsed.inventory)
      ? parsed.inventory
          .map((item) => sanitizeItem(item))
          .filter((item): item is InventoryItem => item !== null)
      : defaults.inventory;

    const equipped: Partial<Record<EquipSlot, InventoryItem>> = {};
    if (isRecord(parsed.equipped)) {
      for (const slot of EQUIP_SLOTS) {
        const item = sanitizeItem(parsed.equipped[slot]);
        if (item && item.slot === slot) equipped[slot] = item;
      }
    }

    return {
      name: typeof parsed.name === 'string' && parsed.name.trim().length > 0
        ? parsed.name
        : defaults.name,
      classId: typeof parsed.classId === 'string' && parsed.classId in CLASSES
        ? (parsed.classId as ClassId)
        : defaults.classId,
      level: Math.max(1, toNonNegativeInt(parsed.level, defaults.level)),
      exp: toNonNegativeInt(parsed.exp, defaults.exp),
      gold: toNonNegativeInt(parsed.gold, defaults.gold),
      statPoints: toNonNegativeInt(parsed.statPoints, defaults.statPoints),
      bonusStats: {
        str: toNonNegativeInt(bonus.str, defaults.bonusStats.str),
        agi: toNonNegativeInt(bonus.agi, defaults.bonusStats.agi),
        int: toNonNegativeInt(bonus.int, defaults.bonusStats.int),
        vit: toNonNegativeInt(bonus.vit, defaults.bonusStats.vit),
      },
      equipped,
      inventory,
      professions: {
        mining: Math.max(1, toNonNegativeInt(professions.mining, defaults.professions.mining)),
        herbalism: Math.max(1, toNonNegativeInt(professions.herbalism, defaults.professions.herbalism)),
        smithing: Math.max(1, toNonNegativeInt(professions.smithing, defaults.professions.smithing)),
      },
      materials: {
        ironOre: toNonNegativeInt(materials.ironOre, defaults.materials.ironOre),
        arcaneHerb: toNonNegativeInt(materials.arcaneHerb, defaults.materials.arcaneHerb),
      },
      kills: toNonNegativeInt(parsed.kills, defaults.kills),
      zoneId: typeof parsed.zoneId === 'string' && ZONES.some((z) => z.id === parsed.zoneId)
        ? parsed.zoneId
        : defaults.zoneId,
      lastSavedAt: typeof parsed.lastSavedAt === 'number'
        && Number.isFinite(parsed.lastSavedAt) && parsed.lastSavedAt > 0
        ? Math.floor(parsed.lastSavedAt)
        : defaults.lastSavedAt,
    };
  } catch {
    return defaults;
  }
}


export function persistSave(save: PlayerSave) {
  save.lastSavedAt = Date.now();
  try { localStorage.setItem(SAVE_KEY, JSON.stringify(save)); } catch { /* armazenamento indisponível */ }
}

export function expForNextLevel(level: number): number {
  return Math.floor(100 * Math.pow(level, 1.45));
}

export function computeCombatStats(save: PlayerSave) {
  const cls = CLASSES[save.classId];
  let maxHp = cls.baseStats.maxHp + (save.level - 1) * 28 + save.bonusStats.vit * 18;
  let maxMp = cls.baseStats.maxMp + (save.level - 1) * 14 + save.bonusStats.int * 12;
  let atk = cls.baseStats.atk + (save.level - 1) * 4 + save.bonusStats.str * 3 + save.bonusStats.int * 2;
  let def = cls.baseStats.def + (save.level - 1) * 2 + save.bonusStats.vit * 1.5;
  let critChance = cls.baseStats.critChance + save.bonusStats.agi * 0.006;

  let rangeBonus = 0;
  for (const item of Object.values(save.equipped)) {
    if (!item) continue;
    const mult = RARITY_MULT[item.rarity] * (1 + item.upgradeLevel * 0.12);
    if (item.atk) atk += Math.round(item.atk * mult);
    if (item.def) def += Math.round(item.def * mult);
    if (item.hp) maxHp += Math.round(item.hp * mult);
    if (item.crit) critChance += item.crit;
    if (item.range) rangeBonus += item.range;
  }
  return {
    maxHp: Math.round(maxHp), maxMp: Math.round(maxMp),
    atk: Math.round(atk), def: Math.round(def),
    spd: cls.baseStats.spd + save.bonusStats.agi * 0.05,
    critChance: Math.min(0.75, critChance),
    critDamage: cls.baseStats.critDamage,
    attackRange: Math.round((cls.attackRange + rangeBonus) * 10) / 10,
  };
}

export function spawnZoneEntities(zoneId: string): WorldEntity[] {
  const templates = MONSTERS.filter((m) => m.zoneId === zoneId);
  const result: WorldEntity[] = [];
  templates.forEach((tpl, idx) => {
    const count = tpl.isBoss ? 1 : 4;
    for (let i = 0; i < count; i++) {
      const angle = ((idx * 4 + i) / 9) * Math.PI * 2;
      const dist = tpl.isBoss ? 34 : 11 + i * 7;
      const x = Math.cos(angle) * dist;
      const z = Math.sin(angle) * dist;
      result.push({
        uid: `${tpl.id}_${i}`, templateId: tpl.id, name: tpl.name, level: tpl.level,
        isBoss: !!tpl.isBoss, x, z, rotY: 0, hp: tpl.maxHp, maxHp: tpl.maxHp,
        atk: tpl.atk, def: tpl.def, exp: tpl.exp, gold: tpl.gold, color: tpl.color,
        scale: tpl.scale, state: 'idle', attackTimer: 0, respawnTimer: 0,
        spawnX: x, spawnZ: z, hitFlash: 0,
      });
    }
  });
  return result;
}

export function spawnZoneResources(): ResourceNode[] {
  const nodes: ResourceNode[] = [];
  for (let i = 0; i < 8; i++) {
    const angle = (i / 8) * Math.PI * 2 + 0.4;
    const dist = 13 + (i % 3) * 9;
    const isOre = i % 2 === 0;
    nodes.push({
      uid: `res_${i}`, type: isOre ? 'ore' : 'herb',
      name: isOre ? 'Veio de Ferro Sombrio' : 'Erva Arcana',
      x: Math.cos(angle) * dist, z: Math.sin(angle) * dist,
      charges: 3, respawnTimer: 0,
    });
  }
  return nodes;
}

export function rollDrop(level: number, isBoss: boolean): InventoryItem | null {
  const chance = isBoss ? 0.95 : 0.32;
  if (Math.random() > chance) return null;
  const eligible = ITEM_POOL.filter((i) => i.levelReq <= level + 2);
  const base = eligible[Math.floor(Math.random() * eligible.length)] || ITEM_POOL[0];
  if (!base) return null;
  const rRoll = Math.random();
  let rarity: Rarity = 'common';
  if (isBoss) {
    rarity = rRoll > 0.85 ? 'mythic' : rRoll > 0.55 ? 'legendary' : 'epic';
  } else {
    rarity = rRoll > 0.94 ? 'epic' : rRoll > 0.78 ? 'rare' : rRoll > 0.48 ? 'uncommon' : 'common';
  }
  return {
    ...base, rarity,
    uid: `item_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    upgradeLevel: 0,
  };
}

export function createVfx(
  type: VfxEvent['type'], x: number, z: number, color: string,
  radius = 2, targetX?: number, targetZ?: number,
  opts: { ttl?: number; fxClass?: ClassId; fxRow?: number; fxMode?: VfxEvent['fxMode'] } = {},
): VfxEvent {
  const ttl = opts.ttl ?? 0.42;
  return {
    id: `vfx_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    type, x, z, targetX, targetZ, color, radius, ttl, maxTtl: ttl,
    fxClass: opts.fxClass, fxRow: opts.fxRow, fxMode: opts.fxMode,
  };
}

export function getZone(zoneId: string) {
  const zone = ZONES.find((z) => z.id === zoneId) || ZONES[0];
  if (!zone) throw new Error('Catálogo de zonas vazio');
  return zone;
}
