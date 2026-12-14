import Phaser from 'phaser';
import { CAT_CATALOG, CatColor, GAME_HEIGHT, GAME_WIDTH } from '../constants';
import { createGlossyButton, drawGridBackground, drawHudPanel } from '../kawaiiArtwork';
import { sound } from '../audio';
import { loadSave, writeSave } from '../storage';

const FONT_FAMILY = 'Fredoka, sans-serif';
const ROWS = 8;
const COLS = 8;
const CELL = 50;
const BOARD_X = (GAME_WIDTH - COLS * CELL) / 2;
const BOARD_Y = 210;

const GEM_TYPES = [
  'gem_ruby',
  'gem_sapphire',
  'gem_emerald',
  'gem_amethyst',
  'gem_citrine',
  'gem_diamond',
] as const;

type GemKey = (typeof GEM_TYPES)[number];
type SpecialKind = 'none' | 'lineH' | 'lineV' | 'bomb' | 'prism';

interface GemTile {
  color: GemKey;
  special: SpecialKind;
  rescuedCat?: CatColor;
  container: Phaser.GameObjects.Container;
  sprite: Phaser.GameObjects.Image;
  badge: Phaser.GameObjects.Graphics | null;
}

interface RoundConfig {
  round: number;
  gemCount: number;
  moves: number;
  targetScore: number;
  iceTiles: number;
  crates: number;
  featuredCat: CatColor;
  catGoal: number;
}

function getRoundConfig(round: number): RoundConfig {
  const gemCount = round >= 3 ? 6 : 5;
  const moves = Math.max(16, 22 - Math.floor((round - 1) / 3));
  const targetScore = 1100 + (round - 1) * 750;
  const iceTiles = round >= 2 ? Math.min(18, 4 + (round - 2) * 3) : 0;
  const crates = round >= 4 ? Math.min(8, (round - 3) * 2) : 0;
  const featuredCat = CAT_CATALOG[(round - 1) % CAT_CATALOG.length].id;
  const catGoal = Math.min(4, 2 + Math.floor((round - 1) / 2));
  return { round, gemCount, moves, targetScore, iceTiles, crates, featuredCat, catGoal };
}

export class GemCrushScene extends Phaser.Scene {
  private grid: (GemTile | null)[][] = [];
  private iceGrid: number[][] = [];
  private crateGrid: boolean[][] = [];
  private obstacleLayer!: Phaser.GameObjects.Container;
  private gemsLayer!: Phaser.GameObjects.Container;
  private fxLayer!: Phaser.GameObjects.Container;
  private selectRing!: Phaser.GameObjects.Graphics;

  private round = 1;
  private cfg!: RoundConfig;
  private score = 0;
  private movesLeft = 18;
  private iceLeft = 0;
  private cratesLeft = 0;
  private rescuedCount = 0;
  private rescuedList: CatColor[] = [];
  private busy = false;
  private ended = false;
  private selectedCell: { r: number; c: number } | null = null;
  private dragStartCell: { r: number; c: number; x: number; y: number } | null = null;
  private idleMs = 0;
  private hintTween: Phaser.Tweens.Tween | null = null;
  private hintTile: GemTile | null = null;

  private scoreText!: Phaser.GameObjects.Text;
  private movesText!: Phaser.GameObjects.Text;
  private goalText!: Phaser.GameObjects.Text;

  constructor() {
    super('GemCrushScene');
  }

  init(data?: { round?: number }): void {
    this.round = data?.round && data.round >= 1 ? data.round : 1;
  }

  create(): void {
    this.cfg = getRoundConfig(this.round);
    this.score = 0;
    this.movesLeft = this.cfg.moves;
    this.rescuedCount = 0;
    this.rescuedList = [];
    this.busy = false;
    this.ended = false;
    this.selectedCell = null;
    this.dragStartCell = null;
    this.idleMs = 0;

    drawGridBackground(this, true);
    this.buildHud();
    this.buildBoard();
    this.populateInitialBoard();
    this.setupInput();
  }

  private buildHud(): void {
    drawHudPanel(this, GAME_WIDTH / 2, 54, GAME_WIDTH - 24, 86, 0xff8bb7);

    createGlossyButton(this, {
      x: 58,
      y: 42,
      width: 78,
      height: 36,
      label: '← SALIR',
      fillColor: 0xff6b9e,
      topHighlight: 0xffc4d9,
      fontSize: 13,
      onClick: () => {
        sound.playClick();
        this.scene.start('MenuScene');
      },
    });

    this.add
      .text(GAME_WIDTH / 2 + 8, 30, `GEMAS · NIVEL ${this.cfg.round}`, {
        fontFamily: FONT_FAMILY,
        fontSize: '21px',
        fontStyle: 'bold',
        color: '#ffffff',
        stroke: '#2c1847',
        strokeThickness: 5,
      })
      .setOrigin(0.5);

    this.add
      .image(118, 44, `cat_${this.cfg.featuredCat}_sticker`)
      .setDisplaySize(30, 30);

    this.movesText = this.add
      .text(GAME_WIDTH - 26, 32, `Mov: ${this.movesLeft}`, {
        fontFamily: FONT_FAMILY,
        fontSize: '18px',
        fontStyle: 'bold',
        color: '#ffe066',
        stroke: '#2c1847',
        strokeThickness: 4,
      })
      .setOrigin(1, 0.5);

    this.scoreText = this.add
      .text(28, 74, `Puntos: 0 / ${this.cfg.targetScore}`, {
        fontFamily: FONT_FAMILY,
        fontSize: '15px',
        fontStyle: 'bold',
        color: '#a8f5ff',
      })
      .setOrigin(0, 0.5);

    this.goalText = this.add
      .text(GAME_WIDTH - 28, 74, '', {
        fontFamily: FONT_FAMILY,
        fontSize: '14px',
        fontStyle: 'bold',
        color: '#ffd2e6',
      })
      .setOrigin(1, 0.5);

    // Quick legend bar below board
    drawHudPanel(this, GAME_WIDTH / 2, BOARD_Y + ROWS * CELL + 64, GAME_WIDTH - 28, 86, 0xb983ff);
    this.add
      .text(
        GAME_WIDTH / 2,
        BOARD_Y + ROWS * CELL + 46,
        'COMBOS ESPECIALES',
        {
          fontFamily: FONT_FAMILY,
          fontSize: '13px',
          fontStyle: 'bold',
          color: '#ffe066',
        },
      )
      .setOrigin(0.5);
    this.add
      .text(
        GAME_WIDTH / 2,
        BOARD_Y + ROWS * CELL + 74,
        '4 en línea = Rayo  •  T/L = Bomba  •  5 = Prisma\n¡Baja los gatitos hasta la fila inferior para coleccionarlos!',
        {
          fontFamily: FONT_FAMILY,
          fontSize: '12px',
          color: '#f2e8ff',
          align: 'center',
          lineSpacing: 4,
        },
      )
      .setOrigin(0.5);
  }

  private buildBoard(): void {
    const bw = COLS * CELL;
    const bh = ROWS * CELL;
    const frame = this.add.graphics();
    frame.fillStyle(0x4b3568, 0.88);
    frame.fillRoundedRect(BOARD_X - 8, BOARD_Y - 8, bw + 16, bh + 16, 18);

    // Soft alternating pastel slots
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        const col = (r + c) % 2 === 0 ? 0x5c4380 : 0x533b75;
        frame.fillStyle(col, 0.92);
        frame.fillRoundedRect(BOARD_X + c * CELL + 2, BOARD_Y + r * CELL + 2, CELL - 4, CELL - 4, 9);
      }
    }
    frame.lineStyle(5, 0xff8bb7, 1);
    frame.strokeRoundedRect(BOARD_X - 8, BOARD_Y - 8, bw + 16, bh + 16, 18);

    this.obstacleLayer = this.add.container(0, 0);
    this.gemsLayer = this.add.container(0, 0);
    this.fxLayer = this.add.container(0, 0);
    this.selectRing = this.add.graphics().setDepth(50);
  }

  private cellCenter(r: number, c: number): { x: number; y: number } {
    return {
      x: BOARD_X + c * CELL + CELL / 2,
      y: BOARD_Y + r * CELL + CELL / 2,
    };
  }

  private randomGem(): GemKey {
    return GEM_TYPES[Phaser.Math.Between(0, this.cfg.gemCount - 1)];
  }

  private populateInitialBoard(): void {
    this.grid = Array.from({ length: ROWS }, () => Array<GemTile | null>(COLS).fill(null));
    this.iceGrid = Array.from({ length: ROWS }, () => Array<number>(COLS).fill(0));
    this.crateGrid = Array.from({ length: ROWS }, () => Array<boolean>(COLS).fill(false));

    // Place locked stone crates first (avoid top row so drops never stall)
    let cratesPlaced = 0;
    while (cratesPlaced < this.cfg.crates) {
      const r = Phaser.Math.Between(2, ROWS - 2);
      const c = Phaser.Math.Between(1, COLS - 2);
      if (!this.crateGrid[r][c]) {
        this.crateGrid[r][c] = true;
        cratesPlaced++;
      }
    }

    // Place ice tiles
    let icePlaced = 0;
    while (icePlaced < this.cfg.iceTiles) {
      const r = Phaser.Math.Between(1, ROWS - 1);
      const c = Phaser.Math.Between(0, COLS - 1);
      if (!this.crateGrid[r][c] && this.iceGrid[r][c] === 0) {
        this.iceGrid[r][c] = this.cfg.round >= 4 && icePlaced % 3 === 0 ? 2 : 1;
        icePlaced++;
      }
    }

    // Fill gems without initial 3-in-a-row matches
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        if (this.crateGrid[r][c]) continue;
        let color = this.randomGem();
        let tries = 0;
        while (tries < 20) {
          const left2 = c >= 2 && this.grid[r][c - 1]?.color === color && this.grid[r][c - 2]?.color === color;
          const up2 = r >= 2 && this.grid[r - 1][c]?.color === color && this.grid[r - 2][c]?.color === color;
          if (!left2 && !up2) break;
          color = this.randomGem();
          tries++;
        }
        this.grid[r][c] = this.createGemTile(r, c, color, 'none');
      }
    }

    // Place 1 initial Cat Rescue Tile in the upper rows
    const catCol = Phaser.Math.Between(1, COLS - 2);
    if (!this.crateGrid[1][catCol]) {
      const existing = this.grid[1][catCol];
      existing?.container.destroy();
      this.grid[1][catCol] = this.createCatRescueTile(1, catCol, this.pickCollectibleCat());
    }

    if (!this.findAnyValidMove()) {
      this.shuffleBoard();
    }
    this.redrawObstacles();
    this.updateHud();
  }

  private pickCollectibleCat(): CatColor {
    if (this.rescuedCount === 0) return this.cfg.featuredCat;
    return Phaser.Utils.Array.GetRandom(CAT_CATALOG).id;
  }

  private createCatRescueTile(r: number, c: number, catId: CatColor, startYOffset = 0): GemTile {
    const { x, y } = this.cellCenter(r, c);
    const container = this.add.container(x, y + startYOffset);
    const badge = this.add.graphics();
    badge.fillStyle(0xffeaf4, 0.96);
    badge.lineStyle(3, 0xff5c8d, 1);
    badge.fillCircle(0, 0, 21);
    badge.strokeCircle(0, 0, 21);
    container.add(badge);

    const sprite = this.add.image(0, 0, `cat_${catId}_sticker`).setDisplaySize(34, 34);
    container.add(sprite);

    this.gemsLayer.add(container);
    return { color: 'gem_diamond', special: 'none', rescuedCat: catId, container, sprite, badge };
  }

  private createGemTile(r: number, c: number, color: GemKey, special: SpecialKind, startYOffset = 0): GemTile {
    const { x, y } = this.cellCenter(r, c);
    const container = this.add.container(x, y + startYOffset);
    const tex = special === 'prism' ? 'gem_prism' : color;
    const sprite = this.add.image(0, 0, tex).setDisplaySize(42, 42);
    container.add(sprite);

    const badge = this.buildSpecialBadge(special);
    if (badge) container.add(badge);

    this.gemsLayer.add(container);
    return { color, special, container, sprite, badge };
  }

  private buildSpecialBadge(special: SpecialKind): Phaser.GameObjects.Graphics | null {
    if (special === 'none' || special === 'prism') return null;
    const g = this.add.graphics();
    if (special === 'lineH') {
      g.fillStyle(0xffffff, 0.92);
      g.fillRoundedRect(-17, -3, 34, 6, 3);
      g.fillTriangle(-20, 0, -13, -6, -13, 6);
      g.fillTriangle(20, 0, 13, -6, 13, 6);
    } else if (special === 'lineV') {
      g.fillStyle(0xffffff, 0.92);
      g.fillRoundedRect(-3, -17, 6, 34, 3);
      g.fillTriangle(0, -20, -6, -13, 6, -13);
      g.fillTriangle(0, 20, -6, 13, 6, 13);
    } else if (special === 'bomb') {
      g.lineStyle(3.5, 0xffe066, 0.95);
      g.strokeCircle(0, 0, 17);
      g.fillStyle(0xffffff, 0.85);
      g.fillCircle(12, -12, 4);
    }
    return g;
  }

  private redrawObstacles(): void {
    this.obstacleLayer.removeAll(true);
    let iceCount = 0;
    let crateCount = 0;

    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        const { x, y } = this.cellCenter(r, c);
        if (this.iceGrid[r][c] > 0) {
          iceCount++;
          const g = this.add.graphics();
          const lvl = this.iceGrid[r][c];
          g.fillStyle(lvl === 2 ? 0x7ae2ff : 0xb8f1ff, lvl === 2 ? 0.56 : 0.36);
          g.fillRoundedRect(x - CELL / 2 + 3, y - CELL / 2 + 3, CELL - 6, CELL - 6, 9);
          g.lineStyle(2.5, 0xffffff, 0.85);
          g.strokeRoundedRect(x - CELL / 2 + 3, y - CELL / 2 + 3, CELL - 6, CELL - 6, 9);
          if (lvl === 2) {
            g.lineBetween(x - 12, y - 10, x + 10, y + 12);
          }
          this.obstacleLayer.add(g);
        }
        if (this.crateGrid[r][c]) {
          crateCount++;
          const g = this.add.graphics();
          g.fillStyle(0xd99b66, 1);
          g.lineStyle(3, 0x4a2c18, 1);
          g.fillRoundedRect(x - 20, y - 20, 40, 40, 8);
          g.strokeRoundedRect(x - 20, y - 20, 40, 40, 8);
          g.lineStyle(2, 0x7d4c29, 0.85);
          g.lineBetween(x - 14, y - 14, x + 14, y + 14);
          g.lineBetween(x + 14, y - 14, x - 14, y + 14);
          this.obstacleLayer.add(g);
        }
      }
    }

    this.iceLeft = iceCount;
    this.cratesLeft = crateCount;
  }

  private updateHud(): void {
    this.scoreText.setText(`Puntos: ${this.score} / ${this.cfg.targetScore}`);
    this.movesText.setText(`Mov: ${this.movesLeft}`);
    const parts: string[] = [`🐱 ${this.rescuedCount}/${this.cfg.catGoal}`];
    if (this.iceLeft > 0) parts.push(`❄️ ${this.iceLeft}`);
    if (this.cratesLeft > 0) parts.push(`📦 ${this.cratesLeft}`);
    this.goalText.setText(parts.join('  '));
  }

  private setupInput(): void {
    this.input.on('pointerdown', (pointer: Phaser.Input.Pointer) => {
      if (this.busy || this.ended) return;
      sound.unlock();
      const cell = this.pointToCell(pointer.worldX, pointer.worldY);
      if (!cell || this.crateGrid[cell.r][cell.c]) {
        this.clearSelection();
        return;
      }

      this.idleMs = 0;
      this.stopHint();
      this.dragStartCell = { r: cell.r, c: cell.c, x: pointer.worldX, y: pointer.worldY };

      if (this.selectedCell) {
        const dr = Math.abs(this.selectedCell.r - cell.r);
        const dc = Math.abs(this.selectedCell.c - cell.c);
        if (dr + dc === 1) {
          const first = this.selectedCell;
          this.clearSelection();
          this.dragStartCell = null;
          void this.trySwap(first.r, first.c, cell.r, cell.c);
          return;
        }
      }

      this.selectedCell = cell;
      this.drawSelectionRing(cell.r, cell.c);
    });

    this.input.on('pointermove', (pointer: Phaser.Input.Pointer) => {
      if (!this.dragStartCell || !pointer.isDown || this.busy || this.ended) return;
      const dx = pointer.worldX - this.dragStartCell.x;
      const dy = pointer.worldY - this.dragStartCell.y;
      if (Math.hypot(dx, dy) < 18) return;

      const { r, c } = this.dragStartCell;
      this.dragStartCell = null;
      this.clearSelection();

      let nr = r;
      let nc = c;
      if (Math.abs(dx) > Math.abs(dy)) nc += dx > 0 ? 1 : -1;
      else nr += dy > 0 ? 1 : -1;

      if (nr >= 0 && nr < ROWS && nc >= 0 && nc < COLS && !this.crateGrid[nr][nc]) {
        void this.trySwap(r, c, nr, nc);
      }
    });

    this.input.on('pointerup', () => {
      this.dragStartCell = null;
    });
  }

  private pointToCell(wx: number, wy: number): { r: number; c: number } | null {
    const c = Math.floor((wx - BOARD_X) / CELL);
    const r = Math.floor((wy - BOARD_Y) / CELL);
    if (r < 0 || r >= ROWS || c < 0 || c >= COLS) return null;
    return { r, c };
  }

  private drawSelectionRing(r: number, c: number): void {
    const { x, y } = this.cellCenter(r, c);
    this.selectRing.clear();
    this.selectRing.lineStyle(4, 0xffe066, 1);
    this.selectRing.strokeRoundedRect(x - CELL / 2 + 3, y - CELL / 2 + 3, CELL - 6, CELL - 6, 10);
  }

  private clearSelection(): void {
    this.selectedCell = null;
    this.selectRing.clear();
  }

  private async trySwap(r1: number, c1: number, r2: number, c2: number): Promise<void> {
    const a = this.grid[r1][c1];
    const b = this.grid[r2][c2];
    if (!a || !b) return;

    this.busy = true;
    await this.animateSwap(r1, c1, r2, c2);

    // Special + Special or Prism combo check
    const prismInvolved = a.special === 'prism' || b.special === 'prism';
    const bothSpecial = a.special !== 'none' && b.special !== 'none';

    if (prismInvolved || bothSpecial) {
      this.movesLeft--;
      this.updateHud();
      await this.executeSpecialCombo(r1, c1, r2, c2);
      await this.collapseAndCascade(2);
      this.afterMoveCheck();
      return;
    }

    const matches = this.findMatches();
    const rescuedOnSwap =
      (r1 === ROWS - 1 && this.grid[r1][c1]?.rescuedCat) ||
      (r2 === ROWS - 1 && this.grid[r2][c2]?.rescuedCat);

    if (matches.cells.length === 0 && !rescuedOnSwap) {
      // Invalid swap -> bounce back
      sound.playLock();
      await this.animateSwap(r1, c1, r2, c2);
      this.busy = false;
      return;
    }

    this.movesLeft--;
    this.updateHud();
    if (matches.cells.length > 0) {
      await this.resolveMatches(matches, { r: r2, c: c2 }, 1);
    }
    await this.collapseAndCascade(2);
    this.afterMoveCheck();
  }

  private animateSwap(r1: number, c1: number, r2: number, c2: number): Promise<void> {
    const a = this.grid[r1][c1];
    const b = this.grid[r2][c2];
    this.grid[r1][c1] = b;
    this.grid[r2][c2] = a;

    const p1 = this.cellCenter(r1, c1);
    const p2 = this.cellCenter(r2, c2);
    sound.playMove();

    return new Promise((resolve) => {
      let done = 0;
      const finish = () => {
        done++;
        if (done >= 2) resolve();
      };
      if (a) {
        this.tweens.add({ targets: a.container, x: p2.x, y: p2.y, duration: 150, ease: 'Quad.easeOut', onComplete: finish });
      } else finish();
      if (b) {
        this.tweens.add({ targets: b.container, x: p1.x, y: p1.y, duration: 150, ease: 'Quad.easeOut', onComplete: finish });
      } else finish();
    });
  }

  private findMatches(): {
    cells: Array<{ r: number; c: number }>;
    spawns: Array<{ r: number; c: number; color: GemKey; special: SpecialKind }>;
  } {
    const hRuns: Array<Array<{ r: number; c: number }>> = [];
    const vRuns: Array<Array<{ r: number; c: number }>> = [];

    for (let r = 0; r < ROWS; r++) {
      let c = 0;
      while (c < COLS) {
        const g = this.grid[r][c];
        if (!g || g.special === 'prism' || g.rescuedCat) {
          c++;
          continue;
        }
        let end = c + 1;
        while (end < COLS && this.grid[r][end]?.color === g.color && this.grid[r][end]?.special !== 'prism' && !this.grid[r][end]?.rescuedCat) {
          end++;
        }
        if (end - c >= 3) {
          const run: Array<{ r: number; c: number }> = [];
          for (let k = c; k < end; k++) run.push({ r, c: k });
          hRuns.push(run);
        }
        c = end;
      }
    }

    for (let c = 0; c < COLS; c++) {
      let r = 0;
      while (r < ROWS) {
        const g = this.grid[r][c];
        if (!g || g.special === 'prism' || g.rescuedCat) {
          r++;
          continue;
        }
        let end = r + 1;
        while (end < ROWS && this.grid[end][c]?.color === g.color && this.grid[end][c]?.special !== 'prism' && !this.grid[end][c]?.rescuedCat) {
          end++;
        }
        if (end - r >= 3) {
          const run: Array<{ r: number; c: number }> = [];
          for (let k = r; k < end; k++) run.push({ r: k, c });
          vRuns.push(run);
        }
        r = end;
      }
    }

    const cellSet = new Map<string, { r: number; c: number }>();
    const spawns: Array<{ r: number; c: number; color: GemKey; special: SpecialKind }> = [];
    const usedH = new Set<number>();
    const usedV = new Set<number>();

    // Check T/L intersections for Bomb gems
    hRuns.forEach((hr, hi) => {
      vRuns.forEach((vr, vi) => {
        const inter = hr.find((hc) => vr.some((vc) => vc.r === hc.r && vc.c === hc.c));
        if (inter) {
          const g = this.grid[inter.r][inter.c];
          if (g) {
            const totalLen = Math.max(hr.length, vr.length);
            spawns.push({
              r: inter.r,
              c: inter.c,
              color: g.color,
              special: totalLen >= 5 ? 'prism' : 'bomb',
            });
            usedH.add(hi);
            usedV.add(vi);
          }
        }
      });
    });

    hRuns.forEach((hr, hi) => {
      hr.forEach((p) => cellSet.set(`${p.r},${p.c}`, p));
      if (!usedH.has(hi) && hr.length >= 4) {
        const anchor = hr[1];
        const g = this.grid[anchor.r][anchor.c];
        if (g) {
          spawns.push({
            r: anchor.r,
            c: anchor.c,
            color: g.color,
            special: hr.length >= 5 ? 'prism' : 'lineV',
          });
        }
      }
    });

    vRuns.forEach((vr, vi) => {
      vr.forEach((p) => cellSet.set(`${p.r},${p.c}`, p));
      if (!usedV.has(vi) && vr.length >= 4) {
        const anchor = vr[1];
        const g = this.grid[anchor.r][anchor.c];
        if (g) {
          spawns.push({
            r: anchor.r,
            c: anchor.c,
            color: g.color,
            special: vr.length >= 5 ? 'prism' : 'lineH',
          });
        }
      }
    });

    return { cells: Array.from(cellSet.values()), spawns };
  }

  private async executeSpecialCombo(r1: number, c1: number, r2: number, c2: number): Promise<void> {
    const a = this.grid[r1][c1];
    const b = this.grid[r2][c2];
    if (!a || !b) return;

    const toBlast = new Map<string, { r: number; c: number }>();
    const addCell = (r: number, c: number) => {
      if (r >= 0 && r < ROWS && c >= 0 && c < COLS) toBlast.set(`${r},${c}`, { r, c });
    };

    if (a.special === 'prism' && b.special === 'prism') {
      for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) addCell(r, c);
      this.showComboBanner('¡MEGA PRISMA!');
    } else if (a.special === 'prism' || b.special === 'prism') {
      const prismPos = a.special === 'prism' ? { r: r1, c: c1 } : { r: r2, c: c2 };
      const other = a.special === 'prism' ? b : a;
      addCell(prismPos.r, prismPos.c);
      for (let r = 0; r < ROWS; r++) {
        for (let c = 0; c < COLS; c++) {
          const t = this.grid[r][c];
          if (t && t.color === other.color) {
            if (other.special === 'lineH' || other.special === 'lineV' || other.special === 'bomb') {
              t.special = other.special;
            }
            addCell(r, c);
          }
        }
      }
      this.showComboBanner('¡TORMENTA PRISMA!');
    } else if ((a.special === 'bomb' && (b.special === 'lineH' || b.special === 'lineV')) ||
               (b.special === 'bomb' && (a.special === 'lineH' || a.special === 'lineV'))) {
      for (let d = -1; d <= 1; d++) {
        for (let c = 0; c < COLS; c++) addCell(r2 + d, c);
        for (let r = 0; r < ROWS; r++) addCell(r, c2 + d);
      }
      this.showComboBanner('¡SÚPER CRUZ 3×3!');
    } else if (a.special === 'bomb' && b.special === 'bomb') {
      for (let dr = -2; dr <= 2; dr++) for (let dc = -2; dc <= 2; dc++) addCell(r2 + dr, c2 + dc);
      this.showComboBanner('¡MEGA BOMBA 5×5!');
    } else {
      // Line + Line -> Full cross
      for (let c = 0; c < COLS; c++) addCell(r2, c);
      for (let r = 0; r < ROWS; r++) addCell(r, c2);
      this.showComboBanner('¡CRUZ LÁSER!');
    }

    await this.detonateCells(Array.from(toBlast.values()), 2);
  }

  private async resolveMatches(
    matches: { cells: Array<{ r: number; c: number }>; spawns: Array<{ r: number; c: number; color: GemKey; special: SpecialKind }> },
    preferredPivot: { r: number; c: number } | null,
    chain: number
  ): Promise<void> {
    const spawnMap = new Map<string, { r: number; c: number; color: GemKey; special: SpecialKind }>();
    for (const sp of matches.spawns) {
      let target = { r: sp.r, c: sp.c };
      if (preferredPivot && matches.cells.some((m) => m.r === preferredPivot.r && m.c === preferredPivot.c)) {
        const pivotTile = this.grid[preferredPivot.r][preferredPivot.c];
        if (pivotTile && pivotTile.color === sp.color) target = preferredPivot;
      }
      spawnMap.set(`${target.r},${target.c}`, { ...sp, r: target.r, c: target.c });
    }

    await this.detonateCells(matches.cells, chain, spawnMap);
  }

  private async detonateCells(
    initialCells: Array<{ r: number; c: number }>,
    chain: number,
    spawnMap?: Map<string, { r: number; c: number; color: GemKey; special: SpecialKind }>
  ): Promise<void> {
    const queue = [...initialCells];
    const visited = new Set<string>();
    const adjacentCrateHits = new Set<string>();

    while (queue.length > 0) {
      const { r, c } = queue.shift()!;
      const key = `${r},${c}`;
      if (visited.has(key) || r < 0 || r >= ROWS || c < 0 || c >= COLS) continue;
      visited.add(key);

      // Adjacent crates take a hit from normal matches
      for (const [dr, dc] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) {
        const nr = r + dr;
        const nc = c + dc;
        if (nr >= 0 && nr < ROWS && nc >= 0 && nc < COLS && this.crateGrid[nr][nc]) {
          adjacentCrateHits.add(`${nr},${nc}`);
        }
      }

      if (this.crateGrid[r][c]) {
        this.crateGrid[r][c] = false;
        this.score += 80;
        continue;
      }

      const tile = this.grid[r][c];
      if (!tile) continue;
      if (tile.rescuedCat) continue;

      if (tile.special === 'lineH') {
        this.drawLaserBeam(r, c, true);
        for (let cc = 0; cc < COLS; cc++) queue.push({ r, c: cc });
      } else if (tile.special === 'lineV') {
        this.drawLaserBeam(r, c, false);
        for (let rr = 0; rr < ROWS; rr++) queue.push({ r: rr, c });
      } else if (tile.special === 'bomb') {
        this.drawExplosionRing(r, c);
        for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) queue.push({ r: r + dr, c: c + dc });
      }
    }

    for (const cKey of adjacentCrateHits) {
      const [cr, cc] = cKey.split(',').map(Number);
      if (this.crateGrid[cr][cc]) {
        this.crateGrid[cr][cc] = false;
        this.score += 80;
      }
    }

    sound.playMeowPop(Math.min(4, chain));
    if (chain >= 2) {
      this.showComboBanner(`COMBO ×${chain}!`);
    }

    const clearedCount = visited.size;
    const pts = clearedCount * 30 * chain;
    this.score += pts;

    visited.forEach((k) => {
      const [r, c] = k.split(',').map(Number);
      if (this.iceGrid[r][c] > 0) {
        this.iceGrid[r][c]--;
        this.score += 45;
      }
      const tile = this.grid[r][c];
      if (tile) {
        this.spawnGemBurst(tile.container.x, tile.container.y);
        tile.container.destroy();
        this.grid[r][c] = null;
      }
    });

    if (spawnMap) {
      spawnMap.forEach((sp) => {
        this.grid[sp.r][sp.c] = this.createGemTile(sp.r, sp.c, sp.color, sp.special);
      });
    }

    this.redrawObstacles();
    this.updateHud();
    await this.waitMs(180);
  }

  private async collapseAndCascade(chain: number): Promise<void> {
    const tweens: Promise<void>[] = [];

    for (let c = 0; c < COLS; c++) {
      let writeR = ROWS - 1;
      for (let r = ROWS - 1; r >= 0; r--) {
        if (this.crateGrid[r][c]) {
          writeR = r - 1;
          continue;
        }
        const tile = this.grid[r][c];
        if (tile) {
          if (r !== writeR) {
            this.grid[writeR][c] = tile;
            this.grid[r][c] = null;
            const dest = this.cellCenter(writeR, c);
            tweens.push(
              new Promise((res) => {
                this.tweens.add({
                  targets: tile.container,
                  x: dest.x,
                  y: dest.y,
                  duration: 180 + (writeR - r) * 26,
                  ease: 'Bounce.easeOut',
                  onComplete: () => res(),
                });
              }),
            );
          }
          writeR--;
        }
      }

      // Spawn new gems from above for empty slots above crates/top
      let spawnIdx = 1;
      for (let r = writeR; r >= 0; r--) {
        if (this.crateGrid[r][c]) continue;
        const fresh = this.createGemTile(r, c, this.randomGem(), 'none', -spawnIdx * CELL - 40);
        this.grid[r][c] = fresh;
        const dest = this.cellCenter(r, c);
        tweens.push(
          new Promise((res) => {
            this.tweens.add({
              targets: fresh.container,
              y: dest.y,
              duration: 240 + spawnIdx * 30,
              ease: 'Bounce.easeOut',
              onComplete: () => res(),
            });
          }),
        );
        spawnIdx++;
      }
    }

    if (tweens.length > 0) {
      await Promise.all(tweens);
    }

    // Rescue any Cat Tiles that reached the bottom row!
    let rescuedNow = false;
    for (let c = 0; c < COLS; c++) {
      const bottom = this.grid[ROWS - 1][c];
      if (bottom?.rescuedCat) {
        this.rescueCatAt(ROWS - 1, c, bottom);
        rescuedNow = true;
      }
    }

    // Keep spawning cat rescue tiles if more are needed for this round
    this.ensureCatTilesOnBoard();

    if (rescuedNow) {
      await this.waitMs(220);
      await this.collapseAndCascade(chain);
      return;
    }

    const nextMatches = this.findMatches();
    if (nextMatches.cells.length > 0) {
      await this.resolveMatches(nextMatches, null, chain);
      await this.collapseAndCascade(chain + 1);
    }
  }

  private countCatsOnBoard(): number {
    let n = 0;
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        if (this.grid[r][c]?.rescuedCat) n++;
      }
    }
    return n;
  }

  private ensureCatTilesOnBoard(): void {
    const onBoard = this.countCatsOnBoard();
    if (this.rescuedCount + onBoard >= this.cfg.catGoal || onBoard >= 2) return;

    const candidates: number[] = [];
    for (let c = 0; c < COLS; c++) {
      if (!this.crateGrid[0][c] && !this.grid[0][c]?.rescuedCat) candidates.push(c);
    }
    if (candidates.length === 0) return;

    const col = Phaser.Utils.Array.GetRandom(candidates);
    const old = this.grid[0][col];
    old?.container.destroy();
    const catTile = this.createCatRescueTile(0, col, this.pickCollectibleCat(), -40);
    this.grid[0][col] = catTile;
    const dest = this.cellCenter(0, col);
    this.tweens.add({ targets: catTile.container, y: dest.y, duration: 240, ease: 'Bounce.easeOut' });
  }

  private rescueCatAt(r: number, c: number, tile: GemTile): void {
    const catId = tile.rescuedCat;
    if (!catId) return;
    this.grid[r][c] = null;
    this.rescuedCount++;
    this.rescuedList.push(catId);
    this.score += 180;

    const save = loadSave();
    save.collectedCats[catId] = (save.collectedCats[catId] ?? 0) + 1;
    writeSave(save);

    sound.playMeowPop(3);
    this.showComboBanner('¡GATO COLECCIONADO!');
    this.spawnGemBurst(tile.container.x, tile.container.y);

    this.tweens.add({
      targets: tile.container,
      x: 118,
      y: 44,
      scale: 0.7,
      alpha: 0,
      duration: 520,
      ease: 'Back.easeIn',
      onComplete: () => tile.container.destroy(),
    });
    this.updateHud();
  }

  private afterMoveCheck(): void {
    const clearedObstacles = this.iceLeft === 0 && this.cratesLeft === 0;
    const catsDone = this.rescuedCount >= this.cfg.catGoal;
    if (this.score >= this.cfg.targetScore && clearedObstacles && catsDone) {
      this.endRound(true);
      return;
    }
    if (this.movesLeft <= 0) {
      this.endRound(false);
      return;
    }
    if (!this.findAnyValidMove()) {
      this.shuffleBoard();
      this.showComboBanner('¡MEZCLANDO GEMAS!');
    }
    this.busy = false;
  }

  private findAnyValidMove(): { r1: number; c1: number; r2: number; c2: number } | null {
    const testSwap = (r1: number, c1: number, r2: number, c2: number): boolean => {
      const a = this.grid[r1][c1];
      const b = this.grid[r2][c2];
      if (!a || !b) return false;
      if (a.special === 'prism' || b.special === 'prism') return true;
      if (a.special !== 'none' && b.special !== 'none') return true;
      this.grid[r1][c1] = b;
      this.grid[r2][c2] = a;
      const m = this.findMatches();
      this.grid[r1][c1] = a;
      this.grid[r2][c2] = b;
      return m.cells.length > 0;
    };

    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        if (c + 1 < COLS && testSwap(r, c, r, c + 1)) return { r1: r, c1: c, r2: r, c2: c + 1 };
        if (r + 1 < ROWS && testSwap(r, c, r + 1, c)) return { r1: r, c1: c, r2: r + 1, c2: c };
      }
    }
    return null;
  }

  private shuffleBoard(): void {
    const coords: Array<{ r: number; c: number }> = [];
    const tiles: GemTile[] = [];
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        const t = this.grid[r][c];
        if (t) {
          coords.push({ r, c });
          tiles.push(t);
        }
      }
    }
    Phaser.Utils.Array.Shuffle(tiles);
    coords.forEach((pos, idx) => {
      const t = tiles[idx];
      this.grid[pos.r][pos.c] = t;
      const dest = this.cellCenter(pos.r, pos.c);
      this.tweens.add({ targets: t.container, x: dest.x, y: dest.y, duration: 260, ease: 'Quad.easeOut' });
    });
  }

  private drawLaserBeam(r: number, c: number, horizontal: boolean): void {
    const { x, y } = this.cellCenter(r, c);
    const beam = this.add.graphics();
    beam.fillStyle(0xffffff, 0.85);
    if (horizontal) {
      beam.fillRoundedRect(BOARD_X, y - 10, COLS * CELL, 20, 8);
    } else {
      beam.fillRoundedRect(x - 10, BOARD_Y, 20, ROWS * CELL, 8);
    }
    this.fxLayer.add(beam);
    this.tweens.add({ targets: beam, alpha: 0, duration: 280, onComplete: () => beam.destroy() });
  }

  private drawExplosionRing(r: number, c: number): void {
    const { x, y } = this.cellCenter(r, c);
    const ring = this.add.circle(x, y, 22, 0xffe066, 0.65);
    this.fxLayer.add(ring);
    this.tweens.add({
      targets: ring,
      scale: 3.4,
      alpha: 0,
      duration: 320,
      onComplete: () => ring.destroy(),
    });
  }

  private spawnGemBurst(x: number, y: number): void {
    for (let i = 0; i < 4; i++) {
      const sp = this.add.image(x, y, 'deco_sparkle').setScale(0.14);
      this.fxLayer.add(sp);
      const ang = (Math.PI / 2) * i + Phaser.Math.FloatBetween(-0.3, 0.3);
      this.tweens.add({
        targets: sp,
        x: x + Math.cos(ang) * 26,
        y: y + Math.sin(ang) * 26,
        alpha: 0,
        scale: 0.04,
        duration: 280,
        onComplete: () => sp.destroy(),
      });
    }
  }

  private showComboBanner(label: string): void {
    const txt = this.add
      .text(GAME_WIDTH / 2, BOARD_Y - 26, label, {
        fontFamily: FONT_FAMILY,
        fontSize: '26px',
        fontStyle: 'bold',
        color: '#ffe066',
        stroke: '#3c185e',
        strokeThickness: 6,
      })
      .setOrigin(0.5)
      .setDepth(80);

    this.tweens.add({
      targets: txt,
      y: txt.y - 26,
      alpha: 0,
      duration: 850,
      ease: 'Back.easeOut',
      onComplete: () => txt.destroy(),
    });
  }

  private stopHint(): void {
    if (this.hintTween) {
      this.hintTween.stop();
      this.hintTween = null;
    }
    if (this.hintTile?.container?.active) {
      this.hintTile.container.setScale(1);
    }
    this.hintTile = null;
  }

  private waitMs(ms: number): Promise<void> {
    return new Promise((res) => this.time.delayedCall(ms, res));
  }

  private endRound(won: boolean): void {
    this.ended = true;
    this.busy = true;
    const reward = won ? 12 + this.cfg.round * 4 : 0;
    if (won) {
      sound.playVictory();
      const save = loadSave();
      save.pawsCurrency += reward;
      // Bonus featured cat if somehow not collected during the round
      if (!this.rescuedList.includes(this.cfg.featuredCat)) {
        save.collectedCats[this.cfg.featuredCat] = (save.collectedCats[this.cfg.featuredCat] ?? 0) + 1;
        this.rescuedList.push(this.cfg.featuredCat);
      }
      writeSave(save);
    } else {
      sound.playGameOver();
    }

    this.add
      .rectangle(GAME_WIDTH / 2, GAME_HEIGHT / 2, GAME_WIDTH, GAME_HEIGHT, 0x26143d, 0.58)
      .setDepth(120)
      .setInteractive();

    drawHudPanel(this, GAME_WIDTH / 2, GAME_HEIGHT / 2, 344, 290, won ? 0x56d896 : 0xff6b9e).setDepth(121);

    this.add
      .text(GAME_WIDTH / 2, GAME_HEIGHT / 2 - 96, won ? `¡NIVEL ${this.cfg.round} SUPERADO!` : '¡SIN MOVIMIENTOS!', {
        fontFamily: FONT_FAMILY,
        fontSize: '24px',
        fontStyle: 'bold',
        color: '#ffffff',
        stroke: '#26143d',
        strokeThickness: 5,
      })
      .setOrigin(0.5)
      .setDepth(122);

    this.add
      .text(
        GAME_WIDTH / 2,
        GAME_HEIGHT / 2 - 28,
        won
          ? `Puntos: ${this.score}  •  +${reward} 🐾\nGatos coleccionados: ${this.rescuedList.length}`
          : `Puntos: ${this.score} / ${this.cfg.targetScore}\nGatos: ${this.rescuedCount} / ${this.cfg.catGoal}`,
        {
          fontFamily: FONT_FAMILY,
          fontSize: '19px',
          fontStyle: 'bold',
          color: '#ffe8a8',
          align: 'center',
          lineSpacing: 8,
        },
      )
      .setOrigin(0.5)
      .setDepth(122);

    createGlossyButton(this, {
      x: GAME_WIDTH / 2,
      y: GAME_HEIGHT / 2 + 46,
      width: 220,
      height: 50,
      label: won ? `NIVEL ${this.cfg.round + 1}` : 'REINTENTAR',
      fillColor: won ? 0x56d896 : 0xffcf33,
      topHighlight: won ? 0xaaf5cd : 0xfff5a8,
      fontSize: 19,
      onClick: () => {
        sound.playClick();
        this.scene.restart({ round: won ? this.cfg.round + 1 : this.cfg.round });
      },
    }).setDepth(122);

    createGlossyButton(this, {
      x: GAME_WIDTH / 2,
      y: GAME_HEIGHT / 2 + 108,
      width: 190,
      height: 44,
      label: 'MENÚ',
      fillColor: 0xb16ef5,
      topHighlight: 0xe2c7ff,
      fontSize: 17,
      onClick: () => {
        sound.playClick();
        this.scene.start('MenuScene');
      },
    }).setDepth(122);
  }

  update(_time: number, delta: number): void {
    if (this.busy || this.ended) {
      this.idleMs = 0;
      return;
    }
    this.idleMs += delta;
    if (this.idleMs >= 4500 && !this.hintTween) {
      const move = this.findAnyValidMove();
      if (move) {
        const tile = this.grid[move.r1][move.c1];
        if (tile) {
          this.hintTile = tile;
          this.hintTween = this.tweens.add({
            targets: tile.container,
            scale: 1.18,
            duration: 360,
            yoyo: true,
            repeat: -1,
            ease: 'Sine.easeInOut',
          });
        }
      }
    }
  }
}
