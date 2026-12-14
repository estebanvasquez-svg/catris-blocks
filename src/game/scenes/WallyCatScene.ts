import Phaser from 'phaser';
import { CAT_MAP, CatColor, GAME_HEIGHT, GAME_WIDTH } from '../constants';
import { createGlossyButton, drawHudPanel } from '../kawaiiArtwork';
import { sound } from '../audio';
import { loadSave, writeSave } from '../storage';

const FONT_FAMILY = 'Fredoka, sans-serif';

// 16:9 panoramic scene internal world dimensions -> 1422x800
const WORLD_HEIGHT = GAME_HEIGHT;
const WORLD_WIDTH = Math.round(GAME_HEIGHT * (16 / 9));
const TOP_BAR_H = 90;
const BOTTOM_BAR_H = 84;
const VIEW_HEIGHT = GAME_HEIGHT - TOP_BAR_H - BOTTOM_BAR_H;

const WALLY_LEVEL_NAMES: string[] = [
  'La Panadería', 'La Biblioteca Mágica', 'Estación Espacial', 'Puerto Pirata',
  'Jardín Botánico', 'Festival Japonés', 'Mercado Cyberpunk', 'Castillo Real',
  'Parque y Circo', 'Mansión Kitsch', 'Playa Soleada', 'Estación de Esquí',
  'Museo de Arte', 'Estación de Trenes', 'Acuario Gigante', 'Fábrica de Dulces',
  'Estudio de Cine', 'Concierto Rock Pop', 'Granja Campesina', 'Hospital Kawaii',
  'Estación Bomberos', 'Aeropuerto', 'Restaurante Sushi', 'Taller de Pintura',
  'Observatorio', 'Estación de Metro', 'Parque Acuático', 'Pueblo Navideño',
  'Bazar del Oasis', 'Aldea en Árboles', 'Campamento Bosque', 'Bolos y Arcade',
  'Librería Barrio', 'La Floristería', 'Heladería Pastel', 'Skatepark Urbano',
  'Oficina Correos', 'Convención Cómics', 'Mercado Medieval', 'Base Submarina',
  'Ciudad en Nubes', 'Mercado Egipcio', 'Templo en Selva', 'Calle Victoriana',
  'Canales Venecia', 'Taller Juguetes', 'Diner Retro 50s', 'Fiesta en Azotea',
  'Parque Jurásico', 'Escuela de Música', 'Lavandería Mágica', 'Festival Globos',
];

// Exclusive thematic cat for each of the 52 levels (no angel/demon levels)
const LEVEL_CAT_IDS: CatColor[] = [
  'chef', 'mago', 'astronauta', 'pirata', 'hada', 'sushi_chef', 'cyberpunk', 'rey',
  'payaso', 'detective', 'sirena', 'vikingo', 'caballero', 'piloto', 'aguamarina', 'menta_chocolate',
  'princesa_pop', 'rockstar', 'vaquero', 'medico', 'bombero', 'robot', 'sushi_chef', 'arcoiris',
  'galaxia', 'cyberpunk', 'sirena', 'unicornio', 'calico', 'siames', 'carey', 'amarillo_neon',
  'cafe_con_leche', 'pink', 'menta', 'fucsia', 'orange', 'samurai', 'caballero', 'sirena',
  'hada', 'rey', 'dragon', 'detective', 'pirata', 'robot', 'rockstar', 'princesa_pop',
  'dragon', 'rockstar', 'brujita', 'unicornio',
];

const COPIES_PER_ITEM = 3;

const BAKERY_OBJECTS: Array<{ key: string; label: string }> = [
  { key: 'obj_croissant', label: 'Croissant' },
  { key: 'obj_rolling_pin', label: 'Rodillo' },
  { key: 'obj_chef_hat', label: 'Gorro Chef' },
  { key: 'obj_donut', label: 'Dona' },
  { key: 'obj_cookie', label: 'Galleta' },
  { key: 'obj_whisk', label: 'Batidor' },
  { key: 'obj_jam_jar', label: 'Mermelada' },
  { key: 'obj_muffin', label: 'Muffin' },
];

const LIBRARY_OBJECTS: Array<{ key: string; label: string }> = [
  { key: 'obj_spellbook', label: 'Libro' },
  { key: 'obj_potion', label: 'Poción' },
  { key: 'obj_wizard_hat', label: 'Sombrero' },
  { key: 'obj_crystal_ball', label: 'Esfera' },
  { key: 'obj_magic_wand', label: 'Varita' },
  { key: 'obj_scroll', label: 'Pergamino' },
  { key: 'obj_compass', label: 'Brújula' },
  { key: 'obj_candle', label: 'Vela' },
];

function getObjectsForLevel(level: number): Array<{ key: string; label: string }> {
  if (level === 2) return LIBRARY_OBJECTS;
  return BAKERY_OBJECTS;
}

function getCamouflageTintForLevel(level: number): number {
  if (level === 2) return 0xb8c8e8; // Cool midnight-indigo tint for Magical Library
  return 0xf3dfc6; // Warm bakery tint
}

// Curated surface-grounded hiding spots per level (verified visually on tables, shelves, counters, floors)
const BAKERY_HIDING_SPOTS: Array<{ nx: number; ny: number }> = [
  { nx: 0.10, ny: 0.21 }, { nx: 0.24, ny: 0.19 }, { nx: 0.12, ny: 0.31 }, { nx: 0.03, ny: 0.35 },
  { nx: 0.42, ny: 0.12 }, { nx: 0.50, ny: 0.04 }, { nx: 0.66, ny: 0.09 }, { nx: 0.76, ny: 0.10 },
  { nx: 0.58, ny: 0.27 }, { nx: 0.43, ny: 0.28 }, { nx: 0.89, ny: 0.24 }, { nx: 0.96, ny: 0.28 },
  { nx: 0.97, ny: 0.15 }, { nx: 0.87, ny: 0.26 }, { nx: 0.06, ny: 0.57 }, { nx: 0.14, ny: 0.64 },
  { nx: 0.24, ny: 0.38 }, { nx: 0.36, ny: 0.41 }, { nx: 0.44, ny: 0.41 }, { nx: 0.54, ny: 0.37 },
  { nx: 0.53, ny: 0.56 }, { nx: 0.65, ny: 0.43 }, { nx: 0.78, ny: 0.43 }, { nx: 0.94, ny: 0.56 },
  { nx: 0.96, ny: 0.71 }, { nx: 0.05, ny: 0.72 }, { nx: 0.07, ny: 0.90 }, { nx: 0.25, ny: 0.83 },
  { nx: 0.39, ny: 0.93 }, { nx: 0.55, ny: 0.85 }, { nx: 0.66, ny: 0.93 }, { nx: 0.70, ny: 0.69 },
  { nx: 0.83, ny: 0.97 },
];

const LIBRARY_HIDING_SPOTS: Array<{ nx: number; ny: number }> = [
  { nx: 0.04, ny: 0.25 }, { nx: 0.14, ny: 0.20 }, { nx: 0.24, ny: 0.18 }, { nx: 0.36, ny: 0.18 },
  { nx: 0.48, ny: 0.16 }, { nx: 0.61, ny: 0.22 }, { nx: 0.71, ny: 0.19 }, { nx: 0.88, ny: 0.21 },
  { nx: 0.95, ny: 0.25 }, { nx: 0.11, ny: 0.50 }, { nx: 0.17, ny: 0.41 }, { nx: 0.36, ny: 0.38 },
  { nx: 0.48, ny: 0.41 }, { nx: 0.62, ny: 0.37 }, { nx: 0.84, ny: 0.36 }, { nx: 0.92, ny: 0.47 },
  { nx: 0.06, ny: 0.72 }, { nx: 0.14, ny: 0.85 }, { nx: 0.21, ny: 0.68 }, { nx: 0.32, ny: 0.80 },
  { nx: 0.45, ny: 0.66 }, { nx: 0.58, ny: 0.87 }, { nx: 0.64, ny: 0.64 }, { nx: 0.66, ny: 0.77 },
  { nx: 0.82, ny: 0.63 }, { nx: 0.81, ny: 0.93 }, { nx: 0.95, ny: 0.84 }, { nx: 0.55, ny: 0.68 },
  { nx: 0.26, ny: 0.43 }, { nx: 0.67, ny: 0.45 },
];

const UPRIGHT_KEYS = new Set([
  'obj_jam_jar',
  'obj_muffin',
  'obj_chef_hat',
  'obj_potion',
  'obj_wizard_hat',
  'obj_crystal_ball',
  'obj_candle',
]);

function getHidingSpotsForLevel(level: number): Array<{ nx: number; ny: number }> {
  if (level === 2) return LIBRARY_HIDING_SPOTS;
  return BAKERY_HIDING_SPOTS;
}

interface TrayGroup {
  foundCount: number;
  totalCount: number;
  trayIcon: Phaser.GameObjects.Image;
  trayBadge: Phaser.GameObjects.Text;
}

interface HiddenTarget {
  id: string;
  isCat: boolean;
  catId?: CatColor;
  label: string;
  sprite: Phaser.GameObjects.Image;
  group: TrayGroup;
  found: boolean;
}

export class WallyCatScene extends Phaser.Scene {
  private level = 1;
  private worldContainer!: Phaser.GameObjects.Container;
  private hudContainer!: Phaser.GameObjects.Container;
  private exitFullscreenBtn!: Phaser.GameObjects.Container;
  private fsZoomBtn!: Phaser.GameObjects.Container;
  private viewMask?: Phaser.Display.Masks.GeometryMask;
  private targets: HiddenTarget[] = [];
  private foundCount = 0;
  private zoomLevel = 1.0;
  private isFullscreen = false;

  private isDragging = false;
  private dragMoved = false;
  private lastX = 0;
  private lastY = 0;
  private panVx = 0;
  private lastPinchDist = 0;

  private progressText!: Phaser.GameObjects.Text;
  private statusText!: Phaser.GameObjects.Text;
  private zoomBtnLabel?: Phaser.GameObjects.Text;
  private fsZoomBtnLabel?: Phaser.GameObjects.Text;

  constructor() {
    super('WallyCatScene');
  }

  init(data?: { level?: number }): void {
    this.level = data?.level && data.level >= 1 ? Math.min(52, data.level) : 1;
  }

  create(): void {
    this.targets = [];
    this.foundCount = 0;
    this.zoomLevel = 1.0;
    this.isFullscreen = false;
    this.isDragging = false;
    this.dragMoved = false;
    this.panVx = 0;

    const texKey = `wally_${String(this.level).padStart(2, '0')}`;
    if (this.textures.exists(texKey)) {
      this.setupSceneWithTexture(texKey);
    } else if (this.level > 1) {
      // Try dynamic load for user-generated wally_02..wally_52; fallback gracefully to wally_01
      const path = `assets/wally/${texKey}.jpg`;
      this.load.image(texKey, path);
      this.load.once('complete', () => {
        this.setupSceneWithTexture(this.textures.exists(texKey) ? texKey : 'wally_01');
      });
      this.load.once('loaderror', () => {
        this.setupSceneWithTexture('wally_01');
      });
      this.load.start();
    } else {
      this.setupSceneWithTexture('wally_01');
    }
  }

  private setupSceneWithTexture(bgKey: string): void {
    this.add.rectangle(GAME_WIDTH / 2, GAME_HEIGHT / 2, GAME_WIDTH, GAME_HEIGHT, 0x1b102c).setDepth(0);

    const { top, baseScale } = this.getViewport();
    const startX = -Math.round((WORLD_WIDTH * baseScale - GAME_WIDTH) / 2);
    this.worldContainer = this.add.container(startX, top).setScale(baseScale);

    const bg = this.add
      .image(0, 0, bgKey)
      .setOrigin(0, 0)
      .setDisplaySize(WORLD_WIDTH, WORLD_HEIGHT);
    this.worldContainer.add(bg);

    const maskShape = this.make.graphics({ x: 0, y: 0 });
    maskShape.fillStyle(0xffffff);
    maskShape.fillRect(0, TOP_BAR_H, GAME_WIDTH, VIEW_HEIGHT);
    this.viewMask = maskShape.createGeometryMask();
    this.worldContainer.setMask(this.viewMask);

    this.hudContainer = this.add.container(0, 0).setDepth(1000);
    this.buildHud();
    this.spawnHiddenTargets();
    this.setupPanInput();
  }

  private getViewport(): { top: number; height: number; baseScale: number } {
    if (this.isFullscreen) {
      return { top: 0, height: GAME_HEIGHT, baseScale: 1 };
    }
    return { top: TOP_BAR_H, height: VIEW_HEIGHT, baseScale: VIEW_HEIGHT / WORLD_HEIGHT };
  }

  private getEffectiveScale(): number {
    return this.getViewport().baseScale * this.zoomLevel;
  }

  private buildHud(): void {
    const levelTitle = WALLY_LEVEL_NAMES[this.level - 1] ?? `Escena ${this.level}`;
    const topPanel = drawHudPanel(this, GAME_WIDTH / 2, 46, GAME_WIDTH - 16, 78, 0xff9b35);

    const exitBtn = createGlossyButton(this, {
      x: 48,
      y: 28,
      width: 68,
      height: 28,
      label: '← SALIR',
      fillColor: 0xff6b9e,
      topHighlight: 0xffc4d9,
      fontSize: 11,
      onClick: () => {
        sound.playClick();
        this.scene.start('MinigamesScene');
      },
    });

    const titleText = this.add
      .text(GAME_WIDTH / 2 + 24, 24, `NIVEL ${this.level}/52 · ${levelTitle}`, {
        fontFamily: FONT_FAMILY,
        fontSize: '14px',
        fontStyle: 'bold',
        color: '#ffffff',
        stroke: '#2c1847',
        strokeThickness: 4,
      })
      .setOrigin(0.5);

    const prevLvlBtn = this.add
      .text(102, 24, '◀', {
        fontFamily: FONT_FAMILY,
        fontSize: '16px',
        fontStyle: 'bold',
        color: '#ffe066',
        stroke: '#2c1847',
        strokeThickness: 3,
      })
      .setOrigin(0.5)
      .setInteractive({ useHandCursor: true });
    prevLvlBtn.on('pointerdown', () => {
      sound.playClick();
      this.scene.restart({ level: this.level > 1 ? this.level - 1 : 2 });
    });

    const nextLvlBtn = this.add
      .text(GAME_WIDTH - 22, 24, '▶', {
        fontFamily: FONT_FAMILY,
        fontSize: '16px',
        fontStyle: 'bold',
        color: '#ffe066',
        stroke: '#2c1847',
        strokeThickness: 3,
      })
      .setOrigin(0.5)
      .setInteractive({ useHandCursor: true });
    nextLvlBtn.on('pointerdown', () => {
      sound.playClick();
      this.scene.restart({ level: this.level < 52 ? this.level + 1 : 1 });
    });

    this.progressText = this.add
      .text(18, 54, 'Encontrados: 0 / 24', {
        fontFamily: FONT_FAMILY,
        fontSize: '13px',
        fontStyle: 'bold',
        color: '#ffe066',
      })
      .setOrigin(0, 0.5);

    const levelCatId = LEVEL_CAT_IDS[this.level - 1] ?? 'chef';
    const levelCatName = CAT_MAP[levelCatId]?.name ?? 'Chef';
    this.statusText = this.add
      .text(GAME_WIDTH / 2, 75, `Busca 3× Gato ${levelCatName} y 3× cada objeto`, {
        fontFamily: FONT_FAMILY,
        fontSize: '11px',
        fontStyle: 'bold',
        color: '#f2e8ff',
      })
      .setOrigin(0.5);

    // Fullscreen toggle button (hides top HUD & bottom tray so nothing overlaps the scene)
    const fullBtn = createGlossyButton(this, {
      x: GAME_WIDTH - 178,
      y: 52,
      width: 48,
      height: 28,
      label: '⛶',
      fillColor: 0x9c6bff,
      topHighlight: 0xd9c2ff,
      fontSize: 15,
      onClick: () => {
        sound.playClick();
        this.toggleFullscreen();
      },
    });

    // Zoom toggle button
    const zoomBtn = createGlossyButton(this, {
      x: GAME_WIDTH - 116,
      y: 52,
      width: 62,
      height: 28,
      label: '1.0×',
      fillColor: 0x4fc3ff,
      topHighlight: 0xb8ebff,
      fontSize: 12,
      onClick: () => {
        sound.playClick();
        this.toggleZoom();
      },
    });
    this.zoomBtnLabel = zoomBtn.list.find((c): c is Phaser.GameObjects.Text => c instanceof Phaser.GameObjects.Text);

    // Hint radar button
    const hintBtn = createGlossyButton(this, {
      x: GAME_WIDTH - 48,
      y: 52,
      width: 64,
      height: 28,
      label: 'PISTA',
      fillColor: 0x56d896,
      topHighlight: 0xaaf5cd,
      fontSize: 12,
      onClick: () => {
        sound.playClick();
        this.showHint();
      },
    });

    // Bottom target tray (3 cats + 7 random objects)
    const bottomPanel = drawHudPanel(this, GAME_WIDTH / 2, GAME_HEIGHT - 44, GAME_WIDTH - 14, 72, 0xb983ff);

    this.hudContainer.add([
      topPanel,
      exitBtn,
      titleText,
      prevLvlBtn,
      nextLvlBtn,
      this.progressText,
      this.statusText,
      fullBtn,
      zoomBtn,
      hintBtn,
      bottomPanel,
    ]);

    // Floating restore & zoom buttons shown only in fullscreen mode
    this.exitFullscreenBtn = createGlossyButton(this, {
      x: GAME_WIDTH - 54,
      y: 26,
      width: 86,
      height: 30,
      label: '⤢ HUD',
      fillColor: 0x2c1847,
      topHighlight: 0x9c6bff,
      fontSize: 12,
      onClick: () => {
        sound.playClick();
        this.toggleFullscreen();
      },
    })
      .setDepth(1005)
      .setAlpha(0.85)
      .setVisible(false);

    this.fsZoomBtn = createGlossyButton(this, {
      x: GAME_WIDTH - 134,
      y: 26,
      width: 62,
      height: 30,
      label: '1.0×',
      fillColor: 0x4fc3ff,
      topHighlight: 0xb8ebff,
      fontSize: 12,
      onClick: () => {
        sound.playClick();
        this.toggleZoom();
      },
    })
      .setDepth(1005)
      .setAlpha(0.88)
      .setVisible(false);
    this.fsZoomBtnLabel = this.fsZoomBtn.list.find(
      (c): c is Phaser.GameObjects.Text => c instanceof Phaser.GameObjects.Text,
    );
  }

  private spawnHiddenTargets(): void {
    const levelCatId = LEVEL_CAT_IDS[this.level - 1] ?? 'chef';
    const levelCat = CAT_MAP[levelCatId] ?? CAT_MAP.chef;
    const pickedObjs = Phaser.Utils.Array.Shuffle([...getObjectsForLevel(this.level)]).slice(0, 7);
    const camoTint = getCamouflageTintForLevel(this.level);

    const groups: Array<{ worldTex: string; trayTex: string; isCat: boolean; catId?: CatColor; label: string }> = [
      {
        worldTex: `cat_${levelCat.id}`,
        trayTex: `cat_${levelCat.id}_sticker`,
        isCat: true,
        catId: levelCat.id,
        label: levelCat.name,
      },
      ...pickedObjs.map((o) => ({ worldTex: o.key, trayTex: o.key, isCat: false, label: o.label })),
    ];

    const totalNeeded = groups.length * COPIES_PER_ITEM;
    const spots = Phaser.Utils.Array.Shuffle([...getHidingSpotsForLevel(this.level)]).slice(0, totalNeeded);
    let spotIdx = 0;

    groups.forEach((item, groupIdx) => {
      // Tray slot (8 slots evenly spaced across 450px: 1 exclusive cat + 7 bakery objects)
      const tx = 39 + groupIdx * 53;
      const ty = GAME_HEIGHT - 44;
      const ring = this.add.circle(tx, ty, 20, item.isCat ? 0xff5c8d : 0x624485, 0.5);
      if (item.isCat) ring.setStrokeStyle(2.5, 0xffe066);

      const trayIcon = this.add
        .image(tx, ty - 2, item.trayTex)
        .setDisplaySize(30, 30);

      const trayBadge = this.add
        .text(tx + 12, ty + 12, `0/${COPIES_PER_ITEM}`, {
          fontFamily: FONT_FAMILY,
          fontSize: '10.5px',
          fontStyle: 'bold',
          color: '#ffe066',
          stroke: '#162447',
          strokeThickness: 3,
        })
        .setOrigin(0.5);

      this.hudContainer.add([ring, trayIcon, trayBadge]);

      const group: TrayGroup = {
        foundCount: 0,
        totalCount: COPIES_PER_ITEM,
        trayIcon,
        trayBadge,
      };

      // Hide 3 camouflaged copies of each tray item across the scene
      for (let copy = 0; copy < COPIES_PER_ITEM; copy++) {
        const spot = spots[spotIdx++];
        const wx = Math.round(spot.nx * WORLD_WIDTH);
        const wy = Math.round(Phaser.Math.Clamp(spot.ny * WORLD_HEIGHT, 36, WORLD_HEIGHT - 36));

        const targetSize = item.isCat ? 23 : 20;
        const maxAngle = item.isCat || UPRIGHT_KEYS.has(item.worldTex) ? 8 : 18;
        const sprite = this.add
          .image(wx, wy, item.worldTex)
          .setDisplaySize(targetSize, targetSize)
          .setAngle(Phaser.Math.Between(-maxAngle, maxAngle))
          .setTint(camoTint)
          .setAlpha(0.9)
          .setInteractive({ useHandCursor: true, pixelPerfect: false })
          .setDepth(40);
        this.worldContainer.add(sprite);

        const entry: HiddenTarget = {
          id: `${groupIdx}_${copy}`,
          isCat: item.isCat,
          catId: item.catId,
          label: item.label,
          sprite,
          group,
          found: false,
        };

        sprite.on('pointerdown', () => {
          if (!this.dragMoved) this.onTargetFound(entry);
        });

        this.targets.push(entry);
      }
    });
  }

  private setupPanInput(): void {
    // Enable second pointer for mobile pinch-to-zoom
    if (this.input.manager.pointersTotal < 2) {
      this.input.addPointer(1);
    }
    this.lastPinchDist = 0;

    const isFloatingButton = (currentlyOver: Phaser.GameObjects.GameObject[]): boolean =>
      this.isFullscreen &&
      currentlyOver.some(
        (obj) =>
          obj === this.exitFullscreenBtn ||
          this.exitFullscreenBtn.list.includes(obj) ||
          obj === this.fsZoomBtn ||
          this.fsZoomBtn.list.includes(obj),
      );

    this.input.on('pointerdown', (pointer: Phaser.Input.Pointer, currentlyOver: Phaser.GameObjects.GameObject[]) => {
      if (!this.isFullscreen && (pointer.worldY < TOP_BAR_H || pointer.worldY > GAME_HEIGHT - BOTTOM_BAR_H)) return;
      if (isFloatingButton(currentlyOver)) return;

      const p1 = this.input.pointer1;
      const p2 = this.input.pointer2;
      if (p1.isDown && p2.isDown) {
        this.isDragging = false;
        this.dragMoved = true;
        this.lastPinchDist = Math.hypot(p2.worldX - p1.worldX, p2.worldY - p1.worldY);
        return;
      }

      this.isDragging = true;
      this.dragMoved = false;
      this.lastX = pointer.worldX;
      this.lastY = pointer.worldY;
      this.panVx = 0;
    });

    this.input.on('pointermove', (pointer: Phaser.Input.Pointer) => {
      const p1 = this.input.pointer1;
      const p2 = this.input.pointer2;
      if (p1.isDown && p2.isDown) {
        const dist = Math.hypot(p2.worldX - p1.worldX, p2.worldY - p1.worldY);
        if (this.lastPinchDist > 10 && dist > 10) {
          const midX = (p1.worldX + p2.worldX) / 2;
          const midY = (p1.worldY + p2.worldY) / 2;
          this.setZoom(this.zoomLevel * (dist / this.lastPinchDist), midX, midY);
        }
        this.lastPinchDist = dist;
        this.dragMoved = true;
        return;
      }

      if (!this.isDragging || !pointer.isDown) return;
      const dx = pointer.worldX - this.lastX;
      const dy = pointer.worldY - this.lastY;
      if (Math.hypot(dx, dy) > 5) this.dragMoved = true;
      this.lastX = pointer.worldX;
      this.lastY = pointer.worldY;
      this.setWorldPos(this.worldContainer.x + dx, this.worldContainer.y + dy);
      this.panVx = dx * 16;
    });

    this.input.on('pointerup', () => {
      this.lastPinchDist = 0;
      this.isDragging = false;
    });

    // Desktop mouse-wheel zoom centered on cursor (strictly capped at 1.0x..3.0x)
    this.input.on('wheel', (pointer: Phaser.Input.Pointer, _objs: unknown, _dx: number, dy: number) => {
      (pointer.event as WheelEvent | undefined)?.preventDefault?.();
      if (!this.isFullscreen && (pointer.worldY < TOP_BAR_H || pointer.worldY > GAME_HEIGHT - BOTTOM_BAR_H)) return;
      if (dy < 0 && this.zoomLevel >= 3.0) return;
      if (dy > 0 && this.zoomLevel <= 1.0) return;
      const factor = dy < 0 ? 1.16 : 1 / 1.16;
      this.setZoom(this.zoomLevel * factor, pointer.worldX, pointer.worldY);
    });
  }

  private toggleFullscreen(): void {
    const oldScale = this.getEffectiveScale();
    const oldVp = this.getViewport();
    const centerWorldX = (GAME_WIDTH / 2 - this.worldContainer.x) / oldScale;
    const centerWorldY = (oldVp.top + oldVp.height / 2 - this.worldContainer.y) / oldScale;

    this.isFullscreen = !this.isFullscreen;
    this.hudContainer.setVisible(!this.isFullscreen);
    this.exitFullscreenBtn.setVisible(this.isFullscreen);
    this.fsZoomBtn.setVisible(this.isFullscreen);
    if (this.isFullscreen) {
      this.worldContainer.clearMask(false);
    } else if (this.viewMask) {
      this.worldContainer.setMask(this.viewMask);
    }

    const newScale = this.getEffectiveScale();
    const newVp = this.getViewport();
    this.worldContainer.setScale(newScale);
    this.setWorldPos(
      GAME_WIDTH / 2 - centerWorldX * newScale,
      newVp.top + newVp.height / 2 - centerWorldY * newScale,
    );
  }

  private toggleZoom(): void {
    const steps = [1.0, 2.0, 3.0];
    const next = steps.find((s) => s > this.zoomLevel + 0.15) ?? 1.0;
    const vp = this.getViewport();
    this.setZoom(next, GAME_WIDTH / 2, vp.top + vp.height / 2);
  }

  private setZoom(nextZoom: number, focusX: number, focusY: number): void {
    const clamped = Phaser.Math.Clamp(nextZoom, 1.0, 3.0);
    const oldScale = this.getEffectiveScale();
    const worldX = (focusX - this.worldContainer.x) / oldScale;
    const worldY = (focusY - this.worldContainer.y) / oldScale;

    this.zoomLevel = clamped;
    const newScale = this.getEffectiveScale();
    this.worldContainer.setScale(newScale);

    const label = `${this.zoomLevel.toFixed(1)}×`;
    this.zoomBtnLabel?.setText(label);
    this.fsZoomBtnLabel?.setText(label);

    this.setWorldPos(focusX - worldX * newScale, focusY - worldY * newScale);
  }

  private setWorldPos(x: number, y: number): void {
    const { top, height } = this.getViewport();
    const scale = this.getEffectiveScale();
    const minX = Math.min(0, -(WORLD_WIDTH * scale - GAME_WIDTH));
    const minY = Math.min(top, top - (WORLD_HEIGHT * scale - height));
    this.worldContainer.x = Phaser.Math.Clamp(x, minX, 0);
    this.worldContainer.y = Phaser.Math.Clamp(y, minY, top);
  }

  private showHint(): void {
    const remaining = this.targets.filter((t) => !t.found);
    if (remaining.length === 0) return;
    const pick = Phaser.Utils.Array.GetRandom(remaining);

    // Center view smoothly on the hinted target
    const { top, height } = this.getViewport();
    const scale = this.getEffectiveScale();
    const targetX = GAME_WIDTH / 2 - pick.sprite.x * scale;
    const targetY = top + height / 2 - pick.sprite.y * scale;
    const minX = Math.min(0, -(WORLD_WIDTH * scale - GAME_WIDTH));
    const minY = Math.min(top, top - (WORLD_HEIGHT * scale - height));

    this.tweens.add({
      targets: this.worldContainer,
      x: Phaser.Math.Clamp(targetX, minX, 0),
      y: Phaser.Math.Clamp(targetY, minY, top),
      duration: 420,
      ease: 'Sine.easeInOut',
    });

    const ring = this.add.circle(pick.sprite.x, pick.sprite.y, 12, 0xffe066, 0).setDepth(80);
    ring.setStrokeStyle(4, 0xffe066, 1);
    this.worldContainer.add(ring);
    this.tweens.add({
      targets: ring,
      scale: 3.2,
      alpha: 0,
      duration: 900,
      repeat: 1,
      onComplete: () => ring.destroy(),
    });
    this.statusText.setText(`Pista: busca cerca de ${pick.label}`);
  }

  private onTargetFound(entry: HiddenTarget): void {
    if (entry.found) return;
    entry.found = true;
    this.foundCount++;
    entry.group.foundCount++;
    sound.unlock();

    const total = this.targets.length;
    if (entry.isCat && entry.catId) {
      sound.playMeowPop(2);
      const save = loadSave();
      save.collectedCats[entry.catId] = (save.collectedCats[entry.catId] ?? 0) + 1;
      writeSave(save);
      this.statusText.setText(
        `¡Gato ${entry.label} (${entry.group.foundCount}/${entry.group.totalCount})! Total: ${this.foundCount}/${total}`,
      );
    } else {
      sound.playRotate();
      this.statusText.setText(
        `¡${entry.label} (${entry.group.foundCount}/${entry.group.totalCount})! Total: ${this.foundCount}/${total}`,
      );
    }

    this.progressText.setText(`Encontrados: ${this.foundCount} / ${total}`);

    const ring = this.add.circle(entry.sprite.x, entry.sprite.y, 18, 0x56ff9f, 0.3).setDepth(75);
    ring.setStrokeStyle(3, 0x56ff9f, 1);
    this.worldContainer.add(ring);
    this.tweens.add({
      targets: [entry.sprite, ring],
      scale: 1.45,
      alpha: 0,
      duration: 420,
      onComplete: () => {
        entry.sprite.setVisible(false);
        ring.destroy();
      },
    });

    if (entry.group.foundCount >= entry.group.totalCount) {
      entry.group.trayIcon.setAlpha(0.42);
      entry.group.trayBadge.setText('✓').setColor('#56ff9f').setFontSize('14px');
    } else {
      entry.group.trayBadge.setText(`${entry.group.foundCount}/${entry.group.totalCount}`);
    }

    if (this.foundCount >= total) {
      this.time.delayedCall(550, () => this.onLevelComplete());
    }
  }

  private onLevelComplete(): void {
    sound.playVictory();
    const reward = 15 + this.level * 2;
    const save = loadSave();
    save.pawsCurrency += reward;
    writeSave(save);

    const levelCatId = LEVEL_CAT_IDS[this.level - 1] ?? 'chef';
    const levelCatName = CAT_MAP[levelCatId]?.name ?? 'Chef';

    this.add
      .rectangle(GAME_WIDTH / 2, GAME_HEIGHT / 2, GAME_WIDTH, GAME_HEIGHT, 0x26143d, 0.58)
      .setDepth(1100)
      .setInteractive();

    drawHudPanel(this, GAME_WIDTH / 2, GAME_HEIGHT / 2, 340, 270, 0x56d896).setDepth(1101);

    this.add
      .text(GAME_WIDTH / 2, GAME_HEIGHT / 2 - 84, `¡NIVEL ${this.level} COMPLETADO!`, {
        fontFamily: FONT_FAMILY,
        fontSize: '23px',
        fontStyle: 'bold',
        color: '#ffffff',
        stroke: '#26143d',
        strokeThickness: 5,
      })
      .setOrigin(0.5)
      .setDepth(1102);

    this.add
      .text(
        GAME_WIDTH / 2,
        GAME_HEIGHT / 2 - 22,
        `3× Gato ${levelCatName} + 21 objetos\nRecompensa: +${reward} 🐾`,
        {
          fontFamily: FONT_FAMILY,
          fontSize: '18px',
          fontStyle: 'bold',
          color: '#ffe8a8',
          align: 'center',
          lineSpacing: 8,
        },
      )
      .setOrigin(0.5)
      .setDepth(1102);

    createGlossyButton(this, {
      x: GAME_WIDTH / 2,
      y: GAME_HEIGHT / 2 + 46,
      width: 220,
      height: 48,
      label: this.level < 52 ? `NIVEL ${this.level + 1}` : 'REPETIR NIVEL 1',
      fillColor: 0x56d896,
      topHighlight: 0xaaf5cd,
      fontSize: 18,
      onClick: () => {
        sound.playClick();
        this.scene.restart({ level: this.level < 52 ? this.level + 1 : 1 });
      },
    }).setDepth(1102);

    createGlossyButton(this, {
      x: GAME_WIDTH / 2,
      y: GAME_HEIGHT / 2 + 104,
      width: 190,
      height: 42,
      label: 'MINIGAMES',
      fillColor: 0xb16ef5,
      topHighlight: 0xe2c7ff,
      fontSize: 16,
      onClick: () => {
        sound.playClick();
        this.scene.start('MinigamesScene');
      },
    }).setDepth(1102);
  }

  update(_time: number, delta: number): void {
    const dt = delta / 1000;
    if (!this.isDragging && Math.abs(this.panVx) > 4 && this.worldContainer) {
      this.setWorldPos(this.worldContainer.x + this.panVx * dt, this.worldContainer.y);
      this.panVx *= Math.pow(0.08, dt);
    }
  }
}
