import { AbsoluteFill } from "remotion";
import { Background } from "./Background";
import { EndCard } from "./EndCard";
import { HotkeyIntro } from "./Keys";
import { RaycastWindow, ZoomShade } from "./RaycastWindow";
import { Title } from "./Title";

export function Launch() {
  return (
    <AbsoluteFill>
      <Background />
      <HotkeyIntro />
      <RaycastWindow />
      <ZoomShade />
      <Title />
      <EndCard />
    </AbsoluteFill>
  );
}
