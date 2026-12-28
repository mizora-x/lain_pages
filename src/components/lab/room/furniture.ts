import * as THREE from "three";
import { Reflector } from "three/addons/objects/Reflector.js";
import { box, canvasTexture, plasterTexture, rng, rod } from "@/components/three/materials";
import { type MonitorPlan, RACK, ROOM } from "./layout";
import { type ScreenMaterial, screenMaterial } from "./screens";

type Point = [number, number, number];

const std = (
  color: string,
  roughness: number,
  metalness = 0,
  more: THREE.MeshStandardMaterialParameters = {},
) => new THREE.MeshStandardMaterial({ color, roughness, metalness, ...more });

export interface Monitor {
  plan: MonitorPlan;
  group: THREE.Group;
  screen: THREE.Mesh<THREE.PlaneGeometry, ScreenMaterial>;
  led: THREE.MeshStandardMaterial;
}

function shells() {
  return {
    beige: std("#a69d86", 0.62),
    grey: std("#6d7375", 0.55),
    black: std("#1d1f21", 0.42),
    rim: std("#0b0c0d", 0.5),
  };
}

/** A tube monitor. Its origin is the middle of the front face's lower edge. */
function monitor(plan: MonitorPlan, seed: number, colors: ReturnType<typeof shells>): Monitor {
  const { w } = plan;
  const h = w * 0.75;
  const shell = colors[plan.shell];
  const group = new THREE.Group();
  const chin = 0.19 * w;
  const tall = 1.04 * w;
  const middle = chin + h / 2;
  group.add(
    box(1.2 * w, tall, 0.2 * w, shell, 0, tall / 2, -0.1 * w, 0.03 * w),
    box(1.08 * w, 0.92 * w, 0.42 * w, shell, 0, 0.5 * w, -0.36 * w, 0.07 * w),
    box(0.72 * w, 0.62 * w, 0.24 * w, shell, 0, 0.5 * w, -0.66 * w, 0.06 * w),
    box(1.05 * w, h + 0.05 * w, 0.02 * w, colors.rim, 0, middle, -0.004 * w, 0.02 * w),
  );
  const geometry = new THREE.PlaneGeometry(w, h, 20, 15);
  const p = geometry.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const [x, y] = [p.getX(i) / w, p.getY(i) / h];
    p.setZ(i, 0.045 * w * (1 - 2.4 * x * x - 1.6 * y * y));
  }
  geometry.computeVertexNormals();
  const screen = new THREE.Mesh(geometry, screenMaterial(seed));
  screen.position.set(0, middle, 0.008 * w);
  const led = std("#111", 0.4, 0, { emissive: "#7dffb0", emissiveIntensity: 0 });
  group.add(
    screen,
    box(0.022 * w, 0.012 * w, 0.01 * w, led, 0.52 * w, 0.085 * w, 0.002 * w, 0.001),
    rod([0.43 * w, 0.085 * w, 0], [0.43 * w, 0.085 * w, 0.018 * w], 0.024 * w, colors.rim),
  );
  group.position.set(plan.x, plan.y, plan.z);
  group.rotation.set(plan.tilt ?? 0, plan.turn ?? 0, 0, "YXZ");
  return { plan, group, screen, led };
}

/** A strip of paper tape with the work's name, stuck under the screen. */
export function nameTape(name: string, date: string, w: number, font: string) {
  const map = canvasTexture(640, 96, (g) => {
    g.fillStyle = "#b9b096";
    g.fillRect(0, 0, 640, 96);
    g.fillStyle = "#1d1b17";
    g.textBaseline = "middle";
    g.font = `50px ${font}`;
    g.fillText(name, 22, 50);
    g.font = `30px ${font}`;
    g.textAlign = "right";
    g.fillText(date, 620, 52);
  });
  const tape = new THREE.Mesh(
    new THREE.PlaneGeometry(0.76 * w, 0.114 * w),
    new THREE.MeshStandardMaterial({ map, roughness: 0.9, emissive: "#fff", emissiveMap: map }),
  );
  tape.material.emissiveIntensity = 0.1;
  tape.position.set(-0.14 * w, 0.088 * w, 0.003 * w);
  tape.rotation.z = 0.012;
  return tape;
}

function cable(points: Point[], radius: number, material: THREE.Material) {
  const curve = new THREE.CatmullRomCurve3(points.map((each) => new THREE.Vector3(...each)));
  return new THREE.Mesh(new THREE.TubeGeometry(curve, points.length * 9, radius, 7), material);
}

/** A ribbed hose like the ones that cool the machines. */
function hose(points: Point[], radius: number, material: THREE.Material) {
  const mesh = cable(points, radius, material);
  const curve = new THREE.CatmullRomCurve3(points.map((each) => new THREE.Vector3(...each)));
  const count = Math.floor(curve.getLength() / 0.035);
  const rings = new THREE.InstancedMesh(
    new THREE.TorusGeometry(radius, radius * 0.16, 6, 18),
    material,
    count,
  );
  const place = new THREE.Object3D();
  for (let i = 0; i < count; i++) {
    const at = curve.getPointAt(i / count);
    place.position.copy(at);
    place.lookAt(at.add(curve.getTangentAt(i / count)));
    place.updateMatrix();
    rings.setMatrixAt(i, place.matrix);
  }
  return [mesh, rings];
}

const PUDDLE = {
  name: "PuddleShader",
  uniforms: {
    color: { value: null },
    tDiffuse: { value: null },
    textureMatrix: { value: null },
    time: { value: 0 },
  },
  vertexShader: `uniform mat4 textureMatrix; varying vec4 vR; varying vec2 vP;
    void main(){ vR=textureMatrix*vec4(position,1.); vP=(modelMatrix*vec4(position,1.)).xz;
      gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
  fragmentShader: `uniform sampler2D tDiffuse; uniform float time; varying vec4 vR; varying vec2 vP;
    float hash(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
    float noise(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);
      return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+1.),f.x),f.y); }
    void main(){
      float n=noise(vP*1.5+4.)*.65+noise(vP*4.3)*.25+noise(vP*13.)*.1;
      float wet=smoothstep(.43,.53,n);
      vec2 uv=vR.xy/vR.w;
      // Drips from the ceiling
      vec2 ripple=vec2(0.);
      for(int i=0;i<3;i++){ float k=float(i); float t=time*.45+k*.37; vec2 at=vec2(hash(vec2(floor(t),k))*3.-1.5,1.4+hash(vec2(k,floor(t)))*1.8);
        float r=length(vP-at), f=fract(t); ripple+=(vP-at)/(r+.05)*sin((r-f*1.1)*48.)*smoothstep(.16,.0,abs(r-f*1.1))*(1.-f); }
      uv+=ripple*.007;
      float blur=mix(.012,.0022,wet);
      vec3 c=vec3(0.);
      for(int i=-3;i<=3;i++) c+=texture2D(tDiffuse,uv+vec2(float(i)*blur*.35,float(i)*blur)).rgb;
      gl_FragColor=vec4(c/7.*mix(.07,.62,wet),1.);
    }`,
};

export function buildLab(plans: MonitorPlan[], small: boolean) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color("#05080a");
  scene.fog = new THREE.Fog("#05080a", 5.5, 11);
  const add = (...objects: THREE.Object3D[]) => scene.add(...objects);
  const steel = std("#4b5357", 0.42, 0.75);
  const rubber = std("#101214", 0.7);
  const { width, height, depth } = ROOM;

  // Bare concrete
  const wallMap = plasterTexture("#4d565a");
  wallMap.repeat.set(3, 2);
  const wall = std("#ffffff", 0.95, 0, { map: wallMap, bumpMap: wallMap, bumpScale: 0.8 });
  const plane = (w: number, h: number, at: Point, turn: Point) => {
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), wall);
    mesh.position.set(...at);
    mesh.rotation.set(...turn);
    mesh.receiveShadow = true;
    add(mesh);
  };
  plane(width, height, [0, height / 2, 0], [0, 0, 0]);
  plane(depth, height, [-width / 2, height / 2, depth / 2], [0, Math.PI / 2, 0]);
  plane(depth, height, [width / 2, height / 2, depth / 2], [0, -Math.PI / 2, 0]);
  plane(width, depth, [0, height, depth / 2], [Math.PI / 2, 0, 0]);
  plane(width, depth, [0, 0, depth / 2], [-Math.PI / 2, 0, 0]);
  const puddle = new Reflector(new THREE.PlaneGeometry(width, depth - 0.6), {
    textureWidth: small ? 384 : 768,
    textureHeight: small ? 512 : 512,
    clipBias: 0.002,
    shader: PUDDLE,
  });
  const water = puddle.material as THREE.ShaderMaterial;
  water.transparent = true;
  water.blending = THREE.AdditiveBlending;
  water.depthWrite = false;
  puddle.rotation.x = -Math.PI / 2;
  puddle.position.set(0, 0.002, depth / 2 + 0.3);
  add(puddle);

  // Rack
  const half = RACK.width / 2;
  const middle = (RACK.front + RACK.back) / 2;
  for (const x of [-half, 0, half]) {
    for (const z of [RACK.back, RACK.front - 0.03]) {
      if (x === 0 && z !== RACK.back) continue;
      add(box(0.035, 2.2, 0.035, steel, x, 1.1, z, 0.004));
    }
  }
  for (const y of RACK.shelves) {
    add(
      box(RACK.width, 0.025, RACK.front - RACK.back + 0.06, steel, 0, y - 0.0125, middle, 0.003),
      box(RACK.width, 0.045, 0.012, steel, 0, y - 0.03, RACK.front + 0.03, 0.003),
    );
  }

  const colors = shells();
  const monitors = plans.map((plan, i) => monitor(plan, i, colors));
  add(...monitors.map(({ group }) => group));

  // Ducts under the ceiling
  for (const [y, z, r] of [
    [height - 0.2, 0.5, 0.14],
    [height - 0.13, 0.95, 0.075],
  ]) {
    add(rod([-width / 2, y, z], [width / 2, y, z], r, steel));
    for (let x = -2.6; x < 3; x += 1.3) add(rod([x, y, z], [x + 0.05, y, z], r * 1.09, steel));
  }

  // Cables from every monitor, up to the ducts or down along the wall
  const random = rng(20);
  const near = (spread: number) => (random() - 0.5) * spread;
  for (const { x, y, z, w, hung } of plans) {
    const plug: Point = [x + near(0.1), y + 0.5 * w, z - 0.72 * w];
    if (hung) {
      for (const side of [-0.45, 0.45]) {
        add(
          rod(
            [x + side * w, y + w, z - 0.25 * w],
            [x + side * w, height, z - 0.25 * w],
            0.005,
            steel,
          ),
        );
      }
    }
    const up = hung || y > 1 || random() < 0.4;
    const end: Point = up ? [x + near(1.2), height - 0.1, 0.55] : [x + near(0.8), 0.02, 0.12];
    const sag: Point = [(x + end[0]) / 2 + near(0.3), (plug[1] + end[1]) / 2 - 0.12, 0.06];
    add(cable([plug, sag, end], 0.006 + random() * 0.006, rubber));
  }
  // Loops hanging in front of the rack and lying across the floor
  const wires = [rubber, std("#5a2222", 0.6), std("#2b4450", 0.6), std("#77705c", 0.65)];
  for (let i = 0; i < 15; i++) {
    const x = near(3.4);
    const x2 = x + near(1.6);
    add(
      cable(
        [
          [x, height - 0.08, 0.6 + random() * 0.3],
          [(x * 2 + x2) / 3, height - 0.28 - random() * 0.22, 0.82],
          [(x + x2 * 2) / 3, height - 0.3 - random() * 0.2, 0.84],
          [x2, height - 0.08, 0.6 + random() * 0.3],
        ],
        0.005 + random() * 0.007,
        wires[i % wires.length],
      ),
    );
  }
  for (let i = 0; i < 13; i++) {
    const side = i % 2 ? 1 : -1;
    const x = side * (0.3 + random() * 1.3);
    add(
      cable(
        [
          [x, 0.06, 0.5],
          [x + near(0.3), 0.012, 0.95],
          [x + side * (0.3 + random() * 0.4), 0.012, 1.3 + random() * 0.6],
          [x + side * random() * 0.8, 0.012, 2 + random() * 0.8],
          [side * (2.4 + random()), 0.012, 2.4 + random() * 1.4],
        ],
        0.006 + random() * 0.007,
        wires[i % wires.length],
      ),
    );
  }
  const ribbed = std("#39444a", 0.5, 0.2);
  add(
    ...hose(
      [
        [-2.9, 2.7, 0.7],
        [-2.2, 2.45, 1.15],
        [-1.45, 2.56, 1.0],
        [-0.75, 2.75, 0.6],
      ],
      0.05,
      ribbed,
    ),
    ...hose(
      [
        [1.5, 2.8, 0.55],
        [1.62, 2.3, 0.8],
        [1.6, 1.2, 0.86],
        [1.68, 0.35, 0.95],
        [2.2, 0.06, 1.7],
        [3.1, 0.06, 2.1],
      ],
      0.045,
      ribbed,
    ),
  );

  // A place to sit: cushion, keyboard and a tower with its side lights on
  const cushion = box(0.5, 0.09, 0.46, std("#3d4a55", 0.95), -0.85, 0.05, 2.05, 0.044);
  cushion.rotation.y = 0.35;
  const keyboard = new THREE.Group();
  keyboard.add(box(0.44, 0.022, 0.16, colors.beige, 0, 0.012, 0, 0.006));
  const caps = new THREE.InstancedMesh(
    new THREE.BoxGeometry(0.021, 0.01, 0.021),
    std("#c4bca6", 0.6),
    75,
  );
  const place = new THREE.Matrix4();
  for (let i = 0; i < 75; i++) {
    const [column, row] = [i % 15, Math.floor(i / 15)];
    caps.setMatrixAt(
      i,
      place.makeTranslation(-0.19 + column * 0.0271, 0.027, -0.055 + row * 0.0271),
    );
  }
  keyboard.add(caps);
  keyboard.position.set(-0.55, 0, 1.55);
  keyboard.rotation.y = 0.22;
  add(cushion, keyboard);
  const tower = new THREE.Group();
  tower.add(
    box(0.2, 0.46, 0.44, colors.black, 0, 0.23, 0, 0.008),
    box(0.15, 0.04, 0.006, colors.grey, 0, 0.4, 0.222, 0.002),
    box(0.15, 0.04, 0.006, colors.grey, 0, 0.34, 0.222, 0.002),
  );
  const blinkers = ["#58ffa0", "#ffb648", "#58ffa0"].map((emissive, i) => {
    const light = std("#111", 0.4, 0, { emissive, emissiveIntensity: 2 });
    tower.add(box(0.01, 0.006, 0.006, light, -0.05 + i * 0.03, 0.27, 0.223, 0.001));
    return light;
  });
  tower.position.set(-1.72, 0, 1.75);
  tower.rotation.y = 0.5;
  add(tower);

  // A weak tube light overhead; the rest comes from the screens.
  const overhead = new THREE.SpotLight("#a9c8d6", 16, 9, 0.85, 1, 1.7);
  overhead.position.set(0.7, 2.85, 3.3);
  overhead.target.position.set(-0.1, 0.9, 0.4);
  overhead.castShadow = true;
  overhead.shadow.mapSize.set(small ? 1024 : 2048, small ? 1024 : 2048);
  overhead.shadow.radius = 6;
  overhead.shadow.bias = -0.0012;
  overhead.shadow.normalBias = 0.02;
  add(overhead, overhead.target, new THREE.HemisphereLight("#6f8a97", "#141a1c", 0.5));
  const glow = (color: string, power: number, at: Point) => {
    const light = new THREE.PointLight(color, power, 3.4, 1.8);
    light.position.set(...at);
    add(light);
    return light;
  };
  glow("#8fb6c8", 0.7, [-2.5, 1.2, 1.7]);
  glow("#7fcfae", 0.7, [2.5, 1.1, 1.7]);

  scene.traverse((object) => {
    if (object instanceof THREE.Mesh && object !== puddle) object.castShadow = true;
  });
  return { scene, monitors, water, blinkers, glow };
}
