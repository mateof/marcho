import { Vector3 } from 'three';
import { expect, it } from 'vitest';
import { Rain, RAIN_OPACITY } from '../../src/render/effects/Rain';

it('is so faint that it hides no danger', () => {
  expect(RAIN_OPACITY).toBeLessThan(0.15);
  const rain = new Rain(50, 3);
  expect(rain.mesh.material.transparent).toBe(true);
  expect(rain.mesh.material.depthWrite).toBe(false);
  expect(rain.mesh.material.fragmentShader).toContain(`vec4(color, ${RAIN_OPACITY})`);
  rain.dispose();
});

it('falls as one piece of two triangles for each drop, the same from the same seed', () => {
  const [one, same, other] = [new Rain(50, 3), new Rain(50, 3), new Rain(50, 4)];
  const seats = (rain: Rain): string => [...rain.mesh.geometry.getAttribute('seat').array].join();
  expect(one.mesh.geometry.getAttribute('position').count / 3).toBe(100);
  expect(seats(one)).toBe(seats(same));
  expect(seats(one)).not.toBe(seats(other));
  for (const rain of [one, same, other]) rain.dispose();
});

it('follows the camera and comes round without a jump', () => {
  const rain = new Rain(5, 3);
  rain.update(new Vector3(4, 1, -2), 20.25, true);
  expect(rain.mesh.material.uniforms.focus.value.toArray()).toEqual([4, 1, -2]);
  expect(rain.mesh.material.uniforms.seconds.value).toBeCloseTo(0.25);
  rain.update(new Vector3(), 21, false);
  expect(rain.mesh.visible).toBe(false);
  rain.dispose();
});
