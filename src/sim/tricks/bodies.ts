import type { TrickBody, Tricks } from './types';

export function addBody(tricks: Tricks, body: Omit<TrickBody, 'id' | 'warned'>): void {
  tricks.bodies.push({ ...body, id: tricks.bodiesMade, warned: [] });
  tricks.bodiesMade += 1;
}
