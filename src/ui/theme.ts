// The web app's notebook palette (tirasvakti web/src/styles/tokens.css), converted from OKLCH.
export const colors = {
  paper: "#f9f3e7",
  paperDeep: "#f1e8d8",
  line: "#c6d2e1",
  ink: "#15233e",
  inkSoft: "#425069",
  inkFaint: "#717b8d",
  accent: "#1b3c7b",
  accentWash: "#d1e1f7",
  margin: "#c6463e",
  danger: "#a12623",
  dangerWash: "#ffe0da",
  ok: "#256039",
} as const;

export const fonts = {
  display: "Fraunces_600SemiBold",
  text: "SourceSans3_400Regular",
  textBold: "SourceSans3_600SemiBold",
} as const;

export const space = { 1: 4, 2: 8, 3: 12, 4: 16, 5: 24, 6: 32, 7: 48 } as const;

/** Smallest touch target, in dp. */
export const TOUCH = 48;

function luminance(hex: string): number {
  const channel = (i: number) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * channel(1) + 0.7152 * channel(3) + 0.0722 * channel(5);
}

/** WCAG contrast ratio between two #rrggbb colours. */
export function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [number, number];
  return (hi + 0.05) / (lo + 0.05);
}
