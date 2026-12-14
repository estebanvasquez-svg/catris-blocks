import Phaser from 'phaser';
import { CAT_IDS } from '../constants';

export class BootScene extends Phaser.Scene {
  constructor() {
    super('BootScene');
  }

  preload(): void {
    for (const color of CAT_IDS) {
      this.load.image(`cat_${color}`, `assets/cats/cat_${color}.png`);
      this.load.image(`cat_${color}_sticker`, `assets/cats/cat_${color}_sticker.png`);
      this.load.spritesheet(`cat_${color}_sheet`, `assets/cats_anim/cat_${color}_sheet.png`, {
        frameWidth: 192,
        frameHeight: 192,
      });
    }
    this.load.image('cat_room_bg', 'assets/cat_room_bg.jpg');
    this.load.image('wally_01', 'assets/wally/wally_01.jpg');
  }

  create(): void {
    this.generateDecoTextures();
    this.generateGemTextures();
    this.generateHiddenObjectTextures();
    this.scene.start('LoadingScene');
  }

  private generateDecoTextures(): void {
    // Generate all procedural deco textures at 4x HD (128x128) so large badges/stars never blur
    const S = 4;

    // 1. Golden Star (128x128)
    const star = this.make.graphics({ x: 0, y: 0 });
    star.fillStyle(0xffd84d, 1);
    star.lineStyle(2 * S, 0x261a36, 1);
    this.drawStarPath(star, 16 * S, 16 * S, 5, 13 * S, 6 * S);
    star.generateTexture('deco_star', 32 * S, 32 * S);
    star.destroy();

    // 2. Pink Heart (120x120)
    const heart = this.make.graphics({ x: 0, y: 0 });
    heart.fillStyle(0xff5c8d, 1);
    heart.lineStyle(2 * S, 0x261a36, 1);
    heart.fillCircle(10 * S, 11 * S, 7 * S);
    heart.fillCircle(20 * S, 11 * S, 7 * S);
    heart.fillTriangle(3.5 * S, 13 * S, 26.5 * S, 13 * S, 15 * S, 26 * S);
    heart.generateTexture('deco_heart', 30 * S, 30 * S);
    heart.destroy();

    // 3. Cute Paw Print (128x128)
    const paw = this.make.graphics({ x: 0, y: 0 });
    paw.fillStyle(0xff9eb8, 1);
    paw.fillEllipse(16 * S, 20 * S, 14 * S, 10 * S);
    paw.fillCircle(8 * S, 12 * S, 3.5 * S);
    paw.fillCircle(13.5 * S, 8 * S, 3.5 * S);
    paw.fillCircle(19.5 * S, 8 * S, 3.5 * S);
    paw.fillCircle(24 * S, 12 * S, 3.5 * S);
    paw.generateTexture('deco_paw', 32 * S, 32 * S);
    paw.destroy();

    // 4. 4-Point Sparkle (128x128)
    const sp = this.make.graphics({ x: 0, y: 0 });
    sp.fillStyle(0x7be7ff, 1);
    sp.fillTriangle(16 * S, 2 * S, 19 * S, 13 * S, 13 * S, 13 * S);
    sp.fillTriangle(16 * S, 30 * S, 19 * S, 19 * S, 13 * S, 19 * S);
    sp.fillTriangle(2 * S, 16 * S, 13 * S, 19 * S, 13 * S, 13 * S);
    sp.fillTriangle(30 * S, 16 * S, 19 * S, 19 * S, 19 * S, 13 * S);
    sp.fillCircle(16 * S, 16 * S, 3.5 * S);
    sp.generateTexture('deco_sparkle', 32 * S, 32 * S);
    sp.destroy();

    // 5. White Confetti Square (40x40)
    const conf = this.make.graphics({ x: 0, y: 0 });
    conf.fillStyle(0xffffff, 1);
    conf.fillRoundedRect(0, 0, 10 * S, 10 * S, 2 * S);
    conf.generateTexture('particle_confetti', 10 * S, 10 * S);
    conf.destroy();
  }

  private generateGemTextures(): void {
    const SIZE = 192;
    const C = SIZE / 2;
    const outline = 0x261738;

    const makeGem = (
      key: string,
      outerPts: Array<{ x: number; y: number }>,
      innerPts: Array<{ x: number; y: number }>,
      mainCol: number,
      darkCol: number,
      hiCol: number
    ) => {
      const g = this.make.graphics({ x: 0, y: 0 });
      g.fillStyle(darkCol, 1);
      g.lineStyle(9, outline, 1);
      g.fillPoints(outerPts, true);
      g.strokePoints(outerPts, true);

      g.fillStyle(mainCol, 1);
      g.fillPoints(innerPts, true);

      // Top-left facet highlight
      g.fillStyle(hiCol, 0.72);
      g.fillEllipse(C - 22, C - 28, 36, 18);
      g.fillStyle(0xffffff, 0.9);
      g.fillCircle(C - 30, C - 32, 8);
      g.fillCircle(C - 16, C - 40, 4);

      g.generateTexture(key, SIZE, SIZE);
      g.destroy();
    };

    const poly = (sides: number, r: number, rotDeg = -90) => {
      const pts: Array<{ x: number; y: number }> = [];
      for (let i = 0; i < sides; i++) {
        const a = Phaser.Math.DegToRad(rotDeg + (360 / sides) * i);
        pts.push({ x: C + Math.cos(a) * r, y: C + Math.sin(a) * r });
      }
      return pts;
    };

    // 1. Ruby (Octagon)
    makeGem('gem_ruby', poly(8, 74, 22.5), poly(8, 52, 22.5), 0xff477e, 0xc21e56, 0xffacc7);
    // 2. Sapphire (Diamond Kite)
    makeGem(
      'gem_sapphire',
      [{ x: C, y: 18 }, { x: 168, y: C }, { x: C, y: 174 }, { x: 24, y: C }],
      [{ x: C, y: 40 }, { x: 144, y: C }, { x: C, y: 152 }, { x: 48, y: C }],
      0x3db8ff,
      0x186cc9,
      0xb5e7ff
    );
    // 3. Emerald (Emerald-cut Hexagon)
    makeGem('gem_emerald', poly(6, 74, 0), poly(6, 52, 0), 0x33e69e, 0x12915d, 0xb2ffe0);
    // 4. Amethyst (Rotated Pentagon/Crystal)
    makeGem('gem_amethyst', poly(5, 74, -90), poly(5, 50, -90), 0xb770ff, 0x712fc4, 0xe6cbff);
    // 5. Citrine (Round Cushion Star)
    makeGem('gem_citrine', poly(10, 72, -90), poly(10, 50, -90), 0xffcf33, 0xd67d15, 0xfff5ad);
    // 6. Diamond (Brilliant Cut)
    makeGem(
      'gem_diamond',
      [{ x: C - 44, y: 26 }, { x: C + 44, y: 26 }, { x: 172, y: 74 }, { x: C, y: 168 }, { x: 20, y: 74 }],
      [{ x: C - 28, y: 44 }, { x: C + 28, y: 44 }, { x: 144, y: 78 }, { x: C, y: 144 }, { x: 48, y: 78 }],
      0xd9f4ff,
      0x7ec4eb,
      0xffffff
    );

    // 7. Prism Rainbow Star Gem (Match-5+)
    const pr = this.make.graphics({ x: 0, y: 0 });
    const petalCols = [0xff5c8d, 0xffcf33, 0x56d896, 0x4fc3ff, 0xb16ef5, 0xff9b35];
    for (let i = 0; i < 6; i++) {
      const a = Phaser.Math.DegToRad(-90 + i * 60);
      pr.fillStyle(petalCols[i], 1);
      pr.lineStyle(6, outline, 1);
      pr.fillCircle(C + Math.cos(a) * 34, C + Math.sin(a) * 34, 30);
      pr.strokeCircle(C + Math.cos(a) * 34, C + Math.sin(a) * 34, 30);
    }
    pr.fillStyle(0xffffff, 1);
    pr.lineStyle(7, outline, 1);
    pr.fillCircle(C, C, 30);
    pr.strokeCircle(C, C, 30);
    pr.fillStyle(0xfff49c, 1);
    pr.fillCircle(C, C, 16);
    pr.generateTexture('gem_prism', SIZE, SIZE);
    pr.destroy();
  }

  private generateHiddenObjectTextures(): void {
    const S = 128;
    const C = S / 2;
    const out = 0x261738;

    const finish = (key: string, g: Phaser.GameObjects.Graphics) => {
      g.generateTexture(key, S, S);
      g.destroy();
    };

    // 1. Yarn Ball
    let g = this.make.graphics({ x: 0, y: 0 });
    g.fillStyle(0xff6b9e, 1);
    g.lineStyle(7, out, 1);
    g.fillCircle(C, C, 40);
    g.strokeCircle(C, C, 40);
    g.lineStyle(5, 0xffc4d9, 0.9);
    g.beginPath();
    g.arc(C - 8, C - 6, 26, -0.5, 1.5);
    g.strokePath();
    g.beginPath();
    g.arc(C + 10, C + 8, 22, 2.2, 4.2);
    g.strokePath();
    g.lineStyle(6, 0xff6b9e, 1);
    g.lineBetween(C + 28, C + 28, S - 10, S - 16);
    finish('obj_yarn', g);

    // 2. Golden Fish
    g = this.make.graphics({ x: 0, y: 0 });
    g.fillStyle(0xff9b35, 1);
    g.lineStyle(6, out, 1);
    g.fillTriangle(18, C - 22, 18, C + 22, 48, C);
    g.strokeTriangle(18, C - 22, 18, C + 22, 48, C);
    g.fillEllipse(C + 10, C, 68, 42);
    g.strokeEllipse(C + 10, C, 68, 42);
    g.fillStyle(0x261738, 1);
    g.fillCircle(C + 26, C - 6, 5);
    finish('obj_fish', g);

    // 3. Golden Bell
    g = this.make.graphics({ x: 0, y: 0 });
    g.fillStyle(0xffcf33, 1);
    g.lineStyle(6, out, 1);
    g.fillCircle(C, C - 4, 34);
    g.strokeCircle(C, C - 4, 34);
    g.fillRoundedRect(24, C + 10, 80, 22, 10);
    g.strokeRoundedRect(24, C + 10, 80, 22, 10);
    g.fillStyle(0xd67d15, 1);
    g.fillCircle(C, C + 36, 10);
    g.strokeCircle(C, C + 36, 10);
    finish('obj_bell', g);

    // 4. Royal Crown
    g = this.make.graphics({ x: 0, y: 0 });
    g.fillStyle(0xffd84d, 1);
    g.lineStyle(6, out, 1);
    g.fillPoints(
      [{ x: 22, y: 92 }, { x: 20, y: 42 }, { x: 44, y: 62 }, { x: C, y: 28 }, { x: 84, y: 62 }, { x: 108, y: 42 }, { x: 106, y: 92 }],
      true
    );
    g.strokePoints(
      [{ x: 22, y: 92 }, { x: 20, y: 42 }, { x: 44, y: 62 }, { x: C, y: 28 }, { x: 84, y: 62 }, { x: 108, y: 42 }, { x: 106, y: 92 }],
      true
    );
    g.fillStyle(0xff477e, 1);
    g.fillCircle(C, 72, 8);
    finish('obj_crown', g);

    // 5. Golden Key
    g = this.make.graphics({ x: 0, y: 0 });
    g.fillStyle(0xffcf33, 1);
    g.lineStyle(6, out, 1);
    g.fillCircle(40, C, 22);
    g.strokeCircle(40, C, 22);
    g.fillStyle(0xffffff, 0.8);
    g.fillCircle(40, C, 8);
    g.fillStyle(0xffcf33, 1);
    g.fillRoundedRect(58, C - 7, 50, 14, 5);
    g.strokeRoundedRect(58, C - 7, 50, 14, 5);
    g.fillRect(88, C + 7, 12, 16);
    g.strokeRect(88, C + 7, 12, 16);
    finish('obj_key', g);

    // 6. Red Mushroom
    g = this.make.graphics({ x: 0, y: 0 });
    g.fillStyle(0xfff0d6, 1);
    g.lineStyle(6, out, 1);
    g.fillRoundedRect(46, 60, 36, 46, 12);
    g.strokeRoundedRect(46, 60, 36, 46, 12);
    g.fillStyle(0xff4d6d, 1);
    g.fillEllipse(C, 54, 86, 54);
    g.strokeEllipse(C, 54, 86, 54);
    g.fillStyle(0xffffff, 1);
    g.fillCircle(44, 46, 9);
    g.fillCircle(78, 42, 8);
    g.fillCircle(64, 60, 7);
    finish('obj_mushroom', g);

    // 7. Magic Wand
    g = this.make.graphics({ x: 0, y: 0 });
    g.lineStyle(12, 0x8f56d9, 1);
    g.lineBetween(26, 102, 76, 52);
    g.fillStyle(0xffe066, 1);
    g.lineStyle(6, out, 1);
    this.drawStarPath(g, 82, 46, 5, 28, 13);
    finish('obj_wand', g);

    // 8. Cupcake
    g = this.make.graphics({ x: 0, y: 0 });
    g.fillStyle(0x4fc3ff, 1);
    g.lineStyle(6, out, 1);
    g.fillRoundedRect(34, 66, 60, 40, 10);
    g.strokeRoundedRect(34, 66, 60, 40, 10);
    g.fillStyle(0xff8bb7, 1);
    g.fillEllipse(C, 54, 74, 40);
    g.strokeEllipse(C, 54, 74, 40);
    g.fillStyle(0xff3366, 1);
    g.fillCircle(C, 28, 10);
    g.strokeCircle(C, 28, 10);
    finish('obj_cupcake', g);

    // 9. Teapot
    g = this.make.graphics({ x: 0, y: 0 });
    g.fillStyle(0x7be7ff, 1);
    g.lineStyle(6, out, 1);
    g.fillCircle(C, C + 8, 34);
    g.strokeCircle(C, C + 8, 34);
    g.fillRoundedRect(46, 26, 36, 14, 7);
    g.strokeRoundedRect(46, 26, 36, 14, 7);
    g.lineBetween(24, C, 34, C + 12);
    g.strokeCircle(100, C + 6, 12);
    finish('obj_teapot', g);

    // 10. Butterfly
    g = this.make.graphics({ x: 0, y: 0 });
    g.fillStyle(0xb16ef5, 1);
    g.lineStyle(6, out, 1);
    g.fillCircle(42, 48, 24);
    g.strokeCircle(42, 48, 24);
    g.fillCircle(86, 48, 24);
    g.strokeCircle(86, 48, 24);
    g.fillCircle(46, 82, 18);
    g.strokeCircle(46, 82, 18);
    g.fillCircle(82, 82, 18);
    g.strokeCircle(82, 82, 18);
    g.fillStyle(0x261738, 1);
    g.fillRoundedRect(59, 34, 10, 62, 5);
    finish('obj_butterfly', g);

    // 11. Four-leaf Clover
    g = this.make.graphics({ x: 0, y: 0 });
    g.fillStyle(0x56d896, 1);
    g.lineStyle(6, out, 1);
    for (const [cx, cy] of [[46, 46], [82, 46], [46, 78], [82, 78]]) {
      g.fillCircle(cx, cy, 20);
      g.strokeCircle(cx, cy, 20);
    }
    g.lineStyle(7, 0x269e62, 1);
    g.lineBetween(C, 82, C + 6, 114);
    finish('obj_clover', g);

    // 12. Mini Camera
    g = this.make.graphics({ x: 0, y: 0 });
    g.fillStyle(0xff8bb7, 1);
    g.lineStyle(6, out, 1);
    g.fillRoundedRect(20, 38, 88, 60, 14);
    g.strokeRoundedRect(20, 38, 88, 60, 14);
    g.fillStyle(0x4fc3ff, 1);
    g.fillCircle(C, 68, 20);
    g.strokeCircle(C, 68, 20);
    g.fillStyle(0xffffff, 0.85);
    g.fillCircle(C - 6, 62, 6);
    finish('obj_camera', g);

    // 13. Rubber Duck
    g = this.make.graphics({ x: 0, y: 0 });
    g.fillStyle(0xffe066, 1);
    g.lineStyle(6, out, 1);
    g.fillEllipse(C - 4, 78, 64, 44);
    g.strokeEllipse(C - 4, 78, 64, 44);
    g.fillCircle(C + 10, 44, 24);
    g.strokeCircle(C + 10, 44, 24);
    g.fillStyle(0xff8b35, 1);
    g.fillTriangle(86, 40, 108, 46, 86, 54);
    g.strokeTriangle(86, 40, 108, 46, 86, 54);
    g.fillStyle(out, 1);
    g.fillCircle(C + 16, 40, 4);
    finish('obj_duck', g);
  }

  private drawStarPath(
    g: Phaser.GameObjects.Graphics,
    cx: number,
    cy: number,
    spikes: number,
    outerR: number,
    innerR: number
  ): void {
    let rot = (Math.PI / 2) * 3;
    const step = Math.PI / spikes;
    const pts: Phaser.Types.Math.Vector2Like[] = [];
    for (let i = 0; i < spikes; i++) {
      pts.push({ x: cx + Math.cos(rot) * outerR, y: cy + Math.sin(rot) * outerR });
      rot += step;
      pts.push({ x: cx + Math.cos(rot) * innerR, y: cy + Math.sin(rot) * innerR });
      rot += step;
    }
    g.fillPoints(pts, true);
    g.strokePoints(pts, true);
  }
}
