import * as THREE from "three";

// The original advanced by a fixed step per frame at 60fps.
const FRAMES = 60;

/** The VOID scene, drawn full-screen on its own page and on a monitor in the lab. */
export function createVoidScene() {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x000000);
  const camera = new THREE.PerspectiveCamera(75, 1, 0.1, 1000);
  camera.position.z = 50;

  const wire = (opacity: number) =>
    new THREE.MeshBasicMaterial({ color: 0x00ff00, wireframe: true, transparent: true, opacity });
  const knot = new THREE.Mesh(new THREE.TorusKnotGeometry(10, 3, 100, 16), wire(0.3));
  const core = new THREE.Mesh(new THREE.IcosahedronGeometry(4, 0), wire(0.8));
  const positions = Float32Array.from({ length: 6000 }, () => (Math.random() - 0.5) * 100);
  const dust = new THREE.Points(
    new THREE.BufferGeometry().setAttribute("position", new THREE.BufferAttribute(positions, 3)),
    new THREE.PointsMaterial({ size: 0.05, color: 0x00ffff, transparent: true, opacity: 0.8 }),
  );
  scene.add(knot, core, dust);

  return {
    scene,
    camera,
    /** Advances by dt seconds. The camera leans towards the pointer, given from -0.5 to 0.5. */
    step(dt: number, pointer = { x: 0, y: 0 }) {
      const frames = dt * FRAMES;
      knot.rotation.x += 0.01 * frames;
      knot.rotation.y += 0.01 * frames;
      core.rotation.x -= 0.02 * frames;
      core.rotation.y -= 0.02 * frames;
      dust.rotation.y += 0.002 * frames;
      const follow = 1 - 0.95 ** frames;
      camera.position.x += (pointer.x * 5 - camera.position.x) * follow;
      camera.position.y += (-pointer.y * 5 - camera.position.y) * follow;
      camera.lookAt(scene.position);
    },
    dispose() {
      for (const object of [knot, core, dust]) {
        object.geometry.dispose();
        object.material.dispose();
      }
    },
  };
}
