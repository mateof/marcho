import { type Camera, Frustum, Matrix4, Vector3 } from 'three';

export const BODY_ROOM = 2.4;

export class Vision {
  private readonly frustum = new Frustum();
  private readonly spot = new Vector3();
  private hasLooked = false;

  look(camera: Camera): void {
    camera.updateMatrixWorld();
    this.frustum.setFromProjectionMatrix(new Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
    this.hasLooked = true;
  }

  sees(x: number, z: number, margin = 0): boolean {
    if (!this.hasLooked) return true;
    this.spot.set(x, 0, z);
    return this.frustum.planes.every((plane) => plane.distanceToPoint(this.spot) >= -margin);
  }
}
