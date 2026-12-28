import Matter from "matter-js";

export const LETTERS = ["A", "B", "D", "O"] as const;
export type Letter = (typeof LETTERS)[number];

const PATHS: Record<Letter, string> = {
  A: "M 50 5 L 5 95 L 25 95 L 35 70 L 65 70 L 75 95 L 95 95 L 50 5 Z M 42 58 L 50 38 L 58 58 Z",
  B: "M 15 5 L 15 95 L 65 95 Q 90 95 90 75 Q 90 55 65 52 Q 85 48 85 30 Q 85 5 60 5 Z M 35 18 L 58 18 Q 68 18 68 30 Q 68 40 58 40 L 35 40 Z M 35 55 L 62 55 Q 73 55 73 70 Q 73 82 62 82 L 35 82 Z",
  D: "M 15 5 L 15 95 L 55 95 Q 90 95 90 50 Q 90 5 55 5 Z M 35 20 L 55 20 Q 72 20 72 50 Q 72 80 55 80 L 35 80 Z",
  O: "M 50 5 Q 5 5 5 50 Q 5 95 50 95 Q 95 95 95 50 Q 95 5 50 5 Z M 50 22 Q 75 22 75 50 Q 75 78 50 78 Q 25 78 25 50 Q 25 22 50 22 Z",
};
const TEXT = [
  ..."吾輩は猫である。名前はまだ無い。どこで生れたかとんと見当がつかぬ。",
  ..."何でも薄暗いじめじめした所でニャーニャー泣いていた事だけは記憶している。",
  ..."吾輩はここで始めて人間というものを見た。しかもあとで聞くとそれは書生という",
  ..."人間中で一番獰悪な種族であったそうだ。この書生というのは時々我々を捕えて煮て食うという話である。",
  ..."しかしその当時は何という考もなかったから別段恐しいとも思わなかった。",
  ..."ただ彼の掌に載せられてスーと持ち上げられた時何だかフワフワした感じがあったばかりである。",
];
const CELL = 16;
const MAX_BALLS = 60;
const SPAWN_MS = 300;

/** Balls falling on a letter made of text, drawn full-screen on its page and on a lab monitor. */
export function createLetterGrid(canvas: HTMLCanvasElement) {
  const context = canvas.getContext("2d");
  const backdrop = document.createElement("canvas");
  const paint = backdrop.getContext("2d");
  if (!context || !paint) throw new Error("2D canvas is unavailable");
  const engine = Matter.Engine.create({ gravity: { x: 0, y: 1 } });
  const { world } = engine;
  const balls: { body: Matter.Body; radius: number }[] = [];
  const size = { w: 1, h: 1, ratio: 1 };
  let letter: Letter = "A";
  let solids: Matter.Body[] = [];
  let sinceSpawn = 0;

  // The text never moves, so it is drawn once per letter and size.
  function build() {
    if (!paint) return;
    const { w, h, ratio } = size;
    backdrop.width = Math.round(w * ratio);
    backdrop.height = Math.round(h * ratio);
    const side = Math.min(w, h) * 0.7;
    const shape = new Path2D();
    shape.addPath(
      new Path2D(PATHS[letter]),
      new DOMMatrix().translate((w - side) / 2, (h - side) / 2).scale(side / 100),
    );
    Matter.Composite.remove(world, solids);
    const wall = { isStatic: true };
    solids = [
      Matter.Bodies.rectangle(w / 2, h + 25, w + 100, 50, wall),
      Matter.Bodies.rectangle(-25, h / 2, 50, h, wall),
      Matter.Bodies.rectangle(w + 25, h / 2, 50, h, wall),
    ];
    paint.fillStyle = "#000";
    paint.fillRect(0, 0, backdrop.width, backdrop.height);
    const cols = Math.ceil(w / CELL);
    const rows = Math.ceil(h / CELL);
    const inside: boolean[] = [];
    for (let i = 0; i < cols * rows; i++) {
      const x = ((i % cols) + 0.5) * CELL;
      const y = (Math.floor(i / cols) + 0.5) * CELL;
      inside.push(paint.isPointInPath(shape, x, y, "evenodd"));
    }
    paint.setTransform(ratio, 0, 0, ratio, 0, 0);
    paint.font = `${CELL - 2}px monospace`;
    paint.textAlign = "center";
    paint.textBaseline = "middle";
    inside.forEach((solid, i) => {
      const x = ((i % cols) + 0.5) * CELL;
      const y = (Math.floor(i / cols) + 0.5) * CELL;
      paint.fillStyle = solid ? "rgba(0, 255, 100, 0.85)" : "rgba(0, 255, 0, 0.06)";
      paint.fillText(TEXT[i % TEXT.length], x, y);
      if (solid) {
        solids.push(
          Matter.Bodies.rectangle(x, y, CELL, CELL, {
            isStatic: true,
            friction: 0.3,
            restitution: 0.4,
          }),
        );
      }
    });
    Matter.Composite.add(world, solids);
  }

  function spawn(x: number, y: number) {
    const radius = 6 + Math.random() * 6;
    const body = Matter.Bodies.circle(x, y, radius, {
      restitution: 0.6,
      friction: 0.1,
      density: 0.002,
    });
    Matter.Body.setVelocity(body, { x: (Math.random() - 0.5) * 4, y: 0 });
    Matter.Composite.add(world, body);
    balls.push({ body, radius });
    if (balls.length > MAX_BALLS) {
      const oldest = balls.shift();
      if (oldest) Matter.Composite.remove(world, oldest.body);
    }
  }

  function draw() {
    if (!context) return;
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.drawImage(backdrop, 0, 0);
    context.setTransform(size.ratio, 0, 0, size.ratio, 0, 0);
    for (const [grow, color] of [
      [5, "rgba(0, 255, 150, 0.14)"],
      [2, "rgba(0, 255, 150, 0.28)"],
      [0, "rgb(0, 235, 165)"],
    ] as const) {
      context.fillStyle = color;
      for (const { body, radius } of balls) {
        context.beginPath();
        context.arc(body.position.x, body.position.y, radius + grow, 0, Math.PI * 2);
        context.fill();
      }
    }
  }

  return {
    spawn,
    draw,
    resize(w: number, h: number, ratio = 1) {
      Object.assign(size, { w: Math.max(1, w), h: Math.max(1, h), ratio });
      canvas.width = Math.round(size.w * ratio);
      canvas.height = Math.round(size.h * ratio);
      // Balls outside the new walls would fall forever.
      for (const { body } of balls) {
        if (body.position.x > w || body.position.y > h) {
          Matter.Body.setPosition(body, { x: Math.random() * w, y: -20 });
        }
      }
      build();
      draw();
    },
    setLetter(next: Letter) {
      letter = next;
      build();
      draw();
    },
    /** Advances by ms and drops a new ball now and then. */
    step(ms: number) {
      // Matter is unstable with steps longer than a 60fps frame.
      for (let left = Math.min(ms, 50); left > 0; left -= 16) {
        Matter.Engine.update(engine, Math.min(left, 16));
      }
      sinceSpawn += ms;
      if (sinceSpawn > SPAWN_MS) {
        sinceSpawn = 0;
        spawn(Math.random() * size.w, -20);
      }
    },
    dispose() {
      Matter.Composite.clear(world, false);
      Matter.Engine.clear(engine);
    },
  };
}
