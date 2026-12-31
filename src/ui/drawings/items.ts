import type { ItemId } from '../../sim/tricks/types';
import { sketch } from './sketch';

const DRAWINGS: Record<ItemId | 'slap', string> = {
  queimada: '<path d="M16 12q-7-4-2-11 1 4 4 5 1-3 0-5 7 6 0 11z" fill="#6ec8ff"/><path d="M3 13h26q0 14-13 14T3 13z" fill="#b5673c"/><path d="M3 13h26" stroke-width="4"/><path d="M29 16q4 1 1 5l-3 1" fill="none"/>',
  paraugas: '<path d="M2 15Q4 2 16 2t14 13q-3-3-7 0-3-3-7 0-4-3-7 0-4-3-7 0z" fill="#e8452f"/><path d="M9 15q1-9 7-13 6 4 7 13" fill="none"/><path d="M16 14v10q0 4-4 3" fill="none" stroke-width="3"/>',
  allo: '<path d="M4 4q12 6 24 0" fill="none" stroke="#7a5a38" stroke-width="3"/><path d="M8 5q-7 4-5 9 5 4 9-1 1-5-4-8zM24 5q7 4 5 9-5 4-9-1-1-5 4-8zM16 9q-8 5-6 13 6 6 12 0 2-8-6-13z" fill="#fff6e3"/><path d="M16 13v10M13 15q-1 4 0 7M19 15q1 4 0 7" fill="none" stroke-width="1.4"/>',
  herbas: '<path d="M13 2h6v7q6 3 6 9v7q0 3-3 3H10q-3 0-3-3v-7q0-6 6-9z" fill="#8fd16a"/><path d="M16 25V14M16 20l-4-3M16 18l4-3" fill="none" stroke="#2f6b34"/><path d="M12 2h8" stroke-width="5"/>',
  pemento: '<path d="M8 8q8-5 13 1 4 6-1 13-4 6-7 6-1-3-4-7-5-8-1-13z" fill="#5fae3f"/><path d="M14 7q0-5 6-5" fill="none" stroke-width="3.4"/><path d="M12 11q-1 5 2 9" fill="none" stroke="#dff2b8"/>',
  platano: '<path d="M12 15q-1-9 7-13 5 0 4 4-4 4-3 10z" fill="#fff6e3"/><path d="M12 14q-1 9 7 14 4 1 4-2-4-5-3-12z" fill="#ffd34d"/><path d="M12 14Q7 9 3 14q-2 4 0 9 3-5 9-5zM20 14q5-4 9 1 2 4 0 8-3-4-9-5z" fill="#ffd34d"/><path d="M20 28l3 1" stroke-width="3"/>',
  orballo: '<path d="M7 17q-6-1-4-6 2-4 6-3 2-6 8-5 5 0 6 5 6 0 6 5 0 4-5 4z" fill="#c3cde2"/><path d="M9 10l5 2M22 10l-5 2" stroke-width="2.8"/><path d="M9 21l-2 5M17 21l-2 5M25 21l-2 5" stroke="#6ec8ff" stroke-width="3"/>',
  vieira: '<path d="M16 27l-4-3Q2 18 3 10q3-3 5-2 2-5 5-4 3-3 6 0 3-1 5 4 2-1 5 2 1 8-9 14z" fill="#ff9d76"/><path d="M16 24V7M13 23L8 10M19 23l5-13" fill="none"/>',
  tinta: '<path d="M16 2l8 9-2 8H10L8 11z" fill="#c79be8"/><path d="M11 19l-3 8M15 19l-1 9M18 19l1 9M21 19l3 8" fill="none" stroke-width="3"/><circle cx="13" cy="14" r="1.6" fill="#1b1230"/><circle cx="19" cy="14" r="1.6" fill="#1b1230"/>',
  polbo: '<ellipse cx="16" cy="21" rx="14" ry="7" fill="#c4935a"/><ellipse cx="16" cy="19" rx="9" ry="4" fill="#a97842" stroke-width="1.4"/><path d="M10 19q-3-9 4-13 8-4 9 2 0 4-4 3" fill="none" stroke="#1b1230" stroke-width="7"/><path d="M10 19q-3-9 4-13 8-4 9 2 0 4-4 3" fill="none" stroke="#d8567a" stroke-width="3.6"/>',
  slap: '<path d="M9 17V8q0-2 2-2t2 2V4q0-2 2-2t2 2v4-3q0-2 2-2t2 2v5-2q0-2 2-2t2 2v11q0 8-8 8-5 0-8-5l-5-8q0-3 3-2z" fill="#f3c6a5"/><path d="M29 5l-2 3M30 12h-3" fill="none"/>',
};

export function itemDrawing(id: ItemId | 'slap'): SVGSVGElement {
  return sketch(`<g stroke="#1b1230" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round">${DRAWINGS[id]}</g>`, 32, 30);
}
