import * as THREE from "three";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";
import { createLetterGrid } from "../letterScene";
import { createVoidScene } from "../voidScene";
import { WORKS, type WorkId } from "../works";
import { buildLab, type Monitor, nameTape } from "./furniture";
import { MONITORS } from "./layout";
import { CHANNELS, type Channel, logTexture, showPicture } from "./screens";

const FOV = 36;
const HALF_FOV = Math.tan(THREE.MathUtils.degToRad(FOV / 2));
const FRAME = 1000 / 30;
const WALK_SECONDS = 1.3;
const { clamp, damp } = THREE.MathUtils;
const ease = (k: number) => (k < 0.5 ? 4 * k ** 3 : 1 - (-2 * k + 2) ** 3 / 2);

/** Colour each work throws into the room, and how bright its screen is. */
const GLOW: Record<WorkId, [string, number, number]> = {
  "text-delta": ["#dfe8f5", 0.8, 0.7],
  void: ["#39ff6a", 0.28, 1.5],
  letters: ["#2dffa0", 0.35, 1.3],
  tropical: ["#ffd9a0", 1, 0.8],
  daybreak: ["#b9a8ff", 0.4, 0.95],
  thaw: ["#a9d4ff", 0.4, 0.95],
};

export interface LabOptions {
  container: HTMLElement;
  tip: HTMLElement;
  /** Covers the room in the page's own colour at the end of the walk. */
  veil: HTMLElement;
  signal: AbortSignal;
  onPick: (id: WorkId) => void;
}

export interface Lab {
  highlight: (id: WorkId | null) => void;
  /** Walks up to the work's monitor. Resolves when its screen fills the view. */
  enter: (id: WorkId) => Promise<void>;
  dispose: () => void;
}

function disposeScene(scene: THREE.Scene) {
  scene.traverse((object) => {
    if (object instanceof THREE.Light) object.dispose();
    if (!(object instanceof THREE.Mesh)) return;
    object.geometry.dispose();
    if (object instanceof THREE.InstancedMesh) object.dispose();
    for (const material of [object.material].flat()) {
      for (const value of Object.values(material)) {
        if (value instanceof THREE.Texture) value.dispose();
      }
      material.dispose();
    }
  });
}

/** Builds the lab inside the container. Rejects if WebGL is unavailable. */
export async function createLab({
  container,
  tip,
  veil,
  signal,
  onPick,
}: LabOptions): Promise<Lab> {
  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const small = Math.min(screen.width, screen.height) < 700;
  const renderer = new THREE.WebGLRenderer({ powerPreference: "high-performance" });
  const canvas = renderer.domElement;
  const cleanup: (() => void)[] = [() => renderer.dispose(), () => renderer.forceContextLoss()];
  const dispose = () => {
    for (const run of cleanup.reverse()) run();
    cleanup.length = 0;
    canvas.remove();
  };

  try {
    const loader = new THREE.TextureLoader();
    const load = async (url: string) => {
      const texture = await loader.loadAsync(url);
      texture.colorSpace = THREE.SRGBColorSpace;
      texture.anisotropy = 8;
      cleanup.push(() => texture.dispose());
      return texture;
    };
    const dot = getComputedStyle(container).getPropertyValue("--font-dot-gothic").trim();
    const font = `${dot || "monospace"}, monospace`;
    const [sky, tropical, textDelta, daybreak, thaw] = await Promise.all([
      load("/assets/wired-sky-v2.webp"),
      load("/assets/lab/tropical.webp"),
      load("/assets/lab/text-delta.webp"),
      load("/assets/lab/daybreak.webp"),
      load("/assets/lab/thaw.webp"),
      document.fonts
        .load(`50px ${font}`, WORKS.map(({ name, date }) => name + date).join(""))
        .catch(() => []),
    ]);
    signal.throwIfAborted();

    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    renderer.toneMapping = THREE.NeutralToneMapping;
    const lab = buildLab(MONITORS, small);
    const { scene, monitors } = lab;
    cleanup.push(() => disposeScene(scene));

    // --- What the screens show ---
    const log = logTexture();
    const space = createVoidScene();
    space.camera.aspect = 4 / 3;
    space.camera.position.z = 38;
    space.camera.updateProjectionMatrix();
    const voidTarget = new THREE.WebGLRenderTarget(640, 480, {
      type: THREE.HalfFloatType,
      samples: 4,
    });
    const letterCanvas = document.createElement("canvas");
    const letters = createLetterGrid(letterCanvas);
    letters.resize(640, 480);
    if (calm) for (let i = 0; i < 200; i++) letters.step(16);
    letters.draw();
    const letterTexture = new THREE.CanvasTexture(letterCanvas);
    letterTexture.colorSpace = THREE.SRGBColorSpace;
    cleanup.push(() => {
      for (const each of [log, space, voidTarget, letters, letterTexture]) each.dispose();
    });
    const pictures: Record<WorkId, THREE.Texture> = {
      tropical,
      "text-delta": textDelta,
      void: voidTarget.texture,
      letters: letterTexture,
      daybreak,
      thaw,
    };
    const tune = ({ screen, led }: Monitor, channel: Channel) => {
      const { uniforms } = screen.material;
      uniforms.channel.value = CHANNELS.indexOf(channel);
      uniforms.map.value = channel === "sky" ? sky : log;
      // Dimmer than the works, which should catch the eye first.
      uniforms.light.value = 0.55;
      led.emissiveIntensity = channel === "off" ? 0 : 1.6;
    };
    const works = new Map<WorkId, { monitor: Monitor; light: THREE.PointLight }>();
    for (const monitor of monitors) {
      const work = WORKS.find(({ id }) => id === monitor.plan.shows);
      if (!work) {
        tune(monitor, monitor.plan.shows as Channel);
        continue;
      }
      const { x, y, z, w } = monitor.plan;
      const [color, power, brightness] = GLOW[work.id];
      showPicture(monitor.screen.material, pictures[work.id]);
      monitor.screen.material.uniforms.light.value = brightness;
      monitor.led.emissiveIntensity = 1.6;
      monitor.group.add(nameTape(work.name, work.date, w, font));
      works.set(work.id, { monitor, light: lab.glow(color, power, [x, y + 0.62 * w, z + 0.75]) });
    }
    /** Slowly scrolls a tall page picture up and down its 4:3 screen. */
    const scrollPage = (id: WorkId, seconds: number) => {
      const image = pictures[id].image as { width: number; height: number };
      const crop = works.get(id)?.monitor.screen.material.uniforms.crop.value;
      if (!crop) return;
      const share = Math.min(1, (image.width * 0.75) / image.height);
      // Rests on the top of the page for most of the time.
      const wave = clamp(-0.2 - 1.2 * Math.cos((seconds / 40) * Math.PI * 2), 0, 1);
      crop.set(0, (1 - share) * (1 - wave), 1, share);
    };

    /** Slides a switch over and back. Its picture is 4 × 4 frames of the knob on its way. */
    const slideSwitch = (id: WorkId, seconds: number) => {
      const crop = works.get(id)?.monitor.screen.material.uniforms.crop.value;
      if (!crop) return;
      // Rests at both ends.
      const slide = clamp(0.5 - 1.6 * Math.cos((seconds / 14) * Math.PI * 2), 0, 1);
      const frame = Math.round(slide * 15);
      const [column, row] = [frame % 4, Math.floor(frame / 4)];
      // Stays off the edges, where the neighbouring frames would bleed in.
      crop.set((column + 0.01) / 4, (3 - row + 0.01) / 4, 0.98 / 4, 0.98 / 4);
    };

    // --- Camera ---
    const camera = new THREE.PerspectiveCamera(FOV, 1, 0.02, 30);
    const composer = new EffectComposer(
      renderer,
      new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 }),
    );
    composer.addPass(new RenderPass(scene, camera));
    composer.addPass(new UnrealBloomPass(new THREE.Vector2(4, 4), 0.26, 0.6, 0.8));
    composer.addPass(new OutputPass());
    cleanup.push(() => {
      for (const pass of composer.passes) pass.dispose();
      composer.dispose();
    });
    const size = { w: 1, h: 1 };
    const pointer = { x: 0, y: 0, softX: 0, softY: 0 };
    const look = { x: 0, soft: 0 };
    let ratio = Math.min(devicePixelRatio, small ? 1.6 : 2);
    let busyUntil = 0;
    const wake = () => {
      busyUntil = performance.now() + 1500;
    };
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
    const observer = new ResizeObserver(resize);
    observer.observe(container);
    cleanup.push(() => observer.disconnect());

    const eye = new THREE.Vector3();
    const aim = new THREE.Vector3();
    /** Stands far enough back to see all the works, whatever the window's shape. */
    const stand = (dt: number) => {
      pointer.softX = damp(pointer.softX, pointer.x, 3, dt);
      pointer.softY = damp(pointer.softY, pointer.y, 3, dt);
      look.soft = damp(look.soft, look.x, 6, dt);
      const back = clamp(0.92 / (HALF_FOV * camera.aspect), 4.9, 6.3);
      const sway = calm || small ? 0 : 1;
      eye.set(
        look.soft * 0.7 + pointer.softX * 0.45 * sway,
        1.6 + pointer.softY * 0.16 * sway,
        0.7 + back,
      );
      aim.set(look.soft, 1.13, 0.6);
    };

    // --- Walking up to a monitor ---
    let walk: { id: WorkId; k: number; done: () => void } | null = null;
    const face = new THREE.Vector3();
    const front = new THREE.Vector3();
    const approach = (dt: number) => {
      if (!walk) return;
      const work = works.get(walk.id);
      if (!work) return;
      walk.k = calm ? 1 : Math.min(1, walk.k + dt / WALK_SECONDS);
      const { screen, plan } = work.monitor;
      screen.getWorldPosition(face);
      screen.getWorldDirection(front);
      const close =
        0.9 * Math.min((plan.w * 0.75) / 2 / HALF_FOV, plan.w / 2 / HALF_FOV / camera.aspect);
      const k = ease(walk.k);
      eye.lerp(front.multiplyScalar(close + 0.03).add(face), k);
      aim.lerp(face, ease(Math.min(1, walk.k * 1.6)));
      veil.style.opacity = String(clamp((walk.k - 0.72) / 0.24, 0, 1));
      if (walk.k === 1) walk.done();
    };

    // --- Input ---
    let lit: WorkId | null = null;
    const highlight = (id: WorkId | null) => {
      lit = id;
      wake();
    };
    const ray = new THREE.Raycaster();
    const pick = () => {
      ray.setFromCamera(new THREE.Vector2(pointer.x, pointer.y), camera);
      const hit = ray.intersectObjects(monitors.map(({ group }) => group))[0];
      return hit && monitors.find(({ group }) => group === hit.object.parent);
    };
    const locate = (event: PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      const [x, y] = [event.clientX - rect.left, event.clientY - rect.top];
      pointer.x = (x / size.w) * 2 - 1;
      pointer.y = 1 - (y / size.h) * 2;
      tip.style.left = `${clamp(x, 90, Math.max(90, size.w - 90))}px`;
      tip.style.top = `${y - 18}px`;
    };
    const hover = (monitor: Monitor | undefined) => {
      const work = WORKS.find(({ id }) => id === monitor?.plan.shows);
      highlight(work?.id ?? null);
      tip.hidden = !work;
      tip.textContent = work?.name ?? "";
      canvas.style.cursor = monitor ? "pointer" : "";
    };
    let drag: { x: number; moved: number } | null = null;
    canvas.addEventListener("pointerdown", (event) => {
      canvas.setPointerCapture(event.pointerId);
      drag = { x: event.clientX, moved: 0 };
    });
    canvas.addEventListener("pointermove", (event) => {
      if (walk) return;
      locate(event);
      wake();
      if (!drag) {
        hover(pick());
        return;
      }
      const dx = event.clientX - drag.x;
      drag = { x: event.clientX, moved: drag.moved + Math.abs(dx) };
      if (drag.moved < 6) return;
      hover(undefined);
      look.x = clamp(look.x - (dx / size.h) * 3.4, -1.5, 1.5);
    });
    canvas.addEventListener("pointerup", (event) => {
      const tapped = drag && drag.moved < 6 && !walk;
      drag = null;
      if (!tapped) return;
      locate(event);
      const monitor = pick();
      const work = WORKS.find(({ id }) => id === monitor?.plan.shows);
      if (work) onPick(work.id);
      else if (monitor) {
        // The other monitors just change channel.
        const next = (monitor.screen.material.uniforms.channel.value + 1) % CHANNELS.length;
        tune(monitor, CHANNELS[next]);
        wake();
      }
    });
    canvas.addEventListener("pointercancel", () => {
      drag = null;
    });
    canvas.addEventListener("pointerleave", () => hover(undefined));

    // --- Drawing ---
    let request = 0;
    let last = performance.now();
    let slow = 0;
    const screens = monitors.map(({ screen }) => screen.material);
    const draw = (now: number) => {
      request = requestAnimationFrame(draw);
      const busy = now < busyUntil || walk !== null;
      if (!busy && (calm || now - last < FRAME - 2)) return;
      const elapsed = now - last;
      last = now;
      const dt = Math.min(0.05, elapsed / 1000);
      slow = elapsed > 45 && elapsed < 400 ? slow + 1 : Math.max(0, slow - 1);
      if (slow > 30 && ratio > 0.9) {
        ratio = Math.max(0.85, ratio * 0.8);
        slow = 0;
        resize();
      }
      stand(dt);
      approach(dt);
      camera.position.copy(eye);
      camera.lookAt(aim);
      const seconds = calm ? 2 : now / 1000;
      for (const { uniforms } of screens) uniforms.time.value = seconds;
      lab.water.uniforms.time.value = seconds;
      lab.blinkers.forEach((light, i) => {
        light.emissiveIntensity = Math.sin(seconds * (5 + i * 3.7)) > -0.2 ? 2 : 0.1;
      });
      for (const [id, { monitor, light }] of works) {
        const [, power, brightness] = GLOW[id];
        const more = lit === id ? 1.2 : 1;
        const { uniforms } = monitor.screen.material;
        uniforms.light.value = damp(uniforms.light.value, brightness * more, 9, dt);
        light.intensity = damp(light.intensity, power * (lit === id ? 2.4 : 1), 9, dt);
      }
      scrollPage("tropical", calm ? 0 : seconds);
      scrollPage("text-delta", 0);
      slideSwitch("daybreak", calm ? 0 : seconds);
      slideSwitch("thaw", calm ? 0 : seconds + 5);
      if (!calm) {
        letters.step(Math.min(50, elapsed));
        letters.draw();
        letterTexture.needsUpdate = true;
      }
      space.step(calm ? 0 : dt);
      renderer.setRenderTarget(voidTarget);
      renderer.render(space.scene, space.camera);
      renderer.setRenderTarget(null);
      composer.render(dt);
      // Nothing that casts a shadow ever moves.
      renderer.shadowMap.autoUpdate = false;
    };
    cleanup.push(() => cancelAnimationFrame(request));
    canvas.setAttribute("aria-hidden", "true");
    canvas.className = "lab-canvas";
    container.append(canvas);
    request = requestAnimationFrame(draw);

    return {
      highlight,
      enter: (id) =>
        new Promise((done) => {
          tip.hidden = true;
          veil.style.background = WORKS.find((work) => work.id === id)?.paper ?? "#000";
          highlight(id);
          walk = { id, k: 0, done };
        }),
      dispose,
    };
  } catch (error) {
    dispose();
    throw error;
  }
}
