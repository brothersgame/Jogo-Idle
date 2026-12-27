import React, { useEffect, useState } from 'react';
import {
  Backpack, Bot, Compass, Hammer, Heart, RotateCw, UserPlus, Zap, ZoomIn, ZoomOut,
} from 'lucide-react';
import { CLASSES, ZONES } from '../core/catalog';
import { computeCombatStats, expForNextLevel, getZone } from '../core/gameState';
import type { PlayerSave } from '../core/gameState';
import type { ClassId, EquipSlot, InventoryItem, ResourceNode, WorldEntity } from '../core/types';
import { InventoryModal } from './InventoryModal';
// Artes isométricas de referência (commit 2ea99ff no Jogo-Idle:
// public/assets/design/). No projeto original são referência para os .glb;
// aqui aparecem nos Mapas (uma por zona) e no Herói (folha das 6 classes).
const envForestUrl = '/assets/design/env_forest_iso.jpg';
const envRuinsUrl = '/assets/design/env_ruins_iso.jpg';
const envAbyssUrl = '/assets/design/env_abyss_iso.jpg';
const classesSheetUrl = '/assets/design/classes_design_sheet.jpg';
// Retratos 128x128 recortados das folhas de personagens e folhas de
// efeitos para os ícones das habilidades (6 classes).
const portraitWarriorUrl = '/assets/icons/class_warrior.png';
const portraitMageUrl = '/assets/icons/class_mage.png';
const portraitArcherUrl = '/assets/icons/class_archer.png';
const portraitAssassinUrl = '/assets/icons/class_assassin.png';
const portraitSummonerUrl = '/assets/icons/class_summoner.png';
const portraitPaladinUrl = '/assets/icons/class_paladin.png';
const fxWarriorUrl = '/assets/effects/warrior.png';
const fxArcherUrl = '/assets/effects/archer.png';
const fxMageUrl = '/assets/effects/mage.png';
const fxAssassinUrl = '/assets/effects/assassin.png';
const fxSummonerUrl = '/assets/effects/summoner.png';
const fxPaladinUrl = '/assets/effects/paladin.png';

const PORTRAIT_URLS: Partial<Record<ClassId, string>> = {
  warrior: portraitWarriorUrl,
  mage: portraitMageUrl,
  archer: portraitArcherUrl,
  assassin: portraitAssassinUrl,
  summoner: portraitSummonerUrl,
  paladin: portraitPaladinUrl,
};
const FX_SHEET_URLS: Partial<Record<ClassId, string>> = {
  warrior: fxWarriorUrl,
  archer: fxArcherUrl,
  mage: fxMageUrl,
  assassin: fxAssassinUrl,
  summoner: fxSummonerUrl,
  paladin: fxPaladinUrl,
};

const ZONE_ART_URLS: Record<string, string> = {
  forest: envForestUrl,
  ruins: envRuinsUrl,
  abyss: envAbyssUrl,
};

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
  onUnequipItem: (slot: EquipSlot) => void;
  onCastUltimate: () => void;
  onUpgradeItem: (uid: string) => void;
  onCraftItem: () => void;
}

type Tab = 'none' | 'char' | 'bag' | 'craft' | 'zones';

const pct = (value: number, max: number) => Math.max(0, Math.min(100, (value / max) * 100));
const mapPct = (value: number) => Math.max(3, Math.min(97, ((value + 50) / 100) * 100));

export const HUD: React.FC<HUDProps> = ({
  save, hp, mp, cooldowns, autoHunt, selectedTarget, combatLog,
  playerPos, entities, resources,
  onToggleAutoHunt, onCastSkill, onUsePotion, onRotateCamera, onZoom,
  onChangeZone, onSwitchClass, onAllocateStat, onEquipItem, onUnequipItem, onCastUltimate, onUpgradeItem, onCraftItem,
}) => {
  const [activeTab, setActiveTab] = useState<Tab>('none');

  // Tecla I abre/fecha o inventário em qualquer foco (botões incluídos);
  // captura no window para nenhum controlo engolir o atalho. Esc fecha.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.code === 'KeyI') {
        e.preventDefault();
        setActiveTab((tab) => (tab === 'bag' ? 'none' : 'bag'));
      } else if (e.code === 'Escape') {
        setActiveTab('none');
      }
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, []);
  const cls = CLASSES[save.classId];
  const stats = computeCombatStats(save);
  const nextExp = expForNextLevel(save.level);
  const zone = getZone(save.zoneId);

  return (
    <div className="hud">
      <div className="hud-top">
        <div className="panel player-card">
          {PORTRAIT_URLS[save.classId] ? (
            <div className="player-portrait-wrap">
              <img
                className="player-portrait"
                src={PORTRAIT_URLS[save.classId]}
                alt={`Retrato do ${cls.name}`}
                onError={(e) => { e.currentTarget.style.display = 'none'; }}
              />
              <span className="level-chip" style={{ backgroundColor: cls.primaryColor }}>
                Nv.{save.level}
              </span>
            </div>
          ) : (
            <div className="level-badge" style={{ backgroundColor: cls.primaryColor }}>
              Nv.{save.level}
            </div>
          )}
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

      {activeTab === 'bag' && (
        <InventoryModal
          save={save}
          portraitUrl={PORTRAIT_URLS[save.classId]}
          onClose={() => setActiveTab('none')}
          onEquipItem={onEquipItem}
          onUnequipItem={onUnequipItem}
          onUpgradeItem={onUpgradeItem}
        />
      )}

      {activeTab !== 'none' && activeTab !== 'bag' && (
        <div className="panel modal-panel">
          <div className="modal-head">
            <h2>
              {activeTab === 'char' && 'Personagem, Classe & Atributos'}
              {activeTab === 'craft' && 'Profissões & Forja'}
              {activeTab === 'zones' && 'Mapas de Mundo Aberto'}
            </h2>
            <button className="btn" onClick={() => setActiveTab('none')}>Fechar</button>
          </div>

          {activeTab === 'char' && (
            <div>
              <img
                className="classes-sheet"
                src={classesSheetUrl}
                alt="Arte das 6 classes: Guerreiro, Arqueiro, Mago, Assassino, Invocador e Paladino"
              />
              <div className="section-label">Trocar classe (6 classes):</div>
              <div className="class-grid">
                {(Object.keys(CLASSES) as ClassId[]).map((cid) => (
                  <button
                    key={cid}
                    onClick={() => onSwitchClass(cid)}
                    className={`btn class-btn ${save.classId === cid ? 'active' : ''}`}
                    title={CLASSES[cid].role}
                    aria-label={`Trocar para ${CLASSES[cid].name}`}
                  >
                    {PORTRAIT_URLS[cid] ? (
                      <img
                        className="class-portrait"
                        src={PORTRAIT_URLS[cid]}
                        alt=""
                        onError={(e) => { e.currentTarget.style.display = 'none'; }}
                      />
                    ) : (
                      <span
                        className="class-portrait class-portrait-fallback"
                        style={{ backgroundColor: CLASSES[cid].primaryColor }}
                        aria-hidden="true"
                      >
                        {CLASSES[cid].name.charAt(0)}
                      </span>
                    )}
                    <span>{CLASSES[cid].name}</span>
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
                  {ZONE_ART_URLS[z.id] && (
                    <img
                      className="zone-thumb"
                      src={ZONE_ART_URLS[z.id]}
                      alt={`Arte isométrica de ${z.name}`}
                    />
                  )}
                  <span className="zone-btn-text">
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
                aria-label={`${sk.name} [${sk.key}]`}
              >
                {FX_SHEET_URLS[save.classId] && sk.fxRow !== undefined ? (
                  <span
                    className="skill-fx"
                    aria-hidden="true"
                    style={{
                      backgroundImage: `url(${FX_SHEET_URLS[save.classId]})`,
                      backgroundPosition: `40% ${(sk.fxRow / 3) * 100}%`,
                    }}
                  />
                ) : (
                  <Zap size={16} style={{ color: sk.color }} />
                )}
                <span>[{sk.key}]</span>
                {cd > 0 && <div className="skill-cd">{cd.toFixed(1)}s</div>}
              </button>
            );
          })}
          <button className="skill-btn potion-btn" onClick={onUsePotion} title="Poção de Vitalidade [Q]">
            <Heart size={16} />
            <span>[Q]</span>
          </button>
          <button
            className="skill-btn ultimate-btn" onClick={onCastUltimate}
            title="Rajada [R]: explosão em área (MP 30)"
            aria-label="Rajada [R]"
          >
            <Zap size={16} style={{ color: cls.accentColor }} />
            <span>[R]</span>
            {(cooldowns.ultimate || 0) > 0 && (
              <div className="skill-cd">{(cooldowns.ultimate || 0).toFixed(1)}s</div>
            )}
          </button>
        </div>

        <div className="panel menu-bar">
          <button className="menu-btn" onClick={() => setActiveTab(activeTab === 'char' ? 'none' : 'char')}>
            <UserPlus size={16} style={{ color: '#fbbf24' }} /> Herói
          </button>
          <button className="menu-btn" onClick={() => setActiveTab(activeTab === 'bag' ? 'none' : 'bag')}>
            <Backpack size={16} style={{ color: '#38bdf8' }} /> Mochila [I]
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
