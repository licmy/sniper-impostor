/**
 * 第一关「第七大道」关卡数据（纯数据，可复现）。
 *
 * 玩法：两只外星人伪装成街景的一部分（行道树、广告牌），
 * 混在一堆普通环境物件中。玩家用狙击镜观察、放大、找出异常并射击。
 */
export const LEVEL1 = {
  id: 'level-1',
  name: '第一关 · 第七大道',
  brief: '两只外星人把自己伪装成了街景的一部分。它们藏在行道树和广告牌之间，混在普通物件里。',
  timeLimit: 150,
  bullets: 6,
  targetCount: 2,
  /** 误伤市民达到该人数即失败 */
  maxCivilianHits: 3,
  /** 时间惩罚（秒） */
  missPenalty: 2,
  objectPenalty: 3,
  civilianPenalty: 8,
  /** 命中普通物件 / 市民的分数惩罚 */
  objectScorePenalty: 120,
  civilianScorePenalty: 300,
  alienScore: 500,
  clues: [
    '环境里不该出现的眼睛（1–2 只，纯黑无高光）',
    '表面出现不自然的鳞片、裂缝或触须',
    '放大后能看到缓慢的「呼吸」起伏',
  ],
  tip: '滚轮 / 双指缩放镜片；放大后把准星移到屏幕边缘可平移视野',
  /** 伪装目标：这两个 id 的物件是外星人 */
  alienIds: ['tree-alien', 'board-alien'],
  props: [
    { id: 'busstop', kind: 'busstop', x: 30, y: 812, scale: 0.95 },
    { id: 'newsstand', kind: 'newsstand', x: 96, y: 856, scale: 1.0 },
    { id: 'board-normal-1', kind: 'billboard', x: 150, y: 792, scale: 0.78 },
    { id: 'tree-alien', kind: 'tree', x: 250, y: 848, scale: 1.12 },
    { id: 'bush-1', kind: 'bush', x: 360, y: 858, scale: 1.0 },
    { id: 'lamp-1', kind: 'lamp', x: 420, y: 852, scale: 1.0 },
    { id: 'bench-1', kind: 'bench', x: 505, y: 856, scale: 1.0 },
    { id: 'bin-1', kind: 'bin', x: 612, y: 860, scale: 1.0 },
    { id: 'planter-1', kind: 'planter', x: 672, y: 862, scale: 1.0 },
    { id: 'tree-normal-1', kind: 'tree', x: 742, y: 842, scale: 1.0 },
    { id: 'board-alien', kind: 'billboard', x: 894, y: 852, scale: 1.0 },
    { id: 'mailbox', kind: 'mailbox', x: 992, y: 860, scale: 1.0 },
    { id: 'statue', kind: 'statue', x: 1082, y: 848, scale: 1.05 },
    { id: 'hydrant', kind: 'hydrant', x: 1158, y: 862, scale: 1.0 },
    { id: 'bench-2', kind: 'bench', x: 1242, y: 854, scale: 1.0 },
    { id: 'bin-2', kind: 'bin', x: 1338, y: 858, scale: 1.0 },
    { id: 'lamp-2', kind: 'lamp', x: 1398, y: 852, scale: 0.95 },
    { id: 'tree-normal-2', kind: 'tree', x: 1492, y: 844, scale: 1.08 },
    { id: 'bush-2', kind: 'bush', x: 1552, y: 858, scale: 0.9 },
    { id: 'bike', kind: 'bike', x: 1122, y: 864, scale: 1.0 },
    { id: 'car-1', kind: 'car', x: 320, y: 946, scale: 1.0 },
    { id: 'car-2', kind: 'car', x: 1210, y: 946, scale: 1.0 },
  ],
  /** 无辜市民（走动），误伤会重罚 */
  civilians: [
    {
      id: 'c1', name: '林晓', x: 300, y: 838, scale: 1.45, dir: 1, speed: 16,
      patrol: [270, 400], phase: 0.3,
      look: {
        skin: 0xf7d1b0, hair: 0x24262b, hairStyle: 'short',
        top: 0xd64b46, topStyle: 'jacket', bottom: 0x33445c,
        shoes: 0x24262b, accessory: 'glasses', accColor: 0x1c2430,
      },
    },
    {
      id: 'c2', name: '苏岚', x: 980, y: 842, scale: 1.4, dir: -1, speed: 14,
      patrol: [950, 1060], phase: 1.7,
      look: {
        skin: 0xfad9bc, hair: 0x6b3f22, hairStyle: 'long',
        top: 0xf2c14e, topStyle: 'raincoat', bottom: 0x3c4a63,
        shoes: 0x2d2f36, accessory: 'bag', accColor: 0xb5651d,
      },
    },
    {
      id: 'c3', name: '小北', x: 1390, y: 844, scale: 1.42, dir: 1, speed: 12,
      patrol: [1350, 1450], phase: 2.9,
      look: {
        skin: 0xf6cba6, hair: 0x33251c, hairStyle: 'buzz',
        top: 0xf0803c, topStyle: 'tee', bottom: 0x3b4a63,
        shoes: 0x2b2b30, accessory: 'camera', accColor: 0x1e1e22,
      },
    },
  ],
};
