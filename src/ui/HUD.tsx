import React, { useState } from 'react';
import {
  Backpack, Bot, Compass, Hammer, Heart, RotateCw, UserPlus, Zap, ZoomIn, ZoomOut,
} from 'lucide-react';
import { CLASSES, RARITY_COLORS, RARITY_LABELS, ZONES } from '../core/catalog';
import { computeCombatStats, expForNextLevel, getZone, PlayerSave } from '../core/gameState';
import { ClassId, InventoryItem, ResourceNode, WorldEntity } from '../core/types';

interface HUDProps {
  save: PlayerSave;
  hp: number;
  mp: number;
  cooldowns: Record<string, number>;
  autoHunt: boolean;
  selectedTarget: WorldEntity | null;
  combatLog: string[];
  playerPos: { x: number; z: number };
  entities: WorldEntity[];
  resources: ResourceNode[];
  onToggleAutoHunt: () => void;
  onCastSkill: (index: number) => void;
  onUsePotion: () => void;
  onRotateCamera: (dir: 1 | -1) => void;
  onZoom: (delta: number) => void;
  onChangeZone: (zoneId: string) => void;
  onSwitchClass: (classId: ClassId) => void;
  onAllocateStat: (stat: 'str' | 'agi' | 'int' | 'vit') => void;
  onEquipItem: (item: InventoryItem) => void;
  onUpgradeItem: (uid: string) => void;
  onCraftItem: () => void;
}

type Tab = 'none' | 'char' | 'bag' | 'craft' | 'zones';

const pct = (value: number, max: number) => Math.max(0, Math.min(100, (value / max) * 100));
const mapPct = (value: number) => Math.max(3, Math.min(97, ((value + 34) / 68) * 100));

export const HUD: React.FC<HUDProps> = ({
  save, hp, mp, cooldowns, autoHunt, selectedTarget, combatLog,
  playerPos, entities, resources,
  onToggleAutoHunt, onCastSkill, onUsePotion, onRotateCamera, onZoom,
  onChangeZone, onSwitchClass, onAllocateStat, onEquipItem, onUpgradeItem, onCraftItem,
}) => {
  const [activeTab, setActiveTab] = useState<Tab>('none');
  const cls = CLASSES[save.classId];
  const stats = computeCombatStats(save);
  const nextExp = expForNextLevel(save.level);
  const zone = getZone(save.zoneId);

  return (
    <div className="hud">
      <div className="hud-top">
        <div className="panel player-card">
          <div className="level-badge" style={{ backgroundColor: cls.primaryColor }}>
            Nv.{save.level}
          </div>
          <div className="player-meta">
            <div className="player-name">
              <span>{save.name} · {cls.name}</span>
              <span className="gold">{save.gold} Ouro</span>
            </div>
            <div className="bar bar-hp">
              <div className="bar-fill" style={{ width: `${pct(hp, stats.maxHp)}%` }} />
              <div className="bar-label">HP {Math.ceil(hp)}/{stats.maxHp}</div>
            </div>
            <div className="bar bar-mp">
              <div className="bar-fill" style={{ width: `${pct(mp, stats.maxMp)}%` }} />
              <div className="bar-label">MP {Math.ceil(mp)}/{stats.maxMp}</div>
            </div>
            <div className="bar bar-exp">
              <div className="bar-fill" style={{ width: `${pct(save.exp, nextExp)}%` }} />
            </div>
          </div>
        </div>

        {selectedTarget && selectedTarget.state !== 'dead' && (
          <div className="panel target-card">
            <div className="target-name">
              {selectedTarget.name} <span>Nv.{selectedTarget.level}</span>
            </div>
            <div className="bar bar-hp">
              <div className="bar-fill" style={{ width: `${pct(selectedTarget.hp, selectedTarget.maxHp)}%` }} />
            </div>
            <div className="target-hp">
              {Math.ceil(selectedTarget.hp)} / {selectedTarget.maxHp} HP
            </div>
          </div>
        )}

        <div className="top-right">
          <div className="minimap" title={zone.name}>
            <div className="minimap-title">{zone.name}</div>
            {resources.filter((r) => r.charges > 0).map((r) => (
              <div
                key={r.uid} className="minimap-dot minimap-resource"
                style={{ left: `${mapPct(r.x)}%`, top: `${mapPct(r.z)}%` }}
              />
            ))}
            {entities.filter((e) => e.state !== 'dead').map((e) => (
              <div
                key={e.uid}
                className={`minimap-dot ${e.isBoss ? 'minimap-boss' : 'minimap-monster'}`}
                style={{ left: `${mapPct(e.x)}%`, top: `${mapPct(e.z)}%` }}
              />
            ))}
            <div
              className="minimap-dot minimap-player"
              style={{ left: `${mapPct(playerPos.x)}%`, top: `${mapPct(playerPos.z)}%` }}
            />
          </div>
          <div className="panel controls">
            <button
              className={`btn ${autoHunt ? 'btn-auto-on' : ''}`}
              onClick={onToggleAutoHunt}
            >
              <Bot size={16} /> {autoHunt ? 'Auto-Hunt ON' : 'Auto-Hunt OFF'}
            </button>
            <button className="btn btn-icon" title="Girar câmera (esquerda)" onClick={() => onRotateCamera(-1)}>
              <RotateCw size={16} style={{ transform: 'scaleX(-1)' }} />
            </button>
            <button className="btn btn-icon" title="Girar câmera (E)" onClick={() => onRotateCamera(1)}>
              <RotateCw size={16} />
            </button>
            <button className="btn btn-icon" title="Zoom +" onClick={() => onZoom(-2)}>
              <ZoomIn size={16} />
            </button>
            <button className="btn btn-icon" title="Zoom -" onClick={() => onZoom(2)}>
              <ZoomOut size={16} />
            </button>
          </div>
        </div>
      </div>

      {activeTab !== 'none' && (
        <div className="panel modal-panel">
          <div className="modal-head">
            <h2>
              {activeTab === 'char' && 'Personagem, Classe & Atributos'}
              {activeTab === 'bag' && `Mochila (${save.inventory.length}/30)`}
              {activeTab === 'craft' && 'Profissões & Forja'}
              {activeTab === 'zones' && 'Mapas de Mundo Aberto'}
            </h2>
            <button className="btn" onClick={() => setActiveTab('none')}>Fechar</button>
          </div>

          {activeTab === 'char' && (
            <div>
              <div className="section-label">Trocar classe (6 classes):</div>
              <div className="class-grid">
                {(Object.keys(CLASSES) as ClassId[]).map((cid) => (
                  <button
                    key={cid}
                    onClick={() => onSwitchClass(cid)}
                    className={`btn class-btn ${save.classId === cid ? 'active' : ''}`}
                    title={CLASSES[cid].role}
                  >
                    {CLASSES[cid].name}
                  </button>
                ))}
              </div>
              <div className="stats-grid">
                <div>ATQ: <strong style={{ color: '#fcd34d' }}>{stats.atk}</strong></div>
                <div>DEF: <strong style={{ color: '#7dd3fc' }}>{stats.def}</strong></div>
                <div>Crítico: <strong style={{ color: '#d8b4fe' }}>{Math.round(stats.critChance * 100)}%</strong></div>
                <div>Alcance: <strong style={{ color: '#6ee7b7' }}>{stats.attackRange}m</strong></div>
                <div>Abates: <strong>{save.kills}</strong></div>
                <div>Zona: <strong>{zone.name}</strong></div>
              </div>
              <div className="section-label">
                Atributos · Pontos disponíveis: {save.statPoints}
              </div>
              {(['str', 'agi', 'int', 'vit'] as const).map((st) => (
                <div key={st} className="stat-row">
                  <span>{st}: {save.bonusStats[st]}</span>
                  <button
                    className="btn btn-amber"
                    disabled={save.statPoints <= 0}
                    onClick={() => onAllocateStat(st)}
                  >
                    +1
                  </button>
                </div>
              ))}
            </div>
          )}

          {activeTab === 'bag' && (
            <div className="item-list">
              {save.inventory.length === 0 && <div className="empty">Nenhum item na mochila.</div>}
              {save.inventory.map((item) => {
                const isEquipped = save.equipped[item.slot]?.uid === item.uid;
                return (
                  <div key={item.uid} className="item-row">
                    <div>
                      <div className="item-name" style={{ color: RARITY_COLORS[item.rarity] }}>
                        {item.name}{item.upgradeLevel > 0 ? ` +${item.upgradeLevel}` : ''}
                      </div>
                      <div className="item-sub">
                        {RARITY_LABELS[item.rarity]} · {item.slot.toUpperCase()} · Nv.{item.levelReq}
                      </div>
                    </div>
                    <div className="item-actions">
                      <button className="btn" onClick={() => onUpgradeItem(item.uid)}>
                        Forjar ({50 * (item.upgradeLevel + 1)}g)
                      </button>
                      <button
                        className={`btn ${isEquipped ? 'btn-auto-on' : ''}`}
                        onClick={() => onEquipItem(item)}
                      >
                        {isEquipped ? 'Equipado' : 'Equipar'}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {activeTab === 'craft' && (
            <div>
              <div className="prof-grid">
                <div>Mineração<br /><strong style={{ color: '#38bdf8' }}>Nv.{save.professions.mining}</strong></div>
                <div>Herborismo<br /><strong style={{ color: '#34d399' }}>Nv.{save.professions.herbalism}</strong></div>
                <div>Ferraria<br /><strong style={{ color: '#fbbf24' }}>Nv.{save.professions.smithing}</strong></div>
              </div>
              <div className="stats-grid">
                <div>Minério de Ferro Sombrio: <strong style={{ color: '#7dd3fc' }}>{save.materials.ironOre}</strong></div>
                <div>Erva Arcana: <strong style={{ color: '#6ee7b7' }}>{save.materials.arcaneHerb}</strong></div>
              </div>
              <button
                className="btn btn-amber"
                style={{ width: '100%', justifyContent: 'center', padding: 10 }}
                disabled={save.materials.ironOre < 3}
                onClick={onCraftItem}
              >
                Forjar equipamento raro (3 minérios de ferro)
              </button>
            </div>
          )}

          {activeTab === 'zones' && (
            <div>
              {ZONES.map((z) => (
                <button
                  key={z.id}
                  className={`btn zone-btn ${save.zoneId === z.id ? 'active' : ''}`}
                  onClick={() => { onChangeZone(z.id); setActiveTab('none'); }}
                >
                  <span>
                    <strong>{z.name}</strong><br />
                    <small>Recomendado: Nv.{z.minLevel}+</small>
                  </span>
                  <span>Viajar</span>
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      <div className="hud-bottom">
        <div className="panel combat-log">
          {combatLog.slice(-4).map((line, i) => <div key={i}>{line}</div>)}
        </div>

        <div className="panel skill-bar">
          {cls.skills.map((sk, idx) => {
            const cd = cooldowns[sk.id] || 0;
            return (
              <button
                key={sk.id} className="skill-btn" onClick={() => onCastSkill(idx)}
                title={`${sk.name}: ${sk.description} (MP ${sk.manaCost})`}
              >
                <Zap size={16} style={{ color: sk.color }} />
                <span>[{sk.key}]</span>
                {cd > 0 && <div className="skill-cd">{cd.toFixed(1)}s</div>}
              </button>
            );
          })}
          <button className="skill-btn potion-btn" onClick={onUsePotion} title="Poção de Vitalidade [Q]">
            <Heart size={16} />
            <span>[Q]</span>
          </button>
        </div>

        <div className="panel menu-bar">
          <button className="menu-btn" onClick={() => setActiveTab(activeTab === 'char' ? 'none' : 'char')}>
            <UserPlus size={16} style={{ color: '#fbbf24' }} /> Herói
          </button>
          <button className="menu-btn" onClick={() => setActiveTab(activeTab === 'bag' ? 'none' : 'bag')}>
            <Backpack size={16} style={{ color: '#38bdf8' }} /> Mochila
          </button>
          <button className="menu-btn" onClick={() => setActiveTab(activeTab === 'craft' ? 'none' : 'craft')}>
            <Hammer size={16} style={{ color: '#fb923c' }} /> Forja
          </button>
          <button className="menu-btn" onClick={() => setActiveTab(activeTab === 'zones' ? 'none' : 'zones')}>
            <Compass size={16} style={{ color: '#34d399' }} /> Mapas
          </button>
        </div>
      </div>
    </div>
  );
};
