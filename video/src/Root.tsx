import { Fragment } from "react";
import { Composition, Still } from "remotion";
import { Demonstration, demonstrationFrames } from "./Demonstration";
import { loadFootage, type Footage } from "./footage";
import { TALL, WIDE } from "./format";
import { LANGUAGES } from "./language";
import { Cover } from "./scenes/Cover";
import { FPS } from "./theme";
import { type Film, FILM, Trailer } from "./Trailer";

/** The footage is read once, before the first frame: its pictures, and where the pointer was in each. */
const withFootage = async ({ props }: { props: Film }) => ({
  props: { ...props, footage: await loadFootage(props.language) },
});
const none = undefined as unknown as Footage;

/** Everything there is in each language: `Trailer-ar`, `Trailer-en`, and so on. */
export const Root = () =>
  LANGUAGES.map((language) => (
    <Fragment key={language}>
      <Composition
        id={`Trailer-${language}`}
        component={Trailer}
        durationInFrames={FILM}
        fps={FPS}
        width={WIDE.width}
        height={WIDE.height}
        defaultProps={{ footage: none, tall: false, language }}
        calculateMetadata={withFootage}
      />
      <Composition
        id={`LinkedIn-${language}`}
        component={Trailer}
        durationInFrames={FILM}
        fps={FPS}
        width={TALL.width}
        height={TALL.height}
        defaultProps={{ footage: none, tall: true, language }}
        calculateMetadata={withFootage}
      />
      <Still
        id={`Thumbnail-${language}`}
        component={Cover}
        width={WIDE.width}
        height={WIDE.height}
        defaultProps={{ language }}
      />
      <Composition
        id={`Demonstration-${language}`}
        component={Demonstration}
        durationInFrames={demonstrationFrames(language)}
        fps={FPS}
        width={1280}
        height={720}
        defaultProps={{ language }}
      />
    </Fragment>
  ));
