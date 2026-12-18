export type MonokaiThemeVariant = "pro" | "classic" | "machine" | "octagon" | "ristretto" | "spectrum";
export const MONOKAI_THEME_OPTIONS: Array<{
    id: MonokaiThemeVariant;
    label: string;
}> = [
    { id: "pro", label: "Plum Midnight" },
    { id: "classic", label: "Ember Classic" },
    { id: "machine", label: "Harbor Teal" },
    { id: "octagon", label: "Indigo Prism" },
    { id: "ristretto", label: "Copper Dusk" },
    { id: "spectrum", label: "Neutral Bright" }
];
const THEME_STORAGE_KEY = "acbric-monokai-theme";
export function readStoredMonokaiTheme(): MonokaiThemeVariant {
    const storedTheme = window.localStorage.getItem(THEME_STORAGE_KEY);
    const matchedTheme = MONOKAI_THEME_OPTIONS.find((option) => option.id === storedTheme);
    return matchedTheme?.id || "pro";
}
export function applyMonokaiTheme(theme: MonokaiThemeVariant) {
    document.documentElement.dataset.monokaiTheme = theme;
    window.localStorage.setItem(THEME_STORAGE_KEY, theme);
}
