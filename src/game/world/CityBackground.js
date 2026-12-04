import Phaser from 'phaser';
import { WORLD } from '../config.js';
import { shade } from './props.js';

/**
 * 第七大道街景背景：天空 / 远景 / 店铺 / 人行道 / 马路。
 * 背景完全静态，烘焙成 1.5 倍分辨率贴图，避免每帧重绘上千个矢量图形。
 */

const BAKE_KEY = 'city-bg-v1';
const BAKE_SCALE = 1.5;

const SKY_TOP = 0;
const BUILD_TOP = 300;
const SHOP_BOTTOM = 760;
const SIDEWALK_TOP = 760;
const SIDEWALK_BOTTOM = 868;
const ROAD_TOP = 884;

function skyColor(t) {
  // t: 0..1 从上到下
  const stops = [
    [0, 0x4f9fd4], [0.35, 0x8ccbe6], [0.68, 0xd8eef4], [1, 0xffe2b8],
  ];
  let a = stops[0];
  let b = stops[stops.length - 1];
  for (let i = 0; i < stops.length - 1; i++) {
    if (t >= stops[i][0] && t <= stops[i + 1][0]) {
      a = stops[i];
      b = stops[i + 1];
      break;
    }
  }
  const k = (t - a[0]) / Math.max(0.0001, b[0] - a[0]);
  const ch = (c) => (c >> 16) & 0xff;
  const cg = (c) => (c >> 8) & 0xff;
  const cb = (c) => c & 0xff;
  const r = Math.round(ch(a[1]) + (ch(b[1]) - ch(a[1])) * k);
  const g = Math.round(cg(a[1]) + (cg(b[1]) - cg(a[1])) * k);
  const bl = Math.round(cb(a[1]) + (cb(b[1]) - cb(a[1])) * k);
  return (r << 16) | (g << 8) | bl;
}

function drawSky(g) {
  const h = 480;
  for (let y = 0; y < h; y += 6) {
    g.fillStyle(skyColor(y / h), 1);
    g.fillRect(0, y, WORLD.width, 6);
  }
  // 太阳光晕
  for (let i = 8; i >= 1; i--) {
    g.fillStyle(0xfff3c8, 0.02 * i);
    g.fillCircle(1320, 126, 30 + i * 12);
  }
  g.fillStyle(0xfff8dc, 0.9);
  g.fillCircle(1320, 126, 34);

  // 云
  const cloud = (x, y, s, a) => {
    g.fillStyle(0xffffff, a);
    for (let i = 0; i < 5; i++) {
      g.fillCircle(x + (i - 2) * 30 * s, y + Math.sin(i * 2.1) * 8 * s, (24 + (i % 2) * 12) * s);
    }
    g.fillStyle(0xffffff, a * 0.65);
    g.fillCircle(x - 30 * s, y + 12 * s, 20 * s);
    g.fillCircle(x + 40 * s, y + 10 * s, 18 * s);
  };
  cloud(240, 110, 1.2, 0.92);
  cloud(700, 66, 0.85, 0.8);
  cloud(1060, 170, 1.35, 0.72);

  // 远景楼群
  const towers = [
    [20, 120, 90], [130, 90, 70], [230, 150, 80], [340, 110, 74],
    [440, 170, 92], [560, 120, 76], [660, 190, 84], [790, 130, 90],
    [900, 170, 78], [1020, 110, 86], [1140, 200, 90], [1260, 150, 80],
    [1380, 120, 86], [1480, 170, 80],
  ];
  for (const [x, h, w] of towers) {
    g.fillStyle(0xa9c6dd, 1);
    g.fillRect(x, 470 - h, w, h + 4);
    g.fillStyle(0x93b4cf, 1);
    g.fillRect(x + w - 12, 470 - h, 12, h + 4);
  }
  g.fillStyle(0xd7ecf7, 0.45);
  for (const [x, h, w] of towers) {
    for (let yy = 470 - h + 12; yy < 460; yy += 20) {
      for (let xx = x + 8; xx < x + w - 14; xx += 18) {
        g.fillRect(xx, yy, 7, 9);
      }
    }
  }
  // 地平雾
  for (let i = 0; i < 8; i++) {
    g.fillStyle(0xffe9cd, 0.05);
    g.fillRect(0, 400 + i * 10, WORLD.width, 10);
  }
}

function drawShop(g, s) {
  const { x, w, top, wall, trim, sign, signColor, awning, doorX, windows } = s;

  g.fillStyle(wall, 1);
  g.fillRect(x, top, w, SHOP_BOTTOM - top);
  g.fillStyle(shade(wall, 0.1), 1);
  g.fillRect(x, top, w, 14);
  g.fillStyle(trim, 1);
  g.fillRect(x, top + 14, w, 8);
  g.lineStyle(2, 0x8a7b6c, 0.35);
  g.strokeRect(x, top, w, SHOP_BOTTOM - top);

  // 楼层线
  g.fillStyle(trim, 0.85);
  for (let y = top + 130; y < 560; y += 105) g.fillRect(x + 8, y, w - 16, 4);

  // 窗户
  const winW = 62;
  const gap = (w - 50 - windows * winW) / Math.max(1, windows - 1);
  for (let c = 0; c < windows; c++) {
    const wx = x + 25 + c * (winW + Math.max(14, gap));
    for (let r = 0; r < 2; r++) {
      const wy = top + 52 + r * 105;
      g.fillStyle(0xf6f1e6, 1);
      g.fillRoundedRect(wx - 5, wy - 5, winW + 10, 74, 3);
      g.fillStyle(0x4d6a7c, 1);
      g.fillRect(wx, wy, winW, 64);
      g.fillStyle(0xcfe9f5, 0.35);
      g.fillTriangle(wx, wy + 64, wx + 24, wy, wx + 40, wy);
      g.fillStyle(0xffffff, 0.16);
      g.fillRect(wx + 44, wy + 5, 10, 54);
      g.lineStyle(1.6, 0x6b5c4e, 0.5);
      g.strokeRect(wx, wy, winW, 64);
      g.fillStyle(trim, 1);
      g.fillRect(wx - 9, wy + 64, winW + 18, 7);
      // 部分窗亮灯
      if ((c + r) % 3 === 0) {
        g.fillStyle(0xffd98a, 0.2);
        g.fillRect(wx, wy, winW, 64);
      }
      // 窗台花
      if (r === 1 && c % 2 === 0) {
        g.fillStyle(0x8a5a3b, 1);
        g.fillRoundedRect(wx - 3, wy + 70, winW + 6, 12, 3);
        g.fillStyle(0x5fae6b, 1);
        g.fillCircle(wx + 12, wy + 68, 8);
        g.fillCircle(wx + 30, wy + 66, 9);
        g.fillCircle(wx + 50, wy + 68, 8);
        g.fillStyle(0xf2a0b8, 1);
        g.fillCircle(wx + 20, wy + 64, 3);
        g.fillCircle(wx + 42, wy + 62, 3);
      }
    }
  }

  // 底层橱窗
  g.fillStyle(0x2f3a44, 1);
  g.fillRect(x + 18, 620, w - 36, 132);
  g.fillStyle(0x41606f, 0.9);
  g.fillRect(x + 26, 628, w - 52, 116);
  g.fillStyle(0x8fd4e8, 0.14);
  g.fillTriangle(x + 26, 744, x + 110, 628, x + 150, 628);
  g.lineStyle(2, 0x5d4f43, 0.65);
  g.strokeRect(x + 18, 620, w - 36, 132);

  // 门
  const dx = x + doorX;
  g.fillStyle(0x5a4433, 1);
  g.fillRoundedRect(dx, 648, 60, 104, 3);
  g.fillStyle(0x8e6d52, 1);
  g.fillRoundedRect(dx + 5, 653, 50, 96, 2);
  g.fillStyle(0xd9e8ef, 0.5);
  g.fillRect(dx + 12, 662, 24, 50);
  g.fillStyle(0xf2c14e, 1);
  g.fillCircle(dx + 48, 706, 3.4);

  // 遮阳棚
  const ay = 586;
  g.fillStyle(shade(awning, -0.18), 1);
  g.fillRect(x + 10, ay, w - 20, 9);
  const n = Math.ceil((w - 26) / 30);
  for (let i = 0; i < n; i++) {
    g.fillStyle(i % 2 === 0 ? awning : 0xf7f2e7, 1);
    g.fillRect(x + 14 + i * 30, ay + 9, 30, 24);
    g.fillCircle(x + 29 + i * 30, ay + 33, 15);
  }
  g.fillStyle(0x000000, 0.12);
  g.fillRect(x + 14, ay + 34, w - 28, 7);

  // 招牌底板
  g.fillStyle(signColor, 1);
  g.fillRoundedRect(x + 46, 548, w - 92, 34, 6);
  g.lineStyle(2, 0xffffff, 0.3);
  g.strokeRoundedRect(x + 46, 548, w - 92, 34, 6);

  // 门牌
  g.fillStyle(0xf7f2e7, 1);
  g.fillRoundedRect(x + w - 84, 630, 50, 18, 3);
  g.lineStyle(1, 0x8a7b6c, 0.6);
  g.strokeRoundedRect(x + w - 84, 630, 50, 18, 3);
}

function drawBuildings(g) {
  const shops = [
    { x: 0, w: 400, top: 300, wall: 0xe8b98f, trim: 0xc98a5e, sign: '第七大道', signColor: 0xb63a2f, awning: 0xd8584d, doorX: 70, windows: 3 },
    { x: 400, w: 360, top: 258, wall: 0xdccbb3, trim: 0xb59d78, sign: '旧时光咖啡', signColor: 0x2f6b52, awning: 0x4e9b76, doorX: 250, windows: 2 },
    { x: 760, w: 420, top: 330, wall: 0xc7d8cf, trim: 0x8fa89a, sign: '仁和药房', signColor: 0x2b5c83, awning: 0x5d9ec4, doorX: 60, windows: 3 },
    { x: 1180, w: 420, top: 282, wall: 0xe4c6c3, trim: 0xb98f88, sign: '街角花店', signColor: 0x9a5b74, awning: 0xd9a441, doorX: 300, windows: 3 },
  ];
  for (const s of shops) drawShop(g, s);

  // 空调外机 / 管道 / 消防梯 / 小广告
  const d = g;
  d.fillStyle(0xd8d8d2, 1);
  d.fillRoundedRect(352, 360, 40, 28, 3);
  d.fillStyle(0xa8a8a2, 1);
  d.fillCircle(364, 374, 9);
  d.lineStyle(2, 0x8f8f88, 0.9);
  d.strokeCircle(364, 374, 9);

  d.fillStyle(0x9b8a78, 1);
  d.fillRect(392, 310, 7, 450);
  d.fillStyle(0xb7a692, 1);
  d.fillRect(392, 310, 3, 450);

  // 消防梯
  d.lineStyle(3, 0x55636f, 0.9);
  for (let i = 0; i < 3; i++) d.strokeRect(1090, 330 + i * 66, 72, 36);
  d.beginPath();
  d.moveTo(1096, 366);
  d.lineTo(1156, 396);
  d.moveTo(1156, 462);
  d.lineTo(1096, 492);
  d.strokePath();

  // 墙面小广告 / 海报
  d.fillStyle(0xf0e4c8, 1);
  d.fillRoundedRect(120, 400, 58, 76, 2);
  d.fillStyle(0x6fa9c9, 1);
  d.fillRect(127, 407, 44, 30);
  d.fillStyle(0xc9553f, 1);
  d.fillRect(127, 443, 34, 5);
  d.fillStyle(0x8a7b6c, 1);
  d.fillRect(127, 454, 28, 4);

  // 电线
  d.lineStyle(1.6, 0x3c4a55, 0.65);
  d.beginPath();
  d.moveTo(0, 300);
  d.lineTo(520, 320);
  d.lineTo(980, 296);
  d.lineTo(1600, 330);
  d.strokePath();

  // 屋檐阴影
  d.fillStyle(0x000000, 0.08);
  d.fillRect(0, 756, WORLD.width, 8);
}

function drawGround(g) {
  // 人行道
  g.fillStyle(0xd9d0bf, 1);
  g.fillRect(0, SIDEWALK_TOP, WORLD.width, SIDEWALK_BOTTOM - SIDEWALK_TOP);
  g.fillStyle(0xe6dfd0, 1);
  g.fillRect(0, SIDEWALK_TOP, WORLD.width, 10);
  g.lineStyle(1.5, 0xb9af9c, 0.7);
  for (let x = 0; x < WORLD.width; x += 72) {
    g.beginPath();
    g.moveTo(x, SIDEWALK_TOP + 12);
    g.lineTo(x - 12, SIDEWALK_BOTTOM - 2);
    g.strokePath();
  }
  for (let y = SIDEWALK_TOP + 38; y < SIDEWALK_BOTTOM; y += 36) {
    g.beginPath();
    g.moveTo(0, y);
    g.lineTo(WORLD.width, y);
    g.strokePath();
  }
  // 路缘
  g.fillStyle(0xc9bfae, 1);
  g.fillRect(0, SIDEWALK_BOTTOM - 4, WORLD.width, 16);
  g.fillStyle(0xf0e9db, 1);
  g.fillRect(0, SIDEWALK_BOTTOM - 4, WORLD.width, 4);
  g.fillStyle(0x6d6255, 0.35);
  g.fillRect(0, SIDEWALK_BOTTOM + 10, WORLD.width, 6);

  // 马路
  g.fillStyle(0x4c525a, 1);
  g.fillRect(0, ROAD_TOP, WORLD.width, WORLD.height - ROAD_TOP);
  g.fillStyle(0x555b63, 1);
  g.fillRect(0, ROAD_TOP, WORLD.width, 40);
  g.fillStyle(0x3f454d, 0.5);
  g.fillRect(0, 930, WORLD.width, 8);
  g.fillStyle(0xe9dbb8, 1);
  for (let x = -20; x < WORLD.width; x += 110) g.fillRect(x, 952, 60, 8);

  // 井盖
  g.fillStyle(0x353a41, 1);
  g.fillEllipse(760, 960, 60, 20);
  g.lineStyle(2, 0x5a6169, 1);
  g.strokeEllipse(760, 960, 60, 20);

  // 斑马线
  for (let i = 0; i < 8; i++) {
    g.fillStyle(0xf1ece0, 0.85);
    g.fillRect(880 + i * 34, ROAD_TOP + 30, 19, 90);
  }
}

function drawSignText(ctx, scale) {
  const signs = [
    { x: 200, text: '第七大道', color: '#b63a2f' },
    { x: 580, text: '旧时光咖啡', color: '#2f6b52' },
    { x: 970, text: '仁和药房', color: '#2b5c83' },
    { x: 1390, text: '街角花店', color: '#9a5b74' },
  ];
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  for (const s of signs) {
    ctx.font = `bold ${22 * scale}px "Microsoft YaHei","PingFang SC",sans-serif`;
    ctx.lineWidth = 6;
    ctx.strokeStyle = s.color;
    ctx.strokeText(s.text, s.x * scale, 565 * scale);
    ctx.fillStyle = '#fff7e8';
    ctx.fillText(s.text, s.x * scale, 565 * scale);
  }

  // 墙面海报文字（烘焙进背景，细节用）
  ctx.font = `bold ${11 * scale}px "Microsoft YaHei",sans-serif`;
  ctx.fillStyle = '#2b333a';
  ctx.textAlign = 'left';
  ctx.fillText('今日特惠', 126 * scale, 470 * scale);
}

function bakeBackground(scene) {
  const g = scene.add.graphics();
  drawSky(g);
  drawBuildings(g);
  drawGround(g);

  scene.textures.createCanvas(BAKE_KEY, WORLD.width * BAKE_SCALE, WORLD.height * BAKE_SCALE);
  g.setScale(BAKE_SCALE);
  g.generateTexture(BAKE_KEY, WORLD.width * BAKE_SCALE, WORLD.height * BAKE_SCALE);
  g.destroy();

  const tex = scene.textures.get(BAKE_KEY);
  drawSignText(tex.getSourceImage().getContext('2d'), BAKE_SCALE);
  tex.refresh();
}

export function buildCityBackground(scene) {
  if (!scene.textures.exists(BAKE_KEY)) bakeBackground(scene);
  const img = scene.add.image(0, 0, BAKE_KEY).setOrigin(0);
  img.setScale(1 / BAKE_SCALE);
  return img;
}
