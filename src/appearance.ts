export type Appearance = "system" | "light" | "dark";

export function resolveAppearance(saved: unknown, legacyDarkMode: unknown): Appearance {
  if (saved === "system" || saved === "light" || saved === "dark") return saved;
  if (typeof legacyDarkMode == "boolean") return legacyDarkMode ? "dark" : "light";
  return "system";
}

export function usesDarkAppearance(appearance: Appearance, systemDark: boolean) {
  return appearance == "dark" || (appearance == "system" && systemDark);
}
