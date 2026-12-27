import * as THREE from 'three';

/**
 * VfxFlipbookPlayer — toca uma linha de uma folha de efeitos (grelha de
 * frames, fundo preto) como sprite billboard em blending aditivo/screen:
 * o preto desaparece e só o brilho do efeito soma à cena.
 *
 * Uso: `new VfxFlipbookPlayer(tex, { row, fps, loop })`, adicionar
 * `player.sprite` à cena e chamar `update(dt)` (ou `setProgress(0..1)`
 * quando quem manda é o TTL do evento). `dispose()` liberta o clone da
 * textura e o material — nunca a folha partilhada.
 */
export interface VfxFlipbookOptions {
  /** Linha da folha (0 = primeira habilidade). */
  row: number;
  /** Frames por segundo (default 14 ≈ 6 frames em 0,43s). */
  fps?: number;
  /** Repete em vez de parar no último frame (ex.: espírito/pet). */
  loop?: boolean;
  /** Colunas/linhas da folha (default: 6 frames x 4 habilidades). */
  cols?: number;
  rows?: number;
  /** Blending aditivo (default true); false = normal com alpha. */
  additive?: boolean;
  opacity?: number;
}

export class VfxFlipbookPlayer {
  readonly sprite: THREE.Sprite;
  private readonly map: THREE.Texture;
  private readonly row: number;
  private readonly fps: number;
  private readonly loop: boolean;
  private readonly cols: number;
  private readonly rows: number;
  private elapsed = 0;
  private frame = -1;

  constructor(sheet: THREE.Texture, opts: VfxFlipbookOptions) {
    this.cols = opts.cols ?? 6;
    this.rows = opts.rows ?? 4;
    this.row = Math.max(0, Math.min(this.rows - 1, opts.row));
    this.fps = opts.fps ?? 14;
    this.loop = opts.loop ?? false;
    // Clone: cada instância tem o seu offset de frame sem mexer na folha.
    this.map = sheet.clone();
    this.map.needsUpdate = true;
    this.map.repeat.set(1 / this.cols, 1 / this.rows);
    this.sprite = new THREE.Sprite(new THREE.SpriteMaterial({
      map: this.map,
      transparent: true,
      depthWrite: false,
      opacity: opts.opacity ?? 1,
      blending: opts.additive === false ? THREE.NormalBlending : THREE.AdditiveBlending,
    }));
    this.sprite.renderOrder = 10;
    this.setFrame(0);
  }

  get material(): THREE.SpriteMaterial {
    return this.sprite.material as THREE.SpriteMaterial;
  }

  /** Avança pelo relógio; devolve true quando terminou (sem loop). */
  update(dt: number): boolean {
    this.elapsed += dt;
    const raw = Math.floor(this.elapsed * this.fps);
    if (this.loop) {
      this.setFrame(raw % this.cols);
      return false;
    }
    this.setFrame(Math.min(this.cols - 1, raw));
    return raw >= this.cols;
  }

  /** Posiciona pelo progresso 0..1 do evento (TTL), ignorando o fps. */
  setProgress(progress: number) {
    const p = Math.max(0, Math.min(1, progress));
    const raw = Math.floor(p * this.cols);
    this.setFrame(this.loop ? raw % this.cols : Math.min(this.cols - 1, raw));
  }

  setFrame(frame: number) {
    if (frame === this.frame) return;
    this.frame = frame;
    this.map.offset.set(frame / this.cols, 1 - (this.row + 1) / this.rows);
  }

  dispose() {
    this.map.dispose();
    this.material.dispose();
  }
}
