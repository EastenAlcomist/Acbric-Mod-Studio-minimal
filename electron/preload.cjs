const { contextBridge, ipcRenderer } = require("electron");
contextBridge.exposeInMainWorld("acbricStudio", {
    getInitialProject: () => ipcRenderer.invoke("project:get-initial"),
    getWorkspace: () => ipcRenderer.invoke("project:get-workspace"),
    openProject: () => ipcRenderer.invoke("project:open"),
    openWorkspace: () => ipcRenderer.invoke("workspace:open"),
    addWorkspaceProject: () => ipcRenderer.invoke("workspace:add"),
    activateWorkspaceProject: (rootPath) => ipcRenderer.invoke("workspace:activate", rootPath),
    removeWorkspaceProject: (rootPath) => ipcRenderer.invoke("workspace:remove", rootPath),
    rescanProject: () => ipcRenderer.invoke("project:rescan"),
    rescanWorkspace: () => ipcRenderer.invoke("workspace:rescan-all"),
    chooseGameData: () => ipcRenderer.invoke("project:choose-game-data"),
    loadJsonFile: (relativePath) => ipcRenderer.invoke("file:load-json", relativePath),
    saveJsonFile: (payload) => ipcRenderer.invoke("file:save-json", payload),
    loadTextFile: (relativePath) => ipcRenderer.invoke("file:load-text", relativePath),
    saveTextFile: (payload) => ipcRenderer.invoke("file:save-text", payload),
    getPreviewResources: () => ipcRenderer.invoke("preview:get-resources"),
    getModuleRawDefinition: (moduleName) => ipcRenderer.invoke("modules:get-raw-definition", moduleName),
    getBonusNames: () => ipcRenderer.invoke("preview:get-bonus-names"),
    getLanguageLabels: (languages) => ipcRenderer.invoke("localization:get-language-labels", languages),
    getModuleCatalog: () => ipcRenderer.invoke("modules:get-catalog"),
    copyModuleDefinition: (moduleName) => ipcRenderer.invoke("modules:copy-definition", moduleName),
    pasteModuleDefinition: (payload) => ipcRenderer.invoke("modules:paste-definition", payload),
    organizeModules: () => ipcRenderer.invoke("modules:organize"),
    getTechBonusCatalog: () => ipcRenderer.invoke("tech:get-bonus-catalog"),
    loadGameLanguageFiles: () => ipcRenderer.invoke("localization:load-game-language-files"),
    resolveAsset: (assetName) => ipcRenderer.invoke("asset:resolve", assetName),
    getImageLibrary: () => ipcRenderer.invoke("assets:list-images"),
    analyzeMerge: () => ipcRenderer.invoke("workspace:analyze-merge"),
    chooseMergeOutput: () => ipcRenderer.invoke("workspace:choose-output"),
    exportMerge: (options) => ipcRenderer.invoke("workspace:export-merge", options),
    getDisplayScale: () => ipcRenderer.invoke("display:get-scale"),
    setDisplayScale: (scale) => ipcRenderer.invoke("display:set-scale", scale),
    openProjectFolder: (relativePath = "") => ipcRenderer.invoke("shell:open-project-folder", relativePath),
    revealReferenceFile: (payload) => ipcRenderer.invoke("shell:reveal-reference-file", payload),
    controlWindow: (action) => ipcRenderer.invoke("window:control", action),
    openModulePreviewWindow: () => ipcRenderer.invoke("preview:open-module-window"),
    closeModulePreviewWindow: () => ipcRenderer.invoke("preview:close-module-window"),
    isModulePreviewWindowOpen: () => ipcRenderer.invoke("preview:is-module-window-open"),
    updateModulePreviewState: (payload) => ipcRenderer.invoke("preview:update-module-state", payload),
    getModulePreviewState: () => ipcRenderer.invoke("preview:get-module-state"),
    setModulePreviewAlwaysOnTop: (flag) => ipcRenderer.invoke("preview:set-always-on-top", flag),
    getModulePreviewAlwaysOnTop: () => ipcRenderer.invoke("preview:get-always-on-top"),
    onModulePreviewState: (callback) => {
        ipcRenderer.on("preview:module-state", (_event, payload) => callback(payload));
    },
    offModulePreviewState: () => {
        ipcRenderer.removeAllListeners("preview:module-state");
    },
    onModulePreviewWindowClosed: (callback) => {
        ipcRenderer.on("preview:module-window-closed", () => callback());
    },
    offModulePreviewWindowClosed: () => {
        ipcRenderer.removeAllListeners("preview:module-window-closed");
    },
    findEntity: (directoryName, entityName) => ipcRenderer.invoke("preview:find-entity", directoryName, entityName),
    openCrewPreviewWindow: () => ipcRenderer.invoke("preview:open-crew-window"),
    closeCrewPreviewWindow: () => ipcRenderer.invoke("preview:close-crew-window"),
    isCrewPreviewWindowOpen: () => ipcRenderer.invoke("preview:is-crew-window-open"),
    updateCrewPreviewState: (payload) => ipcRenderer.invoke("preview:update-crew-state", payload),
    getCrewPreviewState: () => ipcRenderer.invoke("preview:get-crew-state"),
    setCrewPreviewAlwaysOnTop: (flag) => ipcRenderer.invoke("preview:set-crew-always-on-top", flag),
    getCrewPreviewAlwaysOnTop: () => ipcRenderer.invoke("preview:get-crew-always-on-top"),
    onCrewPreviewState: (callback) => {
        ipcRenderer.on("preview:crew-state", (_event, payload) => callback(payload));
    },
    offCrewPreviewState: () => {
        ipcRenderer.removeAllListeners("preview:crew-state");
    },
    onCrewPreviewWindowClosed: (callback) => {
        ipcRenderer.on("preview:crew-window-closed", () => callback());
    },
    offCrewPreviewWindowClosed: () => {
        ipcRenderer.removeAllListeners("preview:crew-window-closed");
    },
    getFleetCatalog: () => ipcRenderer.invoke("fleets:get-catalog"), saveFleetStrategy: (payload) => ipcRenderer.invoke("fleets:save-strategy", payload),
    deleteFleetStrategy: (payload) => ipcRenderer.invoke("fleets:delete-strategy", payload),
    openExternal: (url) => ipcRenderer.invoke("app:open-external", url),
    setAppLanguage: (language) => ipcRenderer.invoke("app:set-language", language)
});
