import Phaser from 'phaser';
import { CAT_IDS, CatColor, GAME_HEIGHT, GAME_WIDTH, getUnlockedCatsForLevel } from '../constants';
import { createGlossyButton, drawGridBackground, drawHudPanel } from '../kawaiiArtwork';
import { sound } from '../audio';
import { loadSave } from '../storage';

export function getPlayerPoolCats(): CatColor[] {
  const save = loadSave();
  if (save.options.devMode) return [...CAT_IDS];
  const collected = Object.keys(save.collectedCats).filter(
    (k): k is CatColor => (save.collectedCats[k] ?? 0) > 0 && CAT_IDS.includes(k as CatColor)
  );
  const unlocked = getUnlockedCatsForLevel(save.unlockedLevel);
  const merged = Array.from(new Set<CatColor>([...unlocked, ...collected]));
  return merged.length >= 8 ? merged : CAT_IDS.slice(0, 8);
}

export class MinigamesScene extends Phaser.Scene {
  constructor() {
    super('MinigamesScene');
  }

  create(): void {
    drawGridBackground(this, true);
    const save = loadSave();

    this.add
      .text(GAME_WIDTH / 2, 66, 'MINIGAMES', {
        fontFamily: 'Fredoka, sans-serif',
        fontSize: '38px',
        fontStyle: 'bold',
        color: '#ffffff',
        stroke: '#162447',
        strokeThickness: 9,
      })
      .setOrigin(0.5);

    this.add
      .text(GAME_WIDTH / 2, 108, `Gatos disponibles: ${getPlayerPoolCats().length}/${CAT_IDS.length}  •  🐾 ${save.pawsCurrency}`, {
        fontFamily: 'Fredoka, sans-serif',
        fontSize: '16px',
        fontStyle: 'bold',
        color: '#ffe066',
        stroke: '#111d3a',
        strokeThickness: 4,
      })
      .setOrigin(0.5);

    const games = [
      {
        scene: 'CatTowerScene',
        title: 'CAT TOWER',
        desc: 'Apila gatos al ritmo de la grúa',
        cat: 'cat_orange_sticker',
        color: 0xff9b35,
        hi: 0xffd29e,
      },
      {
        scene: 'MiauHeroScene',
        title: 'MIAU HERO',
        desc: 'Toca huellas al ritmo musical',
        cat: 'cat_purple_sticker',
        color: 0xb16ef5,
        hi: 0xe2c7ff,
      },
      {
        scene: 'FindCatScene',
        title: '¿DÓNDE ESTÁ?',
        desc: 'Encuentra al gato objetivo rápido',
        cat: 'cat_blue_sticker',
        color: 0x4fc3ff,
        hi: 0xb8ebff,
      },
      {
        scene: 'CatCafeScene',
        title: 'CAT CAFÉ',
        desc: 'Acaricia y alimenta a tus gatos',
        cat: 'cat_pink_sticker',
        color: 0xff6b9e,
        hi: 0xffc4d9,
      },
      {
        scene: 'CatRoomScene',
        title: 'HABITACIÓN',
        desc: 'Explora la sala y salta por el árbol',
        cat: 'cat_calico_sticker',
        color: 0x56d896,
        hi: 0xaaf5cd,
      },
      {
        scene: 'WallyCatScene',
        title: 'BUSCAR (52 Nv.)',
        desc: 'Halla 3 gatos y 7 objetos entre la gente',
        cat: 'cat_detective_sticker',
        color: 0xffcf33,
        hi: 0xfff5a8,
      },
    ];

    games.forEach((g, idx) => {
      const cy = 158 + idx * 92;
      drawHudPanel(this, GAME_WIDTH / 2, cy, 396, 78, g.color);

      this.add.image(GAME_WIDTH / 2 - 146, cy, g.cat).setScale(0.125);

      this.add
        .text(GAME_WIDTH / 2 - 92, cy - 14, g.title, {
          fontFamily: 'Fredoka, sans-serif',
          fontSize: '20px',
          fontStyle: 'bold',
          color: '#ffffff',
          stroke: '#14244b',
          strokeThickness: 5,
        })
        .setOrigin(0, 0.5);

      this.add
        .text(GAME_WIDTH / 2 - 92, cy + 14, g.desc, {
          fontFamily: 'Fredoka, sans-serif',
          fontSize: '12px',
          color: '#cfe8ff',
        })
        .setOrigin(0, 0.5);

      createGlossyButton(this, {
        x: GAME_WIDTH / 2 + 134,
        y: cy,
        width: 88,
        height: 40,
        label: 'JUGAR',
        fillColor: g.color,
        topHighlight: g.hi,
        fontSize: 15,
        onClick: () => {
          sound.playClick();
          this.scene.start(g.scene);
        },
      });
    });

    createGlossyButton(this, {
      x: GAME_WIDTH / 2,
      y: GAME_HEIGHT - 66,
      width: 190,
      height: 54,
      label: 'BACK',
      fillColor: 0xff6f96,
      topHighlight: 0xffc7d7,
      fontSize: 25,
      onClick: () => {
        sound.playClick();
        this.scene.start('MenuScene');
      },
    });
  }
}
