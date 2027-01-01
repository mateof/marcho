import { type InstancedBufferGeometry, Matrix4, Vector3 } from 'three';
import { MARK_HEIGHT, MARK_KINDS, type MarkKind } from '../../src/render/tricks/FloorMarks';
import type { ShapeId } from '../../src/render/tricks/Props';
import type { TrickStage } from '../../src/render/tricks/TrickStage';

export interface DrawnProp {
  id: ShapeId;
  triangles: number;
  at: Vector3;
  matrix: Matrix4;
}

export function drawnProps(stage: TrickStage): DrawnProp[] {
  const props = stage['props'];
  const [mesh, shown] = [props.mesh, props['shown']];
  const names = new Map([...props['cuts']].flatMap(([name, { whole, bare }]) => [[whole.id, { name, triangles: whole.triangles }], [bare.id, { name, triangles: bare.triangles }]] as const));
  return Array.from({ length: shown }, (_, slot) => {
    const matrix = mesh.getMatrixAt(slot, new Matrix4());
    const { name, triangles } = names.get(mesh.getGeometryIdAt(slot))!;
    return { id: name, triangles, at: new Vector3().setFromMatrixPosition(matrix), matrix };
  });
}

export function drawnMarks(stage: TrickStage): { kind: MarkKind; x: number; z: number; share: number; phase: number }[] {
  const geometry = stage['marks'].mesh.geometry as InstancedBufferGeometry;
  const [place, look] = [geometry.getAttribute('place'), geometry.getAttribute('look')];
  return Array.from({ length: geometry.instanceCount }, (_, mark) => ({ kind: MARK_KINDS[look.getX(mark)], x: place.getX(mark), z: place.getY(mark), share: look.getY(mark), phase: look.getZ(mark) }));
}

export function pointOnMark(stage: TrickStage, mark: number, asideX: number, asideZ: number): Vector3 {
  const geometry = stage['marks'].mesh.geometry;
  const [place, lie] = [geometry.getAttribute('place'), geometry.getAttribute('lie')];
  return new Vector3(place.getX(mark) + asideX, MARK_HEIGHT + lie.getX(mark) + asideX * lie.getY(mark) + asideZ * lie.getZ(mark), place.getY(mark) + asideZ);
}
