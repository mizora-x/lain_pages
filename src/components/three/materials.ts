// Procedural textures and the furniture building blocks of the study.
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";

type Point = [number, number, number];
type Paint = (g: CanvasRenderingContext2D, size: number) => void;

/** Small seeded generator, so textures and props look the same on every visit. */
export function rng(seed: number) {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

export function canvasTexture(width: number, height: number, draw: Paint) {
  const c = document.createElement("canvas");
  c.width = width;
  c.height = height;
  const g = c.getContext("2d");
  if (g) draw(g, width);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

/**
 * Light for a book in the hand, drawn as a lit sphere. A matcap depends only on
 * the angle to the viewer, so no lamp in the room can burn the cover out.
 */
export function handLight() {
  const texture = canvasTexture(256, 256, (g) => {
    g.fillStyle = "#3a2f28";
    g.fillRect(0, 0, 256, 256);
    const glow = g.createRadialGradient(150, 84, 0, 128, 128, 150);
    glow.addColorStop(0, "#d6cfc4");
    glow.addColorStop(0.5, "#c4b8a8");
    glow.addColorStop(1, "#5c4a3b");
    g.fillStyle = glow;
    g.fillRect(0, 0, 256, 256);
  });
  texture.wrapS = texture.wrapT = THREE.ClampToEdgeWrapping;
  return texture;
}

/** Wood grain running along U. */
export function woodTexture(base: string, dark: string, light: string, seed = 7) {
  return canvasTexture(1024, 1024, (g, n) => {
    const r = rng(seed);
    g.fillStyle = base;
    g.fillRect(0, 0, n, n);
    for (let i = 0; i < 1500; i++) {
      const y = r() * n;
      const amp = 3 + r() * 9;
      const ph = Math.floor(r() * 3) + 1;
      const off = r() * 6.28;
      g.strokeStyle = r() < 0.62 ? dark : light;
      g.globalAlpha = 0.03 + r() * 0.13;
      g.lineWidth = 0.6 + r() * r() * 7;
      g.beginPath();
      for (let x = 0; x <= n; x += 32) {
        const w = Math.sin((x / n) * 6.283 * ph + off + y * 0.004) * amp;
        if (x) g.lineTo(x, y + w);
        else g.moveTo(x, y + w);
      }
      g.stroke();
    }
    g.fillStyle = dark;
    for (let i = 0; i < 2600; i++) {
      g.globalAlpha = 0.1 + r() * 0.22;
      g.fillRect(r() * n, r() * n, 6 + r() * 26, 1);
    }
    g.globalAlpha = 1;
  });
}

export function floorTexture() {
  return canvasTexture(1024, 1024, (g, n) => {
    const r = rng(31);
    const rows = 8;
    const h = n / rows;
    for (let y = 0; y < rows; y++) {
      const cuts = [0, 0.3 + r() * 0.4, 1];
      for (let k = 0; k < 2; k++) {
        const x0 = cuts[k] * n;
        const x1 = cuts[k + 1] * n;
        const v = 0.8 + r() * 0.4;
        g.save();
        g.beginPath();
        g.rect(x0, y * h, x1 - x0, h);
        g.clip();
        g.fillStyle = `rgb(${96 * v},${62 * v},${38 * v})`;
        g.fillRect(x0, y * h, x1 - x0, h);
        for (let i = 0; i < 90; i++) {
          g.globalAlpha = 0.05 + r() * 0.13;
          g.strokeStyle = r() < 0.6 ? "#24130a" : "#a87a50";
          g.lineWidth = 0.5 + r() * 3;
          const yy = y * h + r() * h;
          const b = (r() - 0.5) * 16;
          g.beginPath();
          g.moveTo(x0, yy);
          g.quadraticCurveTo((x0 + x1) / 2, yy + b, x1, yy + b * 0.3);
          g.stroke();
        }
        g.globalAlpha = 0.85;
        g.fillStyle = "#120a06";
        g.fillRect(x0, y * h, x1 - x0, 2);
        g.fillRect(x0, y * h, 2, h);
        g.restore();
      }
    }
  });
}

export function plasterTexture(base: string) {
  return canvasTexture(512, 512, (g, n) => {
    const r = rng(11);
    g.fillStyle = base;
    g.fillRect(0, 0, n, n);
    for (let i = 0; i < 9000; i++) {
      g.globalAlpha = 0.04;
      g.fillStyle = r() < 0.5 ? "#000" : "#fff";
      const s = 1 + r() * 5;
      g.fillRect(r() * n, r() * n, s, s);
    }
    g.globalAlpha = 1;
  });
}

export function rugTexture() {
  return canvasTexture(1024, 1024, (g, n) => {
    const r = rng(5);
    g.fillStyle = "#4a1f1c";
    g.fillRect(0, 0, n, n);
    const frame = (i: number, w: number, c: string) => {
      g.strokeStyle = c;
      g.lineWidth = w;
      g.strokeRect(i, i, n - i * 2, n - i * 2);
    };
    frame(24, 18, "#1c2433");
    frame(62, 34, "#7d3a2a");
    frame(98, 8, "#b99a66");
    g.fillStyle = "#1c2433";
    for (let y = 150; y < n - 110; y += 90)
      for (let x = 150; x < n - 110; x += 90) {
        g.save();
        g.translate(x, y);
        g.rotate(Math.PI / 4);
        g.fillStyle = ((x + y) / 90) % 2 < 1 ? "#1c2433" : "#7d3a2a";
        g.fillRect(-24, -24, 48, 48);
        g.fillStyle = "#b99a66";
        g.fillRect(-7, -7, 14, 14);
        g.restore();
      }
    for (let i = 0; i < 60000; i++) {
      g.globalAlpha = 0.13;
      g.fillStyle = r() < 0.5 ? "#000" : "#cbb28c";
      g.fillRect(r() * n, r() * n, 2, 2);
    }
    g.globalAlpha = 1;
  });
}

/** Bevelled box with real-world UVs; the grain follows its longest side. */
export function box(
  w: number,
  h: number,
  d: number,
  material: THREE.Material,
  x: number,
  y: number,
  z: number,
  bevel = 0.003,
) {
  const geo = new RoundedBoxGeometry(w, h, d, 2, Math.min(bevel, w / 3, h / 3, d / 3));
  const p = geo.attributes.position;
  const n = geo.attributes.normal;
  const uv = geo.attributes.uv;
  const size = [w, h, d];
  const o = x * 3.17 + y * 7.31 + z * 5.77;
  for (let i = 0; i < p.count; i++) {
    const a = [Math.abs(n.getX(i)), Math.abs(n.getY(i)), Math.abs(n.getZ(i))];
    const f = a.indexOf(Math.max(...a));
    const axes = [0, 1, 2].filter((k) => k !== f).sort((i1, i2) => size[i2] - size[i1]);
    const at = [p.getX(i), p.getY(i), p.getZ(i)];
    uv.setXY(i, at[axes[0]] * 0.9 + o, at[axes[1]] * 1.6 + o * 1.7);
  }
  const m = new THREE.Mesh(geo, material);
  m.position.set(x, y, z);
  m.castShadow = m.receiveShadow = true;
  return m;
}

export function rod(
  a: Point,
  b: Point,
  radius: number,
  material: THREE.Material,
  radius2 = radius,
) {
  const A = new THREE.Vector3(...a);
  const B = new THREE.Vector3(...b);
  const m = new THREE.Mesh(
    new THREE.CylinderGeometry(radius2, radius, A.distanceTo(B), 16),
    material,
  );
  m.position.copy(A).lerp(B, 0.5);
  m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), B.sub(A).normalize());
  m.castShadow = m.receiveShadow = true;
  return m;
}

export function lathe(
  points: [number, number][],
  material: THREE.Material,
  x: number,
  y: number,
  z: number,
) {
  const m = new THREE.Mesh(
    new THREE.LatheGeometry(
      points.map((p) => new THREE.Vector2(p[0], p[1])),
      40,
    ),
    material,
  );
  m.position.set(x, y, z);
  m.castShadow = m.receiveShadow = true;
  return m;
}
