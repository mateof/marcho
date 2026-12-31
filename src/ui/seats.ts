import { sketch } from './drawings/sketch';

export interface SeatStyle {
  color: string;
  dash: readonly number[];
  shape: string;
}

export const SEATS: readonly SeatStyle[] = [
  { color: '#ff6b3d', dash: [], shape: '<path d="M10 3 18 17H2z"/>' },
  { color: '#5fe3c0', dash: [1.6, 1.5], shape: '<circle cx="10" cy="10" r="7.5"/>' },
  { color: '#ffd34d', dash: [0.1, 1.5], shape: '<path d="M3 3h14v14H3z"/>' },
  { color: '#b79bff', dash: [2.4, 0.9, 0.5, 0.9], shape: '<path d="m10 1 9 9-9 9-9-9z"/>' },
];

export function seatStyle(seat: number): SeatStyle {
  return SEATS[seat % SEATS.length];
}

export function seatMark(seat: number): SVGSVGElement {
  const { color, shape } = seatStyle(seat);
  const mark = sketch(shape, 20, 20);
  mark.setAttribute('class', 'seat-mark');
  mark.style.fill = color;
  return mark;
}
