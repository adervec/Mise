// The colour themes are font.js's shared list (house standard 24): it keeps the choice for this app, starts
// from the device's light/dark setting, and sets --t-* on <html>; theme.css maps those onto Mise's variables.
import { useSyncExternalStore } from "react";

// i18n-keys: System | Light | Dark | Midnight | Slate | Ocean | Forest | Ember | Gold | Synthwave | Terminal | Paper | Pastel | Mono | High contrast | Mono dark
interface Theme { id: string; label: string; dark: boolean; colors: Record<string, string> }
interface House { themes: Theme[]; theme(): string; setTheme(id: string): void; addThemes(list: Theme[]): number }
const { appFont } = globalThis as unknown as { appFont?: House };

// Mise's old Mono was dark; the shared Mono is light, so the dark one stays as an extra.
appFont?.addThemes([{ id: "mono-dark", label: "Mono dark", dark: true, colors: {
  bg: "#0d0d0d", surface: "#1b1b1b", surface2: "#242424", line: "#404040", text: "#f2f2f2", dim: "#a0a0a0",
  accent: "#e8e8e8", "on-accent": "#0d0d0d", good: "#8fcf9f", warn: "#e0b93a", bad: "#ff8a80",
} }]);

// A theme saved before Mise used the shared list moves over once.
try {
  const old = localStorage.getItem("mise.theme");
  if (old && appFont) {
    if (appFont.theme() === "system") appFont.setTheme(old === "mono" ? "mono-dark" : old);
    localStorage.removeItem("mise.theme");
  }
} catch { /* private mode */ }

export const themes: Theme[] = appFont ? appFont.themes : [];
export const setTheme = (id: string) => appFont?.setTheme(id);
const subscribe = (f: () => void) => {
  document.addEventListener("app-theme-change", f);
  return () => document.removeEventListener("app-theme-change", f);
};
/** the reader's choice: a theme id, or "system" */
export const useTheme = () => useSyncExternalStore(subscribe, () => appFont?.theme() ?? "system");
