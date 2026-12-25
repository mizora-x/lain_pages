import * as THREE from "three";
import { type Arrangement, BOARD, CASE, type Prop, type PropName } from "./arrange";
import type { Library } from "./bookModel";
import {
  box,
  canvasTexture,
  floorTexture,
  lathe,
  plasterTexture,
  rng,
  rod,
  rugTexture,
  woodTexture,
} from "./materials";
import { rainWindow } from "./rainWindow";

type Point = [number, number, number];
export type BookMesh = THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>;

const WINDOW = { x: 1.42, y: 1.62, w: 1.16, h: 1.02 };

function screenTexture(models: Library["models"]) {
  const count = (status: string) =>
    String(models.filter(({ book }) => book.status === status).length).padStart(4);
  return canvasTexture(512, 384, (g) => {
    g.fillStyle = "#04110d";
    g.fillRect(0, 0, 512, 384);
    g.fillStyle = "#79f0c0";
    g.font = "22px monospace";
    [
      "mizora.dev:~/reading$ ls",
      "",
      `  unread  ${count("to_read")}`,
      `  reading ${count("reading")}`,
      `  done    ${count("done")}`,
      "",
      "present day,",
      "present time_",
    ].forEach((line, i) => {
      g.fillText(line, 34, 62 + i * 36);
    });
    g.fillStyle = "rgba(0,0,0,.34)";
    for (let y = 0; y < 384; y += 4) g.fillRect(0, y, 512, 2);
  });
}

/** Builds the furnished, lit study around the arranged books. */
export function buildRoom(
  { models, atlas }: Library,
  { bays, spots, props }: Arrangement,
  sky: THREE.Texture,
  small: boolean,
) {
  const scene = new THREE.Scene();
  const walnut = new THREE.MeshStandardMaterial({
    map: woodTexture("#553d2c", "#1e140d", "#8d6f52"),
    roughness: 0.52,
  });
  walnut.bumpMap = walnut.map;
  walnut.bumpScale = 0.5;
  const oak = new THREE.MeshStandardMaterial({
    map: woodTexture("#8a5c36", "#3c2210", "#c59a66", 19),
    roughness: 0.46,
  });
  oak.bumpMap = oak.map;
  oak.bumpScale = 0.4;
  const std = (
    color: string,
    roughness = 0.6,
    metalness = 0,
    more: THREE.MeshStandardMaterialParameters = {},
  ) => new THREE.MeshStandardMaterial({ color, roughness, metalness, ...more });
  const black = std("#17181a", 0.38, 0.5);
  const brass = std("#b98d4c", 0.32, 0.95);
  const cream = std("#d9d0bb", 0.55);
  // The left wall and the floor lamp move out as the bookcase grows.
  const caseLeft = CASE.right - BOARD - bays * CASE.bay;
  const xl = caseLeft - 0.48;
  const xr = 2.5;
  const roomWidth = xr - xl;
  const roomX = (xl + xr) / 2;
  const wallMap = plasterTexture("#5b6158");
  wallMap.repeat.set(3, 2);
  const wall = new THREE.MeshStandardMaterial({
    map: wallMap,
    roughness: 0.94,
    bumpMap: wallMap,
    bumpScale: 0.6,
  });
  const trim = std("#c9c2b2", 0.6);
  const add = (...objects: THREE.Object3D[]) => scene.add(...objects);

  // Floor, walls and ceiling
  const fmap = floorTexture();
  fmap.repeat.set((2.6 * roomWidth) / 4.6, 2.6);
  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(roomWidth, 4.6),
    new THREE.MeshStandardMaterial({ map: fmap, roughness: 0.42, bumpMap: fmap, bumpScale: 0.7 }),
  );
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(roomX, 0, 2.3);
  floor.receiveShadow = true;
  add(floor);
  const plane = (w: number, h: number, x: number, y: number, z: number, ry: number) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), wall);
    m.position.set(x, y, z);
    m.rotation.y = ry;
    m.receiveShadow = true;
    add(m);
    return m;
  };
  const W = WINDOW;
  const H = 2.6;
  // The back wall is four pieces around the window
  const part = (x0: number, x1: number, y0: number, y1: number) => {
    const m = plane(x1 - x0, y1 - y0, (x0 + x1) / 2, (y0 + y1) / 2, 0, 0);
    const uv = m.geometry.attributes.uv;
    for (let i = 0; i < uv.count; i++)
      uv.setXY(i, (x0 + uv.getX(i) * (x1 - x0)) / 4.6, (y0 + uv.getY(i) * (y1 - y0)) / H);
  };
  part(xl, W.x - W.w / 2, 0, H);
  part(W.x + W.w / 2, xr, 0, H);
  part(W.x - W.w / 2, W.x + W.w / 2, 0, W.y - W.h / 2);
  part(W.x - W.w / 2, W.x + W.w / 2, W.y + W.h / 2, H);
  plane(4.6, H, xl, H / 2, 2.3, Math.PI / 2);
  plane(4.6, H, xr, H / 2, 2.3, -Math.PI / 2);
  const ceil = new THREE.Mesh(new THREE.PlaneGeometry(roomWidth, 4.6), std("#8d8a80", 0.95));
  ceil.rotation.x = Math.PI / 2;
  ceil.position.set(roomX, H, 2.3);
  add(ceil);
  add(
    box(roomWidth, 0.09, 0.016, trim, roomX, 0.045, 0.008),
    box(roomWidth, 0.05, 0.03, trim, roomX, H - 0.025, 0.015),
  );
  const sideTrim = box(0.016, 0.09, 4.6, trim, xl + 0.008, 0.045, 2.3);
  add(sideTrim);

  // Window
  const rain = rainWindow(sky);
  const glass = new THREE.Mesh(new THREE.PlaneGeometry(W.w, W.h), rain);
  glass.position.set(W.x, W.y, -0.07);
  add(glass);
  const f = 0.045;
  for (const [w, h, d, x, y, z] of [
    [W.w + 0.16, 0.07, 0.05, 0, W.h / 2 + 0.035, 0.012],
    [W.w + 0.24, 0.035, 0.17, 0, -W.h / 2 - 0.018, 0.045],
    [0.07, W.h, 0.05, -W.w / 2 - 0.035, 0, 0.012],
    [0.07, W.h, 0.05, W.w / 2 + 0.035, 0, 0.012],
    [W.w, f, 0.05, 0, W.h / 2 - f / 2, -0.035],
    [W.w, f, 0.05, 0, -W.h / 2 + f / 2, -0.035],
    [f, W.h, 0.05, -W.w / 2 + f / 2, 0, -0.035],
    [f, W.h, 0.05, W.w / 2 - f / 2, 0, -0.035],
    [f * 0.8, W.h, 0.05, 0, 0, -0.035],
    [W.w, f * 0.55, 0.04, 0, 0.14, -0.035],
  ])
    add(box(w, h, d, trim, W.x + x, W.y + y, z));
  // Curtains
  const cloth = std("#5b4334", 0.95, 0, { side: THREE.DoubleSide });
  for (const [cx, cw] of [
    [W.x - W.w / 2 - 0.1, 0.25],
    [W.x + W.w / 2 + 0.13, 0.32],
  ]) {
    const g = new THREE.PlaneGeometry(cw, 1.42, 90, 14);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const u = p.getX(i) / cw;
      const v = p.getY(i) / 1.42 + 0.5;
      p.setZ(i, Math.sin(u * 42 + v * 0.7) * (0.017 + 0.012 * (1 - v)) + Math.sin(u * 17) * 0.01);
      p.setX(i, p.getX(i) * (1 + (1 - v) * 0.1));
    }
    g.computeVertexNormals();
    const m = new THREE.Mesh(g, cloth);
    m.position.set(cx, 1.55, 0.1);
    m.castShadow = m.receiveShadow = true;
    add(m);
  }
  add(rod([0.62, 2.29, 0.1], [2.22, 2.29, 0.1], 0.011, brass));

  // Bookcase
  const height = CASE.base + CASE.rows * CASE.pitch + BOARD;
  const width = CASE.right - caseLeft;
  const middle = (caseLeft + CASE.right) / 2;
  const back = height - CASE.base;
  add(box(width - 0.01, back, 0.012, walnut, middle, CASE.base + back / 2, 0.012));
  for (let i = 0; i <= bays; i++) {
    const x = caseLeft + BOARD / 2 + i * CASE.bay;
    add(box(BOARD, height, CASE.depth, walnut, x, height / 2, CASE.depth / 2));
  }
  for (let i = 0; i <= CASE.rows; i++) {
    const over = i === CASE.rows ? 0.03 : 0;
    const y = CASE.base + i * CASE.pitch + BOARD / 2;
    const depth = CASE.depth + over;
    add(box(width - 0.004 + over, BOARD, depth - 0.006, walnut, middle, y, depth / 2));
  }
  add(box(width - 0.05, CASE.base, 0.016, walnut, middle, CASE.base / 2, CASE.depth - 0.03));

  // Desk
  const dx = 1.58;
  const dw = 1.5;
  add(box(dw, 0.032, 0.62, oak, dx, 0.728, 0.34, 0.006));
  add(
    box(dw - 0.1, 0.09, 0.02, oak, dx, 0.667, 0.6),
    box(dw - 0.1, 0.09, 0.02, oak, dx, 0.667, 0.08),
  );
  for (const x of [-1, 1])
    for (const z of [0.09, 0.59])
      add(
        rod(
          [dx + x * (dw / 2 - 0.06), 0.712, z],
          [dx + x * (dw / 2 - 0.03), 0, z + (z > 0.3 ? 0.02 : -0.02)],
          0.013,
          oak,
          0.021,
        ),
      );
  for (const x of [1.3, 1.86]) add(rod([x, 0.667, 0.608], [x, 0.667, 0.628], 0.011, brass));

  // Chair
  const chair = new THREE.Group();
  chair.add(box(0.42, 0.028, 0.4, oak, 0, 0.44, 0, 0.012));
  chair.add(box(0.38, 0.03, 0.36, std("#39453f", 0.95), 0, 0.466, 0, 0.014));
  for (const x of [-0.18, 0.18]) {
    chair.add(rod([x, 0.43, -0.17], [x * 1.12, 0, -0.2], 0.012, oak, 0.017));
    chair.add(rod([x * 1.12, 0, 0.21], [x, 0.44, 0.17], 0.017, oak, 0.014));
    chair.add(rod([x, 0.44, 0.17], [x * 1.02, 0.84, 0.23], 0.012, oak, 0.015));
    chair.add(rod([x * 1.06, 0.2, -0.185], [x * 1.06, 0.2, 0.19], 0.009, oak));
  }
  chair.add(
    box(0.41, 0.085, 0.016, oak, 0, 0.8, 0.225, 0.008),
    box(0.38, 0.03, 0.013, oak, 0, 0.63, 0.198, 0.006),
  );
  chair.position.set(1.72, 0, 1.02);
  chair.rotation.y = -0.45;
  add(chair);

  // Rug
  const rug = new THREE.Mesh(
    new THREE.BoxGeometry(2.1, 0.012, 1.45),
    new THREE.MeshStandardMaterial({ map: rugTexture(), roughness: 1 }),
  );
  rug.position.set(middle + 0.31, 0.006, 1.55);
  rug.rotation.y = 0.03;
  rug.receiveShadow = true;
  add(rug);

  // On the desk: lamp, CRT, mug and an open notebook
  const lamp = new THREE.Vector3(1.03, 0.744, 0.2);
  add(
    lathe(
      [
        [0, 0],
        [0.085, 0],
        [0.085, 0.012],
        [0.02, 0.022],
        [0, 0.022],
      ],
      black,
      lamp.x,
      lamp.y,
      lamp.z,
    ),
  );
  const elbow: [number, number, number] = [lamp.x - 0.1, lamp.y + 0.32, lamp.z - 0.05];
  const head: [number, number, number] = [lamp.x + 0.12, lamp.y + 0.51, lamp.z + 0.1];
  add(rod([lamp.x, lamp.y + 0.02, lamp.z], elbow, 0.006, brass), rod(elbow, head, 0.006, brass));
  const joint = new THREE.Mesh(new THREE.SphereGeometry(0.013, 20, 14), brass);
  joint.position.set(...elbow);
  add(joint);
  const shade = lathe(
    [
      [0.022, 0.1],
      [0.028, 0.085],
      [0.04, 0.07],
      [0.088, 0],
      [0.086, 0],
      [0.037, 0.068],
      [0.02, 0.09],
    ],
    std("#1f3a33", 0.35, 0.3, { side: THREE.DoubleSide }),
    head[0],
    head[1] - 0.065,
    head[2],
  );
  shade.rotation.set(0.24, 0, 0.3);
  add(shade);
  const bulb = new THREE.Mesh(
    new THREE.SphereGeometry(0.024, 20, 16),
    new THREE.MeshBasicMaterial({ color: new THREE.Color(9, 5.2, 2.3) }),
  );
  bulb.position.set(head[0] + 0.012, head[1] - 0.038, head[2] + 0.006);
  add(bulb);

  const crt = new THREE.Group();
  const shell = std("#b9b09a", 0.55);
  crt.add(
    box(0.36, 0.32, 0.05, shell, 0, 0.19, 0.13, 0.014),
    box(0.31, 0.27, 0.24, shell, 0, 0.18, 0, 0.03),
    box(0.24, 0.03, 0.22, shell, 0, 0.015, 0.03, 0.01),
  );
  crt.add(box(0.306, 0.236, 0.012, std("#2b2a27", 0.5), 0, 0.206, 0.152, 0.01));
  const tube = new THREE.PlaneGeometry(0.276, 0.207, 16, 12);
  const tp = tube.attributes.position;
  for (let i = 0; i < tp.count; i++)
    tp.setZ(i, 0.012 * (1 - (tp.getX(i) / 0.15) ** 2 * 0.6 - (tp.getY(i) / 0.11) ** 2 * 0.4));
  tube.computeVertexNormals();
  const st = screenTexture(models);
  const screen = new THREE.Mesh(
    tube,
    new THREE.MeshStandardMaterial({
      color: "#050807",
      roughness: 0.12,
      emissive: "#fff",
      emissiveMap: st,
      emissiveIntensity: 1.5,
    }),
  );
  screen.position.set(0, 0.206, 0.153);
  crt.add(
    screen,
    box(
      0.012,
      0.006,
      0.006,
      std("#111", 0.4, 0, { emissive: "#7dffb0", emissiveIntensity: 0.9 }),
      0.13,
      0.05,
      0.157,
      0.001,
    ),
  );
  crt.position.set(1.96, 0.744, 0.27);
  crt.rotation.y = -0.34;
  add(crt);

  const mug = std("#e9e2d2", 0.25);
  add(
    lathe(
      [
        [0, 0],
        [0.036, 0],
        [0.04, 0.006],
        [0.041, 0.088],
        [0.038, 0.088],
        [0.036, 0.01],
        [0, 0.008],
      ],
      mug,
      1.66,
      0.744,
      0.46,
    ),
  );
  const coffee = new THREE.Mesh(new THREE.CircleGeometry(0.037, 32), std("#1b0d06", 0.08));
  coffee.rotation.x = -Math.PI / 2;
  coffee.position.set(1.66, 0.818, 0.46);
  const ear = new THREE.Mesh(new THREE.TorusGeometry(0.024, 0.0055, 12, 28), mug);
  ear.position.set(1.707, 0.79, 0.468);
  ear.castShadow = true;
  add(coffee, ear);
  const paper = std("#efe7d3", 0.9);
  for (const s of [-1, 1]) {
    const g = new THREE.PlaneGeometry(0.135, 0.19, 14, 1);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++)
      p.setZ(i, 0.013 * Math.sin(((p.getX(i) * -s) / 0.135 + 0.5) * Math.PI * 0.85 + 0.35));
    g.computeVertexNormals();
    const m = new THREE.Mesh(g, paper);
    m.rotation.set(-Math.PI / 2, 0, 0.12);
    m.position.set(1.53 + s * 0.067, 0.746, 0.5 - s * 0.008);
    m.castShadow = m.receiveShadow = true;
    add(m);
  }
  add(rod([1.42, 0.75, 0.6], [1.55, 0.75, 0.62], 0.0038, black));

  // Paper floor lamp
  const akari = new THREE.Group();
  const lantern = new THREE.SphereGeometry(0.2, 48, 60);
  const lp = lantern.attributes.position;
  for (let i = 0; i < lp.count; i++) {
    const k = 1 + 0.012 * Math.cos((lp.getY(i) / 0.2) * 62);
    lp.setXYZ(i, lp.getX(i) * k, lp.getY(i) * 0.94, lp.getZ(i) * k);
  }
  lantern.computeVertexNormals();
  const glow = new THREE.Mesh(
    lantern,
    new THREE.MeshStandardMaterial({
      color: "#efe0c0",
      emissive: "#ffb469",
      emissiveIntensity: 1.55,
      roughness: 1,
    }),
  );
  glow.position.y = 1.62;
  akari.add(
    glow,
    rod([0, 0.02, 0], [0, 1.43, 0], 0.008, black),
    lathe(
      [
        [0, 0],
        [0.13, 0],
        [0.13, 0.012],
        [0, 0.018],
      ],
      black,
      0,
      0,
      0,
    ),
  );
  akari.position.set(caseLeft - 0.2, 0, 0.74);
  add(akari);

  // Books
  const bookMaterial = new THREE.MeshStandardMaterial({ map: atlas, roughness: 0.5 });
  const meshes = new Map<number, BookMesh>();
  for (const model of models) {
    const spot = spots.get(model);
    if (!spot) continue;
    const mesh: BookMesh = new THREE.Mesh(model.geometry, bookMaterial);
    mesh.position.copy(spot.position);
    mesh.quaternion.copy(spot.quaternion);
    mesh.castShadow = mesh.receiveShadow = true;
    meshes.set(model.book.id, mesh);
    add(mesh);
  }

  // Things kept on the shelves
  const make: Record<PropName, (p: Prop) => void> = {
    globe: (p) => {
      const t = canvasTexture(512, 256, (g) => {
        g.fillStyle = "#3d5a63";
        g.fillRect(0, 0, 512, 256);
        const r = rng(3);
        g.fillStyle = "#b79a63";
        for (let k = 0; k < 9; k++) {
          const [ox, oy] = [r() * 512, 60 + r() * 130];
          for (let i = 0; i < 26; i++) {
            g.beginPath();
            g.arc(ox + (r() - 0.5) * 80, oy + (r() - 0.5) * 60, 5 + r() * 15, 0, 7);
            g.fill();
          }
        }
      });
      const ball = new THREE.Mesh(
        new THREE.SphereGeometry(0.078, 40, 28),
        new THREE.MeshStandardMaterial({ map: t, roughness: 0.35 }),
      );
      ball.position.set(p.x, p.y + 0.15, p.z);
      ball.rotation.set(0, 1, 0.4);
      const ring = new THREE.Mesh(
        new THREE.TorusGeometry(0.087, 0.0032, 10, 60, Math.PI * 1.15),
        brass,
      );
      ring.position.copy(ball.position);
      ring.rotation.z = -Math.PI / 2 - 0.65;
      ball.castShadow = ring.castShadow = true;
      add(
        ball,
        ring,
        lathe(
          [
            [0, 0],
            [0.055, 0],
            [0.05, 0.012],
            [0.012, 0.022],
            [0.009, 0.064],
            [0, 0.064],
          ],
          walnut,
          p.x,
          p.y,
          p.z,
        ),
      );
    },
    radio: (p) => {
      add(
        box(0.225, 0.13, 0.08, oak, p.x, p.y + 0.065, p.z, 0.014),
        box(0.12, 0.1, 0.004, std("#3a332b", 1), p.x - 0.042, p.y + 0.065, p.z + 0.041, 0.002),
      );
      add(
        rod(
          [p.x + 0.065, p.y + 0.082, p.z + 0.038],
          [p.x + 0.065, p.y + 0.082, p.z + 0.052],
          0.025,
          cream,
        ),
      );
      add(
        rod(
          [p.x + 0.065, p.y + 0.032, p.z + 0.038],
          [p.x + 0.065, p.y + 0.032, p.z + 0.05],
          0.01,
          brass,
        ),
      );
      add(rod([p.x + 0.1, p.y + 0.13, p.z], [p.x + 0.03, p.y + 0.31, p.z - 0.02], 0.0017, brass));
    },
    camera: (p) => {
      add(
        box(0.135, 0.075, 0.042, black, p.x, p.y + 0.038, p.z + 0.04, 0.008),
        box(0.135, 0.016, 0.043, std("#b9b9b4", 0.3, 0.9), p.x, p.y + 0.078, p.z + 0.04, 0.004),
        box(0.04, 0.02, 0.034, black, p.x, p.y + 0.094, p.z + 0.04, 0.004),
      );
      add(rod([p.x, p.y + 0.038, p.z + 0.06], [p.x, p.y + 0.038, p.z + 0.1], 0.029, black));
      add(
        rod(
          [p.x, p.y + 0.038, p.z + 0.099],
          [p.x, p.y + 0.038, p.z + 0.101],
          0.021,
          std("#1b2436", 0.05, 0.4),
        ),
      );
    },
    clock: (p) => {
      const z = p.z + 0.05;
      add(
        rod([p.x, p.y + 0.062, z - 0.022], [p.x, p.y + 0.062, z + 0.022], 0.052, brass),
        rod([p.x, p.y + 0.062, z + 0.02], [p.x, p.y + 0.062, z + 0.024], 0.045, cream),
      );
      add(
        rod([p.x, p.y + 0.062, z + 0.026], [p.x - 0.018, p.y + 0.08, z + 0.026], 0.0018, black),
        rod([p.x, p.y + 0.062, z + 0.026], [p.x + 0.013, p.y + 0.094, z + 0.026], 0.0013, black),
      );
      for (const s of [-1, 1])
        add(rod([p.x + s * 0.03, p.y + 0.02, z], [p.x + s * 0.04, p.y, z], 0.004, brass));
    },
    vase: (p) => {
      add(
        lathe(
          [
            [0, 0],
            [0.03, 0],
            [0.046, 0.04],
            [0.04, 0.085],
            [0.016, 0.115],
            [0.019, 0.13],
            [0.014, 0.128],
            [0.012, 0.11],
          ],
          std("#5d7480", 0.22),
          p.x,
          p.y,
          p.z,
        ),
      );
      const r = rng(8);
      const twig = std("#6b5138", 0.9);
      const leaf = std("#a7ad83", 0.8, 0, { side: THREE.DoubleSide });
      for (let k = 0; k < 4; k++) {
        const a: Point = [p.x, p.y + 0.12, p.z];
        const b: Point = [p.x + (r() - 0.5) * 0.12, p.y + 0.24 + r() * 0.07, p.z + r() * 0.07];
        add(rod(a, b, 0.0013, twig));
        for (let i = 2; i < 9; i++) {
          const m = new THREE.Mesh(new THREE.CircleGeometry(0.0095, 10), leaf);
          m.position.set(...a).lerp(new THREE.Vector3(...b), i / 8);
          m.rotation.set(r() * 6, r() * 6, 0);
          m.castShadow = true;
          add(m);
        }
      }
    },
    box: (p) => {
      add(
        box(0.235, 0.15, 0.2, std("#53605a", 0.9), p.x, p.y + 0.075, p.z, 0.004),
        box(0.242, 0.045, 0.207, std("#47534e", 0.9), p.x, p.y + 0.15, p.z, 0.004),
        box(0.07, 0.034, 0.003, cream, p.x, p.y + 0.075, p.z + 0.101, 0.001),
      );
    },
    jar: (p) => {
      add(
        lathe(
          [
            [0, 0],
            [0.04, 0],
            [0.042, 0.1],
            [0.039, 0.1],
            [0.037, 0.006],
            [0, 0.006],
          ],
          std("#a3532f", 0.6),
          p.x,
          p.y,
          p.z,
        ),
      );
      const r = rng(12);
      for (let i = 0; i < 6; i++)
        add(
          rod(
            [p.x + (r() - 0.5) * 0.03, p.y + 0.01, p.z],
            [p.x + (r() - 0.5) * 0.08, p.y + 0.16 + r() * 0.03, p.z + (r() - 0.5) * 0.05],
            0.0036,
            [oak, brass, black][i % 3],
          ),
        );
    },
  };
  for (const prop of props) make[prop.name](prop);

  const px = small ? 1024 : 2048;
  // Key light: the paper lamp grazes the shelves from the left
  const key = new THREE.PointLight("#ffab61", 4.2, 8, 1.5);
  key.position.set(caseLeft - 0.1, 1.66, 0.98);
  key.castShadow = true;
  key.shadow.mapSize.set(px / 2, px / 2);
  key.shadow.camera.near = 0.24;
  key.shadow.radius = 5;
  key.shadow.bias = -0.0012;
  key.shadow.normalBias = 0.006;
  // Soft light from the room behind the viewer, one for every three bays
  for (let from = 0; from < bays; from += 3) {
    const x = CASE.right - (Math.min(from, bays - 3) + 1.5) * CASE.bay;
    const fill = new THREE.SpotLight("#ffd2a6", 19, 8, 0.72, 1, 1.6);
    fill.position.set(x + 1.07, 2.45, 3.1);
    fill.target.position.set(x + 0.12, 0.95, 0);
    // Each shadow map takes a texture unit, and phones have few of them.
    fill.castShadow = from < 6;
    fill.shadow.mapSize.set(2048, 2048);
    fill.shadow.radius = 9;
    fill.shadow.bias = -0.0015;
    fill.shadow.normalBias = 0.03;
    add(fill, fill.target);
  }
  // Desk lamp
  const desk = new THREE.SpotLight("#ffb873", 1.9, 3.2, 1.02, 0.75, 1.7);
  desk.position.set(head[0] + 0.015, head[1] - 0.05, head[2] + 0.01);
  desk.target.position.set(1.4, 0.7, 0.42);
  desk.castShadow = true;
  desk.shadow.mapSize.set(px / 2, px / 2);
  desk.shadow.camera.near = 0.05;
  desk.shadow.radius = 4;
  desk.shadow.bias = -0.0008;
  const bounce = new THREE.PointLight("#ff9c55", 0.5, 2.2, 1.8);
  bounce.position.set(1.35, 0.95, 0.5);
  // Window
  const moon = new THREE.SpotLight("#6f9bd6", 7, 6, 0.75, 1, 1.4);
  moon.position.set(WINDOW.x + 0.1, 2.05, 0.03);
  moon.target.position.set(1, 0, 2.2);
  const near = new THREE.PointLight("#ffe2c4", 0, 2.2, 1.6);
  scene.add(
    key,
    desk,
    desk.target,
    bounce,
    moon,
    moon.target,
    near,
    new THREE.HemisphereLight("#8aa0c0", "#4a2f1c", 0.16),
  );

  return { scene, meshes, bookMaterial, rain, near, caseLeft };
}
