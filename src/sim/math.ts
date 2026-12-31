export function clamp(value: number, min: number, max: number): number {
  return value < min ? min : value > max ? max : value;
}

export function wrap(value: number, length: number): number {
  const rest = value % length;
  return rest < 0 ? rest + length : rest;
}

export function approach(value: number, target: number, step: number): number {
  return value < target ? Math.min(value + step, target) : Math.max(value - step, target);
}

export function lengthOf(x: number, z: number): number {
  return Math.sqrt(x * x + z * z);
}

function halfTurnSine(share: number): number {
  const product = share * (1 - share);
  return (16 * product) / (5 - 4 * product);
}

export function turnSine(turn: number): number {
  const share = wrap(turn, 1) * 2;
  return share < 1 ? halfTurnSine(share) : -halfTurnSine(share - 1);
}

export function turnCosine(turn: number): number {
  return turnSine(turn + 0.25);
}
