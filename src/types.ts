export type AppPage = "overview" | "content" | "modules" | "ships" | "tech" | "bonuses" | "fleets" | "assets" | "texts" | "validation" | "merge";
export type IssueLevel = "error" | "warning";
export interface ValidationIssue {
    id: string;
    level: IssueLevel;
    code: string;
    message: string;
    filePath: string;
    itemName: string;
}
export interface EntityItemSummary {
    index: number;
    name: string;
    flags: {
        remove: boolean;
        patch: boolean;
        deriveFrom: string;
        flippedFrom: string;
    };
}
export interface JsonFileSummary {
    relativePath: string;
    fileName: string;
    directory: string;
    byteSize: number;
    modifiedAt: string;
    status: "ok" | "invalid";
    dataTopLevel: "array" | "object" | "unknown";
    isEntityFolder: boolean;
    isShipFolder: boolean;
    compatibleSyntax: boolean;
    itemCount: number;
    items: EntityItemSummary[];
    error: string;
}
export interface ImageSummary {
    relativePath: string;
    fileName: string;
    stem: string;
    directory: string;
    byteSize: number;
    modifiedAt: string;
    url: string;
}
export interface ImageLibraryItem {
    id: string;
    name: string;
    fileName: string;
    relativePath: string;
    directory: string;
    url: string;
    source: "mod" | "game";
}
export interface TextFileSummary {
    relativePath: string;
    fileName: string;
    directory: string;
    byteSize: number;
    modifiedAt: string;
    lineCount: number;
    entryCount: number;
    uniqueKeyCount: number;
    duplicateKeys: string[];
}
export interface FolderSummary {
    name: string;
    fileCount: number;
}
export interface ProjectSummary {
    rootPath: string;
    modId: string;
    displayName: string;
    localizedNames: Record<string, string>;
    localizedDescriptions: Record<string, string>;
    logoUrl: string;
    gameDataPath: string;
    files: JsonFileSummary[];
    textFiles: TextFileSummary[];
    images: ImageSummary[];
    folders: FolderSummary[];
    issues: ValidationIssue[];
    counts: {
        jsonFiles: number;
        entityRecords: number;
        imageFiles: number;
        textFiles: number;
        compatibleFiles: number;
        errors: number;
        warnings: number;
    };
    scannedAt: string;
}
export interface WorkspaceState {
    projects: ProjectSummary[];
    activeProjectPath: string;
}
export interface LoadedJsonFile {
    data: unknown;
    rawText: string;
    originalText: string;
    hash: string;
    modifiedAt: string;
    compatibleSyntax: boolean;
}
export interface LoadedTextFile {
    text: string;
    hash: string;
    modifiedAt: string;
}
export interface GameLanguageFile {
    language: string;
    fileName: string;
    text: string;
}
export interface ModulePreviewDefinition {
    name: string;
    width: number;
    height: number;
    appearance: {
        src?: string;
        x?: number;
        y?: number;
        w?: number;
        h?: number;
        interval?: number;
        flipped?: boolean;
        frames?: Array<{
            x?: number;
            y?: number;
            w?: number;
            h?: number;
            flipped?: boolean;
        }>;
    } | null;
    spriteUrl: string;
    bumpUrl?: string;
    assetUrls?: Record<string, string>;
    bumpUrls?: Record<string, string>;
    animationFrameCount?: number;
    weaponFrameCount?: number;
    hasBarrel?: boolean;
    hasBump?: boolean;
    flipped?: boolean;
    isWeapon: boolean;
    weaponAppearance: {
        barrel?: SpriteRect;
        barrelAnimation?: {
            interval?: number;
            frames?: SpriteRect[];
            flipped?: boolean;
        };
        shot?: SpriteRect;
        back?: SpriteRect;
        barrelX?: number;
        barrelY?: number;
        recoil?: number;
        flipped?: boolean;
        [key: string]: unknown;
    } | null;
}
export interface SpriteRect {
    src?: string;
    x?: number;
    y?: number;
    w?: number;
    h?: number;
    flipped?: boolean;
}
export interface ModuleCatalogEntry extends ModulePreviewDefinition {
    isGun: boolean;
    isCannon: boolean;
    source: "mod" | "game";
    filePath: string;
    fileName: string;
    itemIndex: number;
    sort: number;
    categories: string[];
    variants: string[];
    flippedFrom: string;
    verticallyFlippedVersion: string;
    flipped: boolean;
    animationFrameCount: number;
    weaponFrameCount: number;
    hasBarrel: boolean;
    hasBump: boolean;
    isGameModule: boolean;
}
export interface ModuleCatalog {
    modules: ModuleCatalogEntry[];
    categories: Array<{
        name: string;
        sort: number;
    }>;
    imageCount: number;
    gameDataPath: string;
}
export interface DecalPreviewAppearance {
    appearance?: SpriteRect | null;
    x?: number;
    y?: number;
    tint?: string | null;
}
export interface DecalPreviewDefinition {
    name: string;
    width: number;
    height: number;
    flipWithShip: boolean;
    appearances: DecalPreviewAppearance[];
    assetUrls: Record<string, string>;
}
export interface ModuleOrganizationResult {
    outputPath: string;
    fileCount: number;
    moduleCount: number;
    files: Array<{
        fileName: string;
        rootName: string;
        moduleNames: string[];
    }>;
}
export interface CopiedModuleDefinition {
    name: string;
    definition: Record<string, unknown>;
}
export interface ModulePasteResult {
    moduleName: string;
    filePath: string;
    project: ProjectSummary;
}
export type BonusReferenceKind = "tech-bonus" | "tech-choice" | "property" | "array" | "map-key" | "path";
export interface BonusReference {
    recordName: string;
    kind: BonusReferenceKind;
    choiceName: string;
    propertyPath: string;
    source: "game" | "mod";
    projectRoot: string;
    projectId: string;
    projectName: string;
    filePath: string;
    itemIndex: number;
}
export interface TechBonusDefinition {
    source: "game" | "mod";
    projectRoot: string;
    projectId: string;
    projectName: string;
    filePath: string;
    itemIndex: number;
    kind: "definition" | "patch" | "derive" | "flip";
}
export interface TechBonusEntry {
    name: string;
    source: "game" | "mod";
    definitions: TechBonusDefinition[];
    usedBy: BonusReference[];
}
export interface TechBonusCatalog {
    bonuses: TechBonusEntry[];
    scannedProjects: Array<{
        rootPath: string;
        modId: string;
        displayName: string;
    }>;
}
export interface PreviewResources {
    modules: Record<string, ModulePreviewDefinition>;
    decals: Record<string, DecalPreviewDefinition>;
    imageCount: number;
    gameDataPath: string;
}
export interface SaveResult {
    conflict: boolean;
    message?: string;
    changed?: boolean;
    backupPath?: string;
    project?: ProjectSummary;
}
export interface TextSaveResult extends SaveResult {
    project?: ProjectSummary;
}
export type MergeConflictKind = "entity" | "asset" | "text" | "file";
export interface MergeConflictOption {
    id: string;
    label: string;
    description: string;
}
export interface MergeConflict {
    id: string;
    kind: MergeConflictKind;
    title: string;
    target: string;
    sourceRoots: string[];
    details: string[];
    options: MergeConflictOption[];
    defaultDecision: string;
}
export interface MergePlan {
    id: string;
    sources: Array<{
        rootPath: string;
        modId: string;
        displayName: string;
        order: number;
    }>;
    conflicts: MergeConflict[];
    counts: {
        jsonFiles: number;
        entityGroups: number;
        assets: number;
        textFiles: number;
        conflicts: number;
        automaticFileRenames: number;
    };
    warnings: string[];
}
export interface MergeExportOptions {
    outputParent: string;
    modId: string;
    name: Record<string, string>;
    description: Record<string, string>;
    decisions: Record<string, string>;
}
export interface MergeExportResult {
    outputPath: string;
    writtenFiles: number;
    copiedAssets: number;
    warnings: string[];
}
export interface Selection {
    filePath: string;
    itemIndex: number;
}
export interface JsonDocumentState {
    relativePath: string;
    itemIndex: number;
    data: unknown;
    rawText: string;
    rawError: string;
    hash: string;
    compatibleSyntax: boolean;
    dirty: boolean;
}
export interface ModulePreviewWindowState {
    moduleName: string;
    entity: Record<string, unknown> | null;
}
export interface CrewPreviewWindowState {
    crewName: string;
    entity: Record<string, unknown> | null;
}
export interface FleetStrategy {
    name: string;
    displayName?: string;
    enabled?: boolean;
    minDifficultyLevel?: string;
    maxDifficultyLevel?: string;
    requiredCharge?: string;
    charges?: string[];
    shipTiers?: string[][];
    shipUpgradeSequences?: string[][];
    landshipTiers?: string[][];
    landshipUpgradeSequences?: string[][];
    buildingTiers?: string[][];
    buildingUpgradeSequences?: string[][];
    techs?: string[];
    desiredSpecials?: string[];
    [key: string]: unknown;
}
export interface FleetStrategySummary {
    id: string;
    source: "mod" | "game";
    filePath: string;
    itemIndex: number;
    fileHash?: string;
    strategy: FleetStrategy;
    enabled: boolean;
    displayName: string;
    shipCount: number;
    landshipCount: number;
    buildingCount: number;
}
export interface FleetDesignOption {
    name: string;
    title: string;
    source: "mod" | "game";
    w?: number;
    h?: number;
}
export interface FleetDifficultyOption {
    name: string;
    sort: number;
}
export interface FleetCatalog {
    strategies: FleetStrategySummary[];
    designs: {
        ships: FleetDesignOption[];
        landships: FleetDesignOption[];
        buildings: FleetDesignOption[];
    };
    techNames: string[];
    charges: string[];
    difficulties: FleetDifficultyOption[];
    gameDataPath: string;
    strategyFolderName: string;
}
export interface FleetSavePayload {
    filePath?: string;
    itemIndex?: number;
    expectedHash?: string;
    strategy: FleetStrategy;
}
export interface FleetSaveResult {
    conflict: boolean;
    message?: string;
    filePath?: string;
    itemIndex?: number;
    hash?: string;
    project?: ProjectSummary;
}
export interface FleetDeletePayload {
    filePath: string;
    itemIndex: number;
    expectedHash?: string;
}
export interface FleetDeleteResult {
    deleted: boolean;
    message?: string;
    project?: ProjectSummary;
}
