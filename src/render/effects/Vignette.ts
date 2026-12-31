import { Mesh, PlaneGeometry, ShaderMaterial } from 'three';
import { INK_HEAD, inkUniform } from '../core/ink';
import { Owned } from '../core/Owned';

const CLEAR = 0.7;
const AT_EDGES = 0.35;
const AT_CORNERS = 0.55;

const FRAGMENT = `
${INK_HEAD}
uniform float share;
varying vec2 vSpot;
void main() {
  vec2 near = smoothstep(${CLEAR.toFixed(2)}, 1.0, abs(vSpot));
  float dusk = ${AT_EDGES.toFixed(2)} * (near.x + near.y) - ${(AT_EDGES * 2 - AT_CORNERS).toFixed(2)} * near.x * near.y;
  gl_FragColor = vec4(inkColor, dusk * share);
  #include <colorspace_fragment>
}`;

export class Vignette {
  readonly mesh: Mesh<PlaneGeometry, ShaderMaterial>;
  private readonly owned = new Owned();

  constructor() {
    const material = this.owned.keep(
      new ShaderMaterial({
        vertexShader: 'varying vec2 vSpot;\nvoid main() {\n  vSpot = position.xy;\n  gl_Position = vec4(position.xy, 0.0, 1.0);\n}',
        fragmentShader: FRAGMENT,
        transparent: true,
        depthTest: false,
        depthWrite: false,
        uniforms: { ...inkUniform(), share: { value: 0 } },
      }),
    );
    this.mesh = new Mesh(this.owned.keep(new PlaneGeometry(2, 2)), material);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 12;
  }

  set share(share: number) {
    this.mesh.visible = share > 0;
    this.mesh.material.uniforms.share.value = share;
  }

  dispose(): void {
    this.mesh.removeFromParent();
    this.owned.dispose();
  }
}
