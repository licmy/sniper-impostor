import { Citizen } from '../entities/Citizen.js';
import { CamouflageProp } from '../entities/CamouflageProp.js';
import { buildCityBackground } from './CityBackground.js';

/**
 * 搭建第一关场景：静态街景 + 可射击的环境物件 + 无辜市民。
 * 物件按底部 y 排序，保证前后遮挡关系正确。
 */
export function buildScene(scene, root, level) {
  root.add(buildCityBackground(scene));

  const props = level.props.map((cfg) =>
    new CamouflageProp(scene, cfg, level.alienIds.includes(cfg.id))
  );
  props.sort((a, b) => a.y - b.y);
  for (const p of props) root.add(p);

  const civilians = level.civilians.map((cfg) => new Citizen(scene, cfg));
  civilians.sort((a, b) => a.y - b.y);
  for (const c of civilians) root.add(c);

  return { props, civilians };
}
