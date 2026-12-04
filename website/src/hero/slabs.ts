import { BoxGeometry, BufferAttribute, BufferGeometry, Color, EdgesGeometry, Group, LineBasicMaterial, LineSegments, Mesh, MeshBasicMaterial } from "three";
import { type Layer, layerHeights, slabDepth, slabWidth } from "./story";

export type Slab = {
  readonly layer: Layer;
  readonly group: Group;
  readonly update: (options: { readonly focus: number; readonly intro: number; readonly lift: number }) => void;
};

const quiet = new Color(0x4b2fb0);
const bright = new Color(0xb6a2ee);
const paper = new Color(0xece5d8);

function gridLines(): LineSegments {
  const columns = 12;
  const rows = 4;
  const positions: number[] = [];
  for (let column = 1; column < columns; column += 1) {
    const x = -slabWidth / 2 + (column * slabWidth) / columns;
    positions.push(x, 0.05, -slabDepth / 2, x, 0.05, slabDepth / 2);
  }
  for (let row = 1; row < rows; row += 1) {
    const z = -slabDepth / 2 + (row * slabDepth) / rows;
    positions.push(-slabWidth / 2, 0.05, z, slabWidth / 2, 0.05, z);
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new BufferAttribute(new Float32Array(positions), 3));
  return new LineSegments(geometry, new LineBasicMaterial({ color: 0x2c2440, transparent: true, opacity: 0.9 }));
}

export function makeSlab(layer: Layer): Slab {
  const geometry = new BoxGeometry(slabWidth, 0.08, slabDepth);
  const face = new MeshBasicMaterial({ color: 0x16131f, transparent: true, opacity: 0.9 });
  const body = new Mesh(geometry, face);
  body.renderOrder = 1;
  const shadowFace = new MeshBasicMaterial({ color: 0x4b2fb0, transparent: true, opacity: 0.5 });
  const shadow = new Mesh(geometry, shadowFace);
  shadow.position.set(0.16, -0.12, 0.16);
  const edges = new LineBasicMaterial({ color: 0x4b2fb0, transparent: true, opacity: 0.9 });
  const outline = new LineSegments(new EdgesGeometry(geometry), edges);
  outline.renderOrder = 2;
  const grid = gridLines();
  grid.renderOrder = 2;
  const group = new Group();
  group.add(shadow, body, grid, outline);
  group.position.y = layerHeights[layer];
  const baseColor = layer === "agents" ? paper : quiet;
  return {
    layer,
    group,
    update: (options) => {
      group.position.y = layerHeights[layer] + options.lift * options.focus;
      face.opacity = (0.78 + 0.16 * options.focus) * options.intro;
      shadowFace.opacity = (0.35 + 0.3 * options.focus) * options.intro;
      edges.color.copy(baseColor).lerp(bright, options.focus);
      edges.opacity = (0.55 + 0.45 * options.focus) * options.intro;
    },
  };
}

export function makePosts(): LineSegments {
  const bottom = layerHeights.agents;
  const top = layerHeights.run;
  const corners = [
    [-slabWidth / 2, -slabDepth / 2],
    [slabWidth / 2, -slabDepth / 2],
    [-slabWidth / 2, slabDepth / 2],
    [slabWidth / 2, slabDepth / 2],
  ] as const;
  const positions = corners.flatMap(([x, z]) => [x, bottom, z, x, top, z]);
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new BufferAttribute(new Float32Array(positions), 3));
  const posts = new LineSegments(geometry, new LineBasicMaterial({ color: 0x9a7bff, transparent: true, opacity: 0.28 }));
  posts.renderOrder = 0;
  return posts;
}
