import editorTexts from "../../texts/editor-texts.json";
export type HelpLanguage = "zh" | "en";
export interface LocalizedText {
    zh: string;
    en: string;
}
export function pickLocalized(text: LocalizedText, language: HelpLanguage): string {
    return language === "en" ? text.en : text.zh;
}
export interface ModulePropertyDoc {
    key: string;
    group: string;
    label: LocalizedText;
    summary: LocalizedText;
    bonusable?: boolean;
    nonBonusable?: boolean;
}
export interface ModulePropertyGroup {
    id: string;
    title: LocalizedText;
    description: LocalizedText;
}
export interface HelpLink {
    label: LocalizedText;
    url: string;
    description?: LocalizedText;
}
export type HelpBlock = {
    type: "p";
    text: LocalizedText;
} | {
    type: "heading";
    text: LocalizedText;
} | {
    type: "list";
    ordered?: boolean;
    items: LocalizedText[];
} | {
    type: "code";
    title?: LocalizedText;
    code: string;
} | {
    type: "note";
    tone: "tip" | "warning";
    title?: LocalizedText;
    text: LocalizedText;
} | {
    type: "table";
    headers: LocalizedText[];
    rows: LocalizedText[][];
} | {
    type: "propertyDocs";
} | {
    type: "links";
    items: HelpLink[];
};
export interface HelpChapter {
    id: string;
    title: LocalizedText;
    summary: LocalizedText;
    blocks: HelpBlock[];
}
interface HelpTextData {
    officialGuideUrl: string;
    modulePropertyGroups: ModulePropertyGroup[];
    modulePropertyDocs: ModulePropertyDoc[];
    chapters: HelpChapter[];
}
const helpTextData = editorTexts.help as unknown as HelpTextData;
export const OFFICIAL_MODDING_GUIDE_URL = helpTextData.officialGuideUrl;
export const MODULE_PROPERTY_GROUPS: ModulePropertyGroup[] = helpTextData.modulePropertyGroups;
export const MODULE_PROPERTY_DOCS: ModulePropertyDoc[] = helpTextData.modulePropertyDocs;
export const HELP_CHAPTERS: HelpChapter[] = helpTextData.chapters;
const DOC_BY_PATH = new Map<string, ModulePropertyDoc>(MODULE_PROPERTY_DOCS.map((item) => [item.key, item]));
const PARENT_FALLBACK_PATHS = new Set([
    "weaponAppearance",
    "weaponAppearance.barrel",
    "weaponAppearance.shot",
    "fireArc"
]);
export function getModulePropertyDoc(path: Array<string | number>): ModulePropertyDoc | undefined {
    const segments = path.filter((segment): segment is string => typeof segment === "string");
    if (segments.length === 0) {
        return undefined;
    }
    const exact = DOC_BY_PATH.get(segments.join("."));
    if (exact) {
        return exact;
    }
    for (let length = segments.length - 1; length >= 1; length -= 1) {
        const candidate = segments.slice(0, length).join(".");
        if (PARENT_FALLBACK_PATHS.has(candidate)) {
            return DOC_BY_PATH.get(candidate);
        }
    }
    return undefined;
}
