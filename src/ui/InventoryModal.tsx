import React, { useMemo, useState } from 'react';
import {
  CircleDot, Crown, Footprints, Gem, Hand, Layers, Lock, Shield, Shirt,
  Sparkles, Sword, X,
} from 'lucide-react';
import {
  CLASSES, RARITY_COLORS, RARITY_LABELS, SLOT_LABELS, itemFitsClass, itemKind,
} from '../core/catalog';
import { computeCombatStats } from '../core/gameState';
import type { PlayerSave } from '../core/gameState';
import type { EquipSlot, InventoryItem, ItemKind } from '../core/types';

/**
 * Inventário (tecla I): overlay de 2 colunas, tema escuro com borda âmbar
 * (#d97706), acima do seletor de classes e dos tooltips (z-index próprio).
 * Esquerda: paperdoll com 8 slots + resumo ATQ/Crítico/Alcance com delta
 * no hover. Direita: mochila 6x5 (30 slots) com filtros, raridades, pilhas
 * e compatibilidade por classe (trocar de classe nunca apaga itens).
 *
 * Mapeamento paperdoll -> slots do save: head=helmet, chest=armor,
 * hands=gloves, legs=legs, feet=boots, weaponMain=weapon,
 * weaponOff=offhand, relic=amulet (ou ring, se só o anel estiver equipado;
 * anel+amuleto equipados mostram o anel como chip legado desequipável).
 */
const PAPERDOLL: { key: string; label: string; slot: EquipSlot }[] = [
  { key: 'head', label: 'Cabeça', slot: 'helmet' },
  { key: 'chest', label: 'Peito', slot: 'armor' },
  { key: 'hands', label: 'Mãos', slot: 'gloves' },
  { key: 'legs', label: 'Pernas', slot: 'legs' },
  { key: 'feet', label: 'Pés', slot: 'boots' },
  { key: 'weaponMain', label: 'Arma principal', slot: 'weapon' },
  { key: 'weaponOff', label: 'Arma secundária', slot: 'offhand' },
  { key: 'relic', label: 'Relíquia', slot: 'amulet' },
];

type Filter = 'all' | ItemKind;
const FILTERS: { id: Filter; label: string }[] = [
  { id: 'all', label: 'Tudo' },
  { id: 'weapon', label: 'Armas' },
  { id: 'armor', label: 'Armadura' },
  { id: 'vfx', label: 'VFX' },
];

function slotIcon(item: InventoryItem) {
  if (itemKind(item) === 'vfx') return <Sparkles size={20} />;
  switch (item.slot) {
    case 'weapon': return <Sword size={20} />;
    case 'offhand': return <Shield size={20} />;
    case 'helmet': return <Crown size={20} />;
    case 'armor': return <Shirt size={20} />;
    case 'gloves': return <Hand size={20} />;
    case 'legs': return <Layers size={20} />;
    case 'boots': return <Footprints size={20} />;
    case 'ring': return <CircleDot size={20} />;
    default: return <Gem size={20} />;
  }
}

interface Props {
  save: PlayerSave;
  portraitUrl?: string;
  onClose: () => void;
  onEquipItem: (item: InventoryItem) => void;
  onUnequipItem: (slot: EquipSlot) => void;
  onUpgradeItem: (uid: string) => void;
}

export const InventoryModal: React.FC<Props> = ({
  save, portraitUrl, onClose, onEquipItem, onUnequipItem, onUpgradeItem,
}) => {
  const [filter, setFilter] = useState<Filter>('all');
  const [previewUid, setPreviewUid] = useState<string | null>(null);
  const cls = CLASSES[save.classId];
  const stats = computeCombatStats(save);

  // Pilhas: itens idênticos (id+raridade+upgrade) ocupam uma célula com xN.
  const groups = useMemo(() => {
    const map = new Map<string, { item: InventoryItem; count: number }>();
    for (const item of save.inventory) {
      const key = `${item.id}|${item.rarity}|${item.upgradeLevel}`;
      const existing = map.get(key);
      if (existing) existing.count += item.stack ?? 1;
      else map.set(key, { item, count: item.stack ?? 1 });
    }
    return [...map.values()];
  }, [save.inventory]);

  const visible = groups.filter(
    (g) => filter === 'all' || itemKind(g.item) === filter,
  );
  const preview = save.inventory.find((i) => i.uid === previewUid) ?? null;

  const delta = useMemo(() => {
    if (!preview) return null;
    const simulated = computeCombatStats({
      ...save,
      equipped: { ...save.equipped, [preview.slot]: preview },
    });
    return {
      atk: simulated.atk - stats.atk,
      crit: Math.round((simulated.critChance - stats.critChance) * 100),
      range: Math.round((simulated.attackRange - stats.attackRange) * 10) / 10,
      def: simulated.def - stats.def,
      hp: simulated.maxHp - stats.maxHp,
    };
  }, [preview, save, stats]);

  const fmtDelta = (v: number, suffix = '') =>
    v === 0 ? '±0' : `${v > 0 ? '+' : ''}${v}${suffix}`;
  const deltaClass = (v: number) => (v > 0 ? 'delta-up' : v < 0 ? 'delta-down' : 'delta-flat');

  const relicItem = save.equipped.amulet ?? save.equipped.ring ?? null;
  const relicSlot: EquipSlot = save.equipped.amulet ? 'amulet' : 'ring';
  const legacyRing = save.equipped.amulet && save.equipped.ring ? save.equipped.ring : null;

  const cells: ({ item: InventoryItem; count: number } | null)[] = [
    ...visible.slice(0, 30),
    ...Array.from({ length: Math.max(0, 30 - visible.length) }, () => null),
  ];

  return (
    <div
      className="inventory-overlay"
      role="dialog"
      aria-modal="true"
      aria-label="Inventário"
      onClick={onClose}
    >
      <div className="inventory-panel" onClick={(e) => e.stopPropagation()}>
        <div className="modal-head">
          <h2>Inventário [I] · {save.inventory.length}/30</h2>
          <button className="btn" onClick={onClose} aria-label="Fechar inventário">
            <X size={14} /> Fechar
          </button>
        </div>

        <div className="inventory-cols">
          {/* Esquerda: paperdoll + resumo */}
          <div className="paperdoll-col">
            <div className="paperdoll-head">
              {portraitUrl && (
                <img className="paperdoll-portrait" src={portraitUrl} alt={`Retrato do ${cls.name}`} onError={(e) => { e.currentTarget.style.display = 'none'; }} />
              )}
              <div>
                <div className="paperdoll-name">{save.name}</div>
                <div className="paperdoll-class">{cls.name} · Nv.{save.level} · {cls.role}</div>
              </div>
            </div>

            <div className="paperdoll-grid">
              {PAPERDOLL.map(({ key, label, slot }) => {
                const item = key === 'relic' ? relicItem : save.equipped[slot];
                const unequipSlot = key === 'relic' ? relicSlot : slot;
                const incompatible = item ? !itemFitsClass(item, save.classId) : false;
                return (
                  <div
                    key={key}
                    className={`paperdoll-slot ${item ? 'filled' : ''}`}
                    style={item ? { borderColor: RARITY_COLORS[item.rarity] } : undefined}
                    title={item ? `${label}: ${item.name}${incompatible ? ' (incompatível com a classe ativa)' : ''}` : `${label}: vazio`}
                  >
                    <span className="paperdoll-slot-label">{label}</span>
                    {item ? (
                      <>
                        <span className="paperdoll-slot-icon" style={{ color: RARITY_COLORS[item.rarity] }}>
                          {slotIcon(item)}
                        </span>
                        <span className="paperdoll-slot-name">
                          {item.name}{item.upgradeLevel > 0 ? ` +${item.upgradeLevel}` : ''}
                          {incompatible ? ' ⚠' : ''}
                        </span>
                        <button
                          className="btn paperdoll-unequip"
                          onClick={() => onUnequipItem(unequipSlot)}
                          aria-label={`Desequipar ${item.name}`}
                        >
                          Desequipar
                        </button>
                      </>
                    ) : (
                      <span className="paperdoll-slot-empty">Vazio</span>
                    )}
                  </div>
                );
              })}
            </div>
            {legacyRing && (
              <div className="legacy-ring">
                <span>Anel equipado: {legacyRing.name}</span>
                <button className="btn" onClick={() => onUnequipItem('ring')}>Desequipar</button>
              </div>
            )}

            <div className="inventory-stats">
              <div>ATQ <strong>{stats.atk}</strong>
                {delta && <span className={deltaClass(delta.atk)}> ({fmtDelta(delta.atk)})</span>}
              </div>
              <div>Crítico <strong>{Math.round(stats.critChance * 100)}%</strong>
                {delta && <span className={deltaClass(delta.crit)}> ({fmtDelta(delta.crit, '%')})</span>}
              </div>
              <div>Alcance <strong>{stats.attackRange}m</strong>
                {delta && <span className={deltaClass(delta.range)}> ({fmtDelta(delta.range, 'm')})</span>}
              </div>
              <div>DEF <strong>{stats.def}</strong>
                {delta && <span className={deltaClass(delta.def)}> ({fmtDelta(delta.def)})</span>}
              </div>
            </div>
            {preview && (
              <div className="inventory-preview-note">
                Pré-visualização ao equipar {preview.name}
              </div>
            )}
          </div>

          {/* Direita: mochila 6x5 */}
          <div className="backpack-col">
            <div className="inventory-filters" role="group" aria-label="Filtros da mochila">
              {FILTERS.map((f) => {
                const count = f.id === 'all'
                  ? groups.length
                  : groups.filter((g) => itemKind(g.item) === f.id).length;
                return (
                  <button
                    key={f.id}
                    className={`btn ${filter === f.id ? 'btn-amber' : ''}`}
                    onClick={() => setFilter(f.id)}
                    aria-pressed={filter === f.id}
                  >
                    {f.label} ({count})
                  </button>
                );
              })}
            </div>
            <div className="inventory-materials">
              <span>Minério de Ferro Sombrio ×{save.materials.ironOre}</span>
              <span>Erva Arcana ×{save.materials.arcaneHerb}</span>
              <span>{save.gold} Ouro</span>
            </div>

            <div className="backpack-grid" aria-label="Mochila, 6 por 5">
              {cells.map((cell, i) => {
                if (!cell) return <div key={`empty-${i}`} className="backpack-cell empty-cell" />;
                const { item, count } = cell;
                const equipped = save.equipped[item.slot]?.uid === item.uid;
                const fits = itemFitsClass(item, save.classId);
                const levelOk = item.levelReq <= save.level;
                return (
                  <button
                    key={item.uid}
                    className={`backpack-cell ${equipped ? 'equipped' : ''} ${!fits || !levelOk ? 'incompatible' : ''} ${previewUid === item.uid ? 'previewing' : ''}`}
                    style={{ borderColor: RARITY_COLORS[item.rarity] }}
                    title={`${item.name} · ${RARITY_LABELS[item.rarity]} · ${SLOT_LABELS[item.slot]} · Nv.${item.levelReq}${fits ? '' : ` · incompatível com ${cls.name}`}`}
                    aria-label={`${item.name}, ${RARITY_LABELS[item.rarity]}${count > 1 ? `, pilha de ${count}` : ''}${equipped ? ', equipado' : ''}`}
                    onMouseEnter={() => setPreviewUid(item.uid)}
                    onFocus={() => setPreviewUid(item.uid)}
                    onClick={() => setPreviewUid(item.uid)}
                  >
                    <span style={{ color: RARITY_COLORS[item.rarity] }}>{slotIcon(item)}</span>
                    {count > 1 && <span className="stack-badge">×{count}</span>}
                    {equipped && <span className="equipped-badge">E</span>}
                    {!fits && <span className="lock-badge"><Lock size={10} /></span>}
                  </button>
                );
              })}
            </div>

            {preview ? (
              <div className="inventory-detail">
                <div>
                  <div className="item-name" style={{ color: RARITY_COLORS[preview.rarity] }}>
                    {preview.name}{preview.upgradeLevel > 0 ? ` +${preview.upgradeLevel}` : ''}
                  </div>
                  <div className="item-sub">
                    {RARITY_LABELS[preview.rarity]} · {SLOT_LABELS[preview.slot]} · Nv.{preview.levelReq}
                    {preview.atk ? ` · ATQ ${preview.atk}` : ''}
                    {preview.def ? ` · DEF ${preview.def}` : ''}
                    {preview.hp ? ` · HP ${preview.hp}` : ''}
                    {preview.crit ? ` · Crítico ${Math.round(preview.crit * 100)}%` : ''}
                    {preview.range ? ` · Alcance +${preview.range}m` : ''}
                  </div>
                  <div className="item-sub">
                    {preview.classes
                      ? `Classes: ${preview.classes.map((c) => CLASSES[c].name).join(', ')}`
                      : 'Todas as classes'}
                    {!itemFitsClass(preview, save.classId) &&
                      ` — incompatível com ${cls.name} (mantido na mochila)`}
                    {preview.levelReq > save.level && ` — requer Nv.${preview.levelReq}`}
                  </div>
                </div>
                <div className="item-actions">
                  <button className="btn" onClick={() => onUpgradeItem(preview.uid)}>
                    Forjar ({50 * (preview.upgradeLevel + 1)}g)
                  </button>
                  {save.equipped[preview.slot]?.uid === preview.uid ? (
                    <button className="btn btn-auto-on" onClick={() => onUnequipItem(preview.slot)}>
                      Desequipar
                    </button>
                  ) : (
                    <button
                      className="btn btn-amber"
                      disabled={!itemFitsClass(preview, save.classId) || preview.levelReq > save.level}
                      onClick={() => onEquipItem(preview)}
                    >
                      Equipar
                    </button>
                  )}
                </div>
              </div>
            ) : (
              <div className="inventory-detail empty">
                Passa o cursor ou toca num item para ver o delta de ATQ, Crítico e Alcance.
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
