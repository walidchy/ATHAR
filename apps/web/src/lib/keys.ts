import type { Key } from "@/i18n/messages";

/** One line of a list of keys: any of these keys does this. */
export type KeyRow = readonly [keys: readonly string[], does: Key];

const ARROWS = ["←", "→", "↑", "↓"] as const;
/** "And so on", after the first keys of a row of digits. */
export const MORE = "…";
const DIGITS = ["1", "2", "3", MORE] as const;

/**
 * What the keyboard does, place by place. Each list is shown beside the place it belongs to, and all of
 * them together on the accessibility page: said once here, so that the two can never disagree.
 */
export const KEYS = {
  everywhere: [
    [["Tab"], "pages.accessibility.key.next"],
    [["Shift+Tab"], "pages.accessibility.key.previous"],
    [["Enter"], "pages.accessibility.key.open"],
    [ARROWS, "pages.accessibility.key.inside"],
    [["Escape"], "pages.accessibility.key.close"],
  ],
  player: [
    [["Space", "K"], "learn.video.keyPlay"],
    [["←", "→"], "learn.video.keySeek"],
    [["J", "L"], "learn.video.keyJump"],
    [["M"], "learn.video.keyMute"],
    [["C"], "learn.video.keyCaptions"],
    [["F"], "learn.video.keyFull"],
  ],
  studio: [
    [["Ctrl+Enter"], "studio.check"],
    [["Ctrl+Z"], "studio.undo"],
    [["Ctrl+Shift+Z"], "studio.redo"],
  ],
  zellige: [
    [ARROWS, "studio.zellige.key.move"],
    [["Shift"], "studio.zellige.key.fine"],
    [["Enter"], "studio.zellige.key.fit"],
    [["R"], "studio.zellige.key.turn"],
    [["A"], "studio.zellige.around"],
    [DIGITS, "studio.zellige.key.glaze"],
    [["Delete"], "studio.zellige.remove"],
    [["Escape"], "studio.zellige.key.back"],
  ],
  loom: [
    [DIGITS, "studio.loom.key.press"],
    [["Backspace"], "studio.loom.unpick"],
    [ARROWS, "studio.loom.key.move"],
    [["Space"], "studio.loom.key.cell"],
  ],
} as const satisfies Record<string, readonly KeyRow[]>;
