import React, { useEffect, useRef, useState } from 'react';
import { CLASSES, ITEM_POOL, itemFitsClass } from './core/catalog';
import {
  computeCombatStats, createVfx, expForNextLevel, getZone, loadSave, persistSave,
  rollDrop, spawnZoneEntities, spawnZoneResources,
} from './core/gameState';
import type { ClassId, EquipSlot, InventoryItem, ResourceNode, VfxEvent, WorldEntity } from './core/types';
import type { PlayerSave } from './core/gameState';
import { IsoWorldRenderer } from './engine/IsoWorldRenderer';
import { HUD } from './ui/HUD';

interface Sim {
  px: number; pz: number; rotY: number;
  moveTarget: { x: number; z: number } | null;
  keys: Set<string>;
  basicCd: number; attackAnim: number; summonTimer: number; playerHitFlash: number;
  entities: WorldEntity[]; resources: ResourceNode[]; vfx: VfxEvent[];
}

export default function App() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const rendererRef = useRef<IsoWorldRenderer | null>(null);

  const [save, setSave] = useState<PlayerSave>(() => loadSave());
  const saveRef = useRef(save);
  /** Única via de escrita do save: mantém ref, localStorage e estado em sincronia. */
  const commitSave = (next: PlayerSave) => {
    saveRef.current = next;
    persistSave(next);
    setSave(next);
  };

  const initialStats = computeCombatStats(save);
  const [hp, setHp] = useState(initialStats.maxHp);
  const [mp, setMp] = useState(initialStats.maxMp);
  // hpRef/mpRef são a fonte no tick (regen/dano/cura); o estado só sincroniza
  // no HUD timer, para não re-renderizar a cada frame.
  const hpRef = useRef(initialStats.maxHp);
  const mpRef = useRef(initialStats.maxMp);

  const [autoHunt, setAutoHunt] = useState(true);
  const autoHuntRef = useRef(autoHunt);
  autoHuntRef.current = autoHunt;

  const [cooldowns, setCooldowns] = useState<Record<string, number>>({});
  const cooldownsRef = useRef<Record<string, number>>({});

  const [selectedUid, setSelectedUid] = useState<string | null>(null);
  const selectedUidRef = useRef<string | null>(null);
  const selectUid = (uid: string | null) => {
    selectedUidRef.current = uid;
    setSelectedUid(uid);
  };

  const [playerPos, setPlayerPos] = useState({ x: 0, z: 0 });
  const [worldTick, setWorldTick] = useState(0);

  const [combatLog, setCombatLog] = useState<string[]>([
    'Bem-vindo ao Idle RPG Novo (isométrico 3D).',
    'WASD/setas ou clique no chão para mover. 1-4 habilidades, R rajada, Q poção, I inventário, E gira a câmera.',
  ]);
  const pushLog = (msg: string) => {
    setCombatLog((prev) => [...prev.slice(-14), msg]);
  };

  const simRef = useRef<Sim>({
    px: 0, pz: 0, rotY: 0, moveTarget: null, keys: new Set<string>(),
    basicCd: 0, attackAnim: 0, summonTimer: 0, playerHitFlash: 0,
    entities: spawnZoneEntities(save.zoneId),
    resources: spawnZoneResources(),
    vfx: [],
  });

  // Progresso offline ao iniciar (máx. 4h), aplicado uma única vez.
  const offlineAppliedRef = useRef(false);
  useEffect(() => {
    if (offlineAppliedRef.current) return;
    offlineAppliedRef.current = true;
    const current = saveRef.current;
    const elapsedSec = Math.min(3600 * 4, Math.floor((Date.now() - current.lastSavedAt) / 1000));
    if (elapsedSec > 30) {
      const gainedExp = Math.floor(elapsedSec * (3 + current.level * 1.5));
      const gainedGold = Math.floor(elapsedSec * (1.5 + current.level * 0.8));
      commitSave({ ...current, exp: current.exp + gainedExp, gold: current.gold + gainedGold });
      pushLog(`Progresso offline (${Math.floor(elapsedSec / 60)}m): +${gainedExp} EXP, +${gainedGold} Ouro.`);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const grantRewards = (expGain: number, goldGain: number, isBoss: boolean) => {
    const prev = saveRef.current;
    let { level, exp, gold, statPoints, kills } = prev;
    exp += expGain;
    gold += goldGain;
    kills += 1;
    while (exp >= expForNextLevel(level)) {
      exp -= expForNextLevel(level);
      level += 1;
      statPoints += 3;
      simRef.current.vfx.push(createVfx('levelup', simRef.current.px, simRef.current.pz, '#fbbf24', 2.8));
      pushLog(`Subiu para o Nível ${level}! (+3 pontos de atributo)`);
    }
    const drop = rollDrop(level, isBoss);
    const inventory = [...prev.inventory];
    if (drop && inventory.length < 30) {
      inventory.push(drop);
      pushLog(`Drop obtido: ${drop.name} (${drop.rarity.toUpperCase()})`);
    }
    commitSave({ ...prev, level, exp, gold, statPoints, kills, inventory });
  };

  const applyDamageToEntity = (
    ent: WorldEntity, rawDmg: number, isCrit: boolean, color: string, quiet = false,
    fx?: { fxClass: ClassId; fxRow: number },
  ) => {
    const finalDmg = Math.max(1, Math.round(rawDmg - ent.def * 0.45));
    ent.hp -= finalDmg;
    ent.hitFlash = 0.16;
    // Hit-flash: flipbook curto da linha da habilidade sobre o alvo.
    if (fx) {
      simRef.current.vfx.push(createVfx('slash', ent.x, ent.z, color, 1.15, undefined, undefined, {
        ttl: 0.3, fxClass: fx.fxClass, fxRow: fx.fxRow, fxMode: 'impact',
      }));
    } else if (!quiet) {
      simRef.current.vfx.push(createVfx('slash', ent.x, ent.z, isCrit ? '#fbbf24' : color, 1.4));
    }
    if (ent.hp <= 0 && ent.state !== 'dead') {
      ent.hp = 0;
      ent.state = 'dead';
      ent.respawnTimer = ent.isBoss ? 18 : 7;
      pushLog(`Derrotou ${ent.name} (+${ent.exp} EXP, +${ent.gold}g)${isCrit ? ' [CRÍTICO]' : ''}`);
      grantRewards(ent.exp, ent.gold, ent.isBoss);
    }
  };

  const castSkill = (skillIdx: number) => {
    const s = saveRef.current;
    const cls = CLASSES[s.classId];
    const skill = cls.skills[skillIdx];
    if (!skill) return;
    if ((cooldownsRef.current[skill.id] || 0) > 0) return;
    if (mpRef.current < skill.manaCost) return;

    const sim = simRef.current;
    const stats = computeCombatStats(s);
    const target =
      sim.entities.find((e) => e.uid === selectedUidRef.current && e.state !== 'dead') ||
      sim.entities.find(
        (e) => e.state !== 'dead' && Math.hypot(e.x - sim.px, e.z - sim.pz) <= skill.range,
      );
    if (!target && !skill.healPct && !skill.summon) return;

    mpRef.current = Math.max(0, mpRef.current - skill.manaCost);
    cooldownsRef.current[skill.id] = skill.cooldown;
    sim.attackAnim = 1;

    // Efeito animado da folha de habilidades da classe (quando existe);
    // substitui o VFX genérico desta habilidade.
    const hasFx = skill.fxRow !== undefined && skill.fxMode !== undefined;
    if (hasFx && skill.fxMode !== 'self') {
      // Flipbook de conjuração no herói antes do corte/projétil/impacto.
      sim.vfx.push(createVfx('nova', sim.px, sim.pz, skill.color, 1.5, undefined, undefined, {
        ttl: 0.34, fxClass: s.classId, fxRow: skill.fxRow, fxMode: 'self',
      }));
    }
    if (hasFx) {
      const mode = skill.fxMode;
      const atTarget = mode === 'impact' || mode === 'aoe';
      const fxX = atTarget && target ? target.x : sim.px;
      const fxZ = atTarget && target ? target.z : sim.pz;
      sim.vfx.push(createVfx(
        mode === 'projectile' ? 'projectile' : 'nova',
        fxX, fxZ, skill.color,
        skill.aoeRadius ?? 2.2,
        target?.x, target?.z,
        {
          ttl: mode === 'projectile' ? 0.5 : 0.68,
          fxClass: s.classId, fxRow: skill.fxRow, fxMode: mode,
        },
      ));
    }

    if (skill.healPct) {
      const heal = Math.round(stats.maxHp * skill.healPct);
      hpRef.current = Math.min(stats.maxHp, hpRef.current + heal);
      if (!hasFx) sim.vfx.push(createVfx('heal', sim.px, sim.pz, skill.color, 2.2));
      pushLog(`${skill.name}: +${heal} HP restaurado.`);
    }
    if (skill.summon) {
      sim.summonTimer = 16;
      if (!hasFx) sim.vfx.push(createVfx('nova', sim.px, sim.pz, skill.color, 2.5));
      pushLog(`${skill.name}: Guardião Espectral invocado!`);
    }
    if (skill.aoeRadius) {
      const cx = target ? target.x : sim.px;
      const cz = target ? target.z : sim.pz;
      if (!hasFx) sim.vfx.push(createVfx('nova', cx, cz, skill.color, skill.aoeRadius));
      for (const ent of sim.entities) {
        if (ent.state === 'dead') continue;
        if (Math.hypot(ent.x - cx, ent.z - cz) <= skill.aoeRadius) {
          const isCrit = Math.random() < stats.critChance;
          const dmg = stats.atk * skill.damageMult * (isCrit ? stats.critDamage : 1);
          applyDamageToEntity(ent, dmg, isCrit, skill.color, hasFx,
            hasFx ? { fxClass: s.classId, fxRow: skill.fxRow as number } : undefined);
        }
      }
    } else if (target) {
      if (!hasFx) {
        sim.vfx.push(createVfx('projectile', sim.px, sim.pz, skill.color, 1.2, target.x, target.z));
      }
      const isCrit = Math.random() < stats.critChance;
      const dmg = stats.atk * skill.damageMult * (isCrit ? stats.critDamage : 1);
      applyDamageToEntity(target, dmg, isCrit, skill.color, hasFx,
        hasFx ? { fxClass: s.classId, fxRow: skill.fxRow as number } : undefined);
    }
  };
  const castSkillRef = useRef(castSkill);
  castSkillRef.current = castSkill;

  /** [R] Rajada: explosão em área à volta do alvo/herói, sem partir a barra 1-4. */
  const castUltimate = () => {
    const s = saveRef.current;
    const cls = CLASSES[s.classId];
    const skill = cls.skills[3];
    if (!skill || (cooldownsRef.current.ultimate || 0) > 0 || mpRef.current < 30) return;
    const sim = simRef.current;
    const stats = computeCombatStats(s);
    const target = sim.entities.find(
      (e) => e.uid === selectedUidRef.current && e.state !== 'dead',
    );
    const cx = target ? target.x : sim.px;
    const cz = target ? target.z : sim.pz;
    mpRef.current = Math.max(0, mpRef.current - 30);
    cooldownsRef.current.ultimate = 8;
    sim.attackAnim = 1;
    if (skill.fxRow !== undefined) {
      sim.vfx.push(createVfx('nova', sim.px, sim.pz, skill.color, 1.7, undefined, undefined, {
        ttl: 0.36, fxClass: s.classId, fxRow: skill.fxRow, fxMode: 'self',
      }));
      sim.vfx.push(createVfx('nova', cx, cz, skill.color, 4.4, undefined, undefined, {
        ttl: 0.75, fxClass: s.classId, fxRow: skill.fxRow, fxMode: 'aoe',
      }));
    } else {
      sim.vfx.push(createVfx('nova', cx, cz, skill.color, 4.4));
    }
    let hits = 0;
    for (const ent of sim.entities) {
      if (ent.state === 'dead') continue;
      if (Math.hypot(ent.x - cx, ent.z - cz) <= 4.4) {
        hits += 1;
        const isCrit = Math.random() < stats.critChance;
        applyDamageToEntity(ent, stats.atk * 2.3 * (isCrit ? stats.critDamage : 1), isCrit, skill.color, true,
          skill.fxRow !== undefined ? { fxClass: s.classId, fxRow: skill.fxRow } : undefined);
      }
    }
    pushLog(`Rajada [R] de ${cls.name} atingiu ${hits} inimigo(s).`);
  };
  const castUltimateRef = useRef(castUltimate);
  castUltimateRef.current = castUltimate;

  const usePotion = () => {
    const stats = computeCombatStats(saveRef.current);
    hpRef.current = Math.min(stats.maxHp, hpRef.current + Math.round(stats.maxHp * 0.45));
    mpRef.current = Math.min(stats.maxMp, mpRef.current + Math.round(stats.maxMp * 0.35));
    simRef.current.vfx.push(createVfx('heal', simRef.current.px, simRef.current.pz, '#f43f5e', 1.8));
    pushLog('Poção de Vitalidade utilizada.');
  };
  const usePotionRef = useRef(usePotion);
  usePotionRef.current = usePotion;

  // Teclado: WASD/setas mover, 1-4 habilidades, Q poção, E girar câmera.
  // Nota: Q é poção (como no HUD); girar para a esquerda fica no botão da HUD.
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      simRef.current.keys.add(k);
      if (k === '1') castSkillRef.current(0);
      if (k === '2') castSkillRef.current(1);
      if (k === '3') castSkillRef.current(2);
      if (k === '4') castSkillRef.current(3);
      if (k === 'q') usePotionRef.current();
      if (k === 'r') castUltimateRef.current();
      if (k === 'e') rendererRef.current?.rotateCamera(1);
    };
    const onKeyUp = (e: KeyboardEvent) => {
      simRef.current.keys.delete(e.key.toLowerCase());
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, []);

  // Loop principal: simulação + render Three.js.
  useEffect(() => {
    if (!mountRef.current) return;
    const renderer = new IsoWorldRenderer(mountRef.current);
    rendererRef.current = renderer;
    let lastTime = performance.now();
    let rafId = 0;
    let hudTimer = 0;
    let cdDirty = false;

    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;
      const timeSec = now / 1000;
      const sim = simRef.current;
      const s = saveRef.current;
      const cls = CLASSES[s.classId];
      const stats = computeCombatStats(s);

      hpRef.current = Math.min(stats.maxHp, hpRef.current + stats.maxHp * 0.015 * dt);
      mpRef.current = Math.min(stats.maxMp, mpRef.current + stats.maxMp * 0.04 * dt);

      for (const k of Object.keys(cooldownsRef.current)) {
        const cd = cooldownsRef.current[k] ?? 0;
        if (cd > 0) {
          cooldownsRef.current[k] = Math.max(0, cd - dt);
          cdDirty = true;
        }
      }

      sim.basicCd = Math.max(0, sim.basicCd - dt);
      sim.attackAnim = Math.max(0, sim.attackAnim - dt * 2.8);
      sim.summonTimer = Math.max(0, sim.summonTimer - dt);
      sim.playerHitFlash = Math.max(0, sim.playerHitFlash - dt * 3.2);

      // Movimento WASD/setas alinhado ao ângulo atual da câmara:
      // forward = (-cosA, -sinA), right = (sinA, -cosA).
      let fwd = 0;
      let side = 0;
      if (sim.keys.has('w') || sim.keys.has('arrowup')) fwd += 1;
      if (sim.keys.has('s') || sim.keys.has('arrowdown')) fwd -= 1;
      if (sim.keys.has('d') || sim.keys.has('arrowright')) side += 1;
      if (sim.keys.has('a') || sim.keys.has('arrowleft')) side -= 1;
      const camAngle = renderer.getCameraAngleRad();
      const cosA = Math.cos(camAngle);
      const sinA = Math.sin(camAngle);
      const vx = -cosA * fwd + sinA * side;
      const vz = -sinA * fwd - cosA * side;

      let moving = false;
      if (vx !== 0 || vz !== 0) {
        sim.moveTarget = null;
        const len = Math.hypot(vx, vz);
        sim.px += (vx / len) * stats.spd * dt;
        sim.pz += (vz / len) * stats.spd * dt;
        sim.rotY = Math.atan2(vx, vz);
        moving = true;
      } else if (sim.moveTarget) {
        const dx = sim.moveTarget.x - sim.px;
        const dz = sim.moveTarget.z - sim.pz;
        const dist = Math.hypot(dx, dz);
        if (dist > 0.25) {
          sim.px += (dx / dist) * stats.spd * dt;
          sim.pz += (dz / dist) * stats.spd * dt;
          sim.rotY = Math.atan2(dx, dz);
          moving = true;
        } else {
          sim.moveTarget = null;
        }
      }
      sim.px = Math.max(-46, Math.min(46, sim.px));
      sim.pz = Math.max(-46, Math.min(46, sim.pz));

      // Auto-Hunt & combate híbrido.
      let target = sim.entities.find(
        (e) => e.uid === selectedUidRef.current && e.state !== 'dead',
      );
      if (!target && autoHuntRef.current) {
        let bestDist = Infinity;
        for (const ent of sim.entities) {
          if (ent.state === 'dead') continue;
          const d = Math.hypot(ent.x - sim.px, ent.z - sim.pz);
          if (d < bestDist) { bestDist = d; target = ent; }
        }
        if (target && selectedUidRef.current !== target.uid) selectUid(target.uid);
      }

      if (target && autoHuntRef.current && !moving && !sim.moveTarget) {
        const dx = target.x - sim.px;
        const dz = target.z - sim.pz;
        const dist = Math.hypot(dx, dz);
        sim.rotY = Math.atan2(dx, dz);
        if (dist > stats.attackRange * 0.9) {
          sim.px += (dx / dist) * stats.spd * dt;
          sim.pz += (dz / dist) * stats.spd * dt;
          moving = true;
        } else {
          for (let i = 0; i < cls.skills.length; i++) {
            const sk = cls.skills[i];
            if (sk && (cooldownsRef.current[sk.id] || 0) <= 0 && mpRef.current >= sk.manaCost) {
              castSkillRef.current(i);
              break;
            }
          }
          if (sim.basicCd <= 0 && target.state !== 'dead') {
            sim.basicCd = 1.05;
            sim.attackAnim = 1;
            const isCrit = Math.random() < stats.critChance;
            const dmg = stats.atk * (isCrit ? stats.critDamage : 1)
              + (sim.summonTimer > 0 ? stats.atk * 0.45 : 0);
            if (stats.attackRange > 4) {
              sim.vfx.push(createVfx('projectile', sim.px, sim.pz, cls.accentColor, 1, target.x, target.z));
            }
            applyDamageToEntity(target, dmg, isCrit, cls.accentColor, false,
              cls.skills[0]?.fxRow !== undefined
                ? { fxClass: s.classId, fxRow: cls.skills[0].fxRow }
                : undefined);
          }
        }
      }

      // Coleta automática ao passar perto de minérios/ervas.
      for (const res of sim.resources) {
        if (res.charges <= 0) {
          res.respawnTimer -= dt;
          if (res.respawnTimer <= 0) res.charges = 3;
          continue;
        }
        if (Math.hypot(res.x - sim.px, res.z - sim.pz) < 1.5) {
          res.charges -= 1;
          if (res.charges <= 0) res.respawnTimer = 14;
          const prev = saveRef.current;
          commitSave({
            ...prev,
            materials: {
              ironOre: prev.materials.ironOre + (res.type === 'ore' ? 1 : 0),
              arcaneHerb: prev.materials.arcaneHerb + (res.type === 'herb' ? 1 : 0),
            },
            professions: {
              ...prev.professions,
              mining: res.type === 'ore' ? prev.professions.mining + 1 : prev.professions.mining,
              herbalism: res.type === 'herb' ? prev.professions.herbalism + 1 : prev.professions.herbalism,
            },
          });
          pushLog(`Coletou ${res.name}!`);
        }
      }

      // IA dos monstros.
      for (const ent of sim.entities) {
        ent.hitFlash = Math.max(0, ent.hitFlash - dt);
        if (ent.state === 'dead') {
          ent.respawnTimer -= dt;
          if (ent.respawnTimer <= 0) {
            ent.state = 'idle';
            ent.hp = ent.maxHp;
            ent.x = ent.spawnX;
            ent.z = ent.spawnZ;
          }
          continue;
        }
        const dx = sim.px - ent.x;
        const dz = sim.pz - ent.z;
        const dist = Math.hypot(dx, dz);
        ent.attackTimer = Math.max(0, ent.attackTimer - dt);
        if (dist <= entAggro(ent)) {
          ent.rotY = Math.atan2(dx, dz);
          if (dist > 1.9) {
            ent.x += (dx / dist) * 2.8 * dt;
            ent.z += (dz / dist) * 2.8 * dt;
          } else if (ent.attackTimer <= 0) {
            ent.attackTimer = 1.6;
            const dmg = Math.max(1, Math.round(ent.atk - stats.def * 0.4));
            hpRef.current -= dmg;
            sim.playerHitFlash = 1;
            if (hpRef.current <= 0) {
              sim.px = 0;
              sim.pz = 0;
              sim.moveTarget = null;
              hpRef.current = stats.maxHp;
              pushLog('Você caiu em combate e retornou ao ponto seguro!');
            }
          }
        }
      }

      for (const v of sim.vfx) v.ttl -= dt;
      sim.vfx = sim.vfx.filter((v) => v.ttl > 0);

      renderer.updateAndRender(
        {
          player: {
            x: sim.px, z: sim.pz, rotY: sim.rotY, moving,
            attackAnim: sim.attackAnim, classDef: cls, hitFlash: sim.playerHitFlash,
            summonActive: sim.summonTimer > 0,
          },
          entities: sim.entities,
          resources: sim.resources,
          selectedUid: selectedUidRef.current,
          vfx: sim.vfx,
          zone: getZone(s.zoneId),
        },
        timeSec,
      );

      hudTimer += dt;
      if (hudTimer > 0.1) {
        hudTimer = 0;
        setHp(hpRef.current);
        setMp(mpRef.current);
        if (cdDirty) {
          cdDirty = false;
          setCooldowns({ ...cooldownsRef.current });
        }
        setPlayerPos({ x: sim.px, z: sim.pz });
        setWorldTick((t) => t + 1);
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(rafId);
      renderer.dispose();
      rendererRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleCanvasClick = (e: React.MouseEvent) => {
    const worldPos = rendererRef.current?.screenToWorld(e.clientX, e.clientY);
    if (!worldPos) return;
    const clickedMonster = simRef.current.entities.find(
      (ent) => ent.state !== 'dead'
        && Math.hypot(ent.x - worldPos.x, ent.z - worldPos.z) <= 1.5 * ent.scale,
    );
    if (clickedMonster) {
      selectUid(clickedMonster.uid);
      simRef.current.moveTarget = { x: clickedMonster.x, z: clickedMonster.z };
    } else {
      simRef.current.moveTarget = { x: worldPos.x, z: worldPos.z };
    }
  };

  const handleWheel = (e: React.WheelEvent) => {
    rendererRef.current?.adjustZoom(e.deltaY > 0 ? 1.5 : -1.5);
  };

  const handleChangeZone = (zoneId: string) => {
    simRef.current.px = 0;
    simRef.current.pz = 0;
    simRef.current.moveTarget = null;
    simRef.current.entities = spawnZoneEntities(zoneId);
    simRef.current.resources = spawnZoneResources();
    simRef.current.vfx = [];
    selectUid(null);
    commitSave({ ...saveRef.current, zoneId });
    pushLog(`Viajou para ${getZone(zoneId).name}.`);
  };

  const handleSwitchClass = (classId: ClassId) => {
    commitSave({ ...saveRef.current, classId });
    const stats = computeCombatStats(saveRef.current);
    hpRef.current = stats.maxHp;
    mpRef.current = stats.maxMp;
    setHp(stats.maxHp);
    setMp(stats.maxMp);
    pushLog(`Classe alterada para ${CLASSES[classId].name}.`);
  };

  const handleAllocateStat = (stat: 'str' | 'agi' | 'int' | 'vit') => {
    const prev = saveRef.current;
    if (prev.statPoints <= 0) return;
    commitSave({
      ...prev,
      statPoints: prev.statPoints - 1,
      bonusStats: { ...prev.bonusStats, [stat]: prev.bonusStats[stat] + 1 },
    });
  };

  const handleEquipItem = (item: InventoryItem) => {
    const prev = saveRef.current;
    if (!itemFitsClass(item, prev.classId)) {
      pushLog(`${item.name} não é compatível com ${CLASSES[prev.classId].name} (item mantido na mochila).`);
      return;
    }
    if (item.levelReq > prev.level) {
      pushLog(`${item.name} requer Nv.${item.levelReq}.`);
      return;
    }
    commitSave({ ...prev, equipped: { ...prev.equipped, [item.slot]: item } });
    pushLog(`Equipou ${item.name}.`);
  };

  const handleUnequipItem = (slot: EquipSlot) => {
    const prev = saveRef.current;
    const item = prev.equipped[slot];
    if (!item) return;
    const equipped = { ...prev.equipped };
    delete equipped[slot];
    commitSave({ ...prev, equipped });
    pushLog(`Desequipou ${item.name} (continua na mochila).`);
  };

  const handleUpgradeItem = (uid: string) => {
    const prev = saveRef.current;
    const idx = prev.inventory.findIndex((i) => i.uid === uid);
    if (idx === -1) return;
    const item = prev.inventory[idx];
    if (!item) return;
    const cost = 50 * (item.upgradeLevel + 1);
    if (prev.gold < cost) return;
    const upgraded = { ...item, upgradeLevel: item.upgradeLevel + 1 };
    const inventory = [...prev.inventory];
    inventory[idx] = upgraded;
    const equipped = { ...prev.equipped };
    if (equipped[item.slot]?.uid === uid) equipped[item.slot] = upgraded;
    commitSave({ ...prev, gold: prev.gold - cost, inventory, equipped });
  };

  const handleCraftItem = () => {
    const prev = saveRef.current;
    if (prev.materials.ironOre < 3 || prev.inventory.length >= 30) return;
    const base = ITEM_POOL[
      Math.min(ITEM_POOL.length - 1, Math.floor(prev.professions.smithing / 2) + 2)
    ];
    if (!base) return;
    const crafted: InventoryItem = {
      ...base, rarity: 'rare', uid: `craft_${Date.now()}`, upgradeLevel: 1,
    };
    commitSave({
      ...prev,
      materials: { ...prev.materials, ironOre: prev.materials.ironOre - 3 },
      professions: { ...prev.professions, smithing: prev.professions.smithing + 1 },
      inventory: [...prev.inventory, crafted],
    });
  };

  const selectedTarget = simRef.current.entities.find((e) => e.uid === selectedUid) || null;
  void worldTick;

  return (
    <div className="game-root">
      <div
        ref={mountRef}
        className="game-canvas"
        onClick={handleCanvasClick}
        onWheel={handleWheel}
      />
      <HUD
        save={save}
        hp={hp}
        mp={mp}
        cooldowns={cooldowns}
        autoHunt={autoHunt}
        selectedTarget={selectedTarget}
        combatLog={combatLog}
        playerPos={playerPos}
        entities={simRef.current.entities}
        resources={simRef.current.resources}
        onToggleAutoHunt={() => setAutoHunt((v) => !v)}
        onCastSkill={castSkill}
        onUsePotion={usePotion}
        onRotateCamera={(dir) => rendererRef.current?.rotateCamera(dir)}
        onZoom={(delta) => rendererRef.current?.adjustZoom(delta)}
        onChangeZone={handleChangeZone}
        onSwitchClass={handleSwitchClass}
        onAllocateStat={handleAllocateStat}
        onEquipItem={handleEquipItem}
        onUnequipItem={handleUnequipItem}
        onCastUltimate={castUltimate}
        onUpgradeItem={handleUpgradeItem}
        onCraftItem={handleCraftItem}
      />
    </div>
  );
}

function entAggro(ent: WorldEntity): number {
  return ent.isBoss ? 10 : 7.5;
}
