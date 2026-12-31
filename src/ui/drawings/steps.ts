import { sketch } from './sketch';

const maze = `<path d="M8 8h42M72 8h40M8 8v64M112 8v24M112 52v20M8 72h38M66 72h46M24 24h26M66 24h30M24 24v32M96 24v32M40 40v32M40 40h14M66 40h14M80 40v20" stroke="#9d8ec2" stroke-width="6" fill="none"/>`;

const runner = (x: number, y: number, lift = 0): string =>
  `<ellipse cx="${x}" cy="${y + 15}" rx="${10 - lift / 6}" ry="3" fill="#1b1230" opacity=".5" stroke="none"/><g transform="translate(${x} ${y - lift})"><path d="M-7 10q0-12 7-12t7 12z" fill="#ff6b3d"/><path d="M-4 9l-3 5M4 9l4 4" fill="none" stroke-width="4"/><circle cy="-8" r="8" fill="#f3c6a5"/><path d="M-11-11q11-9 22 0-11-3-22 0z" fill="#e9c46a"/><circle cx="3" cy="-7" r="1.5" fill="#1b1230" stroke="none"/></g>`;

const knots = (x: number, y: number, count: number, color: string): string => {
  const beads = Array.from({ length: count }, (_, index) => `<circle cx="${(index - (count - 1) / 2) * 7}" r="2.6" fill="#1b1230" stroke="none"/>`);
  return `<g transform="translate(${x} ${y})"><rect x="-13" y="-8" width="26" height="16" rx="8" fill="${color}"/>${beads.join('')}</g>`;
};

const STEP_DRAWINGS = {
  look: `${maze}${knots(61, 9, 1, '#5fe3c0')}${knots(106, 42, 2, '#ffd34d')}${knots(56, 73, 3, '#ff6b3d')}`,
  run: `<circle cx="60" cy="42" r="36" fill="#4a3576"/><path d="M34 44h14" stroke="#ff6b3d" stroke-width="5"/><path d="M60 24V10M53 16l7-7 7 7" stroke="#fff6e3" fill="none"/>${runner(62, 46)}`,
  thread: `<path d="M8 66h40V26h34v36h18" stroke="#1b1230" stroke-width="10" fill="none"/><path d="M8 66h40V26h34v36h18" stroke="#ff6b3d" stroke-width="5" fill="none"/><path d="M8 16h16q8 0 8 8v58" stroke="#5fe3c0" stroke-width="4" stroke-dasharray="6 7" fill="none"/>${runner(100, 50)}`,
  jump: `<path d="M8 70h104" stroke="#9d8ec2" stroke-width="5"/><path d="M42 68l5-18 5 18zM55 68l5-18 5 18zM68 68l5-18 5 18z" fill="#c4935a"/><path d="M22 58q38-64 76 0" stroke="#fff6e3" stroke-dasharray="2 7" fill="none"/>${runner(60, 48, 22)}`,
  ground: `<path d="M4 34h36v44H4z" fill="#4a3576"/><path d="M40 34h8v8h8v8h8v8h8v20H40z" fill="#e9d9ad"/><path d="M40 34h8v8h8v8h8v8h8" fill="none"/><path d="M4 30h38v6l-6 11-6-11-6 11-6-11-6 11-6-11H4z" fill="#fff6e3"/><path d="M72 66h42v12H72z" fill="#4a3576"/><path d="M82 66h22v12H82z" fill="#5cc6d8"/><path d="M84 71q5-4 9 0t9 0" stroke="#fff6e3" fill="none"/><path d="M76 58q17-34 34 0" stroke="#fff6e3" stroke-dasharray="2 7" fill="none"/>${runner(22, 16)}`,
  gull: `<path d="M8 74h104" stroke="#9d8ec2" stroke-width="5"/><ellipse cx="84" cy="66" rx="32" ry="12" fill="#e9d9ad"/><ellipse cx="84" cy="66" rx="20" ry="7" fill="none" stroke="#1b1230" stroke-width="3"/><path d="M68 66q8-7 16-1 8-6 16 1-8-3-16 3-8-6-16-3z" fill="#1b1230" stroke="none"/><path d="M84 36q-6 9-6 13a6 6 0 0 0 12 0q0-4-6-13z" fill="#fff6e3"/><path d="M74 16Q58 0 46 10q16 2 24 14zM94 16q16-16 28-6-16 2-24 14z" fill="#c3cde2"/><ellipse cx="84" cy="20" rx="13" ry="11" fill="#fffaf0"/><path d="M76 23h16l-8 9z" fill="#e8452f"/><circle cx="80" cy="14" r="1.6" fill="#1b1230" stroke="none"/><circle cx="88" cy="14" r="1.6" fill="#1b1230" stroke="none"/><path d="M81 18h6l-3 4z" fill="#f0a13c"/>${runner(30, 54)}<path d="M46 46v12M52 46v12" stroke="#fff6e3"/>`,
  coffee: `<path d="M8 72h104" stroke="#9d8ec2" stroke-width="5"/><path d="M78 66l3-24h20l3 24z" fill="#3b6fd1"/><path d="M81 42q10-14 20 0z" fill="#fff6e3"/><circle cx="91" cy="32" r="3" fill="#fff6e3"/><path d="M80 52L68 40" stroke-width="5" fill="none"/><path d="M102 48q12 4 1 14" fill="none" stroke-width="4"/><path d="M66 32q-6-6 0-12t0-12M76 24q-5-5 0-10" stroke="#fff6e3" fill="none"/><path d="M6 42h18M2 52h18M8 62h12" stroke="#ffd34d"/>${runner(42, 54)}`,
  slide: `<path d="M14 74V24M30 74V24M14 40h16M14 54h16M14 68h16" stroke="#ffd34d" stroke-width="4" fill="none"/><path d="M26 20q18 2 34 24t48 22v10H98q-32-2-48-24T26 34z" fill="#e8452f"/><path d="M30 28q14 4 28 22t46 20" stroke="#fff6e3" fill="none"/><path d="M84 26v18M77 38l7 7 7-7" stroke="#fff6e3" fill="none"/><path d="M98 34h16M104 28l-6 6 6 6M108 28l6 6-6 6" stroke="#5fe3c0" fill="none"/>${runner(54, 30)}`,
  escape: `<path d="M62 76V26q0-15 19-15t19 15v50z" fill="#ffd34d"/><path d="M69 76V30q0-11 12-11t12 11v46z" fill="#fff6e3"/><path d="M8 50h16M4 60h18M12 40h10" stroke="#9d8ec2"/>${runner(46, 52)}<circle cx="106" cy="15" r="11" fill="#2a1d47" stroke="#fff6e3"/><path d="M106 8v7h5" stroke="#fff6e3" fill="none"/>`,
} as const;

export type StepId = keyof typeof STEP_DRAWINGS;
export const STEP_IDS = Object.keys(STEP_DRAWINGS) as StepId[];

export function stepDrawing(id: StepId): SVGSVGElement {
  return sketch(STEP_DRAWINGS[id], 120, 84);
}
