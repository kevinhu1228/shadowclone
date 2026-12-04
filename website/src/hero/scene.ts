import { AmbientLight, BufferGeometry, Group, Line, LineBasicMaterial, Mesh, MeshBasicMaterial, PerspectiveCamera, PlaneGeometry, Scene, Vector3, WebGLRenderer } from "three";
import { driftField } from "./atmosphere";
import type { Frame } from "./frame";
import { type Slab, makePosts, makeSlab } from "./slabs";
import { type Chip, chips, type Layer, layerHeights } from "./story";

export type ScreenPoint = { readonly x: number; readonly y: number; readonly visible: boolean };

export type HeroScene = {
  readonly render: (options: { readonly frame: Frame; readonly pointerX: number; readonly pointerY: number }) => ReadonlyMap<string, ScreenPoint>;
  readonly resize: (options: { readonly width: number; readonly height: number }) => void;
  readonly dispose: () => void;
};

type Spark = { readonly dot: Mesh; readonly trail: Line };

const fieldOfView = 34;
const elevation = (25 * Math.PI) / 180;
const baseYaw = -0.3;
const halfWidth = 4.55;
const compactHalfWidth = 4.45;
const compactWidth = 520;
const halfHeight = 4.1;
const lift = 0.14;
const sparkCount = 8;
const layers: readonly Layer[] = ["agents", "know", "work", "run"];

function makeSpark(): Spark {
  const dot = new Mesh(new PlaneGeometry(0.2, 0.2), new MeshBasicMaterial({ color: 0xffffff, transparent: true, depthTest: false }));
  dot.renderOrder = 5;
  const trail = new Line(
    new BufferGeometry().setFromPoints([new Vector3(), new Vector3()]),
    new LineBasicMaterial({ color: 0xb6a2ee, transparent: true, opacity: 0.85, depthTest: false }),
  );
  trail.renderOrder = 4;
  return { dot, trail };
}

function anchorOf(options: { readonly chip: Chip; readonly frame: Frame; readonly target: Vector3 }): Vector3 {
  const height = layerHeights[options.chip.layer] + lift * options.frame.focus(options.chip.layer) + 0.06;
  return options.target.set(options.chip.x, height, options.chip.z);
}

export function createHeroScene(options: { readonly canvas: HTMLCanvasElement; readonly pixelRatio: number }): HeroScene {
  const renderer = new WebGLRenderer({ canvas: options.canvas, antialias: true, alpha: true, powerPreference: "low-power" });
  renderer.setPixelRatio(options.pixelRatio);
  const scene = new Scene();
  const camera = new PerspectiveCamera(fieldOfView, 1, 0.1, 80);
  scene.add(new AmbientLight(0xffffff, 1));
  const tilt = new Group();
  scene.add(tilt);
  const world = new Group();
  tilt.add(world);
  const drift = driftField({ count: 120, spread: 7 });
  scene.add(drift);
  const slabs: readonly Slab[] = layers.map((layer) => makeSlab(layer));
  for (const slab of slabs) world.add(slab.group);
  world.add(makePosts());
  const sparks = Array.from({ length: sparkCount }, makeSpark);
  for (const spark of sparks) world.add(spark.trail, spark.dot);
  const byId = new Map(chips.map((chip) => [chip.id, chip]));
  const from = new Vector3();
  const to = new Vector3();
  const point = new Vector3();
  let yaw = baseYaw;

  function placeSparks(frame: Frame): void {
    sparks.forEach((spark, index) => {
      const pulse = frame.pulses[index];
      const start = pulse ? byId.get(pulse.from) : undefined;
      const end = pulse ? byId.get(pulse.to) : undefined;
      const active = pulse !== undefined && start !== undefined && end !== undefined;
      spark.dot.visible = active;
      spark.trail.visible = active;
      if (!active) return;
      anchorOf({ chip: start, frame, target: from });
      anchorOf({ chip: end, frame, target: to });
      point.copy(from).lerp(to, pulse.progress);
      spark.dot.position.copy(point);
      spark.dot.quaternion.copy(world.quaternion).invert().multiply(camera.quaternion);
      spark.dot.rotateZ(Math.PI / 4);
      spark.trail.geometry.setFromPoints([from, point]);
    });
  }

  function project(frame: Frame): ReadonlyMap<string, ScreenPoint> {
    const width = renderer.domElement.clientWidth;
    const height = renderer.domElement.clientHeight;
    const points = new Map<string, ScreenPoint>();
    for (const chip of chips) {
      anchorOf({ chip, frame, target: point });
      point.applyMatrix4(world.matrixWorld).project(camera);
      points.set(chip.id, { x: ((point.x + 1) / 2) * width, y: ((1 - point.y) / 2) * height, visible: point.z < 1 });
    }
    return points;
  }

  function render(input: { readonly frame: Frame; readonly pointerX: number; readonly pointerY: number }): ReadonlyMap<string, ScreenPoint> {
    const { frame } = input;
    world.rotation.y = yaw + Math.sin(frame.seconds * 0.25) * 0.05 + input.pointerX * 0.1;
    tilt.rotation.x = input.pointerY * 0.04;
    world.scale.setScalar(0.94 + 0.06 * frame.intro);
    drift.rotation.y = frame.seconds * 0.02 + input.pointerX * 0.08;
    for (const slab of slabs) slab.update({ focus: frame.focus(slab.layer), intro: frame.intro, lift });
    scene.updateMatrixWorld();
    placeSparks(frame);
    renderer.render(scene, camera);
    return project(frame);
  }

  return {
    render,
    resize: (size) => {
      renderer.setSize(size.width, size.height, false);
      camera.aspect = size.width / Math.max(size.height, 1);
      const compact = size.width < compactWidth;
      yaw = compact ? -0.06 : baseYaw;
      const tangent = Math.tan(((fieldOfView / 2) * Math.PI) / 180);
      const width = compact ? compactHalfWidth : halfWidth;
      const distance = Math.max(halfHeight / tangent, width / (tangent * camera.aspect)) * 1.04;
      camera.position.set(0, Math.sin(elevation) * distance, Math.cos(elevation) * distance);
      camera.lookAt(0, -0.25, 0);
      camera.updateProjectionMatrix();
    },
    dispose: () => renderer.dispose(),
  };
}
