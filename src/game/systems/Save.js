/**
 * 本地存档：记录历史最佳评分与通关次数。
 * 使用 localStorage，读写失败时静默降级（隐私模式等）。
 */
const KEY = 'sniper-impostor-save-v1';

const DEFAULT_SAVE = { bestScore: 0, wins: 0, attempts: 0, bestTime: 0 };

export function loadSave() {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return { ...DEFAULT_SAVE };
    const data = JSON.parse(raw);
    return { ...DEFAULT_SAVE, ...data };
  } catch (e) {
    return { ...DEFAULT_SAVE };
  }
}

export function saveResult({ success, score, elapsed }) {
  const save = loadSave();
  save.attempts += 1;
  if (success) {
    save.wins += 1;
    if (score > save.bestScore) save.bestScore = score;
    if (!save.bestTime || elapsed < save.bestTime) save.bestTime = Math.round(elapsed * 10) / 10;
  }
  try {
    localStorage.setItem(KEY, JSON.stringify(save));
  } catch (e) {
    /* 忽略存储错误 */
  }
  return save;
}

export function resetSave() {
  try {
    localStorage.removeItem(KEY);
  } catch (e) {
    /* ignore */
  }
}
