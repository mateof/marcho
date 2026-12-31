export const PALETTE = {
  ink: 0x1b1230,
  panel: 0x2a1d47,
  cal: 0xfff6e3,
  ember: 0xff6b3d,
  mint: 0x5fe3c0,
  maize: 0xffd34d,
  lilac: 0xb79bff,
  danger: 0xe0263f,
  iron: 0x4b3d6e,
  steel: 0xdfe6f2,
  wood: 0x8a5a33,
  sea: 0x1c6f8c,
} as const;

export const PLAYER_COLOURS = [PALETTE.ember, PALETTE.mint, PALETTE.maize, PALETTE.lilac] as const;
