import type { Trinket } from '../characters/animation/trinkets';
import type { TrinketModels } from '../characters/TrinketModels';

export function showTrinkets(models: TrinketModels, trinkets: readonly Trinket[]): void {
  models.show(trinkets);
  for (const mesh of models.group.children) mesh.castShadow = false;
}
