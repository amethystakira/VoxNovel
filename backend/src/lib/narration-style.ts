export const NARRATION_STYLES = ["NATURAL", "STORYTELLING", "LIVELY"] as const;
export type NarrationStyle = (typeof NARRATION_STYLES)[number];

export function isNarrationStyle(value: unknown): value is NarrationStyle {
  return typeof value === "string" && NARRATION_STYLES.includes(value as NarrationStyle);
}
