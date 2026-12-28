/** The film: every scene at its place, on the bars of the music. */
import type { ReactNode } from "react";
import { AbsoluteFill } from "remotion";
import { PAGE } from "@/lib/paint";
import { Captions } from "./Captions";
import type { Footage } from "./footage";
import { FormatContext, TALL, useFormat, WIDE } from "./format";
import { type Language, Spoken } from "./language";
import { Scene } from "./Scene";
import { Engine } from "./scenes/Engine";
import { Future } from "./scenes/Future";
import { markOnScreen, Opening } from "./scenes/Opening";
import { Atlas, Home } from "./scenes/Platform";
import { Stool } from "./scenes/Stool";
import { Zellige } from "./scenes/Zellige";
import { Soundtrack } from "./Sound";

export const FILM = 2280;
const AT = { home: 345, atlas: 450, zellige: 560, stool: 1040, engine: 1440, future: 1920 };

/** On the tall film the page is not as high as the picture: what is above and under it is the page's own colour. */
const Ground = ({ by, children }: { by: "day" | "night"; children: ReactNode }) => (
  <AbsoluteFill style={{ background: PAGE[by] }}>{children}</AbsoluteFill>
);

function Scenes({ footage }: { footage: Footage }) {
  const { width, height } = useFormat();
  return (
    <AbsoluteFill style={{ background: PAGE.night }}>
      <Scene from={0} to={AT.home}>
        <Opening />
      </Scene>
      <Scene from={AT.home} to={AT.atlas} way={{ by: "star", ...markOnScreen(width, height) }}>
        <Ground by="night">
          <Home footage={footage} />
        </Ground>
      </Scene>
      <Scene from={AT.atlas} to={AT.zellige} way={{ by: "edge", paint: "saffron" }}>
        <Ground by="night">
          <Atlas footage={footage} />
        </Ground>
      </Scene>
      <Scene from={AT.zellige} to={AT.stool} way={{ by: "edge", paint: "emerald" }}>
        <Ground by="night">
          <Zellige footage={footage} />
        </Ground>
      </Scene>
      <Scene from={AT.stool} to={AT.engine} way={{ by: "edge", paint: "terra" }}>
        <Ground by="day">
          <Stool footage={footage} />
        </Ground>
      </Scene>
      <Scene from={AT.engine} to={AT.future} way={{ by: "edge", paint: "saffron" }}>
        <Ground by="day">
          <Engine footage={footage} />
        </Ground>
      </Scene>
      <Scene from={AT.future} to={FILM} way={{ by: "edge", paint: "emerald" }}>
        <Future from={AT.future} />
      </Scene>
      <Captions />
      <Soundtrack />
    </AbsoluteFill>
  );
}

export type Film = { footage: Footage; tall: boolean; language: Language };

export const Trailer = ({ footage, tall, language }: Film) => (
  <Spoken language={language}>
    <FormatContext value={tall ? TALL : WIDE}>
      <Scenes footage={footage} />
    </FormatContext>
  </Spoken>
);
