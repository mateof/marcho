import { PerspectiveCamera, Vector3 } from 'three';

export const CAMERA_TILT = (58 * Math.PI) / 180;
export const UPRIGHT_TILT = (50 * Math.PI) / 180;
export const MAP_TILT = (80 * Math.PI) / 180;
export const CAMERA_FIELD = 30;

const CENTRING_TURNS = 24;
const CIRCLE_POINTS = 24;

export interface Shot {
  x: number;
  z: number;
  distance: number;
  tilt: number;
}

const towardsCamera = (tilt: number): Vector3 => new Vector3(0, Math.sin(tilt), Math.cos(tilt));
const screenUp = (tilt: number): Vector3 => new Vector3(0, Math.cos(tilt), -Math.sin(tilt));

function distanceTo(points: readonly Vector3[], aspect: number, z: number, tilt: number): number {
  const [towards, upwards] = [towardsCamera(tilt), screenUp(tilt)];
  const up = Math.tan((CAMERA_FIELD * Math.PI) / 360);
  const across = up * aspect;
  const point = new Vector3();
  return Math.max(
    ...points.map((place) => {
      point.copy(place).setZ(place.z - z);
      return point.dot(towards) + Math.max(Math.abs(point.x) / across, Math.abs(point.dot(upwards)) / up);
    }),
  );
}

function leanOfFrame(points: readonly Vector3[], aspect: number, z: number, tilt: number): number {
  const [towards, upwards] = [towardsCamera(tilt), screenUp(tilt)];
  const distance = distanceTo(points, aspect, z, tilt);
  const point = new Vector3();
  const heights = points.map((place) => {
    point.copy(place).setZ(place.z - z);
    return point.dot(upwards) / (distance - point.dot(towards));
  });
  return Math.max(...heights) + Math.min(...heights);
}

export function frameRectangle(halfWidth: number, halfDepth: number, aspect: number, tilt = CAMERA_TILT): Shot {
  const corners = [-1, 1].flatMap((x) => [-1, 1].map((z) => new Vector3(x * halfWidth, 0, z * halfDepth)));
  let low = -halfDepth;
  let high = halfDepth;
  for (let turn = 0; turn < CENTRING_TURNS; turn++) {
    const middle = (low + high) / 2;
    if (leanOfFrame(corners, aspect, middle, tilt) < 0) low = middle;
    else high = middle;
  }
  const z = (low + high) / 2;
  return { x: 0, z, distance: distanceTo(corners, aspect, z, tilt), tilt };
}

export const raceTilt = (aspect: number): number => (aspect < 1 ? UPRIGHT_TILT : CAMERA_TILT);

export function frameCircle(radius: number, aspect: number): number {
  const points = Array.from({ length: CIRCLE_POINTS }, (_, index) => {
    const turn = (index / CIRCLE_POINTS) * Math.PI * 2;
    return new Vector3(Math.cos(turn) * radius, 0, Math.sin(turn) * radius);
  });
  return distanceTo(points, aspect, 0, raceTilt(aspect));
}

export const easeJourney = (share: number): number => share * share * share * (share * (share * 6 - 15) + 10);

export function blendShots(from: Shot, to: Shot, share: number): Shot {
  const eased = easeJourney(share);
  return {
    x: from.x + (to.x - from.x) * eased,
    z: from.z + (to.z - from.z) * eased,
    distance: from.distance * (to.distance / from.distance) ** eased,
    tilt: from.tilt + (to.tilt - from.tilt) * eased,
  };
}

export interface Area {
  left: number;
  top: number;
  width: number;
  height: number;
}

const mix = (from: number, to: number, share: number): number => from + (to - from) * share;

export class CameraRig {
  readonly camera = new PerspectiveCamera(CAMERA_FIELD, 1, 5, 900);
  readonly focus = new Vector3();
  private current: Shot = { x: 0, z: 0, distance: 60, tilt: CAMERA_TILT };
  private screen: Area = { left: 0, top: 0, width: 1, height: 1 };
  private windowHeight = 1;
  private free: Area | null = null;

  get shot(): Shot {
    return this.current;
  }

  get aspect(): number {
    return this.screen.width / this.screen.height;
  }

  get unitsPerPixel(): number {
    return (2 * Math.tan((CAMERA_FIELD * Math.PI) / 360) * this.current.distance) / this.windowHeight;
  }

  get size(): readonly [width: number, height: number] {
    return [this.screen.width, this.screen.height];
  }

  get freeAspect(): number {
    const { width, height } = this.free ?? this.screen;
    return width / height;
  }

  set freeArea(area: Area | null) {
    this.free = area && area.width > 0 && area.height > 0 ? area : null;
  }

  get freeCentre(): Area {
    const { width, height } = this.screen;
    const { left, top, width: wide, height: tall } = this.free ?? this.screen;
    return { left: left + (wide - width) / 2, top: top + (tall - height) / 2, width, height };
  }

  resize(width: number, height: number): void {
    this.screen = { left: 0, top: 0, width, height };
    this.lookThrough(this.screen);
  }

  show(shot: Shot, window: Area = this.free ?? this.screen, share = 0): void {
    const { screen } = this;
    this.lookThrough({
      left: mix(screen.left, window.left, share),
      top: mix(screen.top, window.top, share),
      width: mix(screen.width, window.width, share),
      height: mix(screen.height, window.height, share),
    });
    this.current = shot;
    this.focus.set(shot.x, 0, shot.z);
    this.camera.position.copy(this.focus).addScaledVector(towardsCamera(shot.tilt), shot.distance);
    this.camera.up.set(0, 1, 0);
    this.camera.lookAt(this.focus);
    this.camera.updateMatrixWorld();
  }

  private lookThrough({ left, top, width, height }: Area): void {
    this.windowHeight = height;
    this.camera.aspect = width / height;
    this.camera.setViewOffset(width, height, -left, -top, this.screen.width, this.screen.height);
  }
}
