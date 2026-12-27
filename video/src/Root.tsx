import { Composition, Still } from "remotion";
import { Demonstration, DEMONSTRATION_FRAMES } from "./Demonstration";
import { Cover } from "./scenes/Cover";
import { FPS } from "./theme";

export function Root() {
  return (
    <>
      <Still id="Thumbnail" component={Cover} width={1920} height={1080} />
      <Composition
        id="Demonstration"
        component={Demonstration}
        durationInFrames={DEMONSTRATION_FRAMES}
        fps={FPS}
        width={1280}
        height={720}
      />
    </>
  );
}
