const { app, BrowserWindow, dialog, ipcMain, net, protocol, shell } = require("electron");
const crypto = require("node:crypto");
const fs = require("node:fs");
const fsPromises = require("node:fs/promises");
const path = require("node:path");
const { pathToFileURL } = require("node:url");
const JSON5 = require("json5");
const writeFileAtomic = require("write-file-atomic");
const editorTexts = require("../texts/editor-texts.json");
const { analyzeWorkspaceMerge, exportWorkspaceMerge, orderedProjects, setMergeLanguage } = require("./merge.cjs");
const { buildEffectiveModules, collectSourceNames, readModuleRecords, writeModuleOrganization } = require("./modules.cjs");
const DEMO_PROJECT_PATH = "C:\\Users\\AlchemistCat\\Downloads\\sp-kumon27\\Steamprogress蒸汽：进步(NEW)";
const SKIPPED_DIRECTORIES = new Set([
    ".git",
    ".acbric-studio",
    ".idea",
    "build",
    "dist",
    "generated",
    "moduletype-organized",
    "node_modules",
    "out",
    "release"
]);
const IMAGE_EXTENSIONS = new Set([".png", ".jpg", ".jpeg", ".gif", ".webp"]);
const TEXT_EXTENSIONS = new Set([".properties", ".txt"]);
const SHIP_DIRECTORIES = new Set([
    "ships",
    "landships",
    "monsters",
    "buildings",
    "bonusconstructions",
    "challengeships"
]);
const BONUS_REFERENCE_EXCLUDED_DIRECTORIES = new Set([
    "building",
    "buildings",
    "ships",
    "landships",
    "monster",
    "monsters",
    "bonusconstruction",
    "bonusconstructions"
]);
const ENTITY_DIRECTORIES = new Set([
    "AnimationAppearance",
    "AnimationBundle",
    "ArmourType",
    "ArmsLayout",
    "Backdrop",
    "BackdropType",
    "BackgroundFloatieType",
    "BirdType",
    "BodyPlan",
    "Bonus",
    "Charge",
    "CityName",
    "CityUpgradeType",
    "CloudType",
    "CombatBackgroundFlavor",
    "ConstructionName",
    "ConstructionStrategy",
    "CrewExperienceLevel",
    "CrewType",
    "Cursor",
    "DecalCategory",
    "DecalType",
    "DiplomacyPersonality",
    "DifficultyLevel",
    "Edict",
    "EmergentMapFeature",
    "EmpireStat",
    "EraModifier",
    "ExpansionMusic",
    "FrequencySetting",
    "GameSetting",
    "GenericFragment",
    "GUISetting",
    "HeraldicStyle",
    "HeroType",
    "IncidentType",
    "LandBlockType",
    "LandscapeType",
    "LoadingQuote",
    "MapSize",
    "MedalEffect",
    "MedalMetal",
    "MedalPart",
    "MedalRibbonLayout",
    "MiscCombatSound",
    "ModuleCategory",
    "ModuleType",
    "MonsterNestType",
    "MonsterSetting",
    "Moon",
    "MusicAffinity",
    "PaintType",
    "ParticlePictureType",
    "ParticleType",
    "PlagueLevel",
    "PortraitMessageType",
    "SeaLevelSetting",
    "Season",
    "Shouts",
    "Splinter",
    "SpritesheetBundle",
    "StrategicEra",
    "Substitution",
    "TakeoverMethod",
    "Tech",
    "TechSpeedSetting",
    "TerrainFeatureType",
    "TimeOfDay",
    "Tincture",
    "VariantType",
    "WeatherEffect"
].map((name) => name.toLowerCase()));
protocol.registerSchemesAsPrivileged([
    {
        scheme: "acbric-asset",
        privileges: {
            secure: true,
            standard: true,
            supportFetchAPI: true
        }
    }
]);
let mainWindow = null;
let activeProject = null;
let currentProjectPath = null;
let currentGameDataPath = null;
let assetRoots = [];
let cachedGameResources = null;
let cachedProjectModuleResources = null;
let workspaceProjects = [];
let initialLoadPromise = Promise.resolve(null);
let currentDisplayScale = 1;
let assetRevision = 0;
let modulePreviewWindow = null;
let modulePreviewState = null;
let crewPreviewWindow = null;
let crewPreviewState = null;
let appLanguage = "zh";
function interpolateEditorText(template, args) {
    if (!Array.isArray(args) || args.length === 0) {
        return template;
    }
    return template.replace(/\{(\d+)\}/gu, (match, index) => {
        const position = Number(index);
        return position < args.length ? String(args[position]) : match;
    });
}
function resolveEditorText(key, language, args) {
    const entry = editorTexts.ui && editorTexts.ui[key];
    const template = entry
        ? language === "en"
            ? entry.en || entry.zh || key
            : entry.zh || entry.en || key
        : key;
    return interpolateEditorText(template, args);
}
function appText(key, args) {
    return resolveEditorText(key, appLanguage, args);
}
function pickLocalizedValue(localized, fallback) {
    if (!localized || typeof localized !== "object") {
        return fallback;
    }
    const entries = Object.entries(localized).filter(([, value]) => typeof value === "string" && value.trim() !== "");
    if (entries.length === 0) {
        return fallback;
    }
    const isPreferred = (key) => {
        const lower = key.toLowerCase();
        if (appLanguage === "en") {
            return lower === "en" || lower === "eng" || lower.startsWith("en-") || lower.startsWith("en_");
        }
        return lower === "chi" || lower === "zho" || lower === "zh" || lower.startsWith("zh-") || lower.startsWith("zh_");
    };
    const matched = entries.find(([key]) => isPreferred(key));
    return matched ? matched[1] : entries[0][1];
}
function normalizedRelativePath(rootPath, filePath) {
    return path.relative(rootPath, filePath).split(path.sep).join("/");
}
function isPathInside(rootPath, candidatePath) {
    const relativePath = path.relative(path.resolve(rootPath), path.resolve(candidatePath));
    return relativePath === "" || (!relativePath.startsWith("..") && !path.isAbsolute(relativePath));
}
function assertPathInside(rootPath, candidatePath) {
    if (!isPathInside(rootPath, candidatePath)) {
        throw new Error(appText("请求的路径不在当前 Mod 工程内。"));
    }
}
function makeAssetUrl(filePath) {
    const encodedPath = Buffer.from(path.resolve(filePath), "utf8").toString("base64url");
    return `acbric-asset://local/${encodedPath}?revision=${assetRevision}`;
}
function getWorkspaceState() {
    return {
        projects: workspaceProjects,
        activeProjectPath: currentProjectPath || ""
    };
}
function replaceWorkspaceProject(project) {
    const existingIndex = workspaceProjects.findIndex((workspaceProject) => workspaceProject.rootPath === project.rootPath);
    if (existingIndex === -1) {
        workspaceProjects.push(project);
    }
    else {
        workspaceProjects[existingIndex] = project;
    }
}
async function setWorkspaceProjects(projects, activeRootPath) {
    workspaceProjects = orderedProjects(projects);
    const active = workspaceProjects.find((project) => project.rootPath === activeRootPath) ||
        workspaceProjects[0] ||
        null;
    if (!active) {
        activeProject = null;
        currentProjectPath = null;
        return null;
    }
    currentProjectPath = active.rootPath;
    activeProject = active;
    assetRoots = [currentProjectPath];
    if (currentGameDataPath) {
        assetRoots.push(findDataRoot(currentGameDataPath));
    }
    return active;
}
async function rescanWorkspaceProjects() {
    const rescanResults = await Promise.all(workspaceProjects.map(async (project) => {
        try {
            return await scanProject(project.rootPath);
        }
        catch (error) {
            throw new Error(`${appText("刷新 Mod 失败：")}${project.displayName || project.rootPath}: ${error.message}`);
        }
    }));
    return setWorkspaceProjects(rescanResults, currentProjectPath);
}
async function findModDirectories(selectedPath) {
    if (fs.existsSync(path.join(selectedPath, "info.json"))) {
        return [selectedPath];
    }
    const entries = await fsPromises.readdir(selectedPath, {
        withFileTypes: true
    });
    return entries
        .filter((entry) => entry.isDirectory() &&
        fs.existsSync(path.join(selectedPath, entry.name, "info.json")))
        .map((entry) => path.join(selectedPath, entry.name))
        .sort((left, right) => left.localeCompare(right, "en"));
}
function stripByteOrderMark(text) {
    return text.charCodeAt(0) === 0xfeff ? text.slice(1) : text;
}
function parseJsonText(text) {
    const withoutBom = stripByteOrderMark(text);
    try {
        return {
            data: JSON.parse(withoutBom),
            compatibleSyntax: false,
            error: null
        };
    }
    catch (strictError) {
        try {
            return {
                data: JSON5.parse(withoutBom),
                compatibleSyntax: true,
                error: null
            };
        }
        catch (compatibleError) {
            return {
                data: null,
                compatibleSyntax: false,
                error: compatibleError.message || strictError.message
            };
        }
    }
}
function fileHash(text) {
    return crypto.createHash("sha256").update(text, "utf8").digest("hex");
}
function localDateString(dateValue) {
    return new Date(dateValue).toLocaleString("zh-CN", {
        hour12: false,
        timeZone: "Asia/Shanghai"
    });
}
async function walkFiles(rootPath) {
    const foundFiles = [];
    async function visitDirectory(directoryPath) {
        const entries = await fsPromises.readdir(directoryPath, { withFileTypes: true });
        for (const entry of entries) {
            if (entry.isSymbolicLink()) {
                continue;
            }
            const entryPath = path.join(directoryPath, entry.name);
            if (entry.isDirectory()) {
                const normalizedDirectoryName = entry.name.toLowerCase();
                if (SKIPPED_DIRECTORIES.has(normalizedDirectoryName) ||
                    normalizedDirectoryName.startsWith("moduletype-organized")) {
                    continue;
                }
                await visitDirectory(entryPath);
                continue;
            }
            if (entry.isFile()) {
                foundFiles.push(entryPath);
            }
        }
    }
    await visitDirectory(rootPath);
    return foundFiles;
}
function parsePropertiesFile(text) {
    const keys = new Map();
    const duplicateKeys = [];
    let entryCount = 0;
    for (const rawLine of text.split(/\r?\n/u)) {
        const line = rawLine.trim();
        if (line === "" || line.startsWith("#") || line.startsWith("!")) {
            continue;
        }
        const separatorIndex = line.search(/[=:]/u);
        if (separatorIndex <= 0) {
            continue;
        }
        const key = line.slice(0, separatorIndex).trim();
        entryCount += 1;
        if (keys.has(key)) {
            duplicateKeys.push(key);
        }
        else {
            keys.set(key, true);
        }
    }
    return {
        entryCount,
        uniqueKeyCount: keys.size,
        duplicateKeys
    };
}
function itemName(item, fallbackName) {
    if (item && typeof item === "object" && !Array.isArray(item)) {
        if (typeof item.name === "string" && item.name.trim() !== "") {
            return item.name;
        }
        if (typeof item.designName === "string" && item.designName.trim() !== "") {
            return item.designName;
        }
        if (typeof item.id === "string" && item.id.trim() !== "") {
            return item.id;
        }
    }
    return fallbackName;
}
function summarizeJsonItems(data, directoryName, fileName) {
    if (Array.isArray(data)) {
        return data.map((item, index) => ({
            index,
            name: itemName(item, `${fileName} #${index + 1}`),
            flags: {
                remove: item?.remove === true,
                patch: item?.patch === true,
                deriveFrom: typeof item?.deriveFrom === "string" ? item.deriveFrom : "",
                flippedFrom: typeof item?.flippedFrom === "string" ? item.flippedFrom : ""
            }
        }));
    }
    if (data && typeof data === "object") {
        return [
            {
                index: 0,
                name: itemName(data, fileName.replace(/\.json$/iu, "")),
                flags: {
                    remove: data.remove === true,
                    patch: data.patch === true,
                    deriveFrom: typeof data.deriveFrom === "string" ? data.deriveFrom : "",
                    flippedFrom: typeof data.flippedFrom === "string" ? data.flippedFrom : ""
                }
            }
        ];
    }
    return [];
}
function makeIssue(sequence, level, code, message, filePath = "", itemNameValue = "") {
    return {
        id: `issue-${sequence}`,
        level,
        code,
        message,
        filePath,
        itemName: itemNameValue
    };
}
async function mapWithConcurrency(items, concurrency, worker) {
    const results = new Array(items.length);
    let nextIndex = 0;
    async function runWorker() {
        while (nextIndex < items.length) {
            const currentIndex = nextIndex;
            nextIndex += 1;
            results[currentIndex] = await worker(items[currentIndex], currentIndex);
        }
    }
    const workerCount = Math.min(concurrency, items.length);
    await Promise.all(Array.from({ length: workerCount }, () => runWorker()));
    return results;
}
async function scanProject(projectPath) {
    const absoluteProjectPath = path.resolve(projectPath);
    const projectStats = await fsPromises.stat(absoluteProjectPath);
    if (!projectStats.isDirectory()) {
        throw new Error(appText("选择的 Mod 路径不是文件夹。"));
    }
    const issues = [];
    let issueSequence = 0;
    const allFiles = await walkFiles(absoluteProjectPath);
    const jsonFiles = [];
    const textFiles = [];
    const images = [];
    const folderCounts = new Map();
    const imageByStem = new Map();
    let compatibleFileCount = 0;
    let infoData = null;
    const preparedFiles = await mapWithConcurrency(allFiles, 20, async (absoluteFilePath) => {
        const relativePath = normalizedRelativePath(absoluteProjectPath, absoluteFilePath);
        const extension = path.extname(absoluteFilePath).toLowerCase();
        const stat = await fsPromises.stat(absoluteFilePath);
        const needsText = extension === ".json" || TEXT_EXTENSIONS.has(extension);
        return {
            absoluteFilePath,
            relativePath,
            extension,
            stat,
            text: needsText
                ? await fsPromises.readFile(absoluteFilePath, "utf8")
                : ""
        };
    });
    for (const preparedFile of preparedFiles) {
        const { absoluteFilePath, relativePath, extension, stat, text } = preparedFile;
        const topLevelFolder = relativePath.includes("/") ? relativePath.split("/")[0] : "根目录";
        if (IMAGE_EXTENSIONS.has(extension)) {
            const stem = path.basename(absoluteFilePath, path.extname(absoluteFilePath)).toLowerCase();
            const imageSummary = {
                relativePath,
                fileName: path.basename(absoluteFilePath),
                stem,
                directory: topLevelFolder,
                byteSize: stat.size,
                modifiedAt: stat.mtime.toISOString(),
                url: makeAssetUrl(absoluteFilePath)
            };
            images.push(imageSummary);
            if (!imageByStem.has(stem)) {
                imageByStem.set(stem, imageSummary);
            }
            folderCounts.set(topLevelFolder, (folderCounts.get(topLevelFolder) || 0) + 1);
            continue;
        }
        if (TEXT_EXTENSIONS.has(extension)) {
            const stringInfo = extension === ".properties"
                ? parsePropertiesFile(text)
                : {
                    entryCount: text.split(/\r?\n/u).length,
                    uniqueKeyCount: 0,
                    duplicateKeys: []
                };
            if (stringInfo.duplicateKeys.length > 0) {
                issues.push(makeIssue(++issueSequence, "warning", "properties.duplicate-key", appText("存在 {0} 个重复的文本键，游戏最终读取值可能不是编辑器中看到的值。", [stringInfo.duplicateKeys.length]), relativePath));
            }
            textFiles.push({
                relativePath,
                fileName: path.basename(absoluteFilePath),
                directory: topLevelFolder,
                byteSize: stat.size,
                modifiedAt: stat.mtime.toISOString(),
                lineCount: text.split(/\r?\n/u).length,
                entryCount: stringInfo.entryCount,
                uniqueKeyCount: stringInfo.uniqueKeyCount,
                duplicateKeys: stringInfo.duplicateKeys
            });
            folderCounts.set(topLevelFolder, (folderCounts.get(topLevelFolder) || 0) + 1);
            continue;
        }
        if (extension !== ".json") {
            continue;
        }
        const parsed = parseJsonText(text);
        const directoryName = relativePath.includes("/") ? relativePath.split("/")[0] : "根目录";
        const isRootInfo = relativePath.toLowerCase() === "info.json";
        const lowerDirectoryName = directoryName.toLowerCase();
        const isEntityFolder = ENTITY_DIRECTORIES.has(lowerDirectoryName);
        const isShipFolder = SHIP_DIRECTORIES.has(lowerDirectoryName);
        const fileName = path.basename(absoluteFilePath);
        if (parsed.compatibleSyntax) {
            compatibleFileCount += 1;
        }
        if (parsed.error) {
            issues.push(makeIssue(++issueSequence, "error", "json.parse", appText("JSON 无法解析：{0}", [parsed.error]), relativePath));
        }
        if (isRootInfo && parsed.data) {
            infoData = parsed.data;
        }
        const items = parsed.data === null
            ? []
            : summarizeJsonItems(parsed.data, directoryName, fileName);
        const dataTopLevel = Array.isArray(parsed.data)
            ? "array"
            : parsed.data && typeof parsed.data === "object"
                ? "object"
                : "unknown";
        if (!parsed.error) {
            if (isEntityFolder && !Array.isArray(parsed.data)) {
                issues.push(makeIssue(++issueSequence, "error", "entity.not-array", appText("{0} 下的实体文件最外层必须是数组。", [directoryName]), relativePath));
            }
            if (isShipFolder && (Array.isArray(parsed.data) || typeof parsed.data !== "object")) {
                issues.push(makeIssue(++issueSequence, "error", "ship.not-object", appText("{0} 中的设计文件最外层必须是单个对象。", [directoryName]), relativePath));
            }
            if (isEntityFolder && Array.isArray(parsed.data)) {
                parsed.data.forEach((item, index) => {
                    if (!item || typeof item !== "object" || Array.isArray(item)) {
                        issues.push(makeIssue(++issueSequence, "error", "entity.item-not-object", appText("第 {0} 项不是对象。", [index + 1]), relativePath));
                        return;
                    }
                    if (typeof item.name !== "string" || item.name.trim() === "") {
                        issues.push(makeIssue(++issueSequence, "error", "entity.missing-name", appText("第 {0} 项缺少字符串类型的 name。", [index + 1]), relativePath));
                    }
                });
            }
            if (isShipFolder &&
                parsed.data &&
                typeof parsed.data === "object" &&
                !Array.isArray(parsed.data)) {
                for (const requiredField of ["name", "x", "y", "w", "h", "modules", "tiles", "crew"]) {
                    if (!(requiredField in parsed.data)) {
                        issues.push(makeIssue(++issueSequence, "error", "ship.missing-required-field", appText("舰船设计缺少游戏加载所需的字段 {0}。", [requiredField]), relativePath, itemName(parsed.data, fileName)));
                    }
                }
            }
        }
        jsonFiles.push({
            relativePath,
            fileName,
            directory: directoryName,
            byteSize: stat.size,
            modifiedAt: stat.mtime.toISOString(),
            status: parsed.error ? "invalid" : "ok",
            dataTopLevel,
            isEntityFolder,
            isShipFolder,
            compatibleSyntax: parsed.compatibleSyntax,
            itemCount: items.length,
            items,
            error: parsed.error || ""
        });
        folderCounts.set(directoryName, (folderCounts.get(directoryName) || 0) + 1);
    }
    if (!infoData) {
        issues.push(makeIssue(++issueSequence, "error", "project.info-missing", appText("根目录缺少可读取的 info.json。")));
    }
    else {
        if (typeof infoData.id !== "string" || infoData.id.trim() === "") {
            issues.push(makeIssue(++issueSequence, "error", "project.info-id-missing", appText("info.json 缺少字符串类型的 id。"), "info.json"));
        }
        if (!infoData.name || typeof infoData.name !== "object") {
            issues.push(makeIssue(++issueSequence, "error", "project.info-name-missing", appText("info.json 缺少多语言 name 对象。"), "info.json"));
        }
        if (!infoData.description || typeof infoData.description !== "object") {
            issues.push(makeIssue(++issueSequence, "warning", "project.info-description-missing", appText("info.json 缺少多语言 description 对象。"), "info.json"));
        }
    }
    const rootLogo = images.find((image) => image.relativePath.toLowerCase() === "logo.png");
    const nestedLogo = images.find((image) => image.relativePath.toLowerCase() === "images/logo.png");
    if (!rootLogo && !nestedLogo) {
        issues.push(makeIssue(++issueSequence, "warning", "project.logo-missing", appText("未找到根目录或 images 目录中的 logo.png。")));
    }
    jsonFiles.sort((left, right) => left.relativePath.localeCompare(right.relativePath, "zh-CN"));
    textFiles.sort((left, right) => left.relativePath.localeCompare(right.relativePath, "zh-CN"));
    images.sort((left, right) => left.relativePath.localeCompare(right.relativePath, "zh-CN"));
    const folders = [...folderCounts.entries()]
        .filter(([folderName]) => folderName !== "根目录")
        .map(([name, fileCount]) => ({ name, fileCount }))
        .sort((left, right) => left.name.localeCompare(right.name, "zh-CN"));
    const entityRecordCount = jsonFiles.reduce((total, file) => total + file.itemCount, 0);
    const errorCount = issues.filter((issue) => issue.level === "error").length;
    const warningCount = issues.filter((issue) => issue.level === "warning").length;
    return {
        rootPath: absoluteProjectPath,
        modId: infoData && typeof infoData.id === "string"
            ? infoData.id
            : path.basename(absoluteProjectPath),
        displayName: pickLocalizedValue(infoData?.name && typeof infoData.name === "object" ? infoData.name : null, path.basename(absoluteProjectPath)),
        localizedNames: infoData?.name && typeof infoData.name === "object" ? infoData.name : {},
        localizedDescriptions: infoData?.description && typeof infoData.description === "object"
            ? infoData.description
            : {},
        logoUrl: rootLogo?.url || nestedLogo?.url || "",
        gameDataPath: currentGameDataPath || "",
        files: jsonFiles,
        textFiles,
        images,
        folders,
        issues,
        counts: {
            jsonFiles: jsonFiles.length,
            entityRecords: entityRecordCount,
            imageFiles: images.length,
            textFiles: textFiles.length,
            compatibleFiles: compatibleFileCount,
            errors: errorCount,
            warnings: warningCount
        },
        scannedAt: new Date().toISOString()
    };
}
function validateDefinition(value) {
    return value && typeof value === "object" && !Array.isArray(value);
}
async function readDefinitionEntries(rootPath, folderName) {
    const folderPath = path.join(rootPath, folderName);
    let entries;
    try {
        entries = await fsPromises.readdir(folderPath, { withFileTypes: true });
    }
    catch {
        return [];
    }
    const definitionEntries = [];
    const files = entries
        .filter((entry) => entry.isFile() && entry.name.toLowerCase().endsWith(".json"))
        .sort((left, right) => left.name.localeCompare(right.name, "en"));
    for (const entry of files) {
        try {
            const text = await fsPromises.readFile(path.join(folderPath, entry.name), "utf8");
            const parsed = parseJsonText(text);
            if (!parsed.error && Array.isArray(parsed.data)) {
                parsed.data.forEach((definition, itemIndex) => {
                    if (validateDefinition(definition)) {
                        definitionEntries.push({
                            definition,
                            filePath: path.posix.join(folderName, entry.name),
                            itemIndex
                        });
                    }
                });
            }
        }
        catch {
        }
    }
    return definitionEntries;
}
async function readDefinitionFiles(rootPath, folderName) {
    const definitionEntries = await readDefinitionEntries(rootPath, folderName);
    return definitionEntries.map((entry) => entry.definition);
}
async function readJsonTreeEntries(rootPath, excludedTopLevelDirectories = new Set()) {
    if (!rootPath || !fs.existsSync(rootPath)) {
        return [];
    }
    const filePaths = await walkFiles(rootPath);
    const entries = [];
    for (const filePath of filePaths) {
        if (path.extname(filePath).toLowerCase() !== ".json") {
            continue;
        }
        const relativeFilePath = normalizedRelativePath(rootPath, filePath);
        const topLevelDirectory = relativeFilePath.split("/")[0].toLowerCase();
        if (excludedTopLevelDirectories.has(topLevelDirectory)) {
            continue;
        }
        try {
            const text = await fsPromises.readFile(filePath, "utf8");
            const parsed = parseJsonText(text);
            if (!parsed.error) {
                entries.push({
                    filePath: relativeFilePath,
                    data: parsed.data
                });
            }
        }
        catch {
        }
    }
    return entries;
}
function mergeDefinitions(records, existingMap = new Map()) {
    const definitions = new Map(existingMap);
    for (const record of records) {
        if (typeof record.name !== "string") {
            continue;
        }
        if (record.remove === true) {
            definitions.delete(record.name);
            continue;
        }
        let base = null;
        if (record.patch === true) {
            base = definitions.get(record.name) || null;
        }
        else if (typeof record.deriveFrom === "string") {
            base = definitions.get(record.deriveFrom) || null;
        }
        else if (typeof record.flippedFrom === "string") {
            base = definitions.get(record.flippedFrom) || null;
        }
        definitions.set(record.name, {
            ...(base || {}),
            ...record
        });
    }
    return definitions;
}
function resolveGameDataRoot(candidatePath) {
    if (typeof candidatePath !== "string" || candidatePath.trim() === "") {
        return "";
    }
    const resolvedPath = path.resolve(candidatePath);
    const possibleDataRoots = [
        resolvedPath,
        path.join(resolvedPath, "data")
    ];
    return (possibleDataRoots.find((dataRoot) => fs.existsSync(path.join(dataRoot, "ModuleType"))) || "");
}
function findDataRoot(gamePath) {
    return resolveGameDataRoot(gamePath) || gamePath || "";
}
async function scanImageResources(rootPath, options = {}) {
    if (!rootPath || !fs.existsSync(rootPath)) {
        return new Map();
    }
    const files = await walkFiles(rootPath);
    const imageFiles = files.filter((filePath) => IMAGE_EXTENSIONS.has(path.extname(filePath).toLowerCase()));
    const ignoredStems = options.excludeGeneratedGameImages
        ? collectGeneratedGameImageStems(imageFiles, options.spritesheetBundles || [])
        : new Set();
    const imagesByName = new Map();
    for (const filePath of imageFiles) {
        const extension = path.extname(filePath).toLowerCase();
        const stem = path.basename(filePath, extension).toLowerCase();
        if (ignoredStems.has(stem)) {
            continue;
        }
        if (!imagesByName.has(stem)) {
            imagesByName.set(stem, {
                absolutePath: filePath,
                url: makeAssetUrl(filePath)
            });
        }
    }
    return imagesByName;
}
const GENERATED_IMAGE_TIME_SUFFIXES = [
    "DAY",
    "NIGHT",
    "DAWN",
    "DUSK",
    "SNOW",
    "RAIN",
    "FOG",
    "STORM"
];
const GENERATED_IMAGE_SUFFIXES = [
    ...GENERATED_IMAGE_TIME_SUFFIXES,
    "BLUEPRINT",
    "DAMAGED",
    "FRAGMENTS"
];
function collectGeneratedGameImageStems(imageFilePaths, spritesheetBundles) {
    const imageStems = imageFilePaths.map((filePath) => {
        const extension = path.extname(filePath);
        const stem = path.basename(filePath, extension);
        return { stem, lower: stem.toLowerCase() };
    });
    const allStems = new Set(imageStems.map((entry) => entry.lower));
    const generated = new Set();
    for (const bundle of spritesheetBundles || []) {
        if (!bundle || typeof bundle !== "object") {
            continue;
        }
        const name = typeof bundle.name === "string" ? bundle.name : "";
        const bump = typeof bundle.bump === "string" ? bundle.bump : "";
        const fragments = typeof bundle.fragments === "string" ? bundle.fragments : "";
        if (!name || !bump) {
            continue;
        }
        for (const suffix of GENERATED_IMAGE_TIME_SUFFIXES) {
            generated.add((name + suffix).toLowerCase());
        }
        generated.add((name + "BLUEPRINT").toLowerCase());
        if (fragments) {
            generated.add((name + "FRAGMENTS").toLowerCase());
            generated.add((bump + "FRAGMENTS").toLowerCase());
            generated.add((name + "DAMAGED").toLowerCase());
            generated.add((bump + "DAMAGED").toLowerCase());
            for (const suffix of GENERATED_IMAGE_TIME_SUFFIXES) {
                generated.add((name + "DAMAGED" + suffix).toLowerCase());
            }
        }
    }
    let changed = true;
    while (changed) {
        changed = false;
        for (const entry of imageStems) {
            if (generated.has(entry.lower)) {
                continue;
            }
            for (const suffix of GENERATED_IMAGE_SUFFIXES) {
                if (!entry.stem.endsWith(suffix) || entry.stem.length <= suffix.length) {
                    continue;
                }
                const base = entry.stem.slice(0, -suffix.length).toLowerCase();
                if (allStems.has(base) || generated.has(base)) {
                    generated.add(entry.lower);
                    changed = true;
                    break;
                }
            }
        }
    }
    return generated;
}
async function loadGameResources(gameDataPath) {
    let normalizedPath = resolveGameDataRoot(gameDataPath);
    if (!normalizedPath) {
        currentGameDataPath = detectAirshipsGamePath();
        normalizedPath = resolveGameDataRoot(currentGameDataPath);
    }
    if (!normalizedPath) {
        return {
            modules: new Map(),
            moduleRecords: [],
            imageByName: new Map(),
            spriteBundleBumps: new Map()
        };
    }
    if (cachedGameResources?.path === normalizedPath) {
        return cachedGameResources.resources;
    }
    const moduleRecords = await readModuleRecords(normalizedPath, "game", normalizedPath);
    const spritesheetRecords = await readDefinitionFiles(normalizedPath, "SpritesheetBundle");
    const spritesheetBundles = mergeDefinitions(spritesheetRecords);
    const spriteBundleBumps = new Map();
    for (const [sourceName, definition] of spritesheetBundles) {
        if (typeof definition.bump === "string" && definition.bump !== "") {
            spriteBundleBumps.set(sourceName.toLowerCase(), definition.bump);
        }
    }
    const effectiveModules = buildEffectiveModules([moduleRecords]);
    cachedGameResources = {
        path: normalizedPath,
        resources: {
            modules: effectiveModules.definitions,
            moduleRecords,
            imageByName: await scanImageResources(normalizedPath, {
                excludeGeneratedGameImages: true,
                spritesheetBundles: [...spritesheetBundles.values()]
            }),
            spriteBundleBumps
        }
    };
    return cachedGameResources.resources;
}
async function findDirectoryCaseInsensitive(parentPath, directoryName) {
    const expectedName = directoryName.toLowerCase();
    const directPath = path.join(parentPath, directoryName);
    if (fs.existsSync(directPath)) {
        const directStats = await fsPromises.stat(directPath);
        if (directStats.isDirectory()) {
            return directPath;
        }
    }
    const entries = await fsPromises.readdir(parentPath, {
        withFileTypes: true
    });
    const matchingEntry = entries.find((entry) => entry.isDirectory() && entry.name.toLowerCase() === expectedName);
    return matchingEntry ? path.join(parentPath, matchingEntry.name) : "";
}
async function loadGameLanguageFiles() {
    const dataRoot = resolveGameDataRoot(currentGameDataPath);
    if (!dataRoot) {
        return [];
    }
    const languageDirectory = await findDirectoryCaseInsensitive(dataRoot, "lang");
    if (!languageDirectory) {
        return [];
    }
    const entries = await fsPromises.readdir(languageDirectory, {
        withFileTypes: true
    });
    const languageEntries = entries
        .filter((entry) => entry.isFile() &&
        entry.name.toLowerCase().endsWith(".properties"))
        .sort((left, right) => left.name.localeCompare(right.name, "en"));
    return Promise.all(languageEntries.map(async (entry) => {
        const text = await fsPromises.readFile(path.join(languageDirectory, entry.name), "utf8");
        return {
            language: entry.name.replace(/\.properties$/iu, "").toLowerCase(),
            fileName: entry.name,
            text
        };
    }));
}
async function buildTechBonusCatalog() {
    if (!currentProjectPath) {
        return {
            bonuses: [],
            scannedProjects: []
        };
    }
    const gameDataRoot = resolveGameDataRoot(currentGameDataPath);
    const projects = orderedProjects(workspaceProjects.length > 0
        ? workspaceProjects
        : activeProject
            ? [activeProject]
            : []);
    const [gameBonusEntries, gameJsonEntries, projectEntries] = await Promise.all([
        gameDataRoot
            ? readDefinitionEntries(gameDataRoot, "Bonus")
            : Promise.resolve([]),
        gameDataRoot
            ? readJsonTreeEntries(gameDataRoot, BONUS_REFERENCE_EXCLUDED_DIRECTORIES)
            : Promise.resolve([]),
        Promise.all(projects.map(async (project) => ({
            project,
            bonusEntries: await readDefinitionEntries(project.rootPath, "Bonus"),
            jsonEntries: await readJsonTreeEntries(project.rootPath, BONUS_REFERENCE_EXCLUDED_DIRECTORIES)
        })))
    ]);
    const gameSource = {
        source: "game",
        projectRoot: gameDataRoot,
        projectId: "base_game",
        projectName: "原版游戏"
    };
    const gameBonuses = mergeDefinitions(gameBonusEntries.map((entry) => entry.definition));
    let mergedBonuses = gameBonuses;
    for (const projectData of projectEntries) {
        mergedBonuses = mergeDefinitions(projectData.bonusEntries.map((entry) => entry.definition), mergedBonuses);
    }
    function definitionKind(definition) {
        if (definition.patch === true) {
            return "patch";
        }
        if (typeof definition.deriveFrom === "string") {
            return "derive";
        }
        if (typeof definition.flippedFrom === "string") {
            return "flip";
        }
        return "definition";
    }
    const locationsByBonus = new Map();
    function addDefinitionLocation(bonusName, location) {
        if (typeof bonusName !== "string" || bonusName === "") {
            return;
        }
        const locations = locationsByBonus.get(bonusName) || [];
        const locationKey = [
            location.projectRoot,
            location.filePath,
            location.itemIndex
        ].join("::");
        if (!locations.some((existing) => [
            existing.projectRoot,
            existing.filePath,
            existing.itemIndex
        ].join("::") === locationKey)) {
            locations.push(location);
            locationsByBonus.set(bonusName, locations);
        }
    }
    function addDefinitionEntries(definitionEntries, source) {
        for (const entry of definitionEntries) {
            const bonusName = entry.definition.name;
            if (typeof bonusName !== "string" ||
                entry.definition.remove === true) {
                continue;
            }
            addDefinitionLocation(bonusName, {
                ...source,
                filePath: entry.filePath,
                itemIndex: entry.itemIndex,
                kind: definitionKind(entry.definition)
            });
        }
    }
    addDefinitionEntries(gameBonusEntries, gameSource);
    for (const projectData of projectEntries) {
        addDefinitionEntries(projectData.bonusEntries, {
            source: "mod",
            projectRoot: projectData.project.rootPath,
            projectId: projectData.project.modId,
            projectName: projectData.project.displayName
        });
    }
    const usageByBonus = new Map();
    const bonusValueKeys = new Set([
        "bonus",
        "bonuses",
        "constructionBonuses",
        "consumesBonus",
        "currentBonuses",
        "doesNotStackWith",
        "providesBonus",
        "requiresBonus",
        "specialTextWithBonuses"
    ]);
    const bonusArrayKeys = new Set([
        "bonuses",
        "constructionBonuses",
        "currentBonuses",
        "doesNotStackWith",
        "specialTextWithBonuses"
    ]);
    function addUsage(bonusName, usage) {
        if (typeof bonusName !== "string" || bonusName === "") {
            return;
        }
        const usages = usageByBonus.get(bonusName) || [];
        if (!usages.some((existing) => existing.recordName === usage.recordName &&
            existing.kind === usage.kind &&
            existing.choiceName === usage.choiceName &&
            existing.propertyPath === usage.propertyPath &&
            existing.projectRoot === usage.projectRoot &&
            existing.filePath === usage.filePath &&
            existing.itemIndex === usage.itemIndex)) {
            usages.push(usage);
            usageByBonus.set(bonusName, usages);
        }
    }
    function referenceKind(filePath, propertyPath, propertyName) {
        const isTechFile = filePath.split("/")[0].toLowerCase() === "tech";
        if (propertyName === "bonuses" && isTechFile) {
            return propertyPath.includes(".choices[")
                ? "tech-choice"
                : "tech-bonus";
        }
        return bonusArrayKeys.has(propertyName) ? "array" : "property";
    }
    function scanBonusReferences(jsonEntries, source) {
        for (const entry of jsonEntries) {
            const pathSegments = entry.filePath.split("/");
            for (let index = 1; index < pathSegments.length; index += 1) {
                const parentDirectory = pathSegments[index - 1].toLowerCase();
                const bonusDirectoryName = pathSegments[index];
                if (parentDirectory === "bonusconstructions" &&
                    knownBonusNames.has(bonusDirectoryName)) {
                    addUsage(bonusDirectoryName, {
                        ...source,
                        recordName: path.basename(entry.filePath, path.extname(entry.filePath)),
                        kind: "path",
                        choiceName: "",
                        propertyPath: entry.filePath,
                        filePath: entry.filePath,
                        itemIndex: 0
                    });
                }
            }
            const topLevelRecords = Array.isArray(entry.data)
                ? entry.data.map((record, itemIndex) => ({ record, itemIndex }))
                : [{ record: entry.data, itemIndex: 0 }];
            for (const topLevelRecord of topLevelRecords) {
                const recordName = topLevelRecord.record &&
                    typeof topLevelRecord.record === "object" &&
                    !Array.isArray(topLevelRecord.record) &&
                    typeof topLevelRecord.record.name === "string"
                    ? topLevelRecord.record.name
                    : path.basename(entry.filePath, path.extname(entry.filePath));
                function visit(value, propertyPath, choiceName = "") {
                    if (Array.isArray(value)) {
                        value.forEach((item, index) => visit(item, `${propertyPath}[${index}]`, choiceName));
                        return;
                    }
                    if (!value || typeof value !== "object") {
                        return;
                    }
                    const nextChoiceName = propertyPath.includes(".choices[") &&
                        typeof value.name === "string"
                        ? value.name
                        : choiceName;
                    for (const [propertyName, propertyValue] of Object.entries(value)) {
                        const childPath = `${propertyPath}.${propertyName}`;
                        if (bonusValueKeys.has(propertyName)) {
                            const kind = referenceKind(entry.filePath, childPath, propertyName);
                            const bonusValues = Array.isArray(propertyValue)
                                ? propertyValue
                                : [propertyValue];
                            for (const bonusName of bonusValues) {
                                if (typeof bonusName === "string") {
                                    addUsage(bonusName, {
                                        ...source,
                                        recordName,
                                        kind,
                                        choiceName: nextChoiceName,
                                        propertyPath: childPath,
                                        filePath: entry.filePath,
                                        itemIndex: topLevelRecord.itemIndex
                                    });
                                }
                            }
                        }
                        if (knownBonusNames.has(propertyName) &&
                            !bonusValueKeys.has(propertyName)) {
                            addUsage(propertyName, {
                                ...source,
                                recordName,
                                kind: "map-key",
                                choiceName: "",
                                propertyPath: childPath,
                                filePath: entry.filePath,
                                itemIndex: topLevelRecord.itemIndex
                            });
                        }
                        visit(propertyValue, childPath, nextChoiceName);
                    }
                }
                visit(topLevelRecord.record, `$[${topLevelRecord.itemIndex}]`);
            }
        }
    }
    const knownBonusNames = new Set([
        ...mergedBonuses.keys(),
        ...locationsByBonus.keys()
    ]);
    scanBonusReferences(gameJsonEntries, gameSource);
    for (const projectData of projectEntries) {
        scanBonusReferences(projectData.jsonEntries, {
            source: "mod",
            projectRoot: projectData.project.rootPath,
            projectId: projectData.project.modId,
            projectName: projectData.project.displayName
        });
    }
    const bonusNames = new Set([
        ...mergedBonuses.keys(),
        ...locationsByBonus.keys(),
        ...usageByBonus.keys()
    ]);
    for (const usages of usageByBonus.values()) {
        usages.sort((left, right) => [
            left.projectName,
            left.filePath,
            left.itemIndex,
            left.propertyPath
        ].join("\u0000").localeCompare([
            right.projectName,
            right.filePath,
            right.itemIndex,
            right.propertyPath
        ].join("\u0000"), "zh-CN"));
    }
    return {
        bonuses: [...bonusNames]
            .sort((left, right) => left.localeCompare(right, "en"))
            .map((name) => ({
            name,
            source: gameBonuses.has(name) ? "game" : "mod",
            definitions: (locationsByBonus.get(name) || []).sort((left, right) => [
                left.projectName,
                left.filePath,
                left.itemIndex
            ].join("\u0000").localeCompare([
                right.projectName,
                right.filePath,
                right.itemIndex
            ].join("\u0000"), "zh-CN")),
            usedBy: usageByBonus.get(name) || []
        })),
        scannedProjects: projects.map((project) => ({
            rootPath: project.rootPath,
            modId: project.modId,
            displayName: project.displayName
        }))
    };
}
function unwrapAppearanceValue(value) {
    if (!value || typeof value !== "object" || Array.isArray(value)) {
        return null;
    }
    if (value.base &&
        typeof value.base === "object" &&
        !Array.isArray(value.base)) {
        return value.base;
    }
    return value;
}
async function buildModuleResources(projectPath) {
    if (cachedProjectModuleResources?.projectPath === projectPath &&
        cachedProjectModuleResources?.gameDataPath === currentGameDataPath) {
        return cachedProjectModuleResources.resources;
    }
    const gameResources = await loadGameResources(currentGameDataPath);
    const localModuleRecords = await readModuleRecords(projectPath, "mod", projectPath);
    const localSpriteBundleRecords = await readDefinitionFiles(projectPath, "SpritesheetBundle");
    const gameDataRoot = resolveGameDataRoot(currentGameDataPath);
    const [gameCategoryRecords, localCategoryRecords] = await Promise.all([
        gameDataRoot
            ? readDefinitionFiles(gameDataRoot, "ModuleCategory")
            : Promise.resolve([]),
        readDefinitionFiles(projectPath, "ModuleCategory")
    ]);
    const effectiveCategories = mergeDefinitions(localCategoryRecords, mergeDefinitions(gameCategoryRecords));
    const [gameDecalRecords, localDecalRecords] = await Promise.all([
        gameDataRoot
            ? readDefinitionFiles(gameDataRoot, "DecalType")
            : Promise.resolve([]),
        readDefinitionFiles(projectPath, "DecalType")
    ]);
    const effectiveDecals = mergeDefinitions(localDecalRecords, mergeDefinitions(gameDecalRecords));
    const effectiveModules = buildEffectiveModules([
        gameResources.moduleRecords,
        localModuleRecords
    ]);
    const localImages = await scanImageResources(projectPath);
    const preferredImages = new Map([
        ...gameResources.imageByName,
        ...localImages
    ]);
    const localSpriteBundles = mergeDefinitions(localSpriteBundleRecords);
    const spriteBundleBumps = new Map(gameResources.spriteBundleBumps);
    for (const [sourceName, definition] of localSpriteBundles) {
        if (typeof definition.bump === "string" && definition.bump !== "") {
            spriteBundleBumps.set(sourceName.toLowerCase(), definition.bump);
        }
        else {
            spriteBundleBumps.delete(sourceName.toLowerCase());
        }
    }
    const serializedModules = {};
    for (const [name, definition] of effectiveModules.definitions.entries()) {
        const appearance = unwrapAppearanceValue(definition.appearance);
        const spriteSource = appearance && typeof appearance === "object" && typeof appearance.src === "string"
            ? appearance.src
            : "";
        const weaponAppearance = unwrapAppearanceValue(definition.weaponAppearance);
        const sourceNames = collectSourceNames({
            appearance,
            weaponAppearance
        });
        const assetUrls = {};
        const bumpUrls = {};
        for (const sourceName of sourceNames) {
            const imageInfo = preferredImages.get(sourceName.toLowerCase());
            if (imageInfo) {
                assetUrls[sourceName] = imageInfo.url;
            }
            const bumpName = spriteBundleBumps.get(sourceName.toLowerCase());
            const bumpInfo = bumpName
                ? preferredImages.get(bumpName.toLowerCase())
                : null;
            if (bumpInfo) {
                bumpUrls[sourceName] = bumpInfo.url;
            }
        }
        const sourceRecord = effectiveModules.sources.get(name);
        const source = sourceRecord?.source || "game";
        const animationFrameCount = Array.isArray(appearance?.frames)
            ? appearance.frames.length
            : 0;
        const barrelAnimation = weaponAppearance?.barrelAnimation &&
            typeof weaponAppearance.barrelAnimation === "object"
            ? weaponAppearance.barrelAnimation
            : null;
        const weaponFrameCount = Array.isArray(barrelAnimation?.frames)
            ? barrelAnimation.frames.length
            : 0;
        serializedModules[name] = {
            name,
            width: Number(definition.w || 0),
            height: Number(definition.h || 0),
            appearance: appearance && typeof appearance === "object" ? appearance : null,
            spriteUrl: spriteSource ? assetUrls[spriteSource] || "" : "",
            bumpUrl: spriteSource ? bumpUrls[spriteSource] || "" : "",
            isWeapon: definition.isWeapon === true,
            isGun: definition.isGun === true,
            isCannon: definition.isCannon === true,
            weaponAppearance,
            assetUrls,
            bumpUrls,
            source,
            filePath: sourceRecord?.relativePath || "",
            fileName: sourceRecord?.fileName || "",
            itemIndex: sourceRecord?.itemIndex ?? -1,
            sort: Number(definition.sort || 0),
            categories: Array.isArray(definition.categories)
                ? definition.categories.filter((item) => typeof item === "string")
                : [],
            variants: Array.isArray(definition.variants)
                ? definition.variants.filter((item) => typeof item === "string")
                : [],
            flippedFrom: typeof definition.flippedFrom === "string"
                ? definition.flippedFrom
                : "",
            verticallyFlippedVersion: typeof definition.verticallyFlippedVersion === "string"
                ? definition.verticallyFlippedVersion
                : "",
            flipped: definition.flipped === true,
            animationFrameCount,
            weaponFrameCount,
            hasBarrel: Boolean(weaponAppearance?.barrel || barrelAnimation),
            hasBump: Object.keys(bumpUrls).length > 0,
            isGameModule: source === "game"
        };
    }
    const serializedDecals = {};
    for (const [name, definition] of effectiveDecals.entries()) {
        const appearances = Array.isArray(definition.appearances)
            ? definition.appearances.filter((appearance) => appearance &&
                typeof appearance === "object" &&
                !Array.isArray(appearance))
            : [];
        const sourceNames = collectSourceNames({ appearances });
        const assetUrls = {};
        for (const sourceName of sourceNames) {
            const imageInfo = preferredImages.get(sourceName.toLowerCase());
            if (imageInfo) {
                assetUrls[sourceName] = imageInfo.url;
            }
        }
        serializedDecals[name] = {
            name,
            width: Number(definition.w || 0),
            height: Number(definition.h || 0),
            flipWithShip: definition.flipWithShip === true,
            appearances,
            assetUrls
        };
    }
    const resources = {
        modules: serializedModules,
        decals: serializedDecals,
        categories: [...effectiveCategories.entries()]
            .map(([name, definition]) => ({
            name,
            sort: Number(definition.sort || 0)
        }))
            .sort((left, right) => {
            if (left.sort !== right.sort) {
                return left.sort - right.sort;
            }
            return left.name.localeCompare(right.name, "en");
        }),
        imageCount: preferredImages.size,
        gameDataPath: currentGameDataPath || ""
    };
    cachedProjectModuleResources = {
        projectPath,
        gameDataPath: currentGameDataPath,
        resources,
        rawDefinitions: effectiveModules.definitions
    };
    return resources;
}
async function buildPreviewResources(projectPath) {
    return buildModuleResources(projectPath);
}
function parsePropertyRecord(text) {
    const record = {};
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
            record[key] = value;
        }
    }
    return record;
}
async function buildMergedLanguageLabels(languages) {
    const result = {};
    const wanted = (Array.isArray(languages) ? languages : [])
        .map((language) => String(language || "").trim().toLowerCase())
        .filter(Boolean);
    const dataRoot = resolveGameDataRoot(currentGameDataPath);
    let languageDirectory = "";
    if (dataRoot) {
        try {
            languageDirectory = await findDirectoryCaseInsensitive(dataRoot, "lang");
        }
        catch {
            languageDirectory = "";
        }
    }
    for (const language of wanted) {
        const merged = {};
        if (languageDirectory) {
            try {
                const text = await fsPromises.readFile(path.join(languageDirectory, `${language}.properties`), "utf8");
                Object.assign(merged, parsePropertyRecord(text));
            }
            catch {
            }
        }
        for (const file of activeProject?.textFiles || []) {
            if (file.fileName.toLowerCase() !== `${language}.properties`) {
                continue;
            }
            try {
                const absolutePath = path.resolve(currentProjectPath, file.relativePath);
                assertPathInside(currentProjectPath, absolutePath);
                const text = await fsPromises.readFile(absolutePath, "utf8");
                Object.assign(merged, parsePropertyRecord(text));
            }
            catch {
            }
        }
        result[language] = merged;
    }
    return result;
}
async function loadEffectiveModuleDefinitions() {
    const gameResources = await loadGameResources(currentGameDataPath);
    const localModuleRecords = await readModuleRecords(currentProjectPath, "mod", currentProjectPath);
    return buildEffectiveModules([
        gameResources.moduleRecords,
        localModuleRecords
    ]).definitions;
}
function standaloneModuleDefinition(definition) {
    const copiedDefinition = structuredClone(definition);
    delete copiedDefinition.patch;
    delete copiedDefinition.remove;
    delete copiedDefinition.deriveFrom;
    delete copiedDefinition.flippedFrom;
    delete copiedDefinition.verticallyFlippedVersion;
    delete copiedDefinition.variants;
    delete copiedDefinition.variantType;
    return copiedDefinition;
}
function safeModuleFileName(moduleName) {
    const safeName = String(moduleName || "")
        .replace(/[<>:"/\\|?*\u0000-\u001f]/gu, "_")
        .replace(/[. ]+$/gu, "")
        .trim();
    return `${safeName || "MODULE"}.json`;
}
function resolveProjectFile(relativePath) {
    if (!currentProjectPath) {
        throw new Error(appText("尚未打开 Mod 工程。"));
    }
    const absolutePath = path.resolve(currentProjectPath, relativePath);
    assertPathInside(currentProjectPath, absolutePath);
    return absolutePath;
}
async function writeBackupAndSave(absolutePath, content) {
    assertPathInside(currentProjectPath, absolutePath);
    let previousContent = null;
    try {
        previousContent = await fsPromises.readFile(absolutePath, "utf8");
    }
    catch (error) {
        if (error.code !== "ENOENT") {
            throw error;
        }
    }
    if (previousContent === content) {
        return {
            backupPath: "",
            changed: false
        };
    }
    let backupPath = "";
    if (previousContent !== null) {
        const relativePath = normalizedRelativePath(currentProjectPath, absolutePath);
        const timestamp = new Date().toISOString().replace(/[:.]/gu, "-");
        const backupRoot = path.join(currentProjectPath, ".acbric-studio", "backups", timestamp);
        backupPath = path.join(backupRoot, relativePath);
        await fsPromises.mkdir(path.dirname(backupPath), { recursive: true });
        await fsPromises.writeFile(backupPath, previousContent, "utf8");
    }
    await fsPromises.mkdir(path.dirname(absolutePath), { recursive: true });
    await writeFileAtomic(absolutePath, content, {
        encoding: "utf8",
        fsync: true
    });
    cachedProjectModuleResources = null;
    return {
        backupPath,
        changed: true
    };
}
function readSettings() {
    const settingsPath = path.join(app.getPath("userData"), "settings.json");
    try {
        return JSON.parse(fs.readFileSync(settingsPath, "utf8"));
    }
    catch {
        return {};
    }
}
async function writeSettings(settings) {
    const settingsPath = path.join(app.getPath("userData"), "settings.json");
    await fsPromises.mkdir(path.dirname(settingsPath), { recursive: true });
    await fsPromises.writeFile(settingsPath, JSON.stringify(settings, null, 2), "utf8");
}
async function rememberWorkspace(activeRootPath) {
    const settings = readSettings();
    settings.workspaceRoots = workspaceProjects.map((project) => project.rootPath);
    settings.lastProjectPath = activeRootPath || "";
    await writeSettings(settings);
}
function chooseInitialProjectPath(settings) {
    if (typeof process.env.ACBRIC_PROJECT_PATH === "string" &&
        fs.existsSync(process.env.ACBRIC_PROJECT_PATH)) {
        return process.env.ACBRIC_PROJECT_PATH;
    }
    if (typeof settings.lastProjectPath === "string" &&
        fs.existsSync(settings.lastProjectPath)) {
        return settings.lastProjectPath;
    }
    if (fs.existsSync(DEMO_PROJECT_PATH)) {
        return DEMO_PROJECT_PATH;
    }
    return "";
}
function steamLibraryRootsFromConfig(configPath, libraryRoots) {
    let configText;
    try {
        configText = fs.readFileSync(configPath, "utf8");
    }
    catch {
        return;
    }
    const pathPattern = /"path"\s+"((?:\\.|[^"\\])*)"/gu;
    for (const match of configText.matchAll(pathPattern)) {
        const libraryRoot = match[1].replace(/\\\\/gu, "\\");
        if (path.isAbsolute(libraryRoot)) {
            libraryRoots.add(path.normalize(libraryRoot));
        }
    }
}
function detectAirshipsGamePath() {
    const gameFolderName = "Airships Conquer the Skies";
    const steamRoots = new Set();
    const libraryRoots = new Set();
    const candidateGameFolders = new Set();
    for (const steamRoot of [
        process.env["ProgramFiles(x86)"]
            ? path.join(process.env["ProgramFiles(x86)"], "Steam")
            : "",
        process.env.ProgramFiles
            ? path.join(process.env.ProgramFiles, "Steam")
            : "",
        process.env.LOCALAPPDATA
            ? path.join(process.env.LOCALAPPDATA, "Steam")
            : ""
    ]) {
        if (steamRoot && fs.existsSync(steamRoot)) {
            steamRoots.add(steamRoot);
        }
    }
    for (let code = 67; code <= 90; code += 1) {
        const driveRoot = `${String.fromCharCode(code)}:\\`;
        if (!fs.existsSync(driveRoot)) {
            continue;
        }
        libraryRoots.add(path.join(driveRoot, "SteamLibrary"));
        for (const steamRoot of [
            path.join(driveRoot, "Program Files (x86)", "Steam"),
            path.join(driveRoot, "Program Files", "Steam"),
            path.join(driveRoot, "Steam")
        ]) {
            if (fs.existsSync(steamRoot)) {
                steamRoots.add(steamRoot);
            }
        }
    }
    for (const steamRoot of steamRoots) {
        libraryRoots.add(steamRoot);
        steamLibraryRootsFromConfig(path.join(steamRoot, "steamapps", "libraryfolders.vdf"), libraryRoots);
    }
    for (const libraryRoot of libraryRoots) {
        candidateGameFolders.add(path.join(libraryRoot, "steamapps", "common", gameFolderName));
    }
    for (const candidateGameFolder of candidateGameFolders) {
        const dataRoot = resolveGameDataRoot(candidateGameFolder);
        if (dataRoot) {
            return dataRoot;
        }
    }
    return "";
}
async function setActiveProject(projectPath) {
    currentProjectPath = path.resolve(projectPath);
    activeProject = await scanProject(currentProjectPath);
    assetRoots = [currentProjectPath];
    if (currentGameDataPath) {
        assetRoots.push(findDataRoot(currentGameDataPath));
    }
    return activeProject;
}
async function createMainWindow() {
    mainWindow = new BrowserWindow({
        width: 1520,
        height: 940,
        minWidth: 1100,
        minHeight: 700,
        show: false,
        frame: false,
        icon: getWindowIconPath(),
        backgroundColor: "#2d2a2e",
        webPreferences: {
            preload: path.join(__dirname, "preload.cjs"),
            contextIsolation: true,
            nodeIntegration: false,
            sandbox: true
        }
    });
    mainWindow.setMenuBarVisibility(false);
    mainWindow.webContents.setZoomFactor(currentDisplayScale);
    if (process.env.ACBRIC_DEV_SERVER) {
        await mainWindow.loadURL(process.env.ACBRIC_DEV_SERVER);
    }
    else {
        await mainWindow.loadFile(path.join(__dirname, "..", "dist", "index.html"));
    }
    mainWindow.webContents.setZoomFactor(currentDisplayScale);
    mainWindow.once("ready-to-show", () => mainWindow.show());
    mainWindow.webContents.setWindowOpenHandler(({ url }) => {
        if (url.startsWith("https://")) {
            shell.openExternal(url);
        }
        return { action: "deny" };
    });
    mainWindow.webContents.on("will-navigate", (event, url) => {
        const currentUrl = mainWindow.webContents.getURL();
        if (url !== currentUrl) {
            event.preventDefault();
        }
    });
}
function getWindowIconPath() {
    const iconPath = path.join(__dirname, "..", "build", "icon.ico");
    return fs.existsSync(iconPath) ? iconPath : undefined;
}
function createModulePreviewWindow() {
    if (modulePreviewWindow && !modulePreviewWindow.isDestroyed()) {
        if (modulePreviewWindow.isMinimized()) {
            modulePreviewWindow.restore();
        }
        modulePreviewWindow.show();
        modulePreviewWindow.focus();
        return true;
    }
    modulePreviewWindow = new BrowserWindow({
        width: 396,
        height: 560,
        minWidth: 320,
        minHeight: 380,
        parent: mainWindow || undefined,
        alwaysOnTop: true,
        show: false,
        frame: false,
        icon: getWindowIconPath(),
        backgroundColor: "#2d2a2e",
        webPreferences: {
            preload: path.join(__dirname, "preload.cjs"),
            contextIsolation: true,
            nodeIntegration: false,
            sandbox: true
        }
    });
    modulePreviewWindow.setMenuBarVisibility(false);
    modulePreviewWindow.setAlwaysOnTop(true, "floating");
    if (process.env.ACBRIC_DEV_SERVER) {
        modulePreviewWindow.loadURL(`${process.env.ACBRIC_DEV_SERVER}#module-preview`);
    }
    else {
        modulePreviewWindow.loadFile(path.join(__dirname, "..", "dist", "index.html"), { hash: "module-preview" });
    }
    modulePreviewWindow.webContents.once("did-finish-load", () => {
        if (modulePreviewWindow && !modulePreviewWindow.isDestroyed()) {
            modulePreviewWindow.webContents.setZoomFactor(currentDisplayScale);
            if (modulePreviewState) {
                modulePreviewWindow.webContents.send("preview:module-state", modulePreviewState);
            }
        }
    });
    modulePreviewWindow.once("ready-to-show", () => {
        if (modulePreviewWindow && !modulePreviewWindow.isDestroyed()) {
            modulePreviewWindow.show();
        }
    });
    modulePreviewWindow.on("closed", () => {
        modulePreviewWindow = null;
        if (mainWindow && !mainWindow.isDestroyed()) {
            mainWindow.webContents.send("preview:module-window-closed");
        }
    });
    return true;
}
function closeModulePreviewWindow() {
    if (modulePreviewWindow && !modulePreviewWindow.isDestroyed()) {
        modulePreviewWindow.close();
    }
    return true;
}
async function findEntityDefinition(directoryName, entityName) {
    if (typeof directoryName !== "string" ||
        typeof entityName !== "string" ||
        directoryName === "" ||
        entityName === "" ||
        /[\\/]|\.\./u.test(directoryName)) {
        return null;
    }
    const roots = [];
    if (currentProjectPath) {
        roots.push(currentProjectPath);
    }
    const dataRoot = resolveGameDataRoot(currentGameDataPath);
    if (dataRoot && dataRoot !== currentProjectPath) {
        roots.push(dataRoot);
    }
    for (const rootPath of roots) {
        const entries = await readDefinitionEntries(rootPath, directoryName);
        const found = entries.find((entry) => entry.definition && entry.definition.name === entityName);
        if (found) {
            return found.definition;
        }
    }
    return null;
}
function createCrewPreviewWindow() {
    if (crewPreviewWindow && !crewPreviewWindow.isDestroyed()) {
        if (crewPreviewWindow.isMinimized()) {
            crewPreviewWindow.restore();
        }
        crewPreviewWindow.show();
        crewPreviewWindow.focus();
        return true;
    }
    crewPreviewWindow = new BrowserWindow({
        width: 460,
        height: 680,
        minWidth: 340,
        minHeight: 460,
        parent: mainWindow || undefined,
        alwaysOnTop: true,
        show: false,
        frame: false,
        icon: getWindowIconPath(),
        backgroundColor: "#2d2a2e",
        webPreferences: {
            preload: path.join(__dirname, "preload.cjs"),
            contextIsolation: true,
            nodeIntegration: false,
            sandbox: true
        }
    });
    crewPreviewWindow.setMenuBarVisibility(false);
    crewPreviewWindow.setAlwaysOnTop(true, "floating");
    if (process.env.ACBRIC_DEV_SERVER) {
        crewPreviewWindow.loadURL(`${process.env.ACBRIC_DEV_SERVER}#crew-preview`);
    }
    else {
        crewPreviewWindow.loadFile(path.join(__dirname, "..", "dist", "index.html"), { hash: "crew-preview" });
    }
    crewPreviewWindow.webContents.once("did-finish-load", () => {
        if (crewPreviewWindow && !crewPreviewWindow.isDestroyed()) {
            crewPreviewWindow.webContents.setZoomFactor(currentDisplayScale);
            if (crewPreviewState) {
                crewPreviewWindow.webContents.send("preview:crew-state", crewPreviewState);
            }
        }
    });
    crewPreviewWindow.once("ready-to-show", () => {
        if (crewPreviewWindow && !crewPreviewWindow.isDestroyed()) {
            crewPreviewWindow.show();
        }
    });
    crewPreviewWindow.on("closed", () => {
        crewPreviewWindow = null;
        if (mainWindow && !mainWindow.isDestroyed()) {
            mainWindow.webContents.send("preview:crew-window-closed");
        }
    });
    return true;
}
function closeCrewPreviewWindow() {
    if (crewPreviewWindow && !crewPreviewWindow.isDestroyed()) {
        crewPreviewWindow.close();
    }
    return true;
}
async function readFleetStrategyFolder(rootPath, fallbackFolderName) {
    if (!rootPath || !fs.existsSync(rootPath)) {
        return { folderName: fallbackFolderName, entries: [] };
    }
    const directory = await findDirectoryCaseInsensitive(rootPath, fallbackFolderName);
    if (!directory) {
        return { folderName: fallbackFolderName, entries: [] };
    }
    const folderName = path.basename(directory);
    const files = (await fsPromises.readdir(directory, { withFileTypes: true }))
        .filter((entry) => entry.isFile() && entry.name.toLowerCase().endsWith(".json"))
        .sort((left, right) => left.name.localeCompare(right.name, "en"));
    const entries = [];
    for (const file of files) {
        try {
            const text = await fsPromises.readFile(path.join(directory, file.name), "utf8");
            const parsed = parseJsonText(text);
            if (parsed.error) {
                continue;
            }
            const records = Array.isArray(parsed.data) ? parsed.data : [parsed.data];
            records.forEach((record, itemIndex) => {
                if (record && typeof record === "object" && !Array.isArray(record)) {
                    entries.push({
                        record,
                        filePath: path.posix.join(folderName, file.name),
                        itemIndex,
                        hash: fileHash(text)
                    });
                }
            });
        }
        catch {
        }
    }
    return { folderName, entries };
}
function summarizeFleetStrategy(record, source, filePath, itemIndex) {
    const countTierItems = (tiers) => Array.isArray(tiers)
        ? tiers.reduce((total, tier) => total + (Array.isArray(tier) ? tier.length : 0), 0)
        : 0;
    const name = typeof record.name === "string" ? record.name : "";
    const displayName = typeof record.displayName === "string" && record.displayName.trim() !== ""
        ? record.displayName
        : name;
    return {
        id: `${source}:${filePath}:${itemIndex}`,
        source,
        filePath,
        itemIndex,
        strategy: record,
        enabled: record.enabled !== false,
        displayName,
        shipCount: countTierItems(record.shipTiers),
        landshipCount: countTierItems(record.landshipTiers),
        buildingCount: countTierItems(record.buildingTiers)
    };
}
async function listGameFleetDesigns(gameDataRoot, directoryName) {
    if (!gameDataRoot) {
        return [];
    }
    const directory = await findDirectoryCaseInsensitive(gameDataRoot, directoryName);
    if (!directory) {
        return [];
    }
    try {
        const files = await fsPromises.readdir(directory, { withFileTypes: true });
        return files
            .filter((entry) => entry.isFile() && entry.name.toLowerCase().endsWith(".json"))
            .map((entry) => ({
            name: entry.name.replace(/\.json$/iu, ""),
            title: "",
            source: "game"
        }));
    }
    catch {
        return [];
    }
}
async function buildFleetCatalog() {
    if (!currentProjectPath) {
        throw new Error(appText("尚未打开 Mod 工程。"));
    }
    const gameDataRoot = resolveGameDataRoot(currentGameDataPath);
    const projectStrategyFolder = await readFleetStrategyFolder(currentProjectPath, "ConstructionStrategy");
    const gameStrategyFolder = gameDataRoot
        ? await readFleetStrategyFolder(gameDataRoot, "ConstructionStrategy")
        : { folderName: "ConstructionStrategy", entries: [] };
    const projectStrategies = projectStrategyFolder.entries.map((entry) => ({
        ...summarizeFleetStrategy(entry.record, "mod", entry.filePath, entry.itemIndex),
        fileHash: entry.hash
    }));
    const gameStrategies = gameStrategyFolder.entries.map((entry) => ({
        ...summarizeFleetStrategy(entry.record, "game", entry.filePath, entry.itemIndex),
        fileHash: entry.hash
    }));
    const designDirectories = {
        ships: "ships",
        landships: "landships",
        buildings: "buildings"
    };
    const designs = {};
    for (const [key, directoryName] of Object.entries(designDirectories)) {
        const modDesigns = (activeProject?.files || [])
            .filter((file) => file.directory.toLowerCase() === directoryName &&
            file.status === "ok")
            .map((file) => ({
            name: file.fileName.replace(/\.json$/iu, ""),
            title: file.items?.[0]?.name || "",
            source: "mod"
        }));
        const modNames = new Set(modDesigns.map((design) => design.name));
        const gameDesigns = (await listGameFleetDesigns(gameDataRoot, directoryName)).filter((design) => !modNames.has(design.name));
        designs[key] = [...modDesigns, ...gameDesigns];
    }
    const [projectTechEntries, gameTechEntries, projectChargeEntries, gameChargeEntries, projectDifficultyEntries, gameDifficultyEntries] = await Promise.all([
        Promise.resolve((activeProject?.files || [])
            .filter((file) => file.directory.toLowerCase() === "tech")
            .flatMap((file) => file.items.map((item) => item.name))),
        gameDataRoot
            ? readDefinitionEntries(gameDataRoot, "Tech")
            : Promise.resolve([]),
        readDefinitionEntries(currentProjectPath, "Charge"),
        gameDataRoot
            ? readDefinitionEntries(gameDataRoot, "Charge")
            : Promise.resolve([]),
        readDefinitionEntries(currentProjectPath, "DifficultyLevel"),
        gameDataRoot
            ? readDefinitionEntries(gameDataRoot, "DifficultyLevel")
            : Promise.resolve([])
    ]);
    const techNames = Array.from(new Set([
        ...projectTechEntries,
        ...gameTechEntries
            .map((entry) => entry.definition.name)
            .filter((name) => typeof name === "string")
    ])).sort((left, right) => left.localeCompare(right, "en"));
    const charges = Array.from(new Set([
        ...projectChargeEntries.map((entry) => entry.definition.name),
        ...gameChargeEntries.map((entry) => entry.definition.name)
    ].filter((name) => typeof name === "string" && name !== ""))).sort((left, right) => left.localeCompare(right, "en"));
    const difficultyMap = new Map();
    for (const entry of gameDifficultyEntries) {
        const name = entry.definition.name;
        if (typeof name === "string" && name !== "") {
            difficultyMap.set(name, {
                name,
                sort: Number.isFinite(Number(entry.definition.sort))
                    ? Number(entry.definition.sort)
                    : 0
            });
        }
    }
    for (const entry of projectDifficultyEntries) {
        const name = entry.definition.name;
        if (typeof name === "string" && name !== "") {
            difficultyMap.set(name, {
                name,
                sort: Number.isFinite(Number(entry.definition.sort))
                    ? Number(entry.definition.sort)
                    : 0
            });
        }
    }
    const difficulties = [...difficultyMap.values()].sort((left, right) => left.sort - right.sort || left.name.localeCompare(right.name, "en"));
    return {
        strategies: [...projectStrategies, ...gameStrategies],
        designs,
        techNames,
        charges,
        difficulties,
        gameDataPath: gameDataRoot || "",
        strategyFolderName: projectStrategyFolder.folderName
    };
}
async function backupFileBeforeDelete(absolutePath, previousContent) {
    const relativePath = normalizedRelativePath(currentProjectPath, absolutePath);
    const timestamp = new Date().toISOString().replace(/[:.]/gu, "-");
    const backupRoot = path.join(currentProjectPath, ".acbric-studio", "backups", timestamp);
    const backupPath = path.join(backupRoot, relativePath);
    await fsPromises.mkdir(path.dirname(backupPath), { recursive: true });
    await fsPromises.writeFile(backupPath, previousContent, "utf8");
    return backupPath;
}
function registerIpcHandlers() {
    ipcMain.handle("project:get-initial", async () => {
        await initialLoadPromise;
        return activeProject;
    });
    ipcMain.handle("project:get-workspace", async () => {
        await initialLoadPromise;
        return getWorkspaceState();
    });
    ipcMain.handle("project:open", async () => {
        await initialLoadPromise;
        const result = await dialog.showOpenDialog(mainWindow, {
            title: appText("选择 ACtS Mod 文件夹"),
            properties: ["openDirectory"]
        });
        if (result.canceled || result.filePaths.length === 0) {
            return null;
        }
        const project = await setActiveProject(result.filePaths[0]);
        workspaceProjects = [project];
        await rememberWorkspace(project.rootPath);
        return project;
    });
    ipcMain.handle("project:rescan", async () => {
        if (!currentProjectPath) {
            return null;
        }
        assetRevision += 1;
        cachedGameResources = null;
        cachedProjectModuleResources = null;
        activeProject = await scanProject(currentProjectPath);
        replaceWorkspaceProject(activeProject);
        return activeProject;
    });
    ipcMain.handle("workspace:rescan-all", async () => {
        await initialLoadPromise;
        if (workspaceProjects.length === 0) {
            return getWorkspaceState();
        }
        const results = await Promise.allSettled(workspaceProjects.map((project) => scanProject(project.rootPath)));
        const refreshedProjects = results
            .filter((result) => result.status === "fulfilled")
            .map((result) => result.value);
        if (refreshedProjects.length > 0) {
            assetRevision += 1;
            cachedGameResources = null;
            cachedProjectModuleResources = null;
            await setWorkspaceProjects(refreshedProjects, currentProjectPath);
        }
        return getWorkspaceState();
    });
    ipcMain.handle("workspace:open", async () => {
        await initialLoadPromise;
        const result = await dialog.showOpenDialog(mainWindow, {
            title: appText("选择包含多个 Mod 的文件夹，或直接选择一个 Mod"),
            properties: ["openDirectory"]
        });
        if (result.canceled || result.filePaths.length === 0) {
            return null;
        }
        const modDirectories = await findModDirectories(result.filePaths[0]);
        if (modDirectories.length === 0) {
            throw new Error(appText("所选目录中没有包含 info.json 的 Mod 文件夹。"));
        }
        const projects = await Promise.all(modDirectories.map((directoryPath) => scanProject(directoryPath)));
        const active = await setWorkspaceProjects(projects, result.filePaths[0] === modDirectories[0]
            ? result.filePaths[0]
            : projects[0]?.rootPath);
        await rememberWorkspace(active?.rootPath || "");
        return getWorkspaceState();
    });
    ipcMain.handle("workspace:add", async () => {
        await initialLoadPromise;
        const result = await dialog.showOpenDialog(mainWindow, {
            title: appText("添加一个 Mod 到当前工作区"),
            properties: ["openDirectory"]
        });
        if (result.canceled || result.filePaths.length === 0) {
            return null;
        }
        const project = await scanProject(result.filePaths[0]);
        const existing = workspaceProjects.some((workspaceProject) => workspaceProject.rootPath === project.rootPath);
        if (!existing) {
            workspaceProjects.push(project);
        }
        const active = await setWorkspaceProjects(workspaceProjects, project.rootPath);
        await rememberWorkspace(active?.rootPath || "");
        return getWorkspaceState();
    });
    ipcMain.handle("workspace:activate", async (_event, rootPath) => {
        await initialLoadPromise;
        const project = workspaceProjects.find((workspaceProject) => workspaceProject.rootPath === rootPath);
        if (!project) {
            throw new Error(appText("该 Mod 不在当前工作区中。"));
        }
        currentProjectPath = project.rootPath;
        activeProject = project;
        assetRoots = [currentProjectPath];
        if (currentGameDataPath) {
            assetRoots.push(findDataRoot(currentGameDataPath));
        }
        await rememberWorkspace(project.rootPath);
        return activeProject;
    });
    ipcMain.handle("workspace:remove", async (_event, rootPath) => {
        await initialLoadPromise;
        workspaceProjects = workspaceProjects.filter((project) => project.rootPath !== rootPath);
        const nextActive = currentProjectPath === rootPath
            ? workspaceProjects[0]?.rootPath || ""
            : currentProjectPath;
        await setWorkspaceProjects(workspaceProjects, nextActive);
        await rememberWorkspace(nextActive);
        return getWorkspaceState();
    });
    ipcMain.handle("project:choose-game-data", async () => {
        const result = await dialog.showOpenDialog(mainWindow, {
            title: appText("选择游戏目录或其中的 data 文件夹"),
            properties: ["openDirectory"]
        });
        if (result.canceled || result.filePaths.length === 0) {
            return activeProject;
        }
        const dataRoot = resolveGameDataRoot(result.filePaths[0]);
        if (!dataRoot) {
            throw new Error(appText("所选目录中没有 data/ModuleType，未保存游戏数据路径。"));
        }
        currentGameDataPath = dataRoot;
        cachedGameResources = null;
        cachedProjectModuleResources = null;
        const settings = readSettings();
        settings.gameDataPath = currentGameDataPath;
        await writeSettings(settings);
        activeProject = await scanProject(currentProjectPath);
        replaceWorkspaceProject(activeProject);
        assetRoots = [currentProjectPath, dataRoot];
        return activeProject;
    });
    ipcMain.handle("file:load-json", async (_event, relativePath) => {
        const absolutePath = resolveProjectFile(relativePath);
        const text = await fsPromises.readFile(absolutePath, "utf8");
        const parsed = parseJsonText(text);
        const stat = await fsPromises.stat(absolutePath);
        if (parsed.error) {
            throw new Error(appText("JSON 解析失败：{0}", [parsed.error]));
        }
        return {
            data: parsed.data,
            rawText: JSON.stringify(parsed.data, null, 2),
            originalText: text,
            hash: fileHash(text),
            modifiedAt: stat.mtime.toISOString(),
            compatibleSyntax: parsed.compatibleSyntax
        };
    });
    ipcMain.handle("file:save-json", async (_event, payload) => {
        const absolutePath = resolveProjectFile(payload.relativePath);
        const currentText = await fsPromises.readFile(absolutePath, "utf8");
        if (payload.expectedHash && fileHash(currentText) !== payload.expectedHash) {
            return {
                conflict: true,
                message: appText("文件已在编辑器外被修改。请重新载入后再保存。")
            };
        }
        const isJsonContainer = payload.data !== null &&
            typeof payload.data === "object" &&
            (Array.isArray(payload.data) ||
                Object.getPrototypeOf(payload.data) === Object.prototype);
        if (!isJsonContainer) {
            throw new Error(appText("保存内容必须是 JSON 对象或数组。"));
        }
        const content = `${JSON.stringify(payload.data, null, 2)}\n`;
        const result = await writeBackupAndSave(absolutePath, content);
        activeProject = await scanProject(currentProjectPath);
        replaceWorkspaceProject(activeProject);
        return {
            conflict: false,
            changed: result.changed,
            backupPath: result.backupPath
                ? normalizedRelativePath(currentProjectPath, result.backupPath)
                : "",
            project: activeProject
        };
    });
    ipcMain.handle("file:load-text", async (_event, relativePath) => {
        const absolutePath = resolveProjectFile(relativePath);
        const text = await fsPromises.readFile(absolutePath, "utf8");
        const stat = await fsPromises.stat(absolutePath);
        return {
            text,
            hash: fileHash(text),
            modifiedAt: stat.mtime.toISOString()
        };
    });
    ipcMain.handle("file:save-text", async (_event, payload) => {
        const absolutePath = resolveProjectFile(payload.relativePath);
        const currentText = await fsPromises.readFile(absolutePath, "utf8");
        if (payload.expectedHash && fileHash(currentText) !== payload.expectedHash) {
            return {
                conflict: true,
                message: appText("文件已在编辑器外被修改。请重新载入后再保存。")
            };
        }
        const result = await writeBackupAndSave(absolutePath, payload.text);
        activeProject = await scanProject(currentProjectPath);
        replaceWorkspaceProject(activeProject);
        return {
            conflict: false,
            changed: result.changed,
            backupPath: result.backupPath
                ? normalizedRelativePath(currentProjectPath, result.backupPath)
                : "",
            project: activeProject
        };
    });
    ipcMain.handle("preview:get-resources", async () => {
        if (!currentProjectPath) {
            return {
                modules: {},
                imageCount: 0,
                gameDataPath: ""
            };
        }
        return buildPreviewResources(currentProjectPath);
    });
    ipcMain.handle("modules:get-raw-definition", async (_event, moduleName) => {
        if (!currentProjectPath ||
            typeof moduleName !== "string" ||
            moduleName === "") {
            return null;
        }
        await buildModuleResources(currentProjectPath);
        return (cachedProjectModuleResources?.rawDefinitions?.get(moduleName) || null);
    });
    ipcMain.handle("preview:get-bonus-names", async () => {
        const gameDataRoot = resolveGameDataRoot(currentGameDataPath);
        const [gameEntries, modEntries] = await Promise.all([
            gameDataRoot
                ? readDefinitionEntries(gameDataRoot, "Bonus")
                : Promise.resolve([]),
            currentProjectPath
                ? readDefinitionEntries(currentProjectPath, "Bonus")
                : Promise.resolve([])
        ]);
        const names = new Set();
        for (const entry of [...gameEntries, ...modEntries]) {
            const name = entry.definition?.name;
            if (typeof name === "string" && name !== "" && name !== "NO_BONUS") {
                names.add(name);
            }
        }
        return [...names];
    });
    ipcMain.handle("localization:get-language-labels", async (_event, languages) => {
        return buildMergedLanguageLabels(languages);
    });
    ipcMain.handle("modules:get-catalog", async () => {
        if (!currentProjectPath) {
            return {
                modules: [],
                categories: [],
                imageCount: 0,
                gameDataPath: ""
            };
        }
        const resources = await buildModuleResources(currentProjectPath);
        return {
            ...resources,
            modules: Object.values(resources.modules).sort((left, right) => {
                if (left.sort !== right.sort) {
                    return left.sort - right.sort;
                }
                return left.name.localeCompare(right.name, "en");
            })
        };
    });
    ipcMain.handle("modules:copy-definition", async (_event, moduleName) => {
        if (!currentProjectPath) {
            throw new Error(appText("尚未打开 Mod 工程。"));
        }
        const definitions = await loadEffectiveModuleDefinitions();
        const definition = definitions.get(moduleName);
        if (!definition) {
            throw new Error(appText("找不到模块定义：{0}", [moduleName]));
        }
        return {
            name: moduleName,
            definition: standaloneModuleDefinition(definition)
        };
    });
    ipcMain.handle("modules:paste-definition", async (_event, payload) => {
        if (!currentProjectPath) {
            throw new Error(appText("尚未打开 Mod 工程。"));
        }
        if (!payload ||
            !payload.definition ||
            typeof payload.definition !== "object" ||
            Array.isArray(payload.definition)) {
            throw new Error(appText("粘贴的模块定义无效。"));
        }
        const definitions = await loadEffectiveModuleDefinitions();
        const baseName = typeof payload.definition.name === "string" &&
            payload.definition.name.trim() !== ""
            ? payload.definition.name.trim()
            : "MODULE";
        let moduleName = `${baseName}_COPY`;
        let suffix = 2;
        while (definitions.has(moduleName)) {
            moduleName = `${baseName}_COPY_${suffix}`;
            suffix += 1;
        }
        const moduleDirectory = (await findDirectoryCaseInsensitive(currentProjectPath, "ModuleType")) || path.join(currentProjectPath, "ModuleType");
        await fsPromises.mkdir(moduleDirectory, { recursive: true });
        let fileName = safeModuleFileName(moduleName);
        let outputPath = path.join(moduleDirectory, fileName);
        while (fs.existsSync(outputPath)) {
            moduleName = `${baseName}_COPY_${suffix}`;
            suffix += 1;
            fileName = safeModuleFileName(moduleName);
            outputPath = path.join(moduleDirectory, fileName);
        }
        const copiedDefinition = standaloneModuleDefinition(payload.definition);
        copiedDefinition.name = moduleName;
        await writeFileAtomic(outputPath, `${JSON.stringify([copiedDefinition], null, 2)}\n`, {
            encoding: "utf8",
            fsync: true
        });
        cachedProjectModuleResources = null;
        activeProject = await scanProject(currentProjectPath);
        replaceWorkspaceProject(activeProject);
        return {
            moduleName,
            filePath: normalizedRelativePath(currentProjectPath, outputPath),
            project: activeProject
        };
    });
    ipcMain.handle("modules:organize", async () => {
        if (!currentProjectPath) {
            throw new Error(appText("尚未打开 Mod 工程。"));
        }
        const records = await readModuleRecords(currentProjectPath, "mod", currentProjectPath);
        if (records.length === 0) {
            throw new Error(appText("当前 Mod 的 ModuleType 中没有可整理的模块。"));
        }
        const baseOutputDirectory = path.join(currentProjectPath, "ModuleType-organized");
        let outputDirectory = baseOutputDirectory;
        let suffix = 2;
        while (fs.existsSync(outputDirectory)) {
            outputDirectory = `${baseOutputDirectory}-${suffix}`;
            suffix += 1;
        }
        const result = await writeModuleOrganization(records, outputDirectory);
        cachedProjectModuleResources = null;
        return {
            ...result,
            outputPath: normalizedRelativePath(currentProjectPath, outputDirectory)
        };
    });
    ipcMain.handle("tech:get-bonus-catalog", async () => {
        return buildTechBonusCatalog();
    });
    ipcMain.handle("localization:load-game-language-files", async () => {
        return loadGameLanguageFiles();
    });
    ipcMain.handle("asset:resolve", async (_event, assetName) => {
        if (!assetName || !currentProjectPath) {
            return "";
        }
        const normalizedName = path.basename(String(assetName)).replace(/\.[^.]+$/u, "").toLowerCase();
        const localImages = activeProject?.images || [];
        const localImage = localImages.find((image) => image.stem === normalizedName);
        if (localImage) {
            return localImage.url;
        }
        const gameResources = await loadGameResources(currentGameDataPath);
        return gameResources.imageByName.get(normalizedName)?.url || "";
    });
    async function buildImageLibrary() {
        const items = [];
        const modImages = activeProject?.images || [];
        for (const image of modImages) {
            if (image.relativePath.toLowerCase().includes("/scaled/")) {
                continue;
            }
            const extension = path.extname(image.fileName);
            const displayName = extension
                ? image.fileName.slice(0, -extension.length)
                : image.fileName;
            items.push({
                id: `mod:${image.relativePath}`,
                name: displayName,
                fileName: image.fileName,
                relativePath: image.relativePath,
                directory: image.directory,
                url: image.url,
                source: "mod"
            });
        }
        const gameResources = await loadGameResources(currentGameDataPath);
        const dataRoot = resolveGameDataRoot(currentGameDataPath);
        for (const resource of gameResources.imageByName.values()) {
            const fileName = path.basename(resource.absolutePath);
            const extension = path.extname(fileName);
            const displayName = extension
                ? fileName.slice(0, -extension.length)
                : fileName;
            const relativePath = dataRoot
                ? path.relative(dataRoot, resource.absolutePath).split(path.sep).join("/")
                : fileName;
            if (relativePath.toLowerCase().includes("/scaled/")) {
                continue;
            }
            items.push({
                id: `game:${relativePath.toLowerCase()}`,
                name: displayName,
                fileName,
                relativePath,
                directory: relativePath.includes("/") ? relativePath.split("/")[0] : "images",
                url: resource.url,
                source: "game"
            });
        }
        items.sort((left, right) => {
            if (left.source !== right.source) {
                return left.source === "mod" ? -1 : 1;
            }
            return left.name.localeCompare(right.name, "en", {
                sensitivity: "base"
            });
        });
        return items;
    }
    ipcMain.handle("assets:list-images", async () => {
        return buildImageLibrary();
    });
    ipcMain.handle("workspace:analyze-merge", async () => {
        await initialLoadPromise;
        if (workspaceProjects.length === 0) {
            throw new Error(appText("当前工作区没有 Mod。"));
        }
        await rescanWorkspaceProjects();
        setMergeLanguage(appLanguage);
        return analyzeWorkspaceMerge(workspaceProjects);
    });
    ipcMain.handle("workspace:choose-output", async () => {
        const result = await dialog.showOpenDialog(mainWindow, {
            title: appText("选择整合包输出到哪个文件夹"),
            buttonLabel: appText("输出到这里"),
            properties: ["openDirectory", "createDirectory"]
        });
        if (result.canceled || result.filePaths.length === 0) {
            return null;
        }
        return result.filePaths[0];
    });
    ipcMain.handle("workspace:export-merge", async (_event, options) => {
        await initialLoadPromise;
        if (workspaceProjects.length === 0) {
            throw new Error(appText("当前工作区没有 Mod。"));
        }
        await rescanWorkspaceProjects();
        setMergeLanguage(appLanguage);
        return exportWorkspaceMerge(workspaceProjects, options);
    });
    ipcMain.handle("shell:open-project-folder", async (_event, relativePath = "") => {
        if (!currentProjectPath) {
            return;
        }
        const targetPath = relativePath
            ? path.dirname(resolveProjectFile(relativePath))
            : currentProjectPath;
        await shell.openPath(targetPath);
    });
    ipcMain.handle("shell:reveal-reference-file", async (_event, payload) => {
        if (!payload ||
            typeof payload.projectRoot !== "string" ||
            typeof payload.relativePath !== "string") {
            throw new Error(appText("引用位置参数无效。"));
        }
        const rootPath = payload.source === "game"
            ? resolveGameDataRoot(currentGameDataPath)
            : workspaceProjects.find((project) => project.rootPath === payload.projectRoot)?.rootPath || "";
        if (!rootPath) {
            throw new Error(appText("无法确定引用所属的数据目录。"));
        }
        const absolutePath = path.resolve(rootPath, payload.relativePath);
        assertPathInside(rootPath, absolutePath);
        if (!fs.existsSync(absolutePath)) {
            throw new Error(appText("引用文件不存在：{0}", [payload.relativePath]));
        }
        shell.showItemInFolder(absolutePath);
        return absolutePath;
    });
    ipcMain.handle("preview:open-module-window", () => {
        return createModulePreviewWindow();
    });
    ipcMain.handle("preview:close-module-window", () => {
        return closeModulePreviewWindow();
    });
    ipcMain.handle("preview:is-module-window-open", () => {
        return Boolean(modulePreviewWindow && !modulePreviewWindow.isDestroyed());
    });
    ipcMain.handle("preview:update-module-state", (_event, payload) => {
        modulePreviewState =
            payload && typeof payload === "object" && typeof payload.moduleName === "string"
                ? {
                    moduleName: payload.moduleName,
                    entity: payload.entity &&
                        typeof payload.entity === "object" &&
                        !Array.isArray(payload.entity)
                        ? payload.entity
                        : null
                }
                : null;
        if (modulePreviewWindow && !modulePreviewWindow.isDestroyed()) {
            modulePreviewWindow.webContents.send("preview:module-state", modulePreviewState);
        }
        return true;
    });
    ipcMain.handle("preview:get-module-state", () => modulePreviewState);
    ipcMain.handle("preview:set-always-on-top", (_event, flag) => {
        if (modulePreviewWindow && !modulePreviewWindow.isDestroyed()) {
            modulePreviewWindow.setAlwaysOnTop(Boolean(flag), "floating");
            return modulePreviewWindow.isAlwaysOnTop();
        }
        return Boolean(flag);
    });
    ipcMain.handle("preview:get-always-on-top", () => {
        if (modulePreviewWindow && !modulePreviewWindow.isDestroyed()) {
            return modulePreviewWindow.isAlwaysOnTop();
        }
        return true;
    });
    ipcMain.handle("preview:find-entity", (_event, directoryName, entityName) => {
        return findEntityDefinition(directoryName, entityName);
    });
    ipcMain.handle("preview:open-crew-window", () => {
        return createCrewPreviewWindow();
    });
    ipcMain.handle("preview:close-crew-window", () => {
        return closeCrewPreviewWindow();
    });
    ipcMain.handle("preview:is-crew-window-open", () => {
        return Boolean(crewPreviewWindow && !crewPreviewWindow.isDestroyed());
    });
    ipcMain.handle("preview:update-crew-state", (_event, payload) => {
        crewPreviewState =
            payload && typeof payload === "object" && typeof payload.crewName === "string"
                ? {
                    crewName: payload.crewName,
                    entity: payload.entity &&
                        typeof payload.entity === "object" &&
                        !Array.isArray(payload.entity)
                        ? payload.entity
                        : null
                }
                : null;
        if (crewPreviewWindow && !crewPreviewWindow.isDestroyed()) {
            crewPreviewWindow.webContents.send("preview:crew-state", crewPreviewState);
        }
        return true;
    });
    ipcMain.handle("preview:get-crew-state", () => crewPreviewState);
    ipcMain.handle("preview:set-crew-always-on-top", (_event, flag) => {
        if (crewPreviewWindow && !crewPreviewWindow.isDestroyed()) {
            crewPreviewWindow.setAlwaysOnTop(Boolean(flag), "floating");
            return crewPreviewWindow.isAlwaysOnTop();
        }
        return Boolean(flag);
    });
    ipcMain.handle("preview:get-crew-always-on-top", () => {
        if (crewPreviewWindow && !crewPreviewWindow.isDestroyed()) {
            return crewPreviewWindow.isAlwaysOnTop();
        }
        return true;
    });
    ipcMain.handle("fleets:get-catalog", async () => {
        return buildFleetCatalog();
    });
    ipcMain.handle("fleets:save-strategy", async (_event, payload) => {
        if (!currentProjectPath) {
            throw new Error(appText("尚未打开 Mod 工程。"));
        }
        const rawStrategy = payload?.strategy;
        if (!rawStrategy ||
            typeof rawStrategy !== "object" ||
            Array.isArray(rawStrategy)) {
            throw new Error(appText("舰队数据无效。"));
        }
        const strategyName = typeof rawStrategy.name === "string" ? rawStrategy.name.trim() : "";
        if (strategyName === "") {
            throw new Error(appText("舰队 ID 不能为空。"));
        }
        if (/[<>:"/\\|?*\u0000-\u001f]/u.test(strategyName)) {
            throw new Error(appText("舰队 ID 不能包含 <>:\"/\\|?* 等文件名保留字符。"));
        }
        const projectFolder = await readFleetStrategyFolder(currentProjectPath, "ConstructionStrategy");
        const folderName = projectFolder.folderName || "ConstructionStrategy";
        const requestedFilePath = typeof payload.filePath === "string" ? payload.filePath.trim() : "";
        const requestedItemIndex = Number.isInteger(payload.itemIndex)
            ? payload.itemIndex
            : 0;
        let normalizedRelative = requestedFilePath.split("\\").join("/");
        let itemIndex = requestedItemIndex;
        if (normalizedRelative === "") {
            const safeFileName = `${strategyName.replace(/[. ]+$/gu, "")}.json`;
            normalizedRelative = path.posix.join(folderName, safeFileName);
        }
        const absolutePath = path.resolve(currentProjectPath, normalizedRelative);
        assertPathInside(currentProjectPath, absolutePath);
        for (const entry of projectFolder.entries) {
            if (requestedFilePath !== "" &&
                entry.filePath === normalizedRelative &&
                entry.itemIndex === itemIndex) {
                continue;
            }
            if (entry.record.name === strategyName) {
                throw new Error(appText("当前 Mod 中已存在名为 {0} 的舰队 ID。", [strategyName]));
            }
        }
        let previousText = null;
        try {
            previousText = await fsPromises.readFile(absolutePath, "utf8");
        }
        catch (error) {
            if (error.code !== "ENOENT") {
                throw error;
            }
        }
        if (payload.expectedHash &&
            previousText !== null &&
            fileHash(previousText) !== payload.expectedHash) {
            return {
                conflict: true,
                message: appText("策略文件已在编辑器外被修改，请重新载入后再保存。")
            };
        }
        const nextStrategy = { ...rawStrategy, name: strategyName };
        let nextArray;
        if (previousText !== null) {
            const parsed = parseJsonText(previousText);
            if (parsed.error) {
                throw new Error(appText("无法解析 {0}：{1}", [normalizedRelative, parsed.error]));
            }
            nextArray = Array.isArray(parsed.data) ? [...parsed.data] : [parsed.data];
            if (itemIndex >= 0 && itemIndex < nextArray.length) {
                nextArray[itemIndex] = nextStrategy;
            }
            else {
                nextArray.push(nextStrategy);
                itemIndex = nextArray.length - 1;
            }
        }
        else {
            nextArray = [nextStrategy];
            itemIndex = 0;
        }
        const content = `${JSON.stringify(nextArray, null, 2)}\n`;
        const result = await writeBackupAndSave(absolutePath, content);
        activeProject = await scanProject(currentProjectPath);
        replaceWorkspaceProject(activeProject);
        return {
            conflict: false,
            changed: result.changed,
            filePath: normalizedRelative,
            itemIndex,
            hash: fileHash(content),
            project: activeProject
        };
    });
    ipcMain.handle("fleets:delete-strategy", async (_event, payload) => {
        if (!currentProjectPath) {
            throw new Error(appText("尚未打开 Mod 工程。"));
        }
        const normalizedRelative = String(payload?.filePath || "")
            .split("\\")
            .join("/");
        if (normalizedRelative === "") {
            throw new Error(appText("缺少策略文件路径。"));
        }
        const absolutePath = path.resolve(currentProjectPath, normalizedRelative);
        assertPathInside(currentProjectPath, absolutePath);
        const previousText = await fsPromises.readFile(absolutePath, "utf8");
        if (payload.expectedHash &&
            fileHash(previousText) !== payload.expectedHash) {
            return {
                deleted: false,
                message: appText("策略文件已在编辑器外被修改，请重新载入后再删除。")
            };
        }
        const parsed = parseJsonText(previousText);
        if (parsed.error) {
            throw new Error(appText("无法解析 {0}：{1}", [normalizedRelative, parsed.error]));
        }
        const isArray = Array.isArray(parsed.data);
        const records = isArray ? [...parsed.data] : [parsed.data];
        const itemIndex = Number.isInteger(payload?.itemIndex)
            ? payload.itemIndex
            : 0;
        if (itemIndex >= 0 && itemIndex < records.length) {
            records.splice(itemIndex, 1);
        }
        if (records.length === 0) {
            await backupFileBeforeDelete(absolutePath, previousText);
            await fsPromises.unlink(absolutePath);
        }
        else {
            const content = `${JSON.stringify(isArray ? records : records[0], null, 2)}\n`;
            await writeBackupAndSave(absolutePath, content);
        }
        activeProject = await scanProject(currentProjectPath);
        replaceWorkspaceProject(activeProject);
        return { deleted: true, project: activeProject };
    });
    ipcMain.handle("window:control", (event, action) => {
        const targetWindow = BrowserWindow.fromWebContents(event.sender) || mainWindow;
        if (!targetWindow || targetWindow.isDestroyed()) {
            return false;
        }
        if (action === "minimize") {
            targetWindow.minimize();
        }
        else if (action === "maximize") {
            targetWindow.isMaximized()
                ? targetWindow.unmaximize()
                : targetWindow.maximize();
        }
        else if (action === "close") {
            targetWindow.close();
        }
        return targetWindow.isMaximized();
    });
    ipcMain.handle("app:set-language", async (_event, language) => {
        appLanguage = language === "en" ? "en" : "zh";
        const settings = readSettings();
        if (settings.language !== appLanguage) {
            settings.language = appLanguage;
            await writeSettings(settings);
        }
        return appLanguage;
    });
    ipcMain.handle("app:open-external", async (_event, url) => {
        if (typeof url !== "string" || !/^https?:\/\//i.test(url)) {
            return false;
        }
        await shell.openExternal(url);
        return true;
    });
    ipcMain.handle("display:get-scale", () => currentDisplayScale);
    ipcMain.handle("display:set-scale", async (_event, scale) => {
        const numericScale = Number(scale);
        if (!Number.isFinite(numericScale)) {
            throw new Error(appText("显示比例无效。"));
        }
        currentDisplayScale = Math.min(1.5, Math.max(0.75, numericScale));
        if (mainWindow) {
            mainWindow.webContents.setZoomFactor(currentDisplayScale);
        }
        if (modulePreviewWindow && !modulePreviewWindow.isDestroyed()) {
            modulePreviewWindow.webContents.setZoomFactor(currentDisplayScale);
        }
        const settings = readSettings();
        settings.displayScale = currentDisplayScale;
        await writeSettings(settings);
        return currentDisplayScale;
    });
}
app.whenReady().then(async () => {
    protocol.handle("acbric-asset", async (request) => {
        try {
            const requestUrl = new URL(request.url);
            const decodedPath = Buffer.from(requestUrl.pathname.slice(1), "base64url").toString("utf8");
            const allowed = assetRoots.some((rootPath) => isPathInside(rootPath, decodedPath));
            if (!allowed) {
                return new Response("Forbidden", { status: 403 });
            }
            return net.fetch(pathToFileURL(decodedPath).toString());
        }
        catch {
            return new Response("Not found", { status: 404 });
        }
    });
    const settings = readSettings();
    appLanguage = settings.language === "en" ? "en" : "zh";
    setMergeLanguage(appLanguage);
    currentDisplayScale =
        typeof settings.displayScale === "number" &&
            Number.isFinite(settings.displayScale)
            ? Math.min(1.5, Math.max(0.75, settings.displayScale))
            : 1;
    const configuredGameDataPath = resolveGameDataRoot(settings.gameDataPath);
    currentGameDataPath =
        configuredGameDataPath || detectAirshipsGamePath();
    if (currentGameDataPath !== settings.gameDataPath) {
        settings.gameDataPath = currentGameDataPath;
        await writeSettings(settings);
    }
    const initialProjectPath = chooseInitialProjectPath(settings);
    const rememberedWorkspaceRoots = Array.isArray(settings.workspaceRoots)
        ? settings.workspaceRoots.filter((rootPath) => typeof rootPath === "string" && fs.existsSync(rootPath))
        : [];
    initialLoadPromise = (async () => {
        const projectPaths = rememberedWorkspaceRoots.length > 0
            ? rememberedWorkspaceRoots
            : initialProjectPath
                ? [initialProjectPath]
                : [];
        if (projectPaths.length === 0) {
            return null;
        }
        try {
            const results = await Promise.allSettled(projectPaths.map((rootPath) => scanProject(rootPath)));
            const projects = results
                .filter((result) => result.status === "fulfilled")
                .map((result) => result.value);
            if (projects.length === 0) {
                return null;
            }
            return setWorkspaceProjects(projects, settings.lastProjectPath || projects[0]?.rootPath);
        }
        catch (error) {
            console.error("Unable to open initial Mod project:", error);
            return null;
        }
    })();
    registerIpcHandlers();
    await createMainWindow();
    app.on("activate", async () => {
        if (BrowserWindow.getAllWindows().length === 0) {
            await createMainWindow();
        }
    });
});
app.on("window-all-closed", () => {
    if (process.platform !== "darwin") {
        app.quit();
    }
});
