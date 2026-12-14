import { Color, Icon, type Image, type Widget } from "@raycast/api";
import { getProgressIcon } from "@raycast/utils";
import { SEVERITY_COLORS } from "./colors";
import type { LimitView, UsageView } from "./display";

export function limitIcon({ fraction, severity }: LimitView): Image.ImageLike {
  return fraction === undefined ? Icon.Circle : getProgressIcon(fraction, SEVERITY_COLORS[severity]);
}

export function noticeAccessory({ notice, limits }: UsageView): Widget.Accessory[] {
  if (!notice) return [];
  const source = limits.length > 0 ? Icon.Clock : Icon.ExclamationMark;
  return [{ icon: { source, tintColor: Color.SecondaryText }, tooltip: notice }];
}
