import { PerspectiveCamera, Vector3 } from 'three';

export const CAMERA_TILT = (58 * Math.PI) / 180;
export const MAP_TILT = (80 * Math.PI) / 180;
export const CAMERA_FIELD = 30;

const CENTRING_TURNS = 24;
const CIRCLE_POINTS = 24;
const LEAST_HALF_WIDTH = 7.2;
const UPRIGHT_PLAYER_AT = 0.46;

export interface Shot {
  x: number;
  z: number;
  distance: number;
  tilt: number;
  height?: number;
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

export function frameCircle(radius: number, aspect: number): number {
  const points = Array.from({ length: CIRCLE_POINTS }, (_, index) => {
    const turn = (index / CIRCLE_POINTS) * Math.PI * 2;
    return new Vector3(Math.cos(turn) * radius, 0, Math.sin(turn) * radius);
  });
  return distanceTo(points, aspect, 0, CAMERA_TILT);
}

export interface Ground {
  x: number;
  z: number;
}

export function areaOf(corners: readonly Ground[]): number {
  const doubled = corners.reduce((sum, { x, z }, index) => {
    const next = corners[(index + 1) % corners.length];
    return sum + x * next.z - next.x * z;
  }, 0);
  return Math.abs(doubled) / 2;
}

export function raceWindow({ width, height }: Pick<Area, 'width' | 'height'>): Area {
  return { left: 0, top: width < height ? height * (UPRIGHT_PLAYER_AT - 0.5) : 0, width, height };
}

export function frameGround(ground: number, screen: Pick<Area, 'width' | 'height'>): number {
  const rig = new CameraRig();
  rig.resize(screen.width, screen.height);
  rig.show({ x: 0, z: 0, distance: 1, tilt: CAMERA_TILT }, raceWindow(screen), 1);
  const across = (Math.tan((CAMERA_FIELD * Math.PI) / 360) * screen.width) / screen.height;
  return Math.max(Math.sqrt(ground / areaOf(rig.groundCorners())), LEAST_HALF_WIDTH / across);
}

export const easeJourney = (share: number): number => share * share * share * (share * (share * 6 - 15) + 10);

export function blendShots(from: Shot, to: Shot, share: number): Shot {
  const eased = easeJourney(share);
  return {
    x: from.x + (to.x - from.x) * eased,
    z: from.z + (to.z - from.z) * eased,
    distance: from.distance * (to.distance / from.distance) ** eased,
    tilt: from.tilt + (to.tilt - from.tilt) * eased,
    height: mix(from.height ?? 0, to.height ?? 0, eased),
  };
}

export interface Area {
  left: number;
  top: number;
  width: number;
  height: number;
}

const SCREEN_CORNERS = [[-1, 1], [1, 1], [1, -1], [-1, -1]] as const;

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

  groundCorners(): Vector3[] {
    const { camera } = this;
    return SCREEN_CORNERS.map(([x, y]) => {
      const way = new Vector3(x, y, 0.5).unproject(camera).sub(camera.position);
      return way.multiplyScalar((this.focus.y - camera.position.y) / way.y).add(camera.position);
    });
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

  show(shot: Shot, window: Area = this.free ?? this.screen, share = 0, rest: Area = this.screen): void {
    this.lookThrough({
      left: mix(rest.left, window.left, share),
      top: mix(rest.top, window.top, share),
      width: mix(rest.width, window.width, share),
      height: mix(rest.height, window.height, share),
    });
    this.current = shot;
    this.focus.set(shot.x, shot.height ?? 0, shot.z);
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
