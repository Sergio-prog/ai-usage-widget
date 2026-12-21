export const FONT = `-apple-system, BlinkMacSystemFont, "SF Pro Display", "Helvetica Neue", sans-serif`;

export const COLORS = {
  background: "#08080A",
  window: "#121114",
  card: "rgba(255,255,255,0.026)",
  selected: "rgba(255,255,255,0.095)",
  pill: "#302E32",
  pillEdge: "#3A393D",
  menu: "#2D2D2F",
  menuEdge: "#4D4E50",
  divider: "#2A2A2D",
  track: "#2E2D30",
  text: "#EDEDF0",
  secondary: "#D2D1D5",
  muted: "#9E9DA1",
  placeholder: "#6E6E71",
  icon: "#8A898D",
  faint: "#5E5E63",
  green: "#59D499",
  orange: "#FF9F43",
  red: "#FF6363",
  claude: "#D97757",
  codex: "#5B8CF6",
  copilot: "#A371F7",
  antigravity: "#7B8CFF",
};

export const WINDOW = { x: 285, y: 40, width: 750, height: 472, scale: 1.8, radius: 26 };

export const LAYOUT = {
  searchCenter: 31.5,
  inset: 7.5,
  rowHeight: 38,
  rowRadius: 10,
  textLeft: 49.5,
  floatHeight: 35.5,
};

export const ROOT_LAYOUT = { cardTop: 63.5, cardHeight: 64, cardGap: 8.5, cardRadius: 14 };

export const COMMAND_LAYOUT = { listTop: 63, listWidth: 283, detailLeft: 300, detailRight: 23 };

export function toFrame(x: number, y: number) {
  return { x: WINDOW.x + x * WINDOW.scale, y: WINDOW.y + y * WINDOW.scale };
}
