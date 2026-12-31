import type { FleetCatalog, FleetDeletePayload, FleetDeleteResult, FleetSavePayload, FleetSaveResult, LoadedJsonFile, LoadedTextFile, GameLanguageFile, CopiedModuleDefinition, ImageLibraryItem, CrewPreviewWindowState, MergeExportOptions, MergeExportResult, MergePlan, ModuleCatalog, ModulePasteResult, ModuleOrganizationResult, ModulePreviewWindowState, PreviewResources, ProjectSummary, SaveResult, TechBonusCatalog, TextSaveResult, WorkspaceState } from "./types";
declare global {
    interface Window {
        acbricStudio: {
            getInitialProject(): Promise<ProjectSummary | null>;
            getWorkspace(): Promise<WorkspaceState>;
            openProject(): Promise<ProjectSummary | null>;
            openWorkspace(): Promise<WorkspaceState | null>;
            addWorkspaceProject(): Promise<WorkspaceState | null>;
            activateWorkspaceProject(rootPath: string): Promise<ProjectSummary | null>;
            removeWorkspaceProject(rootPath: string): Promise<WorkspaceState>;
            rescanProject(): Promise<ProjectSummary | null>;
            rescanWorkspace(): Promise<WorkspaceState>;
            chooseGameData(): Promise<ProjectSummary | null>;
            loadJsonFile(relativePath: string): Promise<LoadedJsonFile>;
            saveJsonFile(payload: {
                relativePath: string;
                data: unknown;
                expectedHash: string;
            }): Promise<SaveResult>;
            loadTextFile(relativePath: string): Promise<LoadedTextFile>;
            saveTextFile(payload: {
                relativePath: string;
                text: string;
                expectedHash: string;
            }): Promise<TextSaveResult>;
            getPreviewResources(): Promise<PreviewResources>;
            getModuleRawDefinition(moduleName: string): Promise<Record<string, unknown> | null>;
            getBonusNames(): Promise<string[]>;
            getLanguageLabels(languages: string[]): Promise<Record<string, Record<string, string>>>;
            getModuleCatalog(): Promise<ModuleCatalog>;
            copyModuleDefinition(moduleName: string): Promise<CopiedModuleDefinition>;
            pasteModuleDefinition(payload: {
                definition: Record<string, unknown>;
            }): Promise<ModulePasteResult>;
            organizeModules(): Promise<ModuleOrganizationResult>;
            getTechBonusCatalog(): Promise<TechBonusCatalog>;
            loadGameLanguageFiles(): Promise<GameLanguageFile[]>;
            resolveAsset(assetName: string): Promise<string>;
            getImageLibrary(): Promise<ImageLibraryItem[]>;
            analyzeMerge(): Promise<MergePlan>;
            chooseMergeOutput(): Promise<string | null>;
            exportMerge(options: MergeExportOptions): Promise<MergeExportResult>;
            getDisplayScale(): Promise<number>;
            setDisplayScale(scale: number): Promise<number>;
            openProjectFolder(relativePath?: string): Promise<void>;
            revealReferenceFile(payload: {
                source: "game" | "mod";
                projectRoot: string;
                relativePath: string;
            }): Promise<string>;
            controlWindow(action: "minimize" | "maximize" | "close"): Promise<boolean>;
            openModulePreviewWindow(): Promise<boolean>;
            closeModulePreviewWindow(): Promise<boolean>;
            isModulePreviewWindowOpen(): Promise<boolean>;
            updateModulePreviewState(payload: ModulePreviewWindowState | null): Promise<boolean>;
            getModulePreviewState(): Promise<ModulePreviewWindowState | null>;
            setModulePreviewAlwaysOnTop(flag: boolean): Promise<boolean>;
            getModulePreviewAlwaysOnTop(): Promise<boolean>;
            onModulePreviewState(callback: (state: ModulePreviewWindowState | null) => void): void;
            offModulePreviewState(): void;
            onModulePreviewWindowClosed(callback: () => void): void;
            offModulePreviewWindowClosed(): void;
            findEntity(directoryName: string, entityName: string): Promise<Record<string, unknown> | null>;
            openCrewPreviewWindow(): Promise<boolean>;
            closeCrewPreviewWindow(): Promise<boolean>;
            isCrewPreviewWindowOpen(): Promise<boolean>;
            updateCrewPreviewState(payload: CrewPreviewWindowState | null): Promise<boolean>;
            getCrewPreviewState(): Promise<CrewPreviewWindowState | null>;
            setCrewPreviewAlwaysOnTop(flag: boolean): Promise<boolean>;
            getCrewPreviewAlwaysOnTop(): Promise<boolean>;
            onCrewPreviewState(callback: (state: CrewPreviewWindowState | null) => void): void;
            offCrewPreviewState(): void;
            onCrewPreviewWindowClosed(callback: () => void): void;
            offCrewPreviewWindowClosed(): void;
            getFleetCatalog(): Promise<FleetCatalog>;
            saveFleetStrategy(payload: FleetSavePayload): Promise<FleetSaveResult>;
            deleteFleetStrategy(payload: FleetDeletePayload): Promise<FleetDeleteResult>;
            setAppLanguage(language: "zh" | "en"): Promise<string>;
            openExternal(url: string): Promise<boolean>;
        };
    }
}
export {};
