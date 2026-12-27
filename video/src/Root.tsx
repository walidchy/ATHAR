import { Composition } from "remotion";
import { Demonstration, DEMONSTRATION_FRAMES } from "./Demonstration";
import { FPS } from "./theme";

export function Root() {
  return (
    <Composition
      id="Demonstration"
      component={Demonstration}
      durationInFrames={DEMONSTRATION_FRAMES}
      fps={FPS}
      width={1280}
      height={720}
    />
  );
}
