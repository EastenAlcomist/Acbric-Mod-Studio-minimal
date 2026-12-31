import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import editorTexts from "../../texts/editor-texts.json";
export type AppLanguage = "zh" | "en";
export interface AppLanguageOption {
    id: AppLanguage;
    label: string;
}
export const APP_LANGUAGE_OPTIONS: AppLanguageOption[] = [
    { id: "zh", label: "简体中文" },
    { id: "en", label: "English" }
];
const STORAGE_KEY = "acbric-language";
interface UiTextEntry {
    zh?: string;
    en?: string;
}
const uiTextMessages = (editorTexts.ui || {}) as Record<string, UiTextEntry>;
let activeLanguage: AppLanguage = "zh";
export function getActiveLanguage(): AppLanguage {
    return activeLanguage;
}
function interpolate(template: string, params?: Record<string, string | number>): string {
    if (!params) {
        return template;
    }
    return template.replace(/\{(\w+)\}/g, (match, key) => key in params ? String(params[key]) : match);
}
export function translate(text: string, params?: Record<string, string | number>): string {
    const entry = uiTextMessages[text];
    const template = entry
        ? activeLanguage === "en"
            ? entry.en || entry.zh || text
            : entry.zh || entry.en || text
        : text;
    return interpolate(template, params);
}
interface I18nContextValue {
    language: AppLanguage;
    setLanguage: (language: AppLanguage) => void;
    t: typeof translate;
}
const I18nContext = createContext<I18nContextValue>({
    language: "zh",
    setLanguage: () => undefined,
    t: translate
});
function readInitialLanguage(): AppLanguage {
    try {
        const stored = window.localStorage.getItem(STORAGE_KEY);
        if (stored === "zh" || stored === "en") {
            return stored;
        }
    }
    catch {
    }
    const systemLanguage = (navigator.language || "zh").toLowerCase();
    return systemLanguage.startsWith("zh") ? "zh" : "en";
}
export function I18nProvider({ children }: {
    children: ReactNode;
}) {
    const [language, setLanguage] = useState<AppLanguage>(readInitialLanguage);
    activeLanguage = language;
    useEffect(() => {
        activeLanguage = language;
        try {
            window.localStorage.setItem(STORAGE_KEY, language);
        }
        catch {
        }
        document.documentElement.lang = language === "zh" ? "zh-CN" : "en";
        window.acbricStudio
            ?.setAppLanguage?.(language)
            .catch(() => undefined);
    }, [language]);
    const value = useMemo<I18nContextValue>(() => ({ language, setLanguage, t: translate }), [language]);
    return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}
export function useI18n(): I18nContextValue {
    return useContext(I18nContext);
}
