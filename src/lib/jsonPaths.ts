export function cloneJsonValue<T>(value: T): T {
    return structuredClone(value);
}
export function updateValueAtPath(rootValue: unknown, path: Array<string | number>, nextValue: unknown): unknown {
    if (path.length === 0) {
        return cloneJsonValue(nextValue);
    }
    const clonedRoot = cloneJsonValue(rootValue);
    let current = clonedRoot as Record<string | number, unknown>;
    for (let index = 0; index < path.length - 1; index += 1) {
        current = current[path[index]] as Record<string | number, unknown>;
    }
    current[path[path.length - 1]] = cloneJsonValue(nextValue);
    return clonedRoot;
}
export function removeValueAtPath(rootValue: unknown, path: Array<string | number>): unknown {
    if (path.length === 0) {
        return rootValue;
    }
    const clonedRoot = cloneJsonValue(rootValue);
    let current = clonedRoot as Record<string | number, unknown>;
    for (let index = 0; index < path.length - 1; index += 1) {
        current = current[path[index]] as Record<string | number, unknown>;
    }
    const finalKey = path[path.length - 1];
    if (Array.isArray(current) && typeof finalKey === "number") {
        current.splice(finalKey, 1);
    }
    else {
        delete current[finalKey];
    }
    return clonedRoot;
}
export function addObjectField(rootValue: unknown, objectPath: Array<string | number>, fieldName: string): unknown {
    const target = readValueAtPath(rootValue, objectPath);
    if (!target || typeof target !== "object" || Array.isArray(target)) {
        return rootValue;
    }
    const nextValue = {
        ...(target as Record<string, unknown>),
        [fieldName]: ""
    };
    return updateValueAtPath(rootValue, objectPath, nextValue);
}
export function appendArrayItem(rootValue: unknown, arrayPath: Array<string | number>, itemValue: unknown): unknown {
    const target = readValueAtPath(rootValue, arrayPath);
    if (!Array.isArray(target)) {
        return rootValue;
    }
    return updateValueAtPath(rootValue, arrayPath, [...target, cloneJsonValue(itemValue)]);
}
export function readValueAtPath(rootValue: unknown, path: Array<string | number>): unknown {
    let current = rootValue;
    for (const segment of path) {
        if (current === null || current === undefined) {
            return undefined;
        }
        current = (current as Record<string | number, unknown>)[segment];
    }
    return current;
}
export function makeEmptyValueLike(value: unknown): unknown {
    if (Array.isArray(value)) {
        return [];
    }
    if (value && typeof value === "object") {
        return {};
    }
    if (typeof value === "number") {
        return 0;
    }
    if (typeof value === "boolean") {
        return false;
    }
    return "";
}
