export type ClassId = 'warrior' | 'archer' | 'mage' | 'assassin' | 'summoner' | 'paladin';
export type Rarity = 'common' | 'uncommon' | 'rare' | 'epic' | 'legendary' | 'mythic';
export type EquipSlot = 'weapon' | 'offhand' | 'helmet' | 'armor' | 'gloves' | 'boots' | 'ring' | 'amulet';

export interface SkillDef {
  id: string; key: string; name: string; description: string;
  cooldown: number; manaCost: number; damageMult: number; range: number;
  aoeRadius?: number; healPct?: number; summon?: boolean; color: string;
}
export interface ClassDef {
  id: ClassId; name: string; role: string; primaryColor: string; accentColor: string;
  attackRange: number;
  baseStats: { maxHp: number; maxMp: number; atk: number; def: number; spd: number; critChance: number; critDamage: number };
  skills: SkillDef[];
}
export interface ItemTemplate {
  id: string; name: string; slot: EquipSlot; rarity: Rarity; levelReq: number;
  atk?: number; def?: number; hp?: number; crit?: number;
}
export interface InventoryItem extends ItemTemplate { uid: string; upgradeLevel: number; }
export interface MonsterTemplate {
  id: string; name: string; zoneId: string; level: number; isBoss?: boolean;
  maxHp: number; atk: number; def: number; exp: number; gold: number;
  color: string; scale: number; aggroRange: number; attackRange: number;
}
export interface WorldEntity {
  uid: string; templateId: string; name: string; level: number; isBoss: boolean;
  x: number; z: number; rotY: number; hp: number; maxHp: number;
  atk: number; def: number; exp: number; gold: number; color: string; scale: number;
  state: 'idle' | 'patrol' | 'chase' | 'attack' | 'dead';
  attackTimer: number; respawnTimer: number; spawnX: number; spawnZ: number; hitFlash: number;
}
export interface ResourceNode {
  uid: string; type: 'ore' | 'herb'; name: string; x: number; z: number;
  charges: number; respawnTimer: number;
}
export interface ZoneDef {
  id: string; name: string; minLevel: number; groundColor: string;
  fogColor: string; ambientColor: string; lightColor: string;
}
export interface VfxEvent {
  id: string; type: 'slash' | 'projectile' | 'nova' | 'heal' | 'levelup';
  x: number; z: number; targetX?: number; targetZ?: number;
  color: string; radius: number; ttl: number; maxTtl: number;
}
