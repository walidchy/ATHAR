/**
 * What the joinery studio is made of. These are materials, not interface colours: the drawings and the 3D scene
 * share them, and they stay the same in the light and the dark theme.
 */
export const TIMBER = {
  leg: "#b47a45",
  rail: "#c68d52",
  stretcher: "#a86c3a",
  seat: "#d3a066",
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

/** Light thrown on a place or a part: what is chosen, and what the engine refused. */
export const LIT = "#f0b040";
export const REFUSED = "#d9482b";
