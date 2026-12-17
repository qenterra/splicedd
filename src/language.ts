export type Language = "en" | "ru";

/** Use a saved choice when available; otherwise follow the system language list. */
export function resolveLanguage(systemLanguages: readonly string[], saved?: unknown): Language {
  if (saved === "en" || saved === "ru") return saved;
  for (const locale of systemLanguages) {
    const language = locale.toLowerCase().split(/[-_]/)[0];
    if (language == "en" || language == "ru") return language;
  }
  return "en";
}
