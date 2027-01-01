type Visit = { isInRoom?: unknown } | null;

export function wasInRoom(): boolean {
  return (history.state as Visit)?.isInRoom === true;
}

export function noteInRoom(isInRoom: boolean): void {
  history.replaceState({ isInRoom }, '');
}
