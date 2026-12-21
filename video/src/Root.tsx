import { Composition } from "remotion";
import { Launch } from "./Launch";
import { T } from "./timeline";

export function RemotionRoot() {
  return (
    <Composition
      id="Launch"
      component={Launch}
      durationInFrames={T.duration}
      fps={60}
      width={1920}
      height={1080}
    />
  );
}
