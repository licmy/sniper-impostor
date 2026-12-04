/**
 * 环境物件绘制库。
 *
 * 所有绘制都在物件自身坐标系中完成：原点在物件底部中心，向上为负 y。
 * 每个物件提供 hit（命中矩形，相对局部坐标）与 draw(g, ctx)。
 * 外星人伪装物额外提供 tells(g)，把“破绽”画成物件本身的一部分：
 * 眼睛、鳞片、触须、不自然纹理。
 */

const OUT = 0x1b2430;

const shade = (color, amt) => {
  const r = (color >> 16) & 0xff;
  const g = (color >> 8) & 0xff;
  const b = color & 0xff;
  const f = (v) =>
    Math.max(0, Math.min(255, Math.round(amt >= 0 ? v + (255 - v) * amt : v * (1 + amt))));
  return (f(r) << 16) | (f(g) << 8) | f(b);
};

/* ------------------------------------------------------------------ */
/* 树木                                                                */
/* ------------------------------------------------------------------ */
function drawTree(g, ctx) {
  const tint = ctx.alien ? 0x6a4a33 : 0x71503a;
  // 阴影
  g.fillStyle(0x061018, 0.18);
  g.fillEllipse(0, 2, 120, 22);

  // 树干
  g.fillStyle(tint, 1);
  g.beginPath();
  g.moveTo(-17, 0);
  g.lineTo(17, 0);
  g.lineTo(12, -150);
  g.lineTo(9, -230);
  g.lineTo(-9, -230);
  g.lineTo(-12, -150);
  g.closePath();
  g.fillPath();
  g.lineStyle(2, 0x3b2a1c, 0.55);
  g.strokePath();

  // 树皮纹理
  g.lineStyle(1.6, shade(tint, -0.25), 0.8);
  for (let y = -24; y > -210; y -= 26) {
    g.beginPath();
    g.moveTo(-10, y);
    g.lineTo(-4, y - 8);
    g.moveTo(3, y - 4);
    g.lineTo(9, y - 14);
    g.strokePath();
  }
  // 树皮高光
  g.fillStyle(0xffffff, 0.07);
  g.fillRect(-12, -220, 4, 200);

  // 枝干
  g.lineStyle(7, tint, 1);
  g.beginPath();
  g.moveTo(-4, -190);
  g.lineTo(-52, -236);
  g.moveTo(5, -205);
  g.lineTo(48, -250);
  g.strokePath();

  // 树冠
  const blobs = [
    [-58, -268, 52], [10, -300, 62], [66, -262, 50],
    [-20, -240, 46], [48, -238, 42], [-82, -232, 36],
  ];
  for (const [x, y, r] of blobs) {
    g.fillStyle(0x3f8a55, 1);
    g.fillCircle(x, y + 6, r);
  }
  for (const [x, y, r] of blobs) {
    g.fillStyle(0x56a96a, 1);
    g.fillCircle(x - 2, y, r - 3);
  }
  g.fillStyle(0x74c383, 0.9);
  g.fillCircle(-30, -300, 26);
  g.fillCircle(28, -286, 20);
  g.fillCircle(70, -270, 16);
  g.fillStyle(0x9ade9f, 0.55);
  g.fillCircle(-44, -308, 12);
  g.fillCircle(14, -322, 10);

  // 树池
  g.fillStyle(0x8d8478, 1);
  g.fillRoundedRect(-34, -3, 68, 10, 3);
  g.fillStyle(0x6f675c, 1);
  g.fillRect(-30, -3, 60, 3);
}

function treeTells(g) {
  // 树干上的眼睛（伪装破绽）
  g.fillStyle(0x14161a, 1);
  g.fillEllipse(-6.5, -118, 10, 8);
  g.fillEllipse(7.5, -121, 9, 7);
  g.fillStyle(0x63f0b0, 0.55);
  g.fillCircle(-8, -120, 1.2);
  g.fillCircle(6, -123, 1.1);

  // 不自然的鳞片纹理
  g.lineStyle(1.4, 0x8a6a4a, 0.9);
  for (let i = 0; i < 5; i++) {
    g.beginPath();
    g.arc(-10 + i * 5, -72 - i * 9, 6, Math.PI * 0.15, Math.PI * 0.85, false);
    g.strokePath();
  }
  g.beginPath();
  g.moveTo(-18, -60);
  g.lineTo(16, -64);
  g.strokePath();

  // 树冠中垂下的触须
  g.lineStyle(1.6, 0x6fbf73, 0.95);
  for (let i = 0; i < 3; i++) {
    const x = -26 + i * 30;
    const y = -238 + i * 6;
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(x - 4, y + 16);
    g.lineTo(x + 2, y + 30);
    g.lineTo(x - 3, y + 44);
    g.strokePath();
  }
}

/* ------------------------------------------------------------------ */
/* 立式广告牌                                                          */
/* ------------------------------------------------------------------ */
function drawBillboard(g, ctx) {
  g.fillStyle(0x061018, 0.16);
  g.fillEllipse(0, 2, 190, 18);

  // 支架
  g.fillStyle(0x4b565f, 1);
  g.fillRect(-74, -132, 9, 132);
  g.fillRect(65, -132, 9, 132);
  g.fillStyle(0x39434c, 1);
  g.fillRect(-80, -8, 160, 8);

  // 边框
  g.fillStyle(0x2b333a, 1);
  g.fillRoundedRect(-138, -296, 276, 168, 7);
  g.fillStyle(0xf2e8d5, 1);
  g.fillRoundedRect(-132, -290, 264, 156, 4);

  // 海报内容：汽水广告
  g.fillStyle(0x2f7f9c, 1);
  g.fillRect(-126, -284, 252, 92);
  g.fillStyle(0x8fd4e8, 0.85);
  g.fillCircle(-60, -238, 40);
  g.fillStyle(0xffffff, 0.18);
  g.fillCircle(-70, -250, 18);

  // 汽水罐
  g.fillStyle(0xd84a4a, 1);
  g.fillRoundedRect(16, -274, 54, 84, 6);
  g.fillStyle(0xffffff, 0.85);
  g.fillRect(16, -252, 54, 16);
  g.fillStyle(0xf2d34e, 1);
  g.fillRect(16, -232, 54, 10);
  g.fillStyle(0xc9d4dd, 1);
  g.fillRoundedRect(16, -280, 54, 8, 4);

  // 底部文案
  g.fillStyle(0x2b333a, 1);
  g.fillRect(-120, -180, 150, 9);
  g.fillRect(-120, -164, 96, 7);

  // 灯管
  g.fillStyle(0xfff0b8, 0.5);
  g.fillRoundedRect(-128, -300, 256, 4, 2);

  // 海报人物（普通版：正常眼睛）
  if (!ctx.alien) {
    drawPosterFace(g, -52, -238, false);
  }
}

function drawPosterFace(g, cx, cy, alien) {
  g.fillStyle(0xf6d2b4, 1);
  g.fillCircle(cx, cy, 26);
  g.fillStyle(0x6b4a33, 1);
  g.fillEllipse(cx, cy - 18, 46, 18);
  if (alien) {
    // 全黑双眼 + 第三只小眼
    g.fillStyle(0x0b0d10, 1);
    g.fillEllipse(cx - 10, cy - 2, 9, 10);
    g.fillEllipse(cx + 10, cy - 2, 9, 10);
    g.fillStyle(0x63f0b0, 0.75);
    g.fillCircle(cx - 12, cy - 5, 1.6);
    g.fillEllipse(cx + 2, cy - 16, 6, 7);
  } else {
    g.fillStyle(0xf8fbff, 1);
    g.fillEllipse(cx - 10, cy - 2, 9, 8);
    g.fillEllipse(cx + 10, cy - 2, 9, 8);
    g.fillStyle(0x232a33, 1);
    g.fillCircle(cx - 10, cy - 2, 2.6);
    g.fillCircle(cx + 10, cy - 2, 2.6);
  }
  g.fillStyle(0xd98f7a, 1);
  g.fillRoundedRect(cx - 9, cy + 10, 18, 4, 2);
}

function billboardTells(g) {
  // 海报人物：全黑眼睛 + 第三只眼，画在人物脸上
  drawPosterFace(g, -52, -238, true);

  // 海报表面不自然的涟漪
  g.lineStyle(1.4, 0xffffff, 0.18);
  g.beginPath();
  g.arc(60, -190, 70, Math.PI * 1.05, Math.PI * 1.45, false);
  g.strokePath();
  g.beginPath();
  g.arc(-40, -120, 90, Math.PI * 1.2, Math.PI * 1.5, false);
  g.strokePath();

  // 边框下缘的触须
  g.lineStyle(1.8, 0x6fbf73, 0.95);
  for (let i = 0; i < 3; i++) {
    const x = -96 + i * 26;
    g.beginPath();
    g.moveTo(x, -128);
    g.lineTo(x - 5, -116);
    g.lineTo(x + 3, -104);
    g.strokePath();
  }
}

/* ------------------------------------------------------------------ */
/* 墙面海报                                                            */
/* ------------------------------------------------------------------ */
function drawWallboard(g) {
  g.fillStyle(0x2b333a, 1);
  g.fillRoundedRect(-106, -166, 212, 172, 5);
  g.fillStyle(0xe9dcc3, 1);
  g.fillRoundedRect(-100, -160, 200, 160, 3);

  // 乐队演出海报
  g.fillStyle(0x7b2f4a, 1);
  g.fillRect(-100, -160, 200, 66);
  g.fillStyle(0xf2c14e, 1);
  g.fillCircle(-58, -128, 24);
  g.fillStyle(0x2b2330, 1);
  g.fillCircle(-58, -128, 14);
  g.fillStyle(0xe9dcc3, 1);
  g.fillRect(-90, -84, 120, 8);
  g.fillRect(-90, -68, 84, 6);
  g.fillRect(-90, -54, 150, 5);
  g.fillRect(-90, -42, 130, 5);
  g.fillRect(-90, -30, 96, 5);

  // 胶带
  g.fillStyle(0xf2e8c8, 0.7);
  g.fillRect(-104, -170, 26, 9);
  g.fillRect(78, -10, 26, 9);
}

/* ------------------------------------------------------------------ */
/* 路灯                                                                */
/* ------------------------------------------------------------------ */
function drawLamp(g) {
  g.fillStyle(0x061018, 0.16);
  g.fillEllipse(0, 2, 64, 14);

  // 灯座
  g.fillStyle(0x39434c, 1);
  g.fillRoundedRect(-14, -10, 28, 12, 4);
  // 灯柱
  g.fillStyle(0x46525c, 1);
  g.fillRect(-5, -350, 10, 344);
  g.fillStyle(0x5b6a76, 1);
  g.fillRect(-5, -350, 3, 344);
  // 灯臂
  g.fillStyle(0x3d4852, 1);
  g.fillRoundedRect(-5, -356, 60, 9, 4);
  // 灯头
  g.fillStyle(0x2f3942, 1);
  g.fillRoundedRect(40, -358, 38, 18, 6);
  g.fillStyle(0xfff0b8, 1);
  g.fillRoundedRect(44, -348, 30, 7, 3);
  g.fillStyle(0xffd98a, 0.14);
  g.fillCircle(59, -340, 34);
  g.fillStyle(0xffd98a, 0.08);
  g.fillCircle(59, -340, 60);
}

/* ------------------------------------------------------------------ */
/* 垃圾桶                                                              */
/* ------------------------------------------------------------------ */
function drawBin(g) {
  g.fillStyle(0x061018, 0.18);
  g.fillEllipse(0, 2, 58, 12);

  g.fillStyle(0x3f6b58, 1);
  g.beginPath();
  g.moveTo(-22, -66);
  g.lineTo(22, -66);
  g.lineTo(25, -6);
  g.lineTo(-25, -6);
  g.closePath();
  g.fillPath();
  g.lineStyle(2, 0x24382f, 0.7);
  g.strokePath();
  g.fillStyle(0x4f8069, 1);
  g.fillRect(-22, -66, 6, 58);
  g.fillStyle(0x2f5245, 1);
  for (let i = 0; i < 3; i++) g.fillRect(-14 + i * 11, -58, 3, 44);

  // 盖子
  g.fillStyle(0x557f6b, 1);
  g.fillRoundedRect(-27, -78, 54, 14, 5);
  g.fillStyle(0x6e9c85, 1);
  g.fillRoundedRect(-27, -78, 54, 5, 3);
  g.fillStyle(0x24382f, 1);
  g.fillRect(-9, -72, 18, 4);
}

/* ------------------------------------------------------------------ */
/* 长椅                                                                */
/* ------------------------------------------------------------------ */
function drawBench(g) {
  g.fillStyle(0x061018, 0.16);
  g.fillEllipse(0, 2, 180, 18);

  // 铸铁腿
  g.fillStyle(0x3a444d, 1);
  g.fillRoundedRect(-76, -40, 8, 38, 3);
  g.fillRoundedRect(68, -40, 8, 38, 3);
  g.fillStyle(0x2e363d, 1);
  g.fillRect(-80, -4, 16, 5);
  g.fillRect(64, -4, 16, 5);

  // 靠背
  g.fillStyle(0x8a5f3c, 1);
  g.fillRoundedRect(-84, -92, 168, 10, 4);
  g.fillRoundedRect(-84, -76, 168, 10, 4);
  g.fillStyle(0x9c6d46, 1);
  g.fillRoundedRect(-84, -92, 168, 4, 2);
  g.fillRoundedRect(-84, -76, 168, 4, 2);

  // 坐板
  g.fillStyle(0x9c6d46, 1);
  g.fillRoundedRect(-88, -52, 176, 12, 4);
  g.fillRoundedRect(-88, -36, 176, 12, 4);
  g.fillStyle(0x7a5133, 1);
  g.fillRect(-80, -30, 160, 3);
}

/* ------------------------------------------------------------------ */
/* 灌木                                                                */
/* ------------------------------------------------------------------ */
function drawBush(g) {
  g.fillStyle(0x061018, 0.14);
  g.fillEllipse(0, 2, 150, 16);
  const blobs = [
    [-48, -46, 38], [0, -62, 46], [48, -44, 34],
    [-20, -34, 30], [28, -30, 30],
  ];
  for (const [x, y, r] of blobs) {
    g.fillStyle(0x3c7f4f, 1);
    g.fillCircle(x, y + 5, r);
  }
  for (const [x, y, r] of blobs) {
    g.fillStyle(0x54a263, 1);
    g.fillCircle(x - 2, y, r - 4);
  }
  g.fillStyle(0x79c985, 0.9);
  g.fillCircle(-16, -56, 16);
  g.fillCircle(24, -42, 12);

  // 小花
  for (let i = 0; i < 5; i++) {
    g.fillStyle(i % 2 ? 0xf2a0b8 : 0xf6e27a, 1);
    g.fillCircle(-40 + i * 21, -66 + (i % 3) * 8, 3.4);
  }
}

/* ------------------------------------------------------------------ */
/* 花箱                                                                */
/* ------------------------------------------------------------------ */
function drawPlanter(g) {
  g.fillStyle(0x061018, 0.14);
  g.fillEllipse(0, 2, 86, 12);

  g.fillStyle(0x8d5a3c, 1);
  g.beginPath();
  g.moveTo(-36, -46);
  g.lineTo(36, -46);
  g.lineTo(30, -2);
  g.lineTo(-30, -2);
  g.closePath();
  g.fillPath();
  g.fillStyle(0x6f452c, 1);
  g.fillRect(-36, -46, 72, 8);
  g.fillStyle(0xa06b49, 1);
  g.fillRect(-32, -40, 6, 34);

  // 植物
  g.fillStyle(0x4f9e63, 1);
  g.fillCircle(-20, -58, 16);
  g.fillCircle(2, -72, 18);
  g.fillCircle(24, -56, 15);
  g.fillStyle(0x69bd7a, 1);
  g.fillCircle(-16, -64, 9);
  g.fillCircle(6, -78, 10);
  for (let i = 0; i < 4; i++) {
    g.fillStyle(i % 2 ? 0xf2a0b8 : 0xf2d34e, 1);
    g.fillCircle(-24 + i * 16, -78 + (i % 2) * 8, 4);
  }
}

/* ------------------------------------------------------------------ */
/* 消防栓                                                              */
/* ------------------------------------------------------------------ */
function drawHydrant(g) {
  g.fillStyle(0x061018, 0.16);
  g.fillEllipse(0, 2, 40, 10);
  g.fillStyle(0xc8433c, 1);
  g.fillRoundedRect(-14, -52, 28, 50, 5);
  g.fillRoundedRect(-22, -40, 44, 9, 4);
  g.fillStyle(0xe86c62, 1);
  g.fillRoundedRect(-10, -50, 6, 46, 3);
  g.fillStyle(0xc8433c, 1);
  g.fillCircle(0, -58, 9);
  g.fillStyle(0x9c322e, 1);
  g.fillCircle(0, -58, 4);
  g.fillStyle(0x8d2b27, 1);
  g.fillRect(-14, -10, 28, 5);
}

/* ------------------------------------------------------------------ */
/* 邮筒                                                                */
/* ------------------------------------------------------------------ */
function drawMailbox(g) {
  g.fillStyle(0x061018, 0.14);
  g.fillEllipse(0, 2, 44, 10);
  g.fillStyle(0x4b565f, 1);
  g.fillRect(-4, -34, 8, 34);
  g.fillStyle(0x2f6b8f, 1);
  g.fillRoundedRect(-22, -96, 44, 64, 6);
  g.fillStyle(0x24536f, 1);
  g.fillRoundedRect(-24, -104, 48, 12, 6);
  g.fillStyle(0xe9f4fa, 1);
  g.fillRect(-14, -84, 28, 5);
  g.fillRect(-14, -72, 18, 4);
}

/* ------------------------------------------------------------------ */
/* 雕塑                                                                */
/* ------------------------------------------------------------------ */
function drawStatue(g) {
  g.fillStyle(0x061018, 0.18);
  g.fillEllipse(0, 2, 100, 18);

  // 基座
  g.fillStyle(0x9a958c, 1);
  g.fillRoundedRect(-40, -46, 80, 46, 4);
  g.fillStyle(0xb3aea4, 1);
  g.fillRect(-40, -46, 80, 8);
  g.fillStyle(0x7e7a72, 1);
  g.fillRect(-30, -18, 60, 4);

  // 抽象人物雕塑
  g.fillStyle(0xa9a49a, 1);
  g.fillRoundedRect(-16, -120, 32, 76, 10);
  g.fillCircle(0, -142, 18);
  g.fillStyle(0x8f8a80, 1);
  g.fillRoundedRect(-6, -132, 6, 52, 3);
  g.fillStyle(0xbdb8ad, 1);
  g.fillRoundedRect(-26, -116, 12, 54, 5);
  g.fillRoundedRect(14, -116, 12, 54, 5);
  g.lineStyle(2, 0x6f6a62, 0.5);
  g.strokeCircle(0, -142, 18);
}

/* ------------------------------------------------------------------ */
/* 报刊亭                                                              */
/* ------------------------------------------------------------------ */
function drawNewsstand(g) {
  g.fillStyle(0x061018, 0.16);
  g.fillEllipse(0, 2, 150, 16);

  g.fillStyle(0x2f6b52, 1);
  g.fillRoundedRect(-64, -150, 128, 148, 6);
  g.fillStyle(0x3f8a6b, 1);
  g.fillRoundedRect(-64, -150, 128, 16, 6);
  g.fillStyle(0x24523f, 1);
  g.fillRect(-58, -128, 116, 4);

  // 玻璃窗 + 报纸
  g.fillStyle(0x9fd4e0, 0.5);
  g.fillRect(-54, -122, 108, 66);
  g.fillStyle(0xf2e8d5, 1);
  for (let i = 0; i < 4; i++) {
    g.fillRect(-50 + i * 26, -116, 20, 26);
    g.fillStyle(0x8a7b6c, 1);
    g.fillRect(-48 + i * 26, -110, 16, 2);
    g.fillRect(-48 + i * 26, -104, 12, 2);
    g.fillStyle(0xf2e8d5, 1);
  }
  // 台面
  g.fillStyle(0x8a5f3c, 1);
  g.fillRoundedRect(-66, -52, 132, 10, 3);

  // 招牌
  g.fillStyle(0xf2d34e, 1);
  g.fillRoundedRect(-46, -148, 92, 16, 4);
  g.fillStyle(0x2b333a, 1);
  g.fillRect(-38, -142, 76, 5);

  // 凳子
  g.fillStyle(0x3a444d, 1);
  g.fillRect(44, -34, 8, 32);
}

/* ------------------------------------------------------------------ */
/* 公交站牌                                                            */
/* ------------------------------------------------------------------ */
function drawBusStop(g) {
  g.fillStyle(0x061018, 0.14);
  g.fillEllipse(0, 2, 60, 12);
  g.fillStyle(0x58636d, 1);
  g.fillRect(-3, -190, 6, 190);
  g.fillStyle(0x2f6b8f, 1);
  g.fillRoundedRect(-40, -228, 80, 44, 5);
  g.fillStyle(0xe9f4fa, 1);
  g.fillRect(-30, -218, 46, 6);
  g.fillRect(-30, -206, 34, 5);
  g.fillStyle(0xf2d34e, 1);
  g.fillRect(-30, -196, 52, 4);
  // 时刻表
  g.fillStyle(0xe9dcc3, 1);
  g.fillRoundedRect(-26, -170, 52, 40, 3);
  g.fillStyle(0x8a7b6c, 1);
  for (let i = 0; i < 4; i++) g.fillRect(-20, -162 + i * 8, 40, 3);
}

/* ------------------------------------------------------------------ */
/* 自行车                                                              */
/* ------------------------------------------------------------------ */
function drawBike(g) {
  g.fillStyle(0x061018, 0.14);
  g.fillEllipse(0, 2, 130, 14);

  g.lineStyle(4, 0x2f3942, 1);
  g.strokeCircle(-46, -30, 28);
  g.strokeCircle(46, -30, 28);
  g.lineStyle(2, 0x8f9aa4, 1);
  g.strokeCircle(-46, -30, 22);
  g.strokeCircle(46, -30, 22);

  g.lineStyle(3.4, 0xc8433c, 1);
  g.beginPath();
  g.moveTo(-46, -30);
  g.lineTo(-12, -76);
  g.lineTo(40, -76);
  g.lineTo(46, -30);
  g.moveTo(-12, -76);
  g.lineTo(10, -30);
  g.lineTo(-46, -30);
  g.strokePath();
  g.lineStyle(3, 0x2f3942, 1);
  g.beginPath();
  g.moveTo(40, -76);
  g.lineTo(46, -96);
  g.strokePath();
  g.fillStyle(0x2f3942, 1);
  g.fillRoundedRect(-24, -84, 26, 5, 2);
}

/* ------------------------------------------------------------------ */
/* 汽车                                                                */
/* ------------------------------------------------------------------ */
function drawCarProp(g) {
  g.fillStyle(0x061018, 0.22);
  g.fillEllipse(0, 4, 240, 22);
  // 车身
  g.fillStyle(0x3f7fbf, 1);
  g.fillRoundedRect(-104, -46, 208, 42, 10);
  g.fillStyle(0x2f6a9f, 1);
  g.fillRoundedRect(-62, -80, 118, 38, 10);
  g.fillStyle(0x2c3a46, 1);
  g.fillRoundedRect(-54, -74, 48, 26, 6);
  g.fillRoundedRect(4, -74, 46, 26, 6);
  g.fillStyle(0x9fd8ea, 0.6);
  g.fillTriangle(-50, -52, -30, -70, -30, -52);
  g.fillTriangle(10, -70, 40, -52, 10, -52);
  // 轮子
  g.fillStyle(0x23262b, 1);
  g.fillCircle(-62, -2, 20);
  g.fillCircle(64, -2, 20);
  g.fillStyle(0xb9c0c6, 1);
  g.fillCircle(-62, -2, 8);
  g.fillCircle(64, -2, 8);
  // 灯
  g.fillStyle(0xfff2b0, 1);
  g.fillRoundedRect(88, -38, 14, 10, 4);
  g.fillStyle(0xd84a4a, 1);
  g.fillRoundedRect(-102, -40, 10, 9, 3);
  g.lineStyle(2, 0x252a30, 0.5);
  g.strokeRoundedRect(-104, -46, 208, 42, 10);
}

/* ------------------------------------------------------------------ */

export const PROP_TYPES = {
  tree: { hit: { x: -120, y: -370, w: 240, h: 374 }, draw: drawTree, tells: treeTells },
  billboard: { hit: { x: -138, y: -300, w: 276, h: 304 }, draw: drawBillboard, tells: billboardTells },
  wallboard: { hit: { x: -106, y: -170, w: 212, h: 174 }, draw: drawWallboard },
  lamp: { hit: { x: -18, y: -362, w: 78, h: 366 }, draw: drawLamp },
  bin: { hit: { x: -28, y: -80, w: 56, h: 84 }, draw: drawBin },
  bench: { hit: { x: -88, y: -94, w: 176, h: 98 }, draw: drawBench },
  bush: { hit: { x: -86, y: -104, w: 172, h: 108 }, draw: drawBush },
  planter: { hit: { x: -38, y: -86, w: 76, h: 90 }, draw: drawPlanter },
  hydrant: { hit: { x: -22, y: -68, w: 44, h: 72 }, draw: drawHydrant },
  mailbox: { hit: { x: -24, y: -106, w: 48, h: 110 }, draw: drawMailbox },
  statue: { hit: { x: -40, y: -164, w: 80, h: 168 }, draw: drawStatue },
  newsstand: { hit: { x: -66, y: -152, w: 132, h: 156 }, draw: drawNewsstand },
  busstop: { hit: { x: -40, y: -230, w: 80, h: 234 }, draw: drawBusStop },
  bike: { hit: { x: -76, y: -100, w: 152, h: 104 }, draw: drawBike },
  car: { hit: { x: -106, y: -84, w: 212, h: 92 }, draw: drawCarProp },
};

export { shade };
