import { Composition, Still } from "remotion";
import { Demonstration, DEMONSTRATION_FRAMES } from "./Demonstration";
import { loadFootage, type Footage } from "./footage";
import { TALL, WIDE } from "./format";
import { Cover } from "./scenes/Cover";
import { FPS } from "./theme";
import { FILM, Trailer } from "./Trailer";

/** The footage is read once, before the first frame: its pictures, and where the pointer was in each. */
const withFootage = async ({ props }: { props: { tall: boolean } }) => ({
  props: { ...props, footage: await loadFootage() },
});
const none = undefined as unknown as Footage;

export function Root() {
  return (
    <>
      <Composition
        id="Trailer"
        component={Trailer}
        durationInFrames={FILM}
        fps={FPS}
        width={WIDE.width}
        height={WIDE.height}
        defaultProps={{ footage: none, tall: false }}
        calculateMetadata={withFootage}
      />
      <Composition
        id="LinkedIn"
        component={Trailer}
        durationInFrames={FILM}
        fps={FPS}
        width={TALL.width}
        height={TALL.height}
        defaultProps={{ footage: none, tall: true }}
        calculateMetadata={withFootage}
      />
      <Still id="Thumbnail" component={Cover} width={WIDE.width} height={WIDE.height} />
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
