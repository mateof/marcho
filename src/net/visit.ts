const IN_ROOM = '#room';
const OUTSIDE = '#entry';

export function wasInRoom(): boolean {
  return new URL(location.href).hash === IN_ROOM;
}

export function noteInRoom(isInRoom: boolean): void {
  if (wasInRoom() === isInRoom) return;
  const address = new URL(location.href);
  address.hash = isInRoom ? IN_ROOM : OUTSIDE;
  location.replace(address.href);
}
