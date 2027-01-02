export interface Person {
  id: string;
  seat: number;
  role: 'owner' | 'guest';
  online: boolean;
  mine: unknown;
}

export type RoomInput = readonly [seat: number, tick: number, data: string];
export type RoomNet = readonly [seat: number, tick: number, state: 'on' | 'off'];

export type LinkState = 'open' | 'weak' | 'lost';

export interface StartNotice {
  setup: unknown;
  tickMs: number;
  seats: readonly number[];
}

export interface TicksNotice {
  from: number;
  count: number;
  in: readonly RoomInput[];
  net: readonly RoomNet[];
  slack: number | null;
}

export interface MessageNotice {
  from: string;
  d: unknown;
}

export interface RoomNotices {
  room: void;
  start: StartNotice;
  ticks: TicksNotice;
  message: MessageNotice;
  link: { state: LinkState; rtt: number | null };
  closed: { reason: string };
}

export interface Room {
  readonly me: string;
  readonly host: string;
  readonly seats: number;
  readonly racing: boolean;
  readonly people: readonly Person[];
  readonly shared: unknown;
  invite(options?: { renew?: boolean }): Promise<{ url: string; qr: string }>;
  kick(id: string): void;
  close(): void;
  setMine(data: unknown): void;
  setShared(data: unknown): void;
  start(options: { tickMs: number; setup: unknown }): void;
  input(tick: number, data: string): void;
  send(data: unknown, to?: string): void;
  end(): void;
  leave(): void;
  on<Event extends keyof RoomNotices>(event: Event, listener: (notice: RoomNotices[Event]) => void): () => void;
}

export interface Realtime {
  readonly available: boolean;
  readonly reason: 'permission' | null;
  readonly role: 'owner' | 'guest';
  create(options: { seats: number; shared: unknown }): Promise<Room>;
  join(): Promise<Room>;
}
