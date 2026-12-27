/** The two shapes of the film: a screen, and a phone held upright. Scenes ask here where their pictures and words go. */
import { createContext, useContext } from "react";

export interface Format {
  tall: boolean;
  width: number;
  height: number;
  /** the part of the picture where the application is seen */
  stage: { x: number; y: number; width: number; height: number };
}

export const WIDE: Format = {
  tall: false,
  width: 1920,
  height: 1080,
  stage: { x: 0, y: 0, width: 1920, height: 1080 },
};
/** Four by five, the tallest a feed shows whole: words above, the application in the middle, captions under it. */
export const TALL: Format = {
  tall: true,
  width: 1080,
  height: 1350,
  stage: { x: 0, y: 232, width: 1080, height: 860 },
};

export const FormatContext = createContext(WIDE);
export const useFormat = () => useContext(FormatContext);
