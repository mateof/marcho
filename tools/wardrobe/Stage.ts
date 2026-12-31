import { BoxGeometry, CircleGeometry, Color, DirectionalLight, Group, HemisphereLight, Mesh, MeshLambertMaterial, PCFShadowMap, PerspectiveCamera, Scene, WebGLRenderer } from 'three';

export interface View {
  label: string;
  width: number;
  height: number;
  pixels?: number;
}

export const VIEWS: Record<string, View> = {
  close: { label: 'De preto', width: 900, height: 900 },
  small: { label: 'Xogo 360x640', width: 360, height: 640, pixels: 54 },
  phone: { label: 'Xogo 390x844', width: 390, height: 844, pixels: 59 },
  desktop: { label: 'Xogo 1280x800', width: 1280, height: 800, pixels: 145 },
};

export const GAME_ANGLE = (58 * Math.PI) / 180;
const FIELD = 30;
const SEEN_HEIGHT = 1.05;

export function gameDistance({ height, pixels }: View): number {
  if (!pixels) throw new Error('This view does not use the game camera');
  return (height * SEEN_HEIGHT) / (2 * Math.tan((FIELD * Math.PI) / 360) * pixels);
}

export class Stage {
  readonly scene = new Scene();
  readonly camera = new PerspectiveCamera(FIELD, 1, 0.1, 80);
  readonly renderer: WebGLRenderer;
  private readonly set = new Group();
  private readonly sun = new DirectionalLight(0xffe2b8, 2.5);

  constructor(canvas: HTMLCanvasElement) {
    this.renderer = new WebGLRenderer({ canvas, antialias: true });
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = PCFShadowMap;
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    this.sun.position.set(-3.2, 4.8, 4);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(1024, 1024);
    this.sun.shadow.normalBias = 0.02;
    Object.assign(this.sun.shadow.camera, { left: -5, right: 5, top: 5, bottom: -5 });
    const back = new DirectionalLight(0xb79bff, 1.2);
    back.position.set(2.5, 2, -3);
    this.scene.add(new HemisphereLight(0xfff0e0, 0x8a70c8, 1.9), this.sun, back, this.set);
  }

  show(view: View): void {
    this.renderer.setSize(view.width, view.height);
    this.camera.aspect = view.width / view.height;
    this.set.clear();
    if (view.pixels) {
      const distance = gameDistance(view);
      this.camera.position.set(0, Math.sin(GAME_ANGLE) * distance + 0.6, Math.cos(GAME_ANGLE) * distance);
      this.camera.lookAt(0, 0.6, 0);
      this.streets();
    } else {
      this.camera.position.set(0.3, 1.5, 4.4);
      this.camera.lookAt(0, 0.88, 0);
      this.floor(0x8a74c4, 0x6b56a8);
    }
    this.camera.updateProjectionMatrix();
  }

  render(): void {
    this.renderer.render(this.scene, this.camera);
  }

  private floor(color: number, sky: number): void {
    this.scene.background = new Color(sky);
    const floor = new Mesh(new CircleGeometry(30, 48), new MeshLambertMaterial({ color }));
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    this.set.add(floor);
  }

  private streets(): void {
    this.floor(0xebdcc8, 0x2a1d47);
    const wall = new MeshLambertMaterial({ color: 0x8a3f5c });
    const cap = new MeshLambertMaterial({ color: 0xc9748f });
    for (let row = -4; row <= 4; row++) {
      if (row % 2 === 0) continue;
      for (const side of [-1, 1]) {
        const block = new Mesh(new BoxGeometry(5, 0.9, 0.5), wall);
        block.position.set(side * 3.25, 0.45, row * 1.5);
        block.castShadow = true;
        block.receiveShadow = true;
        const top = new Mesh(new BoxGeometry(5.04, 0.06, 0.54), cap);
        top.position.set(side * 3.25, 0.93, row * 1.5);
        this.set.add(block, top);
      }
    }
  }
}
