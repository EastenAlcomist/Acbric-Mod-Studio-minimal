import type { TextFileSummary } from "../types";
export const LANGUAGE_NAMES: Record<string, string> = {
    chi: "中文",
    zho: "中文",
    en: "English",
    eng: "English",
    de: "Deutsch",
    deu: "Deutsch",
    fr: "Français",
    fra: "Français",
    jpn: "日本語",
    ja: "日本語",
    kor: "한국어",
    ko: "한국어",
    ru: "Русский",
    rus: "Русский"
};
export function parsePropertyLabels(text: string): Map<string, string> {
    const labels = new Map<string, string>();
    for (const rawLine of text.split(/\r?\n/u)) {
        const line = rawLine.trim();
        if (line === "" || line.startsWith("#") || line.startsWith("!")) {
            continue;
        }
        const separatorIndex = line.indexOf("=");
        if (separatorIndex <= 0) {
            continue;
        }
        const key = line.slice(0, separatorIndex).trim();
        const value = line
            .slice(separatorIndex + 1)
            .replace(/\\n/gu, " ")
            .trim();
        if (key && value) {
            labels.set(key, value);
        }
    }
    return labels;
}
function mergeLanguageLabels(languageLabels: Record<string, Map<string, string>>, languageCode: string, labels: Map<string, string>) {
    const existingLabels = languageLabels[languageCode] || new Map<string, string>();
    for (const [key, value] of labels) {
        existingLabels.set(key, value);
    }
    languageLabels[languageCode] = existingLabels;
}
export async function loadMergedLanguageLabels(textFiles: TextFileSummary[]): Promise<Record<string, Map<string, string>>> {
    const labelFiles = textFiles.filter((file) => file.relativePath.toLowerCase().endsWith(".properties"));
    const [gameLanguageFiles, modLanguageFiles] = await Promise.all([
        window.acbricStudio.loadGameLanguageFiles().catch(() => []),
        Promise.all(labelFiles.map(async (file) => {
            const language = file.fileName
                .replace(/\.properties$/iu, "")
                .toLowerCase();
            const loadedFile = await window.acbricStudio.loadTextFile(file.relativePath);
            return {
                language,
                labels: parsePropertyLabels(loadedFile.text)
            };
        }))
    ]);
    const nextLabels: Record<string, Map<string, string>> = {};
    for (const file of gameLanguageFiles) {
        mergeLanguageLabels(nextLabels, file.language, parsePropertyLabels(file.text));
    }
    for (const file of modLanguageFiles) {
        mergeLanguageLabels(nextLabels, file.language, file.labels);
    }
    return nextLabels;
}
export function moduleDisplayName(moduleId: string, labels: Map<string, string> | undefined): string {
    return (labels?.get(`mod_${moduleId}`) ||
        labels?.get(moduleId) ||
        moduleId);
}
