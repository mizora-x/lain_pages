import * as THREE from "three";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { GTAOPass } from "three/addons/postprocessing/GTAOPass.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { ShaderPass } from "three/addons/postprocessing/ShaderPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";
import { canvasTexture, handLight } from "@/components/three/materials";
import type { Book } from "@/data/books";
import { clothFor, coverAt } from "../theme";
import { arrange } from "./arrange";
import { type BookModel, buildLibrary, drawClothCover, loadCover } from "./bookModel";
import { type BookMesh, buildRoom } from "./room";

const FOV = 40;
const FAR = 3.8;
const NEAR = 0.75;
const IDLE_FRAME = 1000 / 24;
const TAKE_SECONDS = 0.85;
const RETURN_SECONDS = 0.6;
const HAND_LIGHT = 0.3;
const HALF_FOV = Math.tan(THREE.MathUtils.degToRad(FOV / 2));

const { clamp, damp } = THREE.MathUtils;
const ease = (k: number) => (k < 0.5 ? 4 * k ** 3 : 1 - (-2 * k + 2) ** 3 / 2);

export interface StudyOptions {
  container: HTMLElement;
  tip: HTMLElement;
  books: Book[];
  signal: AbortSignal;
  onSelect: (id: number | null) => void;
}

export interface Study {
  select: (id: number | null) => void;
  setMatches: (ids: Set<number>) => void;
  dispose: () => void;
}

interface Placed {
  model: BookModel;
  mesh: BookMesh;
  position: THREE.Vector3;
  quaternion: THREE.Quaternion;
  /** 0 on the shelf, 1 in the hand. */
  held: number;
  /** 0 to 1: how far the book is pulled out under the pointer. */
  pull: number;
  from: { position: THREE.Vector3; quaternion: THREE.Quaternion } | null;
  sheet: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshMatcapMaterial> | null;
}

// Broken or blinding pixels must not spread through the bloom.
const CLAMP_SHADER = {
  uniforms: { tDiffuse: { value: null } },
  vertexShader: "varying vec2 vUv; void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}",
  fragmentShader: `uniform sampler2D tDiffuse; varying vec2 vUv;
    void main(){ vec4 c=texture2D(tDiffuse,vUv); bool bad=any(isnan(c.rgb))||any(isinf(c.rgb));
      gl_FragColor=bad?vec4(0.,0.,0.,1.):vec4(min(c.rgb,vec3(12.)),1.); }`,
};

function readFonts(element: HTMLElement) {
  const style = getComputedStyle(element);
  const family = (name: string, fallback: string) =>
    `${style.getPropertyValue(name).trim() || fallback}, ${fallback}`;
  return {
    sans: family("--font-zen-kaku", "sans-serif"),
    serif: family("--font-zen-old-mincho", "serif"),
  };
}

function disposeScene(scene: THREE.Scene) {
  scene.traverse((object) => {
    if (object instanceof THREE.Light) object.dispose();
    if (!(object instanceof THREE.Mesh)) return;
    object.geometry.dispose();
    for (const material of [object.material].flat()) {
      for (const value of Object.values(material)) {
        if (value instanceof THREE.Texture) value.dispose();
      }
      material.dispose();
    }
  });
  scene.environment?.dispose();
}

/** Builds the 3D study inside the container. Rejects if WebGL is unavailable. */
export async function createStudy({
  container,
  tip,
  books,
  signal,
  onSelect,
}: StudyOptions): Promise<Study> {
  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const small = Math.min(screen.width, screen.height) < 700;
  const fonts = readFonts(container);
  // Throws when WebGL is missing, before anything is downloaded.
  const renderer = new THREE.WebGLRenderer({ powerPreference: "high-performance" });
  const canvas = renderer.domElement;
  const cleanup: (() => void)[] = [() => renderer.dispose(), () => renderer.forceContextLoss()];
  const dispose = () => {
    for (const run of cleanup.reverse()) run();
    cleanup.length = 0;
    canvas.remove();
  };

  try {
    const text = books.map((book) => `${book.title}${book.author ?? ""}`).join("");
    const [library, sky] = await Promise.all([
      Promise.all(
        [`700 40px ${fonts.sans}`, `500 40px ${fonts.sans}`, `700 40px ${fonts.serif}`].map(
          (font) => document.fonts.load(font, text).catch(() => []),
        ),
      ).then(() => buildLibrary(books, { fonts, half: small, signal })),
      new THREE.TextureLoader().loadAsync("/assets/wired-sky-v2.webp"),
    ]);
    signal.throwIfAborted();
    sky.colorSpace = THREE.SRGBColorSpace;

    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.02;
    const arrangement = arrange(library.models);
    const room = buildRoom(library, arrangement, sky, small);
    const { scene, bookMaterial } = room;
    cleanup.push(() => disposeScene(scene));
    const dimMaterial = bookMaterial.clone();
    dimMaterial.color.set("#2c2622");
    const matcap = handLight();
    const handMaterial = new THREE.MeshMatcapMaterial({ map: bookMaterial.map, matcap });
    let matches: Set<number> | null = null;
    const shelfMaterial = ({ model }: Placed) =>
      !matches || matches.has(model.book.id) ? bookMaterial : dimMaterial;
    cleanup.push(() => {
      for (const each of [dimMaterial, handMaterial, matcap]) each.dispose();
    });

    // Photograph the lit room once and use it as its own bounce light. The
    // 8-bit target caps the glare of the lamps.
    const cube = new THREE.WebGLCubeRenderTarget(128);
    const eye = new THREE.CubeCamera(0.1, 12, cube);
    eye.position.set(0.1, 1.25, 1.5);
    eye.update(renderer, scene);
    const pmrem = new THREE.PMREMGenerator(renderer);
    const environment = pmrem.fromCubemap(cube.texture);
    scene.environment = environment.texture;
    scene.environmentIntensity = 0.8;
    pmrem.dispose();
    cube.dispose();
    cleanup.push(() => environment.dispose());

    // From here on shadows are redrawn only while a book moves.
    renderer.shadowMap.autoUpdate = false;

    const camera = new THREE.PerspectiveCamera(FOV, 1, 0.05, 40);
    const composer = new EffectComposer(
      renderer,
      new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 }),
    );
    composer.addPass(new RenderPass(scene, camera));
    if (!small) {
      const occlusion = new GTAOPass(scene, camera, 4, 4);
      occlusion.updateGtaoMaterial({
        radius: 0.16,
        distanceExponent: 1.4,
        thickness: 0.6,
        scale: 1.25,
        samples: 16,
      });
      occlusion.blendIntensity = 0.95;
      composer.addPass(occlusion);
    }
    composer.addPass(new ShaderPass(CLAMP_SHADER));
    composer.addPass(new UnrealBloomPass(new THREE.Vector2(4, 4), 0.3, 0.75, 1));
    composer.addPass(new OutputPass());
    cleanup.push(() => {
      for (const pass of composer.passes) pass.dispose();
      composer.dispose();
    });

    const placed = new Map<number, Placed>();
    for (const model of library.models) {
      const mesh = room.meshes.get(model.book.id);
      if (!mesh) continue;
      const position = mesh.position.clone();
      const quaternion = mesh.quaternion.clone();
      placed.set(model.book.id, {
        ...{ model, mesh, position, quaternion },
        ...{ held: 0, pull: 0, from: null, sheet: null },
      });
    }
    const byMesh = new Map([...placed.values()].map((each) => [each.mesh as THREE.Object3D, each]));
    const targets = [...byMesh.keys()];

    const size = { w: 1, h: 1 };
    const pointer = { x: 0, y: 0, softX: 0, softY: 0 };
    let ratio = Math.min(devicePixelRatio, small ? 1.6 : 2);
    let current: Placed | null = null;
    let hovered: Placed | null = null;
    let busyUntil = 0;
    const wake = () => {
      busyUntil = performance.now() + 1500;
    };
    const isWide = () => size.w / size.h > 0.9;

    const resize = () => {
      size.w = Math.max(1, container.clientWidth);
      size.h = Math.max(1, container.clientHeight);
      camera.aspect = size.w / size.h;
      camera.updateProjectionMatrix();
      renderer.setPixelRatio(ratio);
      renderer.setSize(size.w, size.h, false);
      composer.setPixelRatio(ratio);
      composer.setSize(size.w, size.h);
      wake();
    };
    resize();
    const goal = isWide() ? { x: 0.2, y: 1.1, d: 3.75 } : { x: -0.56, y: 1.16, d: 3.25 };
    const view = { ...goal };

    const moveCamera = (dt: number) => {
      const half = HALF_FOV * goal.d;
      const reach = half * camera.aspect;
      const low = { x: Math.min(0.2, room.caseLeft - 0.13 + reach), y: Math.min(1.17, 0.1 + half) };
      const high = { x: Math.max(0.2, 2.2 - reach), y: Math.max(1.1, 2.3 - half) };
      goal.x = clamp(goal.x, low.x, high.x);
      goal.y = clamp(goal.y, Math.min(low.y, high.y), Math.max(low.y, high.y));
      for (const key of ["x", "y", "d"] as const) {
        view[key] = calm ? goal[key] : damp(view[key], goal[key], 6, dt);
      }
      pointer.softX = damp(pointer.softX, pointer.x, 3, dt);
      pointer.softY = damp(pointer.softY, pointer.y, 3, dt);
      const sway = calm ? 0 : view.d;
      camera.position.set(
        view.x * 0.9 + 0.12 + pointer.softX * 0.064 * sway,
        view.y + 0.1 + pointer.softY * 0.028 * sway,
        view.d,
      );
      camera.lookAt(view.x, view.y, 0.1);
      camera.updateMatrixWorld();
    };
    const pan = (dx: number, dy: number) => {
      const scale = (2 * HALF_FOV * goal.d) / size.h;
      goal.x -= dx * scale;
      goal.y += dy * scale;
      wake();
    };
    const zoom = (factor: number) => {
      const d = clamp(goal.d * factor, NEAR, FAR);
      const shift = HALF_FOV * (goal.d - d);
      goal.x += pointer.x * shift * camera.aspect;
      goal.y += pointer.y * shift;
      goal.d = d;
      wake();
    };

    // --- Taking a book off the shelf and putting it back ---
    const attachSheet = (each: Placed, texture: THREE.Texture) => {
      const { model, mesh } = each;
      const sheet = new THREE.Mesh(
        new THREE.PlaneGeometry(model.d - 0.0008, model.h - 0.0008),
        new THREE.MeshMatcapMaterial({ map: texture, matcap }),
      );
      sheet.rotation.y = Math.PI / 2;
      sheet.position.set(model.t / 2 + 0.0004, 0, -0.0004);
      mesh.add(sheet);
      each.sheet = sheet;
      wake();
    };
    const loadSheet = async (each: Placed) => {
      const { book } = each.model;
      const image = book.coverUrl ? await loadCover(coverAt(book.coverUrl, 1000), signal) : null;
      if (signal.aborted || current !== each || each.sheet) return;
      if (!image) {
        const region = { x: 0, y: 0, w: 640, h: Math.round((640 * each.model.h) / each.model.d) };
        const cloth = canvasTexture(region.w, region.h, (g) =>
          drawClothCover(g, book, clothFor(book), region, fonts),
        );
        attachSheet(each, cloth);
        return;
      }
      const texture = new THREE.Texture(image);
      texture.colorSpace = THREE.SRGBColorSpace;
      texture.anisotropy = 8;
      texture.needsUpdate = true;
      attachSheet(each, texture);
    };
    const removeSheet = (each: Placed) => {
      if (!each.sheet) return;
      each.mesh.remove(each.sheet);
      each.sheet.material.map?.dispose();
      each.sheet.material.dispose();
      each.sheet.geometry.dispose();
      each.sheet = null;
    };
    const select = (id: number | null) => {
      const next = id === null ? null : (placed.get(id) ?? null);
      if (next === current) return;
      if (current) {
        const { position, quaternion } = current.mesh;
        current.from = { position: position.clone(), quaternion: quaternion.clone() };
      }
      current = next;
      hover(null);
      if (next) {
        next.held = 0;
        next.from = null;
        void loadSheet(next);
      }
      wake();
    };

    // Room light near the shelf, hand light once the book has left it.
    const lightBook = (each: Placed) => {
      const inHand = each.held > HAND_LIGHT;
      each.mesh.material = inHand ? handMaterial : shelfMaterial(each);
      if (each.sheet) each.sheet.visible = inHand;
    };
    const hand = new THREE.Vector3();
    const turn = new THREE.Quaternion();
    const holdBook = (each: Placed, dt: number) => {
      const { model, mesh, position, quaternion } = each;
      // The book stops casting a shadow on its way to the hand.
      if (each.held < 0.5) renderer.shadowMap.needsUpdate = true;
      each.held = calm ? 1 : Math.min(1, each.held + dt / TAKE_SECONDS);
      const wide = isWide();
      const share = wide ? 0.62 : 0.4;
      const d = Math.max(model.h / (share * 2 * HALF_FOV), 0.2);
      hand.set(wide ? -0.3 * HALF_FOV * d * camera.aspect : 0, wide ? 0 : 0.3 * HALF_FOV * d, -d);
      hand.applyMatrix4(camera.matrixWorld);
      const tilt = calm ? 0 : 1;
      turn.setFromEuler(
        new THREE.Euler(
          -pointer.softY * 0.12 * tilt,
          -Math.PI / 2 + 0.42 + pointer.softX * 0.25 * tilt,
          0,
        ),
      );
      turn.premultiply(camera.quaternion);
      mesh.position.lerpVectors(position, hand, ease(each.held));
      // Clear the shelf before turning.
      mesh.position.z += Math.sin(Math.min(1, each.held * 2) * Math.PI) * 0.08;
      mesh.quaternion.slerpQuaternions(quaternion, turn, ease(clamp(each.held * 1.3 - 0.3, 0, 1)));
      mesh.castShadow = each.held < 0.35;
      lightBook(each);
    };
    const settleBook = (each: Placed, dt: number) => {
      const { mesh, position, quaternion, from } = each;
      if (from) {
        renderer.shadowMap.needsUpdate = true;
        each.held = calm ? 0 : Math.max(0, each.held - dt / RETURN_SECONDS);
        const k = ease(each.held);
        mesh.position.lerpVectors(position, from.position, k);
        mesh.quaternion.slerpQuaternions(quaternion, from.quaternion, k);
        lightBook(each);
        if (each.held > 0) return;
        each.from = null;
        each.pull = 0;
        mesh.castShadow = true;
        removeSheet(each);
      }
      if (each !== hovered && each.pull === 0) return;
      renderer.shadowMap.needsUpdate = true;
      each.pull = damp(each.pull, each === hovered ? 1 : 0, 12, dt);
      if (each.pull < 0.002) each.pull = 0;
      mesh.position.copy(position);
      mesh.position.z += each.pull * 0.035;
    };

    // --- Input ---
    const ray = new THREE.Raycaster();
    const pick = () => {
      ray.setFromCamera(new THREE.Vector2(pointer.x, pointer.y), camera);
      const hit = ray.intersectObjects(targets, false)[0];
      return hit ? (byMesh.get(hit.object) ?? null) : null;
    };
    const locate = (event: PointerEvent | WheelEvent) => {
      const rect = canvas.getBoundingClientRect();
      const [x, y] = [event.clientX - rect.left, event.clientY - rect.top];
      pointer.x = (x / size.w) * 2 - 1;
      pointer.y = 1 - (y / size.h) * 2;
      tip.style.left = `${clamp(x, 110, Math.max(110, size.w - 110))}px`;
      tip.style.top = `${y - 18}px`;
    };
    function hover(each: Placed | null) {
      hovered = each;
      tip.hidden = !each;
      tip.textContent = each?.model.book.title ?? "";
      canvas.style.cursor = each || current ? "pointer" : "grab";
    }
    const touches = new Map<number, { x: number; y: number }>();
    let moved = 0;
    let pinch = 0;
    const onDown = (event: PointerEvent) => {
      canvas.setPointerCapture(event.pointerId);
      touches.set(event.pointerId, { x: event.clientX, y: event.clientY });
      if (touches.size === 1) moved = 0;
      locate(event);
      wake();
    };
    const onMove = (event: PointerEvent) => {
      wake();
      const last = touches.get(event.pointerId);
      if (!last) {
        locate(event);
        hover(current ? null : pick());
        return;
      }
      const [dx, dy] = [event.clientX - last.x, event.clientY - last.y];
      touches.set(event.pointerId, { x: event.clientX, y: event.clientY });
      moved += Math.abs(dx) + Math.abs(dy);
      if (touches.size === 2) {
        const [a, b] = [...touches.values()];
        const distance = Math.hypot(a.x - b.x, a.y - b.y);
        if (pinch && !current) zoom(pinch / distance);
        pinch = distance;
        moved = 99;
      } else if (!current && moved > 5) {
        hover(null);
        pan(dx, dy);
      }
    };
    const onUp = (event: PointerEvent) => {
      if (!touches.delete(event.pointerId)) return;
      pinch = 0;
      if (event.type !== "pointerup" || moved > 5 || touches.size) return;
      locate(event);
      const next = current ? null : pick();
      if (current || next) onSelect(next?.model.book.id ?? null);
    };
    const onLeave = () => hover(null);
    const onWheel = (event: WheelEvent) => {
      event.preventDefault();
      locate(event);
      if (!current) zoom(Math.exp(clamp(event.deltaY, -120, 120) * 0.0013));
    };
    const STEPS: Record<string, [number, number]> = {
      ArrowLeft: [60, 0],
      ArrowRight: [-60, 0],
      ArrowUp: [0, 60],
      ArrowDown: [0, -60],
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.target instanceof HTMLInputElement || event.metaKey || event.ctrlKey) return;
      const step = STEPS[event.key];
      if (step && !current) pan(...step);
    };
    canvas.addEventListener("pointerdown", onDown);
    canvas.addEventListener("pointermove", onMove);
    canvas.addEventListener("pointerup", onUp);
    canvas.addEventListener("pointercancel", onUp);
    canvas.addEventListener("pointerleave", onLeave);
    canvas.addEventListener("wheel", onWheel, { passive: false });
    window.addEventListener("keydown", onKey);
    cleanup.push(() => window.removeEventListener("keydown", onKey));
    const observer = new ResizeObserver(resize);
    observer.observe(container);
    cleanup.push(() => observer.disconnect());

    // --- Drawing ---
    let request = 0;
    let last = performance.now();
    let slow = 0;
    const draw = (now: number) => {
      request = requestAnimationFrame(draw);
      const busy = now < busyUntil;
      // Only the rain moves when nobody touches the room.
      if (!busy && (calm || now - last < IDLE_FRAME - 2)) return;
      const elapsed = now - last;
      last = now;
      const dt = Math.min(0.05, elapsed / 1000);
      slow = busy && elapsed > 34 && elapsed < 400 ? slow + 1 : Math.max(0, slow - 1);
      if (slow > 40 && ratio > 0.9) {
        ratio = Math.max(0.85, ratio * 0.8);
        slow = 0;
        resize();
      }
      moveCamera(dt);
      for (const each of placed.values()) {
        if (each === current) holdBook(each, dt);
        else settleBook(each, dt);
      }
      room.rain.uniforms.time.value = calm ? 3 : now / 1000;
      composer.render();
    };
    cleanup.push(() => cancelAnimationFrame(request));
    canvas.setAttribute("aria-hidden", "true");
    canvas.className = "study-canvas";
    container.append(canvas);
    hover(null);
    request = requestAnimationFrame(draw);

    return {
      select,
      setMatches: (ids) => {
        matches = ids;
        for (const each of placed.values()) lightBook(each);
        wake();
      },
      dispose,
    };
  } catch (error) {
    dispose();
    throw error;
  }
}
