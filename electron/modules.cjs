const fs = require("node:fs");
const fsPromises = require("node:fs/promises");
const path = require("node:path");
const JSON5 = require("json5");
function parseJsonDefinitionFile(text) {
    const withoutBom = text.charCodeAt(0) === 0xfeff ? text.slice(1) : text;
    try {
        return JSON.parse(withoutBom);
    }
    catch {
        try {
            return JSON5.parse(withoutBom);
        }
        catch {
            return null;
        }
    }
}
async function findDirectoryCaseInsensitive(parentPath, directoryName) {
    if (!parentPath || !fs.existsSync(parentPath)) {
        return "";
    }
    const expectedName = directoryName.toLowerCase();
    const entries = await fsPromises.readdir(parentPath, {
        withFileTypes: true
    });
    const matchingEntry = entries.find((entry) => entry.isDirectory() && entry.name.toLowerCase() === expectedName);
    return matchingEntry ? path.join(parentPath, matchingEntry.name) : "";
}
async function readModuleRecords(rootPath, source, relativeRootPath = rootPath) {
    const moduleDirectory = await findDirectoryCaseInsensitive(rootPath, "ModuleType");
    if (!moduleDirectory) {
        return [];
    }
    const entries = await fsPromises.readdir(moduleDirectory, {
        withFileTypes: true
    });
    const files = entries
        .filter((entry) => entry.isFile() && entry.name.toLowerCase().endsWith(".json"))
        .sort((left, right) => left.name.localeCompare(right.name, "en"));
    const records = [];
    let order = 0;
    for (const entry of files) {
        const absoluteFilePath = path.join(moduleDirectory, entry.name);
        let parsed;
        try {
            parsed = parseJsonDefinitionFile(await fsPromises.readFile(absoluteFilePath, "utf8"));
        }
        catch {
            continue;
        }
        if (!Array.isArray(parsed)) {
            continue;
        }
        parsed.forEach((record, itemIndex) => {
            if (!record || typeof record !== "object" || Array.isArray(record)) {
                return;
            }
            if (typeof record.name !== "string" || record.name === "") {
                return;
            }
            records.push({
                record,
                source,
                fileName: entry.name,
                relativePath: source === "mod"
                    ? path
                        .relative(relativeRootPath, absoluteFilePath)
                        .split(path.sep)
                        .join("/")
                    : "",
                itemIndex,
                order
            });
            order += 1;
        });
    }
    return records;
}
function flipAppearanceValue(value) {
    if (!value || typeof value !== "object" || Array.isArray(value)) {
        return value;
    }
    const appearance = value;
    if (appearance.base &&
        typeof appearance.base === "object" &&
        !Array.isArray(appearance.base)) {
        return {
            ...appearance,
            base: flipAppearanceValue(appearance.base),
            cases: Array.isArray(appearance.cases)
                ? appearance.cases.map((entry) => entry && typeof entry === "object" && !Array.isArray(entry)
                    ? {
                        ...entry,
                        value: flipAppearanceValue(entry.value)
                    }
                    : entry)
                : appearance.cases
        };
    }
    return {
        ...appearance,
        flipped: appearance.flipped !== true
    };
}
function flipWeaponAppearance(value) {
    if (!value || typeof value !== "object" || Array.isArray(value)) {
        return value;
    }
    return {
        ...value,
        back: flipAppearanceValue(value.back),
        flipped: value.flipped !== true
    };
}
function mergeModuleRecord(definition, sourceRecord, baseRecord) {
    const record = sourceRecord.record;
    return {
        ...(baseRecord || {}),
        ...record,
        appearance: record.flippedFrom && baseRecord
            ? flipAppearanceValue(baseRecord.appearance)
            : record.appearance ?? baseRecord?.appearance,
        weaponAppearance: record.flippedFrom && baseRecord
            ? flipWeaponAppearance(baseRecord.weaponAppearance)
            : record.weaponAppearance ?? baseRecord?.weaponAppearance,
        flipped: record.flippedFrom && baseRecord
            ? baseRecord.flipped !== true
            : record.flipped === true
    };
}
function buildEffectiveModules(recordGroups) {
    const definitions = new Map();
    const sources = new Map();
    const recordsByName = new Map();
    const pendingFlips = new Map();
    for (const records of recordGroups) {
        for (const sourceRecord of records) {
            const record = sourceRecord.record;
            recordsByName.set(record.name, sourceRecord);
            if (typeof record.flippedFrom === "string") {
                pendingFlips.set(record.name, sourceRecord);
                continue;
            }
            pendingFlips.delete(record.name);
            if (record.remove === true) {
                definitions.delete(record.name);
                sources.delete(record.name);
                continue;
            }
            let baseRecord = null;
            if (record.patch === true) {
                baseRecord = definitions.get(record.name) || null;
            }
            else if (typeof record.deriveFrom === "string") {
                baseRecord = definitions.get(record.deriveFrom) || null;
            }
            definitions.set(record.name, mergeModuleRecord(record, sourceRecord, baseRecord));
            sources.set(record.name, sourceRecord);
        }
    }
    const resolvingNames = new Set();
    function resolveFlippedModule(name) {
        if (definitions.has(name)) {
            return true;
        }
        if (resolvingNames.has(name)) {
            return false;
        }
        const sourceRecord = pendingFlips.get(name);
        if (!sourceRecord) {
            return false;
        }
        resolvingNames.add(name);
        const sourceName = sourceRecord.record.flippedFrom;
        const sourceAvailable = definitions.has(sourceName) || resolveFlippedModule(sourceName);
        if (!sourceAvailable) {
            resolvingNames.delete(name);
            return false;
        }
        const baseDefinition = definitions.get(sourceName);
        definitions.set(name, mergeModuleRecord(sourceRecord.record, sourceRecord, baseDefinition));
        sources.set(name, sourceRecord);
        resolvingNames.delete(name);
        return true;
    }
    for (const name of pendingFlips.keys()) {
        resolveFlippedModule(name);
    }
    return { definitions, sources };
}
function collectSourceNames(value, sourceNames = new Set()) {
    if (!value || typeof value !== "object") {
        return sourceNames;
    }
    if (Array.isArray(value)) {
        for (const item of value) {
            collectSourceNames(item, sourceNames);
        }
        return sourceNames;
    }
    if (typeof value.src === "string" && value.src !== "") {
        sourceNames.add(value.src);
    }
    for (const child of Object.values(value)) {
        collectSourceNames(child, sourceNames);
    }
    return sourceNames;
}
function sanitizeModuleFileName(moduleName) {
    const safeName = moduleName
        .replace(/[<>:"/\\|?*\u0000-\u001f]/gu, "_")
        .replace(/[. ]+$/gu, "")
        .trim();
    return `${safeName || "MODULE"}.json`;
}
function createModuleOrganizationPlan(records) {
    const recordsByName = new Map();
    const firstOrderByName = new Map();
    for (const sourceRecord of records) {
        const name = sourceRecord.record.name;
        const existing = recordsByName.get(name) || [];
        existing.push(sourceRecord);
        recordsByName.set(name, existing);
        if (!firstOrderByName.has(name)) {
            firstOrderByName.set(name, sourceRecord.order);
        }
    }
    const parentByModule = new Map();
    for (const name of recordsByName.keys()) {
        parentByModule.set(name, name);
    }
    function findRoot(name) {
        let current = name;
        while (parentByModule.get(current) !== current) {
            current = parentByModule.get(current);
        }
        return current;
    }
    function joinModules(leftName, rightName) {
        if (!parentByModule.has(leftName) || !parentByModule.has(rightName)) {
            return;
        }
        const leftRoot = findRoot(leftName);
        const rightRoot = findRoot(rightName);
        if (leftRoot !== rightRoot) {
            parentByModule.set(rightRoot, leftRoot);
        }
    }
    const childNames = new Set();
    for (const [name, moduleRecords] of recordsByName) {
        for (const sourceRecord of moduleRecords) {
            const record = sourceRecord.record;
            if (typeof record.flippedFrom === "string" ||
                typeof record.deriveFrom === "string") {
                childNames.add(name);
            }
            for (const linkedName of [
                record.flippedFrom,
                record.deriveFrom,
                record.verticallyFlippedVersion
            ]) {
                if (typeof linkedName === "string") {
                    joinModules(name, linkedName);
                }
            }
            if (Array.isArray(record.variants)) {
                for (const variantName of record.variants) {
                    if (typeof variantName === "string") {
                        childNames.add(variantName);
                        joinModules(name, variantName);
                    }
                }
            }
        }
    }
    const components = new Map();
    for (const name of parentByModule.keys()) {
        const root = findRoot(name);
        const members = components.get(root) || [];
        members.push(name);
        components.set(root, members);
    }
    const usedFileNames = new Set();
    const files = [];
    for (const members of components.values()) {
        members.sort((left, right) => left.localeCompare(right, "en"));
        const primaryNames = members
            .filter((name) => !childNames.has(name))
            .sort((left, right) => firstOrderByName.get(left) - firstOrderByName.get(right));
        const rootName = primaryNames[0] || members[0];
        let fileName = sanitizeModuleFileName(rootName);
        let suffix = 2;
        while (usedFileNames.has(fileName.toLowerCase())) {
            fileName = sanitizeModuleFileName(`${rootName}_${suffix}`);
            suffix += 1;
        }
        usedFileNames.add(fileName.toLowerCase());
        const memberNames = new Set(members);
        const fileRecords = records
            .filter((sourceRecord) => memberNames.has(sourceRecord.record.name))
            .sort((left, right) => left.order - right.order)
            .map((sourceRecord) => sourceRecord.record);
        files.push({
            fileName,
            rootName,
            moduleNames: members,
            records: fileRecords
        });
    }
    files.sort((left, right) => left.fileName.localeCompare(right.fileName, "en"));
    return files;
}
async function writeModuleOrganization(records, outputDirectory) {
    const files = createModuleOrganizationPlan(records);
    await fsPromises.mkdir(outputDirectory, { recursive: true });
    for (const file of files) {
        await fsPromises.writeFile(path.join(outputDirectory, file.fileName), `${JSON.stringify(file.records, null, 2)}\n`, "utf8");
    }
    return {
        fileCount: files.length,
        moduleCount: records.length,
        files: files.map((file) => ({
            fileName: file.fileName,
            rootName: file.rootName,
            moduleNames: file.moduleNames
        }))
    };
}
module.exports = {
    buildEffectiveModules,
    collectSourceNames,
    createModuleOrganizationPlan,
    findDirectoryCaseInsensitive,
    readModuleRecords,
    writeModuleOrganization
};
