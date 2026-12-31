import { getEntityPropertyDoc } from "./entityPropertyDocs";
import { FIELD_LABELS, fieldLabel } from "./format";
import { readValueAtPath } from "./jsonPaths";
import type { ModulePropertyDoc } from "./moddingHelp";
export type ImageUnit = "tile" | "pixel";
export type ImageCoordinateField = "x" | "y" | "w" | "h";
export type ImageStringKind = "stem" | "filename" | "auto";
export interface ImageRectControlSchema {
    kind: "image-rect";
    defaultUnit: ImageUnit;
    fields: ImageCoordinateField[];
    valueKind: ImageStringKind;
    sourceMode: "own" | "inherited";
    sourcePath: Array<string | number>;
}
export interface ImageStringControlSchema {
    kind: "image-string";
    valueKind: ImageStringKind;
}
export type ImageControlSchema = ImageRectControlSchema | ImageStringControlSchema;
export interface FormNodeInput {
    entityType?: string;
    path: Array<string | number>;
    value: unknown;
    rootValue: unknown;
}
export interface FormControlPlugin {
    id: string;
    resolve: (input: FormNodeInput) => ImageControlSchema | null;
}
export interface ResolvedFormSchema {
    key: string | number | undefined;
    label: string;
    rawKey: string;
    doc?: ModulePropertyDoc;
    control?: ImageControlSchema;
}
export interface ImagePickerRequest {
    control: ImageControlSchema;
    current: {
        src: string;
        x?: number;
        y?: number;
        w?: number;
        h?: number;
    };
    onApply: (value: {
        src: string;
        x?: number;
        y?: number;
        w?: number;
        h?: number;
        unit?: ImageUnit;
    }) => void;
}
const RECT_COORD_KEYS: ImageCoordinateField[] = ["x", "y", "w", "h"];
const TILE_RECT_TOP_KEYS: Record<string, string[]> = {
    moduletype: [
        "appearance",
        "externalappearances",
        "damagedexternalappearances",
        "destroyedexternalappearances",
        "depletedresourceappearances"
    ],
    crewtype: ["simplelook", "simplelookspider"],
    armourtype: ["windowapp", "damagedapps"],
    charge: ["appearance", "unlitappearance"],
    decaltype: ["appearances"]
};
const IMAGE_STRING_KEYS: Record<string, ImageStringKind> = {
    src: "auto",
    spritesheet: "stem",
    bump: "stem",
    fragments: "stem",
    img: "filename",
    image: "filename",
    imgsmall: "filename",
    imgmedium: "filename",
    imglarge: "filename"
};
export function imageReferenceUsesFileName(value: string): boolean {
    return /\.[a-z0-9]{2,5}$/i.test(value.trim());
}
export function defaultImageRectUnit(entityType: string | undefined, path: Array<string | number>): ImageUnit {
    const topKey = path.find((segment): segment is string => typeof segment === "string");
    if (!topKey) {
        return "pixel";
    }
    const tileKeys = TILE_RECT_TOP_KEYS[(entityType || "").toLowerCase()];
    if (!tileKeys) {
        return "pixel";
    }
    return tileKeys.includes(topKey.toLowerCase()) ? "tile" : "pixel";
}
function isSpriteRectGeometry(value: unknown): value is Record<string, unknown> {
    if (!value || typeof value !== "object" || Array.isArray(value)) {
        return false;
    }
    const record = value as Record<string, unknown>;
    if (!("x" in record) && !("y" in record)) {
        return false;
    }
    return RECT_COORD_KEYS.some((key) => key in record && typeof record[key] === "number");
}
function inheritedFramesSource(path: Array<string | number>, rootValue: unknown): {
    path: Array<string | number>;
    src: string;
} | null {
    if (path.length < 3) {
        return null;
    }
    const index = path[path.length - 1];
    const framesKey = path[path.length - 2];
    if (typeof index !== "number" ||
        typeof framesKey !== "string" ||
        framesKey.toLowerCase() !== "frames") {
        return null;
    }
    const ownerPath = path.slice(0, -2);
    const owner = readValueAtPath(rootValue, ownerPath);
    if (!owner || typeof owner !== "object" || Array.isArray(owner)) {
        return null;
    }
    const ownerRecord = owner as Record<string, unknown>;
    if (typeof ownerRecord.src !== "string") {
        return null;
    }
    return { path: ownerPath, src: ownerRecord.src };
}
const imageRectPlugin: FormControlPlugin = {
    id: "image-rect",
    resolve({ entityType, path, value, rootValue }) {
        if (!isSpriteRectGeometry(value)) {
            return null;
        }
        if (typeof value.src === "string") {
            return {
                kind: "image-rect",
                defaultUnit: defaultImageRectUnit(entityType, path),
                fields: RECT_COORD_KEYS.filter((key) => key in value),
                valueKind: "auto",
                sourceMode: "own",
                sourcePath: path
            };
        }
        const inheritedSource = inheritedFramesSource(path, rootValue);
        if (!inheritedSource) {
            return null;
        }
        return {
            kind: "image-rect",
            defaultUnit: defaultImageRectUnit(entityType, path),
            fields: RECT_COORD_KEYS.filter((key) => key in value),
            valueKind: "auto",
            sourceMode: "inherited",
            sourcePath: inheritedSource.path
        };
    }
};
const imageStringPlugin: FormControlPlugin = {
    id: "image-string",
    resolve({ entityType, path, value, rootValue }) {
        if (typeof value !== "string") {
            return null;
        }
        const key = path[path.length - 1];
        if (typeof key !== "string") {
            return null;
        }
        const valueKind = IMAGE_STRING_KEYS[key.toLowerCase()];
        if (!valueKind) {
            return null;
        }
        if (key.toLowerCase() === "src") {
            const parentPath = path.slice(0, -1);
            const parentValue = readValueAtPath(rootValue, parentPath);
            if (imageRectPlugin.resolve({
                entityType,
                path: parentPath,
                value: parentValue,
                rootValue
            })) {
                return null;
            }
        }
        return {
            kind: "image-string",
            valueKind
        };
    }
};
const FORM_CONTROL_PLUGINS: FormControlPlugin[] = [
    imageRectPlugin,
    imageStringPlugin
];
export function resolveFormNodeSchema(input: FormNodeInput): ResolvedFormSchema {
    const key = input.path[input.path.length - 1];
    let control: ImageControlSchema | undefined;
    for (const plugin of FORM_CONTROL_PLUGINS) {
        const resolved = plugin.resolve(input);
        if (resolved) {
            control = resolved;
            break;
        }
    }
    const label = typeof key === "number"
        ? `#${key + 1}`
        : typeof key === "string"
            ? fieldLabel(key)
            : "";
    const rawKey = typeof key === "string" && FIELD_LABELS[key] ? key : "";
    return {
        key,
        label,
        rawKey,
        doc: typeof key === "string"
            ? getEntityPropertyDoc(input.entityType, input.path)
            : undefined,
        control
    };
}
