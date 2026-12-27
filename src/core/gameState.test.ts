import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ITEM_POOL } from './catalog';
import {
  computeCombatStats, createInitialSave, expForNextLevel, getZone, loadSave,
  persistSave, rollDrop, spawnZoneEntities, spawnZoneResources,
} from './gameState';
import { InventoryItem } from './types';

const SAVE_KEY = 'idle_rpg_novo_save_v1';

function createMemoryStorage() {
  const data = new Map<string, string>();
  return {
    getItem: (key: string) => (data.has(key) ? data.get(key)! : null),
    setItem: (key: string, value: string) => { data.set(key, String(value)); },
    removeItem: (key: string) => { data.delete(key); },
    clear: () => { data.clear(); },
    key: (index: number) => [...data.keys()][index] ?? null,
    get length() { return data.size; },
  };
}

let storage: ReturnType<typeof createMemoryStorage>;

beforeEach(() => {
  storage = createMemoryStorage();
  vi.stubGlobal('localStorage', storage);
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

function validRing(): InventoryItem {
  const base = ITEM_POOL.find((i) => i.id === 'ring_void')!;
  return { ...base, uid: 'ring_1', upgradeLevel: 2 };
}

describe('loadSave', () => {
  it('devolve os defaults iniciais sem save guardado', () => {
    const save = loadSave();
    expect(save.classId).toBe('warrior');
    expect(save.level).toBe(1);
    expect(save.zoneId).toBe('forest');
    expect(save.gold).toBe(120);
    expect(save.inventory).toHaveLength(1);
    expect(save.inventory[0].uid).toBe('starter_weapon');
    expect(save.professions).toEqual({ mining: 1, herbalism: 1, smithing: 1 });
  });

  it('recupera de JSON inválido com defaults', () => {
    storage.setItem(SAVE_KEY, '{oops, nao e json');
    const save = loadSave();
    expect(save.classId).toBe('warrior');
    expect(save.level).toBe(1);
    expect(save.inventory).toHaveLength(1);
  });

  it('recupera de save não-objeto (array) com defaults', () => {
    storage.setItem(SAVE_KEY, JSON.stringify([1, 2, 3]));
    const save = loadSave();
    expect(save.classId).toBe('warrior');
    expect(save.zoneId).toBe('forest');
  });

  it('sanitiza campos inválidos sem apagar o progresso válido', () => {
    const ring = validRing();
    storage.setItem(SAVE_KEY, JSON.stringify({
      name: '',
      classId: 'classe-desconhecida',
      zoneId: 'zona-inexistente',
      level: 0,
      gold: -50,
      exp: -10,
      statPoints: -1,
      kills: 42,
      bonusStats: { str: -1, agi: 2.9, int: 'muito', vit: 3 },
      professions: { mining: 0, herbalism: 5, smithing: -2 },
      materials: { ironOre: -1, arcaneHerb: 4 },
      inventory: [
        ring,
        null,
        { uid: 123, id: 'x', slot: 'ring' },
        { uid: 'bad_slot', id: 'x', slot: 'banana' },
        { id: 'sem_uid', slot: 'weapon' },
      ],
      equipped: {
        weapon: 'lixo',
        ring,
        slotInvalido: ring,
      },
      lastSavedAt: 'ontem',
    }));

    const save = loadSave();
    expect(save.name).toBe('Aventureiro');
    expect(save.classId).toBe('warrior');
    expect(save.zoneId).toBe('forest');
    expect(save.level).toBe(1);
    expect(save.gold).toBe(120);
    expect(save.exp).toBe(0);
    expect(save.statPoints).toBe(0);
    expect(save.kills).toBe(42);
    expect(save.bonusStats).toEqual({ str: 0, agi: 2, int: 0, vit: 3 });
    expect(save.professions).toEqual({ mining: 1, herbalism: 5, smithing: 1 });
    expect(save.materials).toEqual({ ironOre: 2, arcaneHerb: 4 });
    expect(save.inventory).toHaveLength(1);
    expect(save.inventory[0].uid).toBe('ring_1');
    expect(save.equipped.weapon).toBeUndefined();
    expect(save.equipped.ring?.uid).toBe('ring_1');
    expect(typeof save.lastSavedAt).toBe('number');
    expect(save.lastSavedAt).toBeGreaterThan(0);
  });

  it('mantém um save parcial válido tal como está', () => {
    storage.setItem(SAVE_KEY, JSON.stringify({
      name: 'Osh',
      classId: 'mage',
      zoneId: 'ruins',
      level: 7,
      gold: 555,
      exp: 40,
      inventory: [],
      equipped: {},
    }));
    const save = loadSave();
    expect(save.name).toBe('Osh');
    expect(save.classId).toBe('mage');
    expect(save.zoneId).toBe('ruins');
    expect(save.level).toBe(7);
    expect(save.gold).toBe(555);
    expect(save.inventory).toHaveLength(0);
  });

  it('faz round-trip persistSave -> loadSave', () => {
    const original = createInitialSave('Osh', 'mage');
    original.level = 9;
    original.gold = 777;
    original.zoneId = 'abyss';
    original.equipped = { ring: validRing() };
    persistSave(original);

    const loaded = loadSave();
    expect(loaded.name).toBe('Osh');
    expect(loaded.classId).toBe('mage');
    expect(loaded.level).toBe(9);
    expect(loaded.gold).toBe(777);
    expect(loaded.zoneId).toBe('abyss');
    expect(loaded.equipped.ring?.uid).toBe('ring_1');
    expect(loaded.inventory[0].uid).toBe('starter_weapon');
    expect(loaded.lastSavedAt).toBeGreaterThan(0);
  });
});

describe('expForNextLevel', () => {
  it('começa em 100 e é monotónico crescente', () => {
    expect(expForNextLevel(1)).toBe(100);
    for (let level = 1; level < 20; level++) {
      expect(expForNextLevel(level + 1)).toBeGreaterThan(expForNextLevel(level));
    }
  });
});

describe('computeCombatStats', () => {
  it('aplica equipamento com raridade e upgrade', () => {
    const base = createInitialSave();
    const baseStats = computeCombatStats(base);
    expect(baseStats.atk).toBe(28);

    const blade = ITEM_POOL.find((i) => i.id === 'blade_iron')!;
    const geared = {
      ...base,
      equipped: {
        weapon: { ...blade, rarity: 'mythic' as const, uid: 'w1', upgradeLevel: 0 },
      },
    };
    // 28 + round(9 * 3.6) = 28 + 32
    expect(computeCombatStats(geared).atk).toBe(60);

    const upgraded = {
      ...base,
      equipped: {
        weapon: { ...blade, rarity: 'mythic' as const, uid: 'w1', upgradeLevel: 5 },
      },
    };
    expect(computeCombatStats(upgraded).atk).toBeGreaterThan(60);
  });

  it('limita a chance de crítico a 0.75', () => {
    const save = createInitialSave();
    save.bonusStats.agi = 1000;
    expect(computeCombatStats(save).critChance).toBe(0.75);
  });
});

describe('rollDrop', () => {
  it('não dropa quando o roll falha (monstro normal)', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0.99);
    expect(rollDrop(5, false)).toBeNull();
  });

  it('chefe pode dropar mítico', () => {
    const rolls = [0.1, 0, 0.99, 0.5];
    vi.spyOn(Math, 'random').mockImplementation(() => rolls.shift() ?? 0.5);
    const drop = rollDrop(10, true);
    expect(drop).not.toBeNull();
    expect(drop!.rarity).toBe('mythic');
    expect(drop!.upgradeLevel).toBe(0);
  });
});

describe('zonas e spawns', () => {
  it('getZone cai para forest em zona desconhecida', () => {
    expect(getZone('zona-inexistente').id).toBe('forest');
    expect(getZone('ruins').id).toBe('ruins');
  });

  it('spawnZoneEntities cria monstros e um chefe por zona', () => {
    const entities = spawnZoneEntities('forest');
    expect(entities).toHaveLength(9);
    expect(entities.filter((e) => e.isBoss)).toHaveLength(1);
    for (const ent of entities) {
      expect(ent.hp).toBe(ent.maxHp);
      expect(ent.state).toBe('idle');
    }
    expect(spawnZoneEntities('zona-inexistente')).toHaveLength(0);
  });

  it('spawnZoneResources cria 8 nós (4 minérios, 4 ervas)', () => {
    const resources = spawnZoneResources();
    expect(resources).toHaveLength(8);
    expect(resources.filter((r) => r.type === 'ore')).toHaveLength(4);
    expect(resources.filter((r) => r.type === 'herb')).toHaveLength(4);
    for (const res of resources) expect(res.charges).toBe(3);
  });
});
