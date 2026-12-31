import { MODULE_PROPERTY_DOCS, MODULE_PROPERTY_GROUPS } from "./moddingHelp";
import type { LocalizedText, ModulePropertyDoc, ModulePropertyGroup } from "./moddingHelp";
import editorTexts from "../../texts/editor-texts.json";
export interface EntityDocSet {
    id: string;
    aliases: string[];
    title: LocalizedText;
    description: LocalizedText;
    groups: ModulePropertyGroup[];
    docs: ModulePropertyDoc[];
    fallbackPaths: string[];
}
interface RawEntityDocSet extends EntityDocSet {
    useModulePropertyDocs?: boolean;
}
interface EntityDocsTextData {
    genericDocs: Record<string, ModulePropertyDoc>;
    docSets: RawEntityDocSet[];
}
const entityDocsTextData = editorTexts.entityDocs as unknown as EntityDocsTextData;
export const GENERIC_DOCS: Record<string, ModulePropertyDoc> = entityDocsTextData.genericDocs;
export const ENTITY_DOC_SETS: EntityDocSet[] = entityDocsTextData.docSets.map((rawSet) => {
    const { useModulePropertyDocs, ...set } = rawSet;
    return useModulePropertyDocs
        ? { ...set, groups: MODULE_PROPERTY_GROUPS, docs: MODULE_PROPERTY_DOCS }
        : set;
});
const DOC_SET_BY_ID = new Map<string, EntityDocSet>(ENTITY_DOC_SETS.map((set) => [set.id, set]));
const DOC_MAPS = new Map<string, Map<string, ModulePropertyDoc>>(ENTITY_DOC_SETS.map((set) => [
    set.id,
    new Map(set.docs.map((doc) => [doc.key, doc]))
]));
const DIRECTORY_TO_SET = new Map<string, string>();
for (const set of ENTITY_DOC_SETS) {
    for (const alias of set.aliases) {
        DIRECTORY_TO_SET.set(alias.toLowerCase(), set.id);
    }
}
export function getEntityDocSetForDirectory(directory: string | null | undefined): EntityDocSet | undefined {
    if (!directory) {
        return undefined;
    }
    const id = DIRECTORY_TO_SET.get(directory.toLowerCase());
    return id ? DOC_SET_BY_ID.get(id) : undefined;
}
export function getEntityDocSetById(id: string | null | undefined): EntityDocSet | undefined {
    return id ? DOC_SET_BY_ID.get(id.toLowerCase()) : undefined;
}
export function hasEntityPropertyDocs(directory: string | null | undefined): boolean {
    return Boolean(getEntityDocSetForDirectory(directory));
}
export function getEntityPropertyDoc(directory: string | null | undefined, path: Array<string | number>): ModulePropertyDoc | undefined {
    const segments = path.filter((segment): segment is string => typeof segment === "string");
    if (segments.length === 0) {
        return undefined;
    }
    const set = getEntityDocSetForDirectory(directory);
    const exactKey = segments.join(".");
    if (!set) {
        return segments.length === 1 ? GENERIC_DOCS[exactKey] : undefined;
    }
    const map = DOC_MAPS.get(set.id);
    if (!map) {
        return undefined;
    }
    const exact = map.get(exactKey);
    if (exact) {
        return exact;
    }
    if (segments.length === 1 && GENERIC_DOCS[exactKey] && exactKey !== "name") {
        return GENERIC_DOCS[exactKey];
    }
    for (let length = segments.length - 1; length >= 1; length -= 1) {
        const candidate = segments.slice(0, length).join(".");
        if (set.fallbackPaths.includes(candidate)) {
            return map.get(candidate);
        }
    }
    return undefined;
}
export function docLabel(doc: ModulePropertyDoc, language: "zh" | "en"): string {
    return language === "en" ? doc.label.en : doc.label.zh;
}
export function docSummary(doc: ModulePropertyDoc, language: "zh" | "en"): string {
    return language === "en" ? doc.summary.en : doc.summary.zh;
}
