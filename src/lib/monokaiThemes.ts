export type MonokaiThemeVariant = "pro" | "classic" | "machine" | "octagon" | "ristretto" | "spectrum" | "contrast" | "light" | "dark";
export const MONOKAI_THEME_OPTIONS: Array<{
    id: MonokaiThemeVariant;
    label: string;
}> = [
    { id: "light", label: "VS Code Light" },
    { id: "dark", label: "VS Code Dark" },
    { id: "contrast", label: "High Contrast" }
];
const THEME_STORAGE_KEY = "acbric-monokai-theme";
const DEFAULT_MONOKAI_THEME: MonokaiThemeVariant = "dark";
export function readStoredMonokaiTheme(): MonokaiThemeVariant {
    const storedTheme = window.localStorage.getItem(THEME_STORAGE_KEY);
    const matchedTheme = MONOKAI_THEME_OPTIONS.find((option) => option.id === storedTheme);
    return matchedTheme?.id || DEFAULT_MONOKAI_THEME;
}
export function applyMonokaiTheme(theme: MonokaiThemeVariant) {
    document.documentElement.dataset.monokaiTheme = theme;
    window.localStorage.setItem(THEME_STORAGE_KEY, theme);
}
