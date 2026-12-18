const crypto = require("node:crypto");
const fs = require("node:fs");
const fsPromises = require("node:fs/promises");
const path = require("node:path");
const JSON5 = require("json5");
let mergeLanguage = "zh";
function mergeText(zh, en) {
    return mergeLanguage === "en" ? en : zh;
}
function setMergeLanguage(language) {
    mergeLanguage = language === "en" ? "en" : "zh";
}
const SKIPPED_DIRECTORIES = new Set([
    ".git",
    ".acbric-studio",
    ".idea",
    "build",
    "dist",
    "generated",
    "node_modules",
    "out",
    "release"
]);
const TEXT_EXTENSIONS = new Set([".properties", ".txt"]);
const SHIP_DIRECTORIES = new Set([
    "ships",
    "landships",
    "monsters",
    "buildings",
    "bonusconstructions",
    "challengeships"
]);
const SHIP_REFERENCE_KEYS = new Set([
    "buildingTiers",
    "buildingUpgradeSequences",
    "landshipTiers",
    "landshipUpgradeSequences",
    "shipTiers",
    "shipUpgradeSequences"
]);
const REFERENCE_KEYS = new Set([
    "aliases",
    "bonuses",
    "dependencies",
    "deriveFrom",
    "flippedFrom",
    "providesBonus",
    "required",
    "requiredCharge",
    "requiresBonus",
    "shout",
    "shouts",
    "spawnCrewOnImpact",
    "type",
    "variants"
]);
function stripByteOrderMark(text) {
    return text.charCodeAt(0) === 0xfeff ? text.slice(1) : text;
}
function parseJsonText(text) {
    const source = stripByteOrderMark(text);
    try {
        return JSON.parse(source);
    }
    catch {
        return JSON5.parse(source);
    }
}
function stableJson(value) {
    if (Array.isArray(value)) {
        return `[${value.map(stableJson).join(",")}]`;
    }
    if (value && typeof value === "object") {
        return `{${Object.keys(value)
            .sort()
            .map((key) => `${JSON.stringify(key)}:${stableJson(value[key])}`)
            .join(",")}}`;
    }
    return JSON.stringify(value);
}
function fileHash(content) {
    return crypto.createHash("sha256").update(content).digest("hex");
}
function relativePath(rootPath, filePath) {
    return path.relative(rootPath, filePath).split(path.sep).join("/");
}
function safeFilePart(value, fallback = "item") {
    const safeValue = String(value || "")
        .replace(/[<>:"/\\|?*\u0000-\u001f]/gu, "_")
        .replace(/\s+/gu, "_")
        .replace(/^\.+/u, "")
        .slice(0, 110);
    return safeValue || fallback;
}
function sourceModSuffix(project) {
    return safeFilePart(project.modId || path.basename(project.rootPath), "mod");
}
function orderedProjects(projects) {
    return [...projects].sort((left, right) => String(left.modId || path.basename(left.rootPath)).localeCompare(String(right.modId || path.basename(right.rootPath)), "en", { sensitivity: "base" }));
}
async function walkFiles(rootPath) {
    const files = [];
    async function visit(directoryPath) {
        const entries = await fsPromises.readdir(directoryPath, { withFileTypes: true });
        for (const entry of entries) {
            if (entry.isSymbolicLink()) {
                continue;
            }
            const entryPath = path.join(directoryPath, entry.name);
            if (entry.isDirectory()) {
                if (!SKIPPED_DIRECTORIES.has(entry.name.toLowerCase())) {
                    await visit(entryPath);
                }
                continue;
            }
            if (entry.isFile()) {
                files.push(entryPath);
            }
        }
    }
    await visit(rootPath);
    return files;
}
function parseProperties(text) {
    const values = new Map();
    for (const rawLine of text.split(/\r?\n/u)) {
        const line = rawLine.trim();
        if (line === "" || line.startsWith("#") || line.startsWith("!")) {
            continue;
        }
        const separatorIndex = line.search(/[=:]/u);
        if (separatorIndex <= 0) {
            continue;
        }
        values.set(line.slice(0, separatorIndex).trim(), line.slice(separatorIndex + 1).trimStart());
    }
    return values;
}
async function loadProjectJson(project) {
    const documents = [];
    for (const summary of project.files) {
        if (summary.status !== "ok") {
            continue;
        }
        const absolutePath = path.join(project.rootPath, summary.relativePath);
        try {
            const text = await fsPromises.readFile(absolutePath, "utf8");
            documents.push({
                project,
                summary,
                absolutePath,
                data: parseJsonText(text),
                text
            });
        }
        catch {
        }
    }
    return documents;
}
function entityEventKey(project, relativeFilePath, itemIndex) {
    return `${project.rootPath}::${relativeFilePath}::${itemIndex}`;
}
function buildEntityGroups(documents) {
    const groups = new Map();
    for (const document of documents) {
        if (!document.summary.isEntityFolder || !Array.isArray(document.data)) {
            continue;
        }
        document.data.forEach((record, itemIndex) => {
            if (!record ||
                typeof record !== "object" ||
                Array.isArray(record) ||
                typeof record.name !== "string") {
                return;
            }
            const groupKey = `${document.summary.directory.toLowerCase()}\u0000${record.name}`;
            const group = groups.get(groupKey) || {
                key: groupKey,
                directory: document.summary.directory,
                name: record.name,
                events: []
            };
            group.events.push({
                key: entityEventKey(document.project, document.summary.relativePath, itemIndex),
                project: document.project,
                document,
                itemIndex,
                record
            });
            groups.set(groupKey, group);
        });
    }
    return groups;
}
function recordKind(record) {
    if (record.remove === true) {
        return mergeText("删除", "Remove");
    }
    if (record.patch === true) {
        return mergeText("补丁", "Patch");
    }
    if (typeof record.deriveFrom === "string") {
        return mergeText(`派生自 ${record.deriveFrom}`, `Derived from ${record.deriveFrom}`);
    }
    if (typeof record.flippedFrom === "string") {
        return mergeText(`翻转自 ${record.flippedFrom}`, `Flipped from ${record.flippedFrom}`);
    }
    return mergeText("定义", "Definition");
}
function changedFieldNames(record) {
    if (record.patch !== true) {
        return [];
    }
    return Object.keys(record).filter((key) => !["name", "patch"].includes(key));
}
function hasEntityConflict(group) {
    const projects = new Set(group.events.map((event) => event.project.rootPath));
    if (projects.size < 2) {
        return false;
    }
    const definitions = group.events.filter((event) => event.record.patch !== true &&
        typeof event.record.deriveFrom !== "string");
    const distinctDefinitions = new Map();
    for (const event of definitions) {
        distinctDefinitions.set(stableJson(event.record), event);
    }
    if (distinctDefinitions.size > 1) {
        return true;
    }
    if (group.events.some((event) => event.record.remove === true) &&
        group.events.some((event) => event.record.remove !== true)) {
        return true;
    }
    const patchFields = new Map();
    for (const event of group.events) {
        if (event.record.patch !== true) {
            continue;
        }
        for (const fieldName of changedFieldNames(event.record)) {
            const entries = patchFields.get(fieldName) || [];
            entries.push({
                rootPath: event.project.rootPath,
                value: stableJson(event.record[fieldName])
            });
            patchFields.set(fieldName, entries);
        }
    }
    for (const entries of patchFields.values()) {
        const distinctValues = new Set(entries.map((entry) => entry.value));
        const distinctRoots = new Set(entries.map((entry) => entry.rootPath));
        if (distinctValues.size > 1 && distinctRoots.size > 1) {
            return true;
        }
    }
    let latestDefinition = null;
    for (const event of group.events) {
        if (event.record.patch !== true &&
            typeof event.record.deriveFrom !== "string") {
            latestDefinition = event;
            continue;
        }
        if (event.record.patch === true &&
            latestDefinition &&
            latestDefinition.project.rootPath !== event.project.rootPath) {
            for (const fieldName of changedFieldNames(event.record)) {
                if (Object.prototype.hasOwnProperty.call(latestDefinition.record, fieldName) &&
                    stableJson(latestDefinition.record[fieldName]) !==
                        stableJson(event.record[fieldName])) {
                    return true;
                }
            }
        }
    }
    return false;
}
function makeEntityConflict(group) {
    const details = group.events.map((event) => {
        const fields = changedFieldNames(event.record);
        const fieldDescription = fields.length > 0
            ? mergeText(`，字段：${fields.slice(0, 8).join(", ")}`, `, fields: ${fields.slice(0, 8).join(", ")}`)
            : "";
        return `${event.project.displayName} · ${recordKind(event.record)}${fieldDescription} · ${event.document.summary.relativePath}`;
    });
    const roots = [...new Set(group.events.map((event) => event.project.rootPath))];
    const canKeepBoth = roots.every((rootPath) => group.events.some((event) => event.project.rootPath === rootPath &&
        event.record.patch !== true));
    const options = [
        {
            id: "load-order",
            label: mergeText("按游戏加载顺序", "Follow game load order"),
            description: mergeText("保留原顺序；后加载补丁覆盖同名字段，符合游戏默认行为。", "Keep the original order; later patches override fields with the same name, matching default game behavior.")
        },
        {
            id: "keep-first",
            label: mergeText("仅保留最先生效项", "Keep only the first effective item"),
            description: mergeText("跳过后续 MOD 中这一实体的记录，减少覆盖风险。", "Skip records for this entity in later mods to reduce override risk.")
        },
        {
            id: "keep-last",
            label: mergeText("仅保留最后生效项", "Keep only the last effective item"),
            description: mergeText("跳过先前 MOD 中这一实体的记录，只采用最后来源。", "Skip records for this entity in earlier mods and use only the last source.")
        }
    ];
    if (canKeepBoth) {
        options.push({
            id: "keep-both",
            label: mergeText("保留两份并重命名", "Keep both and rename"),
            description: mergeText("后续 MOD 的实体名称添加来源后缀，并更新同 MOD 中可识别的直接引用。", "Add a source suffix to entities from later mods and update recognizable direct references within the same mod.")
        });
    }
    else {
        details.push(mergeText("此冲突只包含补丁记录，无法安全地重命名成第二份独立实体。", "This conflict only contains patch records and cannot be safely renamed into a second independent entity."));
    }
    return {
        id: `entity:${group.directory.toLowerCase()}:${group.name}`,
        kind: "entity",
        title: `${group.directory} / ${group.name}`,
        target: group.name,
        sourceRoots: roots,
        details,
        options,
        defaultDecision: "load-order"
    };
}
async function collectFileGroups(projects) {
    const groups = new Map();
    for (const project of projects) {
        const files = await walkFiles(project.rootPath);
        for (const absolutePath of files) {
            const relativeFilePath = relativePath(project.rootPath, absolutePath);
            if (relativeFilePath.toLowerCase() === "info.json") {
                continue;
            }
            const key = relativeFilePath.toLowerCase();
            const group = groups.get(key) || {
                key,
                relativePath: relativeFilePath,
                sources: []
            };
            group.sources.push({ project, absolutePath });
            groups.set(key, group);
        }
    }
    return groups;
}
async function analyzeTextConflict(group) {
    if (group.sources.length < 2) {
        return null;
    }
    const contents = await Promise.all(group.sources.map(async (source) => {
        const content = await fsPromises.readFile(source.absolutePath, "utf8");
        return { ...source, content, hash: fileHash(content) };
    }));
    if (new Set(contents.map((content) => content.hash)).size === 1) {
        return null;
    }
    const details = [];
    if (path.extname(group.relativePath).toLowerCase() === ".properties") {
        const keyValues = contents.map((content) => parseProperties(content.content));
        const allKeys = new Set(keyValues.flatMap((values) => [...values.keys()]));
        for (const key of allKeys) {
            const values = new Set(keyValues.map((propertyValues) => propertyValues.get(key)).filter(Boolean));
            if (values.size > 1) {
                details.push(mergeText(`文本键 ${key} 在 ${values.size} 个 MOD 中取值不同`, `Text key ${key} has different values in ${values.size} mods`));
            }
        }
    }
    const isProperties = path.extname(group.relativePath).toLowerCase() === ".properties";
    return {
        id: `text:${group.key}`,
        kind: "text",
        title: mergeText(`文本冲突 / ${group.relativePath}`, `Text conflict / ${group.relativePath}`),
        target: group.relativePath,
        sourceRoots: group.sources.map((source) => source.project.rootPath),
        details: details.length > 0
            ? details.slice(0, 30)
            : group.sources.map((source) => `${source.project.displayName} · ${source.project.rootPath}`),
        options: isProperties
            ? [
                {
                    id: "merge-last",
                    label: mergeText("合并文本，后加载优先", "Merge texts, later load wins"),
                    description: mergeText("保留所有不重复键；同键使用最后加载 MOD 的值。", "Keep all unique keys; for duplicate keys, use the value from the last-loaded mod.")
                },
                {
                    id: "first",
                    label: mergeText("使用最先读取文件", "Use the first-read file"),
                    description: mergeText("整个文本文件采用最早加载 MOD 的版本。", "Use the earliest-loaded mod's version for the entire text file.")
                },
                {
                    id: "last",
                    label: mergeText("使用最后读取文件", "Use the last-read file"),
                    description: mergeText("整个文本文件采用最后加载 MOD 的版本。", "Use the last-loaded mod's version for the entire text file.")
                }
            ]
            : [
                {
                    id: "first",
                    label: mergeText("使用最先读取文件", "Use the first-read file"),
                    description: mergeText("整个文本文件采用最早加载 MOD 的版本。", "Use the earliest-loaded mod's version for the entire text file.")
                },
                {
                    id: "last",
                    label: mergeText("使用最后读取文件", "Use the last-read file"),
                    description: mergeText("整个文本文件采用最后加载 MOD 的版本。", "Use the last-loaded mod's version for the entire text file.")
                }
            ],
        defaultDecision: isProperties ? "merge-last" : "last"
    };
}
async function analyzeAssetConflict(group) {
    if (group.sources.length < 2) {
        return null;
    }
    const hashes = await Promise.all(group.sources.map(async (source) => {
        const content = await fsPromises.readFile(source.absolutePath);
        return fileHash(content);
    }));
    if (new Set(hashes).size === 1) {
        return null;
    }
    return {
        id: `asset:${group.key}`,
        kind: "asset",
        title: mergeText(`文件冲突 / ${group.relativePath}`, `File conflict / ${group.relativePath}`),
        target: group.relativePath,
        sourceRoots: group.sources.map((source) => source.project.rootPath),
        details: group.sources.map((source) => `${source.project.displayName} · ${source.absolutePath}`),
        options: [
            {
                id: "first",
                label: mergeText("使用最先加载版本", "Use the first-loaded version"),
                description: mergeText("保留最早 MOD 中的同名资源。", "Keep the file with the same name from the earliest mod.")
            },
            {
                id: "last",
                label: mergeText("使用最后加载版本", "Use the last-loaded version"),
                description: mergeText("保留最后 MOD 中的同名资源。", "Keep the file with the same name from the last mod.")
            }
        ],
        defaultDecision: "last"
    };
}
function makeJsonFileConflict(entries, hashes) {
    const firstDirectory = entries[0].file.directory.toLowerCase();
    const canKeepBoth = entries.every((entry) => entry.file.directory.toLowerCase() === firstDirectory);
    const options = [
        {
            id: "first",
            label: mergeText("使用最先加载版本", "Use the first-loaded version"),
            description: mergeText("跳过后续 MOD 中的同路径 JSON 文件。", "Skip JSON files with the same path in later mods.")
        },
        {
            id: "last",
            label: mergeText("使用最后加载版本", "Use the last-loaded version"),
            description: mergeText("跳过先前 MOD 中的同路径 JSON 文件。", "Skip JSON files with the same path in earlier mods.")
        }
    ];
    if (canKeepBoth) {
        options.push({
            id: "keep-both",
            label: mergeText("文件名加来源后缀并保留两份", "Keep both with a source suffix"),
            description: SHIP_DIRECTORIES.has(firstDirectory)
                ? mergeText("舰船文件会重命名，并更新同 MOD 中可识别的舰船编队引用。", "Ship files will be renamed, and recognizable fleet references in the same mod will be updated.")
                : mergeText("两份 JSON 都会保留，后者文件名添加来源后缀。", "Both JSON files are kept; the later file name gets a source suffix.")
        });
    }
    return {
        id: `file:${entries[0].file.relativePath.toLowerCase()}`,
        kind: "file",
        title: mergeText(`JSON 文件冲突 / ${entries[0].file.relativePath}`, `JSON file conflict / ${entries[0].file.relativePath}`),
        target: entries[0].file.relativePath,
        sourceRoots: entries.map((entry) => entry.project.rootPath),
        details: entries.map((entry, index) => `${entry.project.displayName} · ${entry.file.relativePath} · ${hashes[index].slice(0, 12)}`),
        options,
        defaultDecision: "last"
    };
}
async function analyzeWorkspaceMerge(workspaceProjects) {
    const projects = orderedProjects(workspaceProjects);
    const documents = (await Promise.all(projects.map((project) => loadProjectJson(project)))).flat();
    const entityGroups = buildEntityGroups(documents);
    const fileGroups = await collectFileGroups(projects);
    const conflicts = [];
    const warnings = [];
    for (const project of projects) {
        for (const file of project.files) {
            if (file.status === "invalid") {
                warnings.push(mergeText(`${project.displayName}: ${file.relativePath} 无法解析，已跳过。`, `${project.displayName}: ${file.relativePath} could not be parsed and was skipped.`));
            }
        }
    }
    for (const group of entityGroups.values()) {
        if (hasEntityConflict(group)) {
            conflicts.push(makeEntityConflict(group));
        }
    }
    let automaticFileRenames = 0;
    const jsonByPath = new Map();
    for (const project of projects) {
        for (const file of project.files) {
            const key = file.relativePath.toLowerCase();
            const entries = jsonByPath.get(key) || [];
            entries.push({ project, file });
            jsonByPath.set(key, entries);
        }
    }
    for (const entries of jsonByPath.values()) {
        const sourceCount = new Set(entries.map((entry) => entry.project.rootPath)).size;
        if (sourceCount < 2) {
            continue;
        }
        if (entries.every((entry) => entry.file.isEntityFolder)) {
            automaticFileRenames += entries.length;
            continue;
        }
        const hashes = await Promise.all(entries.map(async (entry) => {
            try {
                return fileHash(await fsPromises.readFile(path.join(entry.project.rootPath, entry.file.relativePath)));
            }
            catch {
                return "";
            }
        }));
        if (new Set(hashes).size > 1) {
            conflicts.push(makeJsonFileConflict(entries, hashes));
        }
    }
    for (const group of fileGroups.values()) {
        if (group.relativePath.toLowerCase() === "info.json") {
            continue;
        }
        const extension = path.extname(group.relativePath).toLowerCase();
        if (extension === ".json") {
            continue;
        }
        const conflict = extension === ".properties" || extension === ".txt"
            ? await analyzeTextConflict(group)
            : await analyzeAssetConflict(group);
        if (conflict) {
            conflicts.push(conflict);
        }
    }
    conflicts.sort((left, right) => {
        if (left.kind === right.kind) {
            return left.title.localeCompare(right.title, "zh-CN");
        }
        return left.kind.localeCompare(right.kind);
    });
    return {
        id: stableJson(projects.map((project) => [project.rootPath, project.modId])).slice(0, 120),
        sources: projects.map((project, order) => ({
            rootPath: project.rootPath,
            modId: project.modId,
            displayName: project.displayName,
            order
        })),
        conflicts,
        counts: {
            jsonFiles: projects.reduce((total, project) => total + project.counts.jsonFiles, 0),
            entityGroups: entityGroups.size,
            assets: fileGroups.size,
            textFiles: projects.reduce((total, project) => total + project.counts.textFiles, 0),
            conflicts: conflicts.length,
            automaticFileRenames
        },
        warnings
    };
}
function replaceReferenceValues(value, replacements, propertyName = "") {
    if (typeof value === "string") {
        return REFERENCE_KEYS.has(propertyName) && replacements.has(value)
            ? replacements.get(value)
            : value;
    }
    if (Array.isArray(value)) {
        return value.map((item) => replaceReferenceValues(item, replacements, propertyName));
    }
    if (value && typeof value === "object") {
        const nextObject = {};
        for (const [key, childValue] of Object.entries(value)) {
            const nextKey = REFERENCE_KEYS.has(propertyName) && replacements.has(key)
                ? replacements.get(key)
                : key;
            nextObject[nextKey] = replaceReferenceValues(childValue, replacements, key);
        }
        return nextObject;
    }
    return value;
}
function buildEntityTransforms(entityGroups, decisions) {
    const eventTransforms = new Map();
    const replacementsByProject = new Map();
    for (const group of entityGroups.values()) {
        if (!hasEntityConflict(group)) {
            continue;
        }
        const decision = decisions[`entity:${group.directory.toLowerCase()}:${group.name}`];
        if (!decision || decision === "load-order") {
            continue;
        }
        const eventProjects = [...new Set(group.events.map((event) => event.project.rootPath))];
        const firstProject = eventProjects[0];
        const lastProject = eventProjects[eventProjects.length - 1];
        if (decision === "keep-first" || decision === "keep-last") {
            const keptProject = decision === "keep-first" ? firstProject : lastProject;
            for (const event of group.events) {
                if (event.project.rootPath !== keptProject) {
                    eventTransforms.set(event.key, { skip: true });
                }
            }
            continue;
        }
        if (decision === "keep-both") {
            for (const rootPath of eventProjects.slice(1)) {
                const project = group.events.find((event) => event.project.rootPath === rootPath).project;
                const newName = `${group.name}__${sourceModSuffix(project)}`;
                const projectReplacements = replacementsByProject.get(rootPath) || new Map();
                projectReplacements.set(group.name, newName);
                replacementsByProject.set(rootPath, projectReplacements);
                for (const event of group.events.filter((candidate) => candidate.project.rootPath === rootPath)) {
                    eventTransforms.set(event.key, {
                        skip: false,
                        newName,
                        suffix: sourceModSuffix(project),
                        directory: group.directory
                    });
                    if (group.directory.toLowerCase() === "tech" &&
                        Array.isArray(event.record.choices)) {
                        for (const choice of event.record.choices) {
                            if (choice && typeof choice.name === "string") {
                                projectReplacements.set(choice.name, `${choice.name}__${sourceModSuffix(project)}`);
                            }
                        }
                    }
                }
            }
        }
    }
    return {
        eventTransforms,
        replacementsByProject
    };
}
function replaceShipReferences(value, replacements, propertyName = "") {
    if (typeof value === "string") {
        return SHIP_REFERENCE_KEYS.has(propertyName) && replacements.has(value)
            ? replacements.get(value)
            : value;
    }
    if (Array.isArray(value)) {
        return value.map((item) => replaceShipReferences(item, replacements, propertyName));
    }
    if (value && typeof value === "object") {
        const nextObject = {};
        for (const [key, childValue] of Object.entries(value)) {
            nextObject[key] = replaceShipReferences(childValue, replacements, key);
        }
        return nextObject;
    }
    return value;
}
async function planJsonOutputs(projects, decisions) {
    const outputByDocument = new Map();
    const shipRenamesByProject = new Map();
    const groups = new Map();
    const projectIndexes = new Map(projects.map((project, index) => [project.rootPath, index]));
    const fileIndexes = new Map();
    for (const project of projects) {
        const sortedFiles = [...project.files].sort((left, right) => left.relativePath.localeCompare(right.relativePath, "en"));
        for (let index = 0; index < sortedFiles.length; index += 1) {
            const file = sortedFiles[index];
            fileIndexes.set(`${project.rootPath}::${file.relativePath}`, index);
            if (file.relativePath.toLowerCase() === "info.json") {
                continue;
            }
            const key = file.relativePath.toLowerCase();
            const entries = groups.get(key) || [];
            entries.push({ project, file });
            groups.set(key, entries);
        }
    }
    for (const entries of groups.values()) {
        const isEntityGroup = entries.every((entry) => entry.file.isEntityFolder);
        if (isEntityGroup) {
            for (const entry of entries) {
                const projectIndex = projectIndexes.get(entry.project.rootPath);
                const fileIndex = fileIndexes.get(`${entry.project.rootPath}::${entry.file.relativePath}`);
                const directory = path.posix.dirname(entry.file.relativePath);
                const fileName = path.posix.basename(entry.file.relativePath);
                outputByDocument.set(`${entry.project.rootPath}::${entry.file.relativePath}`, path.posix.join(directory === "." ? "" : directory, `${String(projectIndex + 1).padStart(3, "0")}_${String(fileIndex + 1).padStart(4, "0")}__${safeFilePart(sourceModSuffix(entry.project))}__${safeFilePart(fileName)}`));
            }
            continue;
        }
        const sourceCount = new Set(entries.map((entry) => entry.project.rootPath)).size;
        if (sourceCount < 2) {
            outputByDocument.set(`${entries[0].project.rootPath}::${entries[0].file.relativePath}`, entries[0].file.relativePath);
            continue;
        }
        const hashes = await Promise.all(entries.map(async (entry) => {
            try {
                return fileHash(await fsPromises.readFile(path.join(entry.project.rootPath, entry.file.relativePath)));
            }
            catch {
                return "";
            }
        }));
        if (new Set(hashes).size === 1) {
            outputByDocument.set(`${entries[0].project.rootPath}::${entries[0].file.relativePath}`, entries[0].file.relativePath);
            for (const entry of entries.slice(1)) {
                outputByDocument.set(`${entry.project.rootPath}::${entry.file.relativePath}`, null);
            }
            continue;
        }
        const decision = decisions[`file:${entries[0].file.relativePath.toLowerCase()}`];
        if (decision === "first") {
            outputByDocument.set(`${entries[0].project.rootPath}::${entries[0].file.relativePath}`, entries[0].file.relativePath);
            for (const entry of entries.slice(1)) {
                outputByDocument.set(`${entry.project.rootPath}::${entry.file.relativePath}`, null);
            }
        }
        else if (decision === "last") {
            for (const entry of entries.slice(0, -1)) {
                outputByDocument.set(`${entry.project.rootPath}::${entry.file.relativePath}`, null);
            }
            outputByDocument.set(`${entries.at(-1).project.rootPath}::${entries.at(-1).file.relativePath}`, entries.at(-1).file.relativePath);
        }
        else if (decision === "keep-both") {
            const firstEntry = entries[0];
            outputByDocument.set(`${firstEntry.project.rootPath}::${firstEntry.file.relativePath}`, firstEntry.file.relativePath);
            for (const entry of entries.slice(1)) {
                const directory = path.posix.dirname(entry.file.relativePath);
                const extension = path.posix.extname(entry.file.relativePath);
                const originalStem = path.posix.basename(entry.file.relativePath, extension);
                const nextStem = `${originalStem}__${sourceModSuffix(entry.project)}`;
                outputByDocument.set(`${entry.project.rootPath}::${entry.file.relativePath}`, path.posix.join(directory === "." ? "" : directory, `${safeFilePart(nextStem)}${extension}`));
                if (SHIP_DIRECTORIES.has(entry.file.directory.toLowerCase())) {
                    const replacements = shipRenamesByProject.get(entry.project.rootPath) || new Map();
                    replacements.set(originalStem, nextStem);
                    shipRenamesByProject.set(entry.project.rootPath, replacements);
                }
            }
        }
        else {
            throw new Error(mergeText(`JSON 文件冲突缺少有效决定：${entries[0].file.relativePath}`, `JSON file conflict is missing a valid decision: ${entries[0].file.relativePath}`));
        }
    }
    return {
        outputByDocument,
        shipRenamesByProject
    };
}
function applyEntityTransform(event, transform, replacements) {
    if (!transform || transform.skip) {
        return transform?.skip ? null : event.record;
    }
    const nextRecord = structuredClone(event.record);
    nextRecord.name = transform.newName;
    if (transform.directory.toLowerCase() === "tech" &&
        Array.isArray(nextRecord.choices)) {
        for (const choice of nextRecord.choices) {
            if (choice && typeof choice.name === "string") {
                choice.name = `${choice.name}__${transform.suffix}`;
            }
        }
    }
    return replaceReferenceValues(nextRecord, replacements, "name");
}
async function uniqueOutputDirectory(outputParent, preferredName) {
    await fsPromises.mkdir(outputParent, { recursive: true });
    const baseName = safeFilePart(preferredName, "AcbricIntegration");
    let candidate = path.join(outputParent, baseName);
    let suffix = 2;
    while (true) {
        try {
            await fsPromises.mkdir(candidate);
            return candidate;
        }
        catch (error) {
            if (error.code !== "EEXIST") {
                throw error;
            }
            candidate = path.join(outputParent, `${baseName}_${suffix}`);
            suffix += 1;
        }
    }
}
async function exportWorkspaceMerge(workspaceProjects, options) {
    const projects = orderedProjects(workspaceProjects);
    const plan = await analyzeWorkspaceMerge(projects);
    for (const conflict of plan.conflicts) {
        if (!options.decisions?.[conflict.id]) {
            throw new Error(mergeText(`合并冲突尚未决定：${conflict.title}`, `Merge conflict has no decision yet: ${conflict.title}`));
        }
    }
    const invalidJsonFiles = projects.flatMap((project) => project.files
        .filter((file) => file.status === "invalid")
        .map((file) => mergeText(`${project.displayName}: ${file.relativePath}（${file.error || "JSON 无法解析"}）`, `${project.displayName}: ${file.relativePath} (${file.error || "unable to parse JSON"})`)));
    if (invalidJsonFiles.length > 0) {
        throw new Error([
            mergeText("导出已中止：以下 JSON 无法解析，直接导出可能生成缺少定义的整合包。", "Export aborted: the following JSON files could not be parsed; exporting now may produce a modpack with missing definitions."),
            ...invalidJsonFiles.slice(0, 12),
            invalidJsonFiles.length > 12
                ? mergeText(`另有 ${invalidJsonFiles.length - 12} 个无法解析的 JSON 文件。`, `${invalidJsonFiles.length - 12} more JSON files could not be parsed.`)
                : ""
        ]
            .filter(Boolean)
            .join("\n"));
    }
    const outputPath = await uniqueOutputDirectory(options.outputParent, options.modId);
    const documents = (await Promise.all(projects.map((project) => loadProjectJson(project)))).flat();
    const entityGroups = buildEntityGroups(documents);
    const transforms = buildEntityTransforms(entityGroups, options.decisions || {});
    const jsonOutputs = await planJsonOutputs(projects, options.decisions || {});
    const documentByPath = new Map(documents.map((document) => [
        `${document.project.rootPath}::${document.summary.relativePath}`,
        document
    ]));
    const fileGroups = await collectFileGroups(projects);
    const warnings = [];
    let writtenFiles = 0;
    let copiedAssets = 0;
    await fsPromises.writeFile(path.join(outputPath, "info.json"), `${JSON.stringify({
        id: options.modId,
        name: options.name,
        description: options.description
    }, null, 2)}\n`, "utf8");
    writtenFiles += 1;
    for (let projectIndex = 0; projectIndex < projects.length; projectIndex += 1) {
        const project = projects[projectIndex];
        const sortedFiles = [...project.files].sort((left, right) => left.relativePath.localeCompare(right.relativePath, "en"));
        for (let fileIndex = 0; fileIndex < sortedFiles.length; fileIndex += 1) {
            const summary = sortedFiles[fileIndex];
            if (summary.relativePath.toLowerCase() === "info.json") {
                continue;
            }
            const document = documentByPath.get(`${project.rootPath}::${summary.relativePath}`);
            const outputRelativePath = jsonOutputs.outputByDocument.get(`${project.rootPath}::${summary.relativePath}`);
            if (!document || !outputRelativePath) {
                continue;
            }
            let outputData = document.data;
            if (summary.isEntityFolder && Array.isArray(document.data)) {
                outputData = document.data
                    .map((record, itemIndex) => {
                    const eventKey = entityEventKey(project, summary.relativePath, itemIndex);
                    const transform = transforms.eventTransforms.get(eventKey);
                    const replacements = transforms.replacementsByProject.get(project.rootPath) || new Map();
                    if (transform?.skip) {
                        return null;
                    }
                    return transform
                        ? applyEntityTransform({
                            record,
                            project,
                            document,
                            itemIndex
                        }, transform, replacements)
                        : replaceReferenceValues(record, replacements, "name");
                })
                    .filter((record) => record !== null);
                if (outputData.length === 0) {
                    continue;
                }
            }
            else if (!summary.isEntityFolder) {
                const replacements = transforms.replacementsByProject.get(project.rootPath) || new Map();
                outputData = replaceReferenceValues(document.data, replacements, "name");
            }
            const shipReplacements = jsonOutputs.shipRenamesByProject.get(project.rootPath) || new Map();
            outputData = replaceShipReferences(outputData, shipReplacements, "name");
            const absoluteOutputPath = path.join(outputPath, outputRelativePath);
            await fsPromises.mkdir(path.dirname(absoluteOutputPath), { recursive: true });
            await fsPromises.writeFile(absoluteOutputPath, `${JSON.stringify(outputData, null, 2)}\n`, "utf8");
            writtenFiles += 1;
        }
    }
    for (const group of fileGroups.values()) {
        const extension = path.extname(group.relativePath).toLowerCase();
        if (extension === ".json") {
            continue;
        }
        if (group.relativePath.toLowerCase() === "logo.png") {
            continue;
        }
        if (TEXT_EXTENSIONS.has(extension)) {
            const contents = await Promise.all(group.sources.map(async (source) => ({
                ...source,
                content: await fsPromises.readFile(source.absolutePath, "utf8")
            })));
            const hashes = new Set(contents.map((content) => fileHash(content.content)));
            let finalContent;
            if (hashes.size === 1) {
                finalContent = contents[0].content;
            }
            else {
                const decision = options.decisions?.[`text:${group.key}`];
                if (decision === "first") {
                    finalContent = contents[0].content;
                }
                else if (decision === "last") {
                    finalContent = contents[contents.length - 1].content;
                }
                else if (decision === "merge-last" &&
                    extension === ".properties") {
                    const merged = new Map();
                    for (const content of contents) {
                        for (const [key, value] of parseProperties(content.content)) {
                            merged.set(key, value);
                        }
                    }
                    finalContent = [...merged.entries()]
                        .map(([key, value]) => `${key}=${value}`)
                        .join("\n");
                }
                else {
                    throw new Error(mergeText(`文本冲突缺少有效决定：${group.relativePath}`, `Text conflict is missing a valid decision: ${group.relativePath}`));
                }
            }
            const absoluteOutputPath = path.join(outputPath, group.relativePath);
            await fsPromises.mkdir(path.dirname(absoluteOutputPath), { recursive: true });
            await fsPromises.writeFile(absoluteOutputPath, finalContent, "utf8");
            writtenFiles += 1;
            continue;
        }
        let selectedSources = group.sources;
        if (group.sources.length > 1) {
            const hashes = await Promise.all(group.sources.map(async (source) => fileHash(await fsPromises.readFile(source.absolutePath))));
            if (new Set(hashes).size > 1) {
                const decision = options.decisions?.[`asset:${group.key}`];
                if (decision === "first") {
                    selectedSources = [group.sources[0]];
                }
                else if (decision === "last") {
                    selectedSources = [group.sources[group.sources.length - 1]];
                }
                else {
                    throw new Error(mergeText(`资源冲突缺少有效决定：${group.relativePath}`, `Asset conflict is missing a valid decision: ${group.relativePath}`));
                }
            }
            else {
                selectedSources = [group.sources[0]];
            }
        }
        const source = selectedSources[0];
        const absoluteOutputPath = path.join(outputPath, group.relativePath);
        await fsPromises.mkdir(path.dirname(absoluteOutputPath), { recursive: true });
        await fsPromises.copyFile(source.absolutePath, absoluteOutputPath);
        copiedAssets += 1;
    }
    let chosenLogo = "";
    for (const project of projects) {
        if (!project.logoUrl) {
            continue;
        }
        const candidates = [
            path.join(project.rootPath, "logo.png"),
            path.join(project.rootPath, "images", "logo.png")
        ];
        chosenLogo = candidates.find((candidate) => fs.existsSync(candidate)) || "";
        if (chosenLogo) {
            break;
        }
    }
    if (chosenLogo) {
        await fsPromises.copyFile(chosenLogo, path.join(outputPath, "logo.png"));
        copiedAssets += 1;
    }
    else {
        warnings.push(mergeText("没有找到可直接使用的 logo.png。", "No logo.png was found that could be used directly."));
    }
    const reportLines = [
        "# Acbric Integration Merge Report",
        "",
        `- Output: ${outputPath}`,
        `- Integration ID: ${options.modId}`,
        "",
        "## Load Order",
        "",
        ...projects.map((project, index) => `${index + 1}. ${project.modId} - ${project.rootPath}`),
        "",
        "## Conflict Decisions",
        "",
        ...plan.conflicts.map((conflict) => {
            const decision = options.decisions[conflict.id];
            return `- ${conflict.title}: ${decision}`;
        }),
        "",
        "## Warnings",
        "",
        ...(warnings.length > 0 ? warnings.map((warning) => `- ${warning}`) : ["- None"])
    ];
    await fsPromises.writeFile(path.join(outputPath, "ACBRIC_MERGE_REPORT.md"), `${reportLines.join("\n")}\n`, "utf8");
    writtenFiles += 1;
    return {
        outputPath,
        writtenFiles,
        copiedAssets,
        warnings
    };
}
module.exports = {
    analyzeWorkspaceMerge,
    exportWorkspaceMerge,
    orderedProjects,
    setMergeLanguage
};
