/**
 * What the joinery studio is made of. These are materials, not interface colours: the drawings, the plates and the
 * 3D scene share them, and they stay the same in the light and the dark theme.
 */
export const TIMBER = {
  leg: "#b47a45",
  rail: "#c68d52",
  stretcher: "#a86c3a",
  seat: "#d3a066",
  panel: "#dbb27c",
  wedge: "#8a5229",
  /** Cut across the fibres, lighter than the faces. */
  end: "#e6c391",
  /** Growth rings, the line around a part, and the inside of a mortise. */
  grain: "#7a4a22",
  edge: "#3a2413",
  hollow: "#2e1b0e",
  /** The gauge and the frame that holds the panel. */
  frame: "#8a5a30",
  stock: "#5a3a22",
  steel: "#3a2f25",
  tape: "#d6992f",
} as const;

/** The room the stool stands in: the slab, the two lights and the name plates, by day and by night. */
export const ROOM = {
  day: { slab: "#8d7a64", edge: "#4f4234", sky: "#fff4e0", plate: "#fbf6ec", rim: "#b9a88f", ink: "#26231f" },
  night: { slab: "#3a3027", edge: "#1c1611", sky: "#ffd9a8", plate: "#2b241d", rim: "#5a4c3d", ink: "#f5efe4" },
  ground: "#5a4634",
  /** A name plate under the light. */
  lit: { rim: "#8a5d10", ink: "#1a140c" },
} as const;

/** Light thrown on a place or a part: what is chosen, and what the engine refused. */
export const LIT = "#f0b040";
export const REFUSED = "#d9482b";
