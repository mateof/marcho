import { PerspectiveCamera, Vector3 } from 'three';

export const CAMERA_TILT = (58 * Math.PI) / 180;
export const CAMERA_FIELD = 30;

const TOWARDS_CAMERA = new Vector3(0, Math.sin(CAMERA_TILT), Math.cos(CAMERA_TILT));
const SCREEN_UP = new Vector3(0, Math.cos(CAMERA_TILT), -Math.sin(CAMERA_TILT));
const CENTRING_TURNS = 24;
const CIRCLE_POINTS = 24;

export interface Shot {
  x: number;
  z: number;
  distance: number;
}

function distanceTo(points: readonly Vector3[], aspect: number, z: number): number {
  const up = Math.tan((CAMERA_FIELD * Math.PI) / 360);
  const across = up * aspect;
  const point = new Vector3();
  return Math.max(
    ...points.map((place) => {
      point.copy(place).setZ(place.z - z);
      return point.dot(TOWARDS_CAMERA) + Math.max(Math.abs(point.x) / across, Math.abs(point.dot(SCREEN_UP)) / up);
    }),
  );
}

function tiltOfFrame(points: readonly Vector3[], aspect: number, z: number): number {
  const distance = distanceTo(points, aspect, z);
  const point = new Vector3();
  const heights = points.map((place) => {
    point.copy(place).setZ(place.z - z);
    return point.dot(SCREEN_UP) / (distance - point.dot(TOWARDS_CAMERA));
  });
  return Math.max(...heights) + Math.min(...heights);
}

export function frameRectangle(halfWidth: number, halfDepth: number, aspect: number): Shot {
  const corners = [-1, 1].flatMap((x) => [-1, 1].map((z) => new Vector3(x * halfWidth, 0, z * halfDepth)));
  let low = -halfDepth;
  let high = halfDepth;
  for (let turn = 0; turn < CENTRING_TURNS; turn++) {
    const middle = (low + high) / 2;
    if (tiltOfFrame(corners, aspect, middle) < 0) low = middle;
    else high = middle;
  }
  const z = (low + high) / 2;
  return { x: 0, z, distance: distanceTo(corners, aspect, z) };
}

export function frameCircle(radius: number, aspect: number): number {
  const points = Array.from({ length: CIRCLE_POINTS }, (_, index) => {
    const turn = (index / CIRCLE_POINTS) * Math.PI * 2;
    return new Vector3(Math.cos(turn) * radius, 0, Math.sin(turn) * radius);
  });
  return distanceTo(points, aspect, 0);
}

export function blendShots(from: Shot, to: Shot, share: number): Shot {
  const eased = share * share * share * (share * (share * 6 - 15) + 10);
  return {
    x: from.x + (to.x - from.x) * eased,
    z: from.z + (to.z - from.z) * eased,
    distance: from.distance * (to.distance / from.distance) ** eased,
  };
}

export class CameraRig {
  readonly camera = new PerspectiveCamera(CAMERA_FIELD, 1, 5, 900);
  readonly focus = new Vector3();
  private current: Shot = { x: 0, z: 0, distance: 60 };

  get shot(): Shot {
    return this.current;
  }

  get aspect(): number {
    return this.camera.aspect;
  }

  resize(width: number, height: number): void {
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
  }

  show(shot: Shot): void {
    this.current = shot;
    this.focus.set(shot.x, 0, shot.z);
    this.camera.position.copy(this.focus).addScaledVector(TOWARDS_CAMERA, shot.distance);
    this.camera.up.set(0, 1, 0);
    this.camera.lookAt(this.focus);
    this.camera.updateMatrixWorld();
  }
}
