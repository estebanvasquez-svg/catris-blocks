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

const GRID_SIZE = 8;

interface RotPiece {
  type: TetrominoType;
  matrix: number[][];
  colors: (CatColor | null)[][];
  row: number;
  col: number;
}

export class RotatingBoardScene extends Phaser.Scene {
  private grid: (CatColor | null)[][] = [];
  private activePiece: RotPiece | null = null;
  private nextPiece!: RotPiece;
  private bag: TetrominoType[] = [];
  private pool: CatColor[] = [];

  private score = 0;
  private linesCleared = 0;
  private turnsCount = 0;
  private dropAccumulator = 0;
  private dropIntervalMs = 740;
  private isPaused = false;
  private isGameOver = false;
  private isAnimating = false;

  // Board geometry (8x8 centered at cx=225, cy=336)
  private readonly cellSize = 46;
  private readonly boardCenterX = GAME_WIDTH / 2;
  private readonly boardCenterY = 336;

  private boardContainer!: Phaser.GameObjects.Container;
  private cellsLayer!: Phaser.GameObjects.Container;
  private activeLayer!: Phaser.GameObjects.Container;
  private ghostGraphics!: Phaser.GameObjects.Graphics;
  private nextPreviewLayer!: Phaser.GameObjects.Container;

  private scoreText!: Phaser.GameObjects.Text;
  private linesText!: Phaser.GameObjects.Text;

  // Touch gesture tracking
  private dragStartX = 0;
  private dragStartY = 0;
  private dragStartTime = 0;
  private lastStepX = 0;
  private isDragging = false;

  constructor() {
    super('RotatingBoardScene');
  }

  create(): void {
    this.pool = getPlayerPoolCats();
    this.resetState();
    drawGridBackground(this, true);
    this.createTopHud();
    this.createBoard();
    this.createControls();
    this.setupKeyboard();
    this.setupBoardGestures();

    this.nextPiece = this.createPiece(this.drawFromBag());
    this.spawnPiece();
    this.renderAll();
  }

  private resetState(): void {
    this.grid = Array.from({ length: GRID_SIZE }, () =>
      Array<CatColor | null>(GRID_SIZE).fill(null)
    );
    this.bag = [];
    this.activePiece = null;
    this.score = 0;
    this.linesCleared = 0;
    this.turnsCount = 0;
    this.dropAccumulator = 0;
    this.dropIntervalMs = 740;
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

    drawHudPanel(this, 198, 52, 106, 62, 0xff9b35);
    this.add
      .text(198, 34, 'LÍNEAS', {
        fontFamily: 'Silkscreen, Fredoka, sans-serif',
        fontSize: '12px',
        color: '#ffffff',
      })
      .setOrigin(0.5);
    this.linesText = this.add
      .text(198, 60, '0', {
        fontFamily: 'Silkscreen, Fredoka, sans-serif',
        fontSize: '19px',
        color: '#ffffff',
      })
      .setOrigin(0.5);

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

  private createBoard(): void {
    const bw = GRID_SIZE * this.cellSize;
    const half = bw / 2;

    this.boardContainer = this.add.container(this.boardCenterX, this.boardCenterY);
    const frame = this.add.graphics();
    frame.fillStyle(0x0b1736, 0.92);
    frame.fillRoundedRect(-half - 6, -half - 6, bw + 12, bw + 12, 18);

    // Subtle grid lines inside rotating board
    frame.lineStyle(1, 0x1e3c78, 0.55);
    for (let i = 1; i < GRID_SIZE; i++) {
      const p = -half + i * this.cellSize;
      frame.lineBetween(p, -half, p, half);
      frame.lineBetween(-half, p, half, p);
    }

    frame.lineStyle(6, 0xff9b35, 1);
    frame.strokeRoundedRect(-half - 6, -half - 6, bw + 12, bw + 12, 18);

    this.cellsLayer = this.add.container(-half, -half);
    this.boardContainer.add([frame, this.cellsLayer]);

    this.ghostGraphics = this.add.graphics();
    this.activeLayer = this.add.container(0, 0);

    this.add
      .text(
        GAME_WIDTH / 2,
        this.boardCenterY + half + 22,
        'Cada pieza gira el tablero 90° según el lado donde cae',
        {
          fontFamily: 'Fredoka, sans-serif',
          fontSize: '13px',
          fontStyle: 'bold',
          color: '#ffe0a8',
          stroke: '#101d3b',
          strokeThickness: 3,
        }
      )
      .setOrigin(0.5);
  }

  private createControls(): void {
    const y = 708;

    createGlossyButton(this, {
      x: 56,
      y,
      width: 68,
      height: 58,
      label: '◀',
      fillColor: 0x3b7be0,
      topHighlight: 0x8ec5ff,
      fontSize: 24,
      onClick: () => this.moveHorizontal(-1),
    });

    createGlossyButton(this, {
      x: 134,
      y,
      width: 68,
      height: 58,
      label: '▼',
      fillColor: 0x3b7be0,
      topHighlight: 0x8ec5ff,
      fontSize: 24,
      onClick: () => this.softDrop(),
    });

    createGlossyButton(this, {
      x: 212,
      y,
      width: 68,
      height: 58,
      label: '▶',
      fillColor: 0x3b7be0,
      topHighlight: 0x8ec5ff,
      fontSize: 24,
      onClick: () => this.moveHorizontal(1),
    });

    createGlossyButton(this, {
      x: 304,
      y,
      width: 84,
      height: 58,
      label: '↻',
      fillColor: 0xffcf33,
      topHighlight: 0xfff5a8,
      fontSize: 26,
      onClick: () => this.rotatePiece(),
    });

    createGlossyButton(this, {
      x: 394,
      y,
      width: 72,
      height: 58,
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

  private createPiece(type: TetrominoType): RotPiece {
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
          colSum += gc - (GRID_SIZE - 1) / 2;
          count++;
        }
      }
    }

    sound.playLock();
    this.activePiece = null;
    this.renderAll();

    // Clear any immediate full rows, then rotate the entire board 90° and settle gravity!
    this.checkAndClearRows();
    const avgOffset = count > 0 ? colSum / count : 0;
    const dir: -1 | 1 = avgOffset >= 0 ? 1 : -1;

    this.time.delayedCall(120, () => {
      this.rotateBoard90(dir);
    });
  }

  private rotateBoard90(dir: -1 | 1): void {
    this.isAnimating = true;
    this.turnsCount++;
    sound.playRotate();

    const nextGrid = Array.from({ length: GRID_SIZE }, () =>
      Array<CatColor | null>(GRID_SIZE).fill(null)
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
      targets: this.boardContainer,
      angle: dir * 90,
      duration: 240,
      ease: 'Cubic.easeInOut',
      onComplete: () => {
        this.boardContainer.setAngle(0);
        this.grid = nextGrid;
        // Apply downward gravity so all cats fall to the new floor!
        const dropDistances = this.applyGravity();
        this.renderAll(dropDistances);

        this.time.delayedCall(220, () => {
          this.checkAndClearRows();
          this.isAnimating = false;
          this.spawnPiece();
        });
      },
    });
  }

  private applyGravity(): number[][] {
    const drops: number[][] = Array.from({ length: GRID_SIZE }, () =>
      Array<number>(GRID_SIZE).fill(0)
    );

    for (let c = 0; c < GRID_SIZE; c++) {
      let writeRow = GRID_SIZE - 1;
      for (let r = GRID_SIZE - 1; r >= 0; r--) {
        const val = this.grid[r][c];
        if (val !== null) {
          if (r !== writeRow) {
            this.grid[writeRow][c] = val;
            this.grid[r][c] = null;
            drops[writeRow][c] = writeRow - r;
          }
          writeRow--;
        }
      }
    }
    return drops;
  }

  private checkAndClearRows(): void {
    const fullRows: number[] = [];
    for (let r = 0; r < GRID_SIZE; r++) {
      if (this.grid[r].every((c) => c !== null)) {
        fullRows.push(r);
      }
    }
    if (fullRows.length === 0) return;

    sound.playMeowPop(fullRows.length);
    this.linesCleared += fullRows.length;
    this.score += fullRows.length * fullRows.length * 150;
    this.dropIntervalMs = Math.max(320, 740 - this.linesCleared * 20);

    const remaining = this.grid.filter((_, r) => !fullRows.includes(r));
    while (remaining.length < GRID_SIZE) {
      remaining.unshift(Array<CatColor | null>(GRID_SIZE).fill(null));
    }
    this.grid = remaining;
    this.renderAll();

    const txt = this.add
      .text(this.boardCenterX, this.boardCenterY - 20, '¡LÍNEA!', {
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
      y: txt.y - 48,
      alpha: 0,
      duration: 650,
      onComplete: () => txt.destroy(),
    });
  }

  private getGhostRow(): number {
    if (!this.activePiece) return 0;
    let r = this.activePiece.row;
    while (this.isValidPosition(this.activePiece.matrix, r + 1, this.activePiece.col)) {
      r++;
    }
    return r;
  }

  private renderAll(dropDistances?: number[][]): void {
    this.scoreText.setText(String(this.score));
    this.linesText.setText(String(this.linesCleared));

    this.cellsLayer.removeAll(true);
    this.activeLayer.removeAll(true);
    this.ghostGraphics.clear();

    const half = (GRID_SIZE * this.cellSize) / 2;
    const boardLeft = this.boardCenterX - half;
    const boardTop = this.boardCenterY - half;

    // 1. Placed cats
    for (let r = 0; r < GRID_SIZE; r++) {
      for (let c = 0; c < GRID_SIZE; c++) {
        const cell = this.grid[r][c];
        if (!cell) continue;
        const cx = c * this.cellSize + this.cellSize / 2;
        const cy = r * this.cellSize + this.cellSize / 2;
        const drop = dropDistances?.[r]?.[c] ?? 0;
        const startY = drop > 0 ? cy - drop * this.cellSize : cy;

        const cat = this.add
          .image(cx, startY, `cat_${cell}`)
          .setDisplaySize(this.cellSize + 2, this.cellSize + 2);
        this.cellsLayer.add(cat);

        if (drop > 0) {
          this.tweens.add({
            targets: cat,
            y: cy,
            duration: 180 + drop * 25,
            ease: 'Bounce.easeOut',
          });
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
        .text(GAME_WIDTH / 2, GAME_HEIGHT / 2 - 105, '¡GAME OVER!', {
          fontFamily: 'Fredoka, sans-serif',
          fontSize: '32px',
          fontStyle: 'bold',
          color: '#ff90b3',
          stroke: '#162447',
          strokeThickness: 6,
        })
        .setOrigin(0.5)
    );
    c.add(
      this.add
        .text(GAME_WIDTH / 2, GAME_HEIGHT / 2 - 55, `Score: ${this.score}  •  Giros: ${this.turnsCount}`, {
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
