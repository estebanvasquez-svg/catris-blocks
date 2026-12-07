import Phaser from 'phaser';
import {
  CatColor,
  GAME_HEIGHT,
  GAME_WIDTH,
  TETROMINOES,
  TETROMINO_TYPES,
  TetrominoType,
} from '../constants';
import { createGlossyButton, drawGridBackground, drawHudPanel } from '../kawaiiArtwork';
import { sound } from '../audio';
import { getPlayerPoolCats } from './MinigamesScene';

const GRID_SIZE = 9;
const CENTER = 4; // (4, 4) is the central core

interface CorePiece {
  type: TetrominoType;
  matrix: number[][];
  colors: (CatColor | null)[][];
  row: number;
  col: number;
}

export class CoreTetrisScene extends Phaser.Scene {
  private grid: (CatColor | 'CORE' | null)[][] = [];
  private activePiece: CorePiece | null = null;
  private nextPiece!: CorePiece;
  private bag: TetrominoType[] = [];
  private pool: CatColor[] = [];

  private score = 0;
  private ringsCleared = 0;
  private dropAccumulator = 0;
  private dropIntervalMs = 720;
  private isPaused = false;
  private isGameOver = false;
  private isAnimating = false;

  // Board geometry (9x9 centered at cx=225, cy=338)
  private readonly cellSize = 42;
  private readonly boardCenterX = GAME_WIDTH / 2;
  private readonly boardCenterY = 338;

  private coreContainer!: Phaser.GameObjects.Container;
  private cellsLayer!: Phaser.GameObjects.Container;
  private activeLayer!: Phaser.GameObjects.Container;
  private ghostGraphics!: Phaser.GameObjects.Graphics;
  private nextPreviewLayer!: Phaser.GameObjects.Container;

  private scoreText!: Phaser.GameObjects.Text;
  private ringsText!: Phaser.GameObjects.Text;

  // Touch gesture tracking
  private dragStartX = 0;
  private dragStartY = 0;
  private dragStartTime = 0;
  private lastStepX = 0;
  private isDragging = false;

  constructor() {
    super('CoreTetrisScene');
  }

  create(): void {
    this.pool = getPlayerPoolCats();
    this.resetState();
    drawGridBackground(this, true);
    this.createTopHud();
    this.createCoreBoard();
    this.createControls();
    this.setupKeyboard();
    this.setupBoardGestures();

    this.nextPiece = this.createPiece(this.drawFromBag());
    this.spawnPiece();
    this.renderAll();
  }

  private resetState(): void {
    this.grid = Array.from({ length: GRID_SIZE }, () =>
      Array<CatColor | 'CORE' | null>(GRID_SIZE).fill(null)
    );
    this.grid[CENTER][CENTER] = 'CORE';
    this.bag = [];
    this.activePiece = null;
    this.score = 0;
    this.ringsCleared = 0;
    this.dropAccumulator = 0;
    this.dropIntervalMs = 720;
    this.isPaused = false;
    this.isGameOver = false;
    this.isAnimating = false;
  }

  private createTopHud(): void {
    drawHudPanel(this, 78, 52, 114, 62, 0x3b7be0);
    this.add
      .text(78, 34, 'SCORE', {
        fontFamily: 'Silkscreen, Fredoka, sans-serif',
        fontSize: '12px',
        color: '#ffffff',
      })
      .setOrigin(0.5);
    this.scoreText = this.add
      .text(78, 60, '0', {
        fontFamily: 'Silkscreen, Fredoka, sans-serif',
        fontSize: '19px',
        color: '#ffd84d',
      })
      .setOrigin(0.5);

    drawHudPanel(this, 198, 52, 106, 62, 0x00b4d8);
    this.add
      .text(198, 34, 'ANILLOS', {
        fontFamily: 'Silkscreen, Fredoka, sans-serif',
        fontSize: '12px',
        color: '#ffffff',
      })
      .setOrigin(0.5);
    this.ringsText = this.add
      .text(198, 60, '0', {
        fontFamily: 'Silkscreen, Fredoka, sans-serif',
        fontSize: '19px',
        color: '#ffffff',
      })
      .setOrigin(0.5);

    // NEXT preview box at top-right
    drawHudPanel(this, 306, 52, 86, 62, 0x52b6ff);
    this.nextPreviewLayer = this.add.container(306, 52);

    createGlossyButton(this, {
      x: 400,
      y: 52,
      width: 56,
      height: 54,
      label: '✕',
      fillColor: 0xff6b9e,
      topHighlight: 0xffc4d9,
      fontSize: 22,
      onClick: () => {
        sound.playClick();
        this.scene.start('MenuScene');
      },
    });
  }

  private createCoreBoard(): void {
    const bw = GRID_SIZE * this.cellSize;
    const half = bw / 2;

    // Static outer frame & concentric ring guides
    const bg = this.add.graphics();
    bg.fillStyle(0x4b3568, 0.85);
    bg.fillRoundedRect(this.boardCenterX - half - 6, this.boardCenterY - half - 6, bw + 12, bw + 12, 18);
    bg.lineStyle(6, 0xff8bb7, 1);
    bg.strokeRoundedRect(this.boardCenterX - half - 6, this.boardCenterY - half - 6, bw + 12, bw + 12, 18);

    // Subtle concentric ring borders to help players visualize the 4 rings
    const ringColors = [0xffd84d, 0x52b6ff, 0xb16ef5, 0x56d896];
    for (let ring = 1; ring <= 4; ring++) {
      const rSize = (ring * 2 + 1) * this.cellSize;
      bg.lineStyle(1.5, ringColors[ring - 1], 0.35);
      bg.strokeRoundedRect(this.boardCenterX - rSize / 2, this.boardCenterY - rSize / 2, rSize, rSize, 8);
    }

    // Rotating core container (centered at boardCenterX, boardCenterY)
    this.coreContainer = this.add.container(this.boardCenterX, this.boardCenterY);
    this.cellsLayer = this.add.container(-half, -half);
    this.coreContainer.add(this.cellsLayer);

    // Active falling piece & ghost stay in world-aligned overlay
    this.ghostGraphics = this.add.graphics();
    this.activeLayer = this.add.container(0, 0);

    this.add
      .text(
        GAME_WIDTH / 2,
        this.boardCenterY + half + 20,
        'Pega piezas a izq/der para girar el núcleo • Completa anillos',
        {
          fontFamily: 'Fredoka, sans-serif',
          fontSize: '13px',
          fontStyle: 'bold',
          color: '#bfe8ff',
          stroke: '#101d3b',
          strokeThickness: 3,
        }
      )
      .setOrigin(0.5);
  }

  private createControls(): void {
    const y1 = 636;
    const y2 = 716;

    // Rotate core manually CCW / CW
    createGlossyButton(this, {
      x: 96,
      y: y1,
      width: 148,
      height: 52,
      label: '↺ GIRAR',
      fillColor: 0x00b4d8,
      topHighlight: 0x90e0ef,
      fontSize: 19,
      onClick: () => this.rotateCore(-1),
    });

    createGlossyButton(this, {
      x: GAME_WIDTH - 96,
      y: y1,
      width: 148,
      height: 52,
      label: 'GIRAR ↻',
      fillColor: 0x00b4d8,
      topHighlight: 0x90e0ef,
      fontSize: 19,
      onClick: () => this.rotateCore(1),
    });

    // Bottom movement row
    createGlossyButton(this, {
      x: 58,
      y: y2,
      width: 68,
      height: 56,
      label: '◀',
      fillColor: 0x3b7be0,
      topHighlight: 0x8ec5ff,
      fontSize: 24,
      onClick: () => this.moveHorizontal(-1),
    });

    createGlossyButton(this, {
      x: 136,
      y: y2,
      width: 68,
      height: 56,
      label: '▼',
      fillColor: 0x3b7be0,
      topHighlight: 0x8ec5ff,
      fontSize: 24,
      onClick: () => this.softDrop(),
    });

    createGlossyButton(this, {
      x: 214,
      y: y2,
      width: 68,
      height: 56,
      label: '▶',
      fillColor: 0x3b7be0,
      topHighlight: 0x8ec5ff,
      fontSize: 24,
      onClick: () => this.moveHorizontal(1),
    });

    createGlossyButton(this, {
      x: 304,
      y: y2,
      width: 84,
      height: 56,
      label: '↻',
      fillColor: 0xffcf33,
      topHighlight: 0xfff5a8,
      fontSize: 26,
      onClick: () => this.rotatePiece(),
    });

    createGlossyButton(this, {
      x: 394,
      y: y2,
      width: 72,
      height: 56,
      label: '⤓',
      fillColor: 0x5cd65c,
      topHighlight: 0xbef7be,
      fontSize: 26,
      onClick: () => this.hardDrop(),
    });
  }

  private setupKeyboard(): void {
    const kb = this.input.keyboard;
    if (!kb) return;
    kb.on('keydown-LEFT', () => this.moveHorizontal(-1));
    kb.on('keydown-A', () => this.moveHorizontal(-1));
    kb.on('keydown-RIGHT', () => this.moveHorizontal(1));
    kb.on('keydown-D', () => this.moveHorizontal(1));
    kb.on('keydown-DOWN', () => this.softDrop());
    kb.on('keydown-S', () => this.softDrop());
    kb.on('keydown-UP', () => this.rotatePiece());
    kb.on('keydown-W', () => this.rotatePiece());
    kb.on('keydown-Q', () => this.rotateCore(-1));
    kb.on('keydown-E', () => this.rotateCore(1));
    kb.on('keydown-SPACE', () => this.hardDrop());
  }

  private setupBoardGestures(): void {
    const bw = GRID_SIZE * this.cellSize;
    const hit = this.add
      .rectangle(this.boardCenterX, this.boardCenterY, bw, bw, 0x000000, 0)
      .setInteractive();

    hit.on('pointerdown', (p: Phaser.Input.Pointer) => {
      if (this.isPaused || this.isGameOver || this.isAnimating) return;
      this.dragStartX = p.x;
      this.dragStartY = p.y;
      this.lastStepX = p.x;
      this.dragStartTime = this.time.now;
      this.isDragging = true;
    });

    this.input.on('pointermove', (p: Phaser.Input.Pointer) => {
      if (!this.isDragging || !p.isDown || this.isPaused || this.isGameOver || this.isAnimating) return;
      const dx = p.x - this.lastStepX;
      if (Math.abs(dx) >= this.cellSize * 0.75) {
        this.moveHorizontal(dx > 0 ? 1 : -1);
        this.lastStepX = p.x;
      }
    });

    this.input.on('pointerup', (p: Phaser.Input.Pointer) => {
      if (!this.isDragging) return;
      this.isDragging = false;
      const totalDx = p.x - this.dragStartX;
      const totalDy = p.y - this.dragStartY;
      const elapsed = this.time.now - this.dragStartTime;
      if (totalDy > 60 && elapsed < 260) {
        this.hardDrop();
      } else if (Math.abs(totalDx) < 14 && Math.abs(totalDy) < 14 && elapsed < 250) {
        this.rotatePiece();
      }
    });
  }

  update(_time: number, delta: number): void {
    if (this.isPaused || this.isGameOver || this.isAnimating || !this.activePiece) return;
    this.dropAccumulator += delta;
    if (this.dropAccumulator >= this.dropIntervalMs) {
      this.dropAccumulator = 0;
      this.stepDown();
    }
  }

  private drawFromBag(): TetrominoType {
    if (this.bag.length === 0) {
      this.bag = [...TETROMINO_TYPES];
      Phaser.Utils.Array.Shuffle(this.bag);
    }
    return this.bag.pop()!;
  }

  private createPiece(type: TetrominoType): CorePiece {
    const def = TETROMINOES[type];
    const matrix = def.matrix.map((r) => [...r]);
    const colors: (CatColor | null)[][] = matrix.map((r) =>
      r.map((cell) => (cell ? this.pool[Math.floor(Math.random() * this.pool.length)] : null))
    );
    const col = Math.floor((GRID_SIZE - matrix[0].length) / 2);
    return { type, matrix, colors, row: 0, col };
  }

  private spawnPiece(): void {
    this.activePiece = this.nextPiece;
    this.activePiece.row = 0;
    this.activePiece.col = Math.floor((GRID_SIZE - this.activePiece.matrix[0].length) / 2);
    this.nextPiece = this.createPiece(this.drawFromBag());
    this.dropAccumulator = 0;

    if (!this.isValidPosition(this.activePiece.matrix, this.activePiece.row, this.activePiece.col)) {
      this.triggerGameOver();
      return;
    }
    this.renderAll();
  }

  private isValidPosition(matrix: number[][], row: number, col: number): boolean {
    for (let r = 0; r < matrix.length; r++) {
      for (let c = 0; c < matrix[r].length; c++) {
        if (!matrix[r][c]) continue;
        const nr = row + r;
        const nc = col + c;
        if (nc < 0 || nc >= GRID_SIZE || nr >= GRID_SIZE) return false;
        if (nr >= 0 && this.grid[nr][nc] !== null) return false;
      }
    }
    return true;
  }

  private moveHorizontal(dir: -1 | 1): void {
    if (!this.activePiece || this.isPaused || this.isGameOver || this.isAnimating) return;
    if (this.isValidPosition(this.activePiece.matrix, this.activePiece.row, this.activePiece.col + dir)) {
      this.activePiece.col += dir;
      sound.playMove();
      this.renderAll();
    }
  }

  private softDrop(): void {
    if (!this.activePiece || this.isPaused || this.isGameOver || this.isAnimating) return;
    if (this.isValidPosition(this.activePiece.matrix, this.activePiece.row + 1, this.activePiece.col)) {
      this.activePiece.row += 1;
      this.score += 1;
      this.dropAccumulator = 0;
      this.renderAll();
    } else {
      this.lockPiece();
    }
  }

  private hardDrop(): void {
    if (!this.activePiece || this.isPaused || this.isGameOver || this.isAnimating) return;
    let dropped = 0;
    while (this.isValidPosition(this.activePiece.matrix, this.activePiece.row + 1, this.activePiece.col)) {
      this.activePiece.row += 1;
      dropped++;
    }
    this.score += dropped * 2;
    this.lockPiece();
  }

  private stepDown(): void {
    if (!this.activePiece) return;
    if (this.isValidPosition(this.activePiece.matrix, this.activePiece.row + 1, this.activePiece.col)) {
      this.activePiece.row += 1;
      this.renderAll();
    } else {
      this.lockPiece();
    }
  }

  private rotatePiece(): void {
    if (!this.activePiece || this.isPaused || this.isGameOver || this.isAnimating) return;
    if (this.activePiece.type === 'O') {
      sound.playRotate();
      return;
    }

    const m = this.activePiece.matrix;
    const colM = this.activePiece.colors;
    const N = m.length;
    const rotated = Array.from({ length: N }, () => Array<number>(N).fill(0));
    const rotatedColors = Array.from({ length: N }, () => Array<CatColor | null>(N).fill(null));
    for (let r = 0; r < N; r++) {
      for (let c = 0; c < N; c++) {
        rotated[c][N - 1 - r] = m[r][c];
        rotatedColors[c][N - 1 - r] = colM[r][c];
      }
    }

    for (const dx of [0, -1, 1, -2, 2]) {
      if (this.isValidPosition(rotated, this.activePiece.row, this.activePiece.col + dx)) {
        this.activePiece.matrix = rotated;
        this.activePiece.colors = rotatedColors;
        this.activePiece.col += dx;
        sound.playRotate();
        this.renderAll();
        return;
      }
    }
  }

  private rotateCore(dir: -1 | 1, onComplete?: () => void): void {
    if (this.isPaused || this.isGameOver || this.isAnimating) return;
    this.isAnimating = true;
    sound.playRotate();

    // Rotate 9x9 grid 90 degrees CW (dir = 1) or CCW (dir = -1)
    const nextGrid = Array.from({ length: GRID_SIZE }, () =>
      Array<CatColor | 'CORE' | null>(GRID_SIZE).fill(null)
    );
    for (let r = 0; r < GRID_SIZE; r++) {
      for (let c = 0; c < GRID_SIZE; c++) {
        if (dir === 1) {
          nextGrid[c][GRID_SIZE - 1 - r] = this.grid[r][c];
        } else {
          nextGrid[GRID_SIZE - 1 - c][r] = this.grid[r][c];
        }
      }
    }

    this.tweens.add({
      targets: this.coreContainer,
      angle: dir * 90,
      duration: 210,
      ease: 'Back.easeOut',
      onComplete: () => {
        this.coreContainer.setAngle(0);
        this.grid = nextGrid;
        this.isAnimating = false;
        this.renderAll();
        onComplete?.();
      },
    });
  }

  private lockPiece(): void {
    if (!this.activePiece) return;
    const { matrix, row, col, colors } = this.activePiece;
    let colSum = 0;
    let count = 0;

    for (let r = 0; r < matrix.length; r++) {
      for (let c = 0; c < matrix[r].length; c++) {
        if (!matrix[r][c]) continue;
        const gr = row + r;
        const gc = col + c;
        if (gr >= 0 && gr < GRID_SIZE && gc >= 0 && gc < GRID_SIZE) {
          this.grid[gr][gc] = colors[r][c] ?? this.pool[0];
          colSum += gc - CENTER;
          count++;
        }
      }
    }

    sound.playLock();
    this.activePiece = null;
    this.renderAll();

    // Check completed rings first, then auto-rotate core based on which side the piece landed!
    const cleared = this.checkAndClearRings();
    const avgOffset = count > 0 ? colSum / count : 0;

    const finishTurn = () => {
      if (Math.abs(avgOffset) >= 0.45) {
        const dir: -1 | 1 = avgOffset > 0 ? 1 : -1;
        this.rotateCore(dir, () => this.spawnPiece());
      } else {
        this.spawnPiece();
      }
    };

    if (cleared > 0) {
      this.time.delayedCall(260, finishTurn);
    } else {
      finishTurn();
    }
  }

  private checkAndClearRings(): number {
    const completedRings: number[] = [];
    for (let ring = 1; ring <= 4; ring++) {
      let full = true;
      for (let r = CENTER - ring; r <= CENTER + ring; r++) {
        for (let c = CENTER - ring; c <= CENTER + ring; c++) {
          if (Math.max(Math.abs(r - CENTER), Math.abs(c - CENTER)) !== ring) continue;
          if (this.grid[r][c] === null) {
            full = false;
            break;
          }
        }
        if (!full) break;
      }
      if (full) completedRings.push(ring);
    }

    if (completedRings.length === 0) return 0;

    sound.playMeowPop(completedRings.length);
    this.ringsCleared += completedRings.length;
    this.score += completedRings.reduce((acc, r) => acc + r * 250, 0);
    this.dropIntervalMs = Math.max(320, 720 - this.ringsCleared * 22);

    // Clear rings from innermost to outermost and pull outer cells 1 step inward
    for (const ring of completedRings.sort((a, b) => a - b)) {
      const next = this.grid.map((row) => [...row]);
      for (let r = 0; r < GRID_SIZE; r++) {
        for (let c = 0; c < GRID_SIZE; c++) {
          const dist = Math.max(Math.abs(r - CENTER), Math.abs(c - CENTER));
          if (dist === ring) {
            next[r][c] = null;
          }
        }
      }
      // Collapse outer rings 1 step toward CENTER
      for (let outer = ring + 1; outer <= 4; outer++) {
        for (let r = 0; r < GRID_SIZE; r++) {
          for (let c = 0; c < GRID_SIZE; c++) {
            if (Math.max(Math.abs(r - CENTER), Math.abs(c - CENTER)) !== outer) continue;
            const val = next[r][c];
            if (!val) continue;
            const dr = r === CENTER ? 0 : r > CENTER ? -1 : 1;
            const dc = c === CENTER ? 0 : c > CENTER ? -1 : 1;
            if (next[r + dr][c + dc] === null) {
              next[r + dr][c + dc] = val;
              next[r][c] = null;
            }
          }
        }
      }
      this.grid = next;
    }

    const txt = this.add
      .text(this.boardCenterX, this.boardCenterY - 20, '¡ANILLO!', {
        fontFamily: 'Fredoka, sans-serif',
        fontSize: '30px',
        fontStyle: 'bold',
        color: '#ffe875',
        stroke: '#162447',
        strokeThickness: 6,
      })
      .setOrigin(0.5)
      .setDepth(50);
    this.tweens.add({
      targets: txt,
      y: txt.y - 50,
      alpha: 0,
      duration: 700,
      onComplete: () => txt.destroy(),
    });

    this.renderAll();
    return completedRings.length;
  }

  private getGhostRow(): number {
    if (!this.activePiece) return 0;
    let r = this.activePiece.row;
    while (this.isValidPosition(this.activePiece.matrix, r + 1, this.activePiece.col)) {
      r++;
    }
    return r;
  }

  private renderAll(): void {
    this.scoreText.setText(String(this.score));
    this.ringsText.setText(String(this.ringsCleared));

    this.cellsLayer.removeAll(true);
    this.activeLayer.removeAll(true);
    this.ghostGraphics.clear();

    const half = (GRID_SIZE * this.cellSize) / 2;
    const boardLeft = this.boardCenterX - half;
    const boardTop = this.boardCenterY - half;

    // 1. Placed cats + central core inside rotating coreContainer
    for (let r = 0; r < GRID_SIZE; r++) {
      for (let c = 0; c < GRID_SIZE; c++) {
        const cell = this.grid[r][c];
        if (!cell) continue;
        const cx = c * this.cellSize + this.cellSize / 2;
        const cy = r * this.cellSize + this.cellSize / 2;
        if (cell === 'CORE') {
          const glow = this.add.graphics();
          glow.fillStyle(0xffd84d, 0.28);
          glow.fillCircle(cx, cy, this.cellSize * 0.56);
          const coreCat = this.add
            .image(cx, cy, 'cat_galaxia_sticker')
            .setDisplaySize(this.cellSize + 4, this.cellSize + 4);
          this.cellsLayer.add([glow, coreCat]);
        } else {
          const cat = this.add
            .image(cx, cy, `cat_${cell}`)
            .setDisplaySize(this.cellSize + 2, this.cellSize + 2);
          this.cellsLayer.add(cat);
        }
      }
    }

    // 2. Ghost + Active falling piece
    if (this.activePiece) {
      const { matrix, colors, row, col } = this.activePiece;
      const ghostRow = this.getGhostRow();
      if (ghostRow > row) {
        this.ghostGraphics.fillStyle(0xffffff, 0.14);
        this.ghostGraphics.lineStyle(2, 0x9ec9ff, 0.35);
        for (let r = 0; r < matrix.length; r++) {
          for (let c = 0; c < matrix[r].length; c++) {
            if (!matrix[r][c]) continue;
            const gx = boardLeft + (col + c) * this.cellSize + 2;
            const gy = boardTop + (ghostRow + r) * this.cellSize + 2;
            this.ghostGraphics.fillRoundedRect(gx, gy, this.cellSize - 4, this.cellSize - 4, 6);
            this.ghostGraphics.strokeRoundedRect(gx, gy, this.cellSize - 4, this.cellSize - 4, 6);
          }
        }
      }

      for (let r = 0; r < matrix.length; r++) {
        for (let c = 0; c < matrix[r].length; c++) {
          if (!matrix[r][c]) continue;
          const cellColor = colors[r][c] ?? this.pool[0];
          const px = boardLeft + (col + c) * this.cellSize + this.cellSize / 2;
          const py = boardTop + (row + r) * this.cellSize + this.cellSize / 2;
          const sprite = this.add
            .image(px, py, `cat_${cellColor}`)
            .setDisplaySize(this.cellSize + 2, this.cellSize + 2);
          this.activeLayer.add(sprite);
        }
      }
    }

    // 3. NEXT mini preview
    this.nextPreviewLayer.removeAll(true);
    const m = this.nextPiece.matrix;
    const mini = 15;
    let minR = m.length, maxR = -1, minC = m[0].length, maxC = -1;
    for (let r = 0; r < m.length; r++) {
      for (let c = 0; c < m[r].length; c++) {
        if (m[r][c]) {
          minR = Math.min(minR, r);
          maxR = Math.max(maxR, r);
          minC = Math.min(minC, c);
          maxC = Math.max(maxC, c);
        }
      }
    }
    const w = (maxC - minC + 1) * mini;
    const h = (maxR - minR + 1) * mini;
    for (let r = minR; r <= maxR; r++) {
      for (let c = minC; c <= maxC; c++) {
        if (!m[r][c]) continue;
        const cc = this.nextPiece.colors[r][c] ?? this.pool[0];
        const x = (c - minC) * mini - w / 2 + mini / 2;
        const y = (r - minR) * mini - h / 2 + mini / 2;
        this.nextPreviewLayer.add(this.add.image(x, y, `cat_${cc}`).setDisplaySize(mini + 1, mini + 1));
      }
    }
  }

  private triggerGameOver(): void {
    this.isGameOver = true;
    sound.playGameOver();

    const c = this.add.container(0, 0).setDepth(100);
    c.add(this.add.rectangle(GAME_WIDTH / 2, GAME_HEIGHT / 2, GAME_WIDTH, GAME_HEIGHT, 0x091126, 0.78));
    drawHudPanel(this, GAME_WIDTH / 2, GAME_HEIGHT / 2 - 20, 320, 260, 0x3b7be0);

    c.add(
      this.add
        .text(GAME_WIDTH / 2, GAME_HEIGHT / 2 - 105, '¡NÚCLEO LLENO!', {
          fontFamily: 'Fredoka, sans-serif',
          fontSize: '30px',
          fontStyle: 'bold',
          color: '#ff90b3',
          stroke: '#162447',
          strokeThickness: 6,
        })
        .setOrigin(0.5)
    );
    c.add(
      this.add
        .text(GAME_WIDTH / 2, GAME_HEIGHT / 2 - 55, `Score: ${this.score}  •  Anillos: ${this.ringsCleared}`, {
          fontFamily: 'Fredoka, sans-serif',
          fontSize: '18px',
          fontStyle: 'bold',
          color: '#ffffff',
        })
        .setOrigin(0.5)
    );

    const retry = createGlossyButton(this, {
      x: GAME_WIDTH / 2,
      y: GAME_HEIGHT / 2 + 12,
      width: 210,
      height: 54,
      label: 'REINTENTAR',
      fillColor: 0x5cd65c,
      topHighlight: 0xbef7be,
      fontSize: 22,
      onClick: () => {
        sound.playClick();
        this.scene.restart();
      },
    });
    const menu = createGlossyButton(this, {
      x: GAME_WIDTH / 2,
      y: GAME_HEIGHT / 2 + 78,
      width: 210,
      height: 50,
      label: 'MENÚ',
      fillColor: 0xff6b9e,
      topHighlight: 0xffc4d9,
      fontSize: 20,
      onClick: () => {
        sound.playClick();
        this.scene.start('MenuScene');
      },
    });
    c.add([retry, menu]);
  }
}
