import { cfg } from "../config";
import { usesDarkAppearance } from "../appearance";

const systemAppearance = window.matchMedia("(prefers-color-scheme: dark)");

export function refreshDarkMode() {
  if (usesDarkAppearance(cfg().appearance, systemAppearance.matches)) {
    document.documentElement.classList.add("dark");
  } else {
    document.documentElement.classList.remove("dark");
  }
}

systemAppearance.addEventListener("change", () => {
  if (cfg().appearance == "system") refreshDarkMode();
});
