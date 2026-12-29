import type { WorkId } from "../works";
import type { Channel } from "./screens";

export interface MonitorPlan {
  x: number;
  /** Height of the monitor's foot. */
  y: number;
  /** Depth of its front face. */
  z: number;
  /** Width of the screen. */
  w: number;
  turn?: number;
  tilt?: number;
  shell: "beige" | "grey" | "black";
  shows: WorkId | Channel;
  /** Hangs from the ceiling. */
  hung?: boolean;
}

export const ROOM = { width: 6.4, height: 2.95, depth: 7.5 };
export const RACK = { width: 3.1, back: 0.14, front: 0.7, shelves: [0.1, 0.8, 1.54] };

const [LOW, MID, TOP] = RACK.shelves;
const FRONT = RACK.front - 0.02;

/** A monitor is 1.2 screens wide and 1.04 screens high. */
export const MONITORS: MonitorPlan[] = [
  // The works stand in the middle, where a phone can see them all.
  { x: -0.4, y: TOP, z: FRONT, w: 0.59, turn: 0.05, shell: "beige", shows: "letters" },
  { x: 0.4, y: TOP, z: FRONT, w: 0.59, turn: -0.06, shell: "grey", shows: "text-delta" },
  { x: -0.4, y: MID, z: FRONT + 0.02, w: 0.6, turn: 0.03, shell: "grey", shows: "tropical" },
  { x: 0.4, y: MID, z: FRONT, w: 0.6, turn: -0.04, shell: "black", shows: "void" },
  { x: -0.4, y: LOW, z: FRONT, w: 0.56, turn: 0.02, shell: "beige", shows: "daybreak" },
  { x: 0.4, y: LOW, z: FRONT + 0.01, w: 0.56, turn: -0.03, shell: "grey", shows: "thaw" },

  { x: -1.1, y: TOP, z: FRONT, w: 0.46, turn: 0.18, shell: "black", shows: "noise" },
  { x: -1.12, y: TOP + 0.48, z: FRONT - 0.03, w: 0.3, turn: 0.1, shell: "beige", shows: "wave" },
  { x: 1.09, y: TOP, z: FRONT, w: 0.44, turn: -0.16, shell: "beige", shows: "sky" },
  { x: 1.12, y: TOP + 0.46, z: FRONT - 0.05, w: 0.33, turn: -0.3, shell: "grey", shows: "off" },
  { x: 0.02, y: TOP + 0.62, z: FRONT - 0.06, w: 0.31, turn: 0.08, shell: "black", shows: "log" },
  { x: -1.12, y: MID, z: FRONT, w: 0.33, turn: 0.2, shell: "beige", shows: "log" },
  { x: -1.1, y: MID + 0.345, z: FRONT - 0.04, w: 0.3, turn: 0.08, shell: "grey", shows: "off" },
  { x: 1.1, y: MID, z: FRONT, w: 0.5, turn: -0.14, shell: "beige", shows: "noise" },
  { x: -1.12, y: LOW, z: FRONT, w: 0.48, turn: 0.12, shell: "grey", shows: "sky" },
  { x: 1.12, y: LOW, z: FRONT - 0.02, w: 0.46, turn: -0.1, shell: "black", shows: "wave" },

  { x: -2.1, y: 0, z: 1.25, w: 0.56, turn: 0.62, shell: "beige", shows: "noise" },
  { x: -2.08, y: 0.584, z: 1.2, w: 0.42, turn: 0.45, shell: "grey", shows: "log" },
  { x: -2.12, y: 1.02, z: 1.18, w: 0.3, turn: 0.7, shell: "black", shows: "off" },
  { x: 2.12, y: 0, z: 1.2, w: 0.6, turn: -0.6, shell: "grey", shows: "wave" },
  { x: 2.1, y: 0.625, z: 1.16, w: 0.44, turn: -0.75, shell: "beige", shows: "noise" },
  { x: 1.62, y: 0, z: 1.75, w: 0.3, turn: -0.4, tilt: -0.2, shell: "black", shows: "log" },
  {
    x: -1.86,
    y: 1.72,
    z: 1,
    w: 0.4,
    turn: 0.42,
    tilt: 0.2,
    shell: "black",
    shows: "bars",
    hung: true,
  },
  {
    x: 1.94,
    y: 1.6,
    z: 1,
    w: 0.46,
    turn: -0.45,
    tilt: 0.2,
    shell: "beige",
    shows: "sky",
    hung: true,
  },
];
