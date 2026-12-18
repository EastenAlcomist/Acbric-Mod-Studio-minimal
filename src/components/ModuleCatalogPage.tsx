import { useDeferredValue, useEffect, useMemo, useState } from "react";
import { Archive, Boxes, ChevronDown, ChevronRight, ClipboardPaste, Copy, ExternalLink, FileJson2, FolderOpen, LayoutGrid, Languages, List, LoaderCircle, Search } from "lucide-react";
import ModuleArtwork from "./ModuleArtwork";
import ModulePreview from "./ModulePreview";
import ColumnResizer from "./ColumnResizer";
import { useResizableColumns } from "../lib/useResizableColumns";
import { useI18n } from "../lib/i18n";
import { loadMergedLanguageLabels, moduleDisplayName } from "../lib/localization";
import type { CopiedModuleDefinition, ModuleCatalog, ModuleCatalogEntry, ModuleOrganizationResult, ProjectSummary } from "../types";
interface ModuleCatalogPageProps {
    project: ProjectSummary;
    onEditDocument: (filePath: string, itemIndex: number) => void;
    onProjectUpdated: (project: ProjectSummary) => void;
    onNotify: (toast: {
        message: string;
        tone: "success" | "error" | "info";
    }) => void;
}
type DisplayMode = "id" | "chinese";
type ModuleViewMode = "catalog" | "editor";
const MODULES_PER_PAGE = 40;
function categoryLabel(category: string): string {
    const labels: Record<string, string> = {
        WEAPONS: "武器",
        STRUCTURE: "结构",
        PROPULSION: "推进",
        CREW: "船员",
        CARGO: "货舱",
        RESOURCES: "资源",
        BASIC: "基础"
    };
    return labels[category] || category;
}
function ModuleCard({ module, displayName, selected, onSelect }: {
    module: ModuleCatalogEntry;
    displayName: string;
    selected: boolean;
    onSelect: () => void;
}) {
    const { t } = useI18n();
    return (<button className={`module-catalog-card ${selected ? "selected" : ""}`} onClick={onSelect}>
      <div className="module-catalog-artwork">
        <ModuleArtwork definition={module} animationTime={0} renderMode="sprite" compact showGrid={false}/>
        <div className="module-card-badges">
          {module.flipped && <span>{t("翻转")}</span>}
          {(module.animationFrameCount > 1 ||
            module.weaponFrameCount > 1) && <span>{t("动画")}</span>}
          {module.hasBarrel && <span>{t("炮管")}</span>}
          {module.hasBump && <span>Bump</span>}
        </div>
      </div>
      <div className="module-card-copy">
        <strong>{displayName}</strong>
        <small>
          {displayName === module.name
            ? `${module.width} × ${module.height}`
            : module.name}
          {" · "}
          {t(module.isGameModule ? "原版" : "Mod")}
        </small>
      </div>
    </button>);
}
function EditorModuleRow({ module, displayName, selected, onSelect }: {
    module: ModuleCatalogEntry;
    displayName: string;
    selected: boolean;
    onSelect: () => void;
}) {
    const { t } = useI18n();
    const rowHeight = Math.max(78, Math.min(108, module.height * 18 + 38));
    const artworkWidth = Math.max(54, Math.min(98, module.width * 18 + 30));
    return (<button className={`editor-palette-module-row ${selected ? "selected" : ""}`} style={{ minHeight: rowHeight }} onClick={onSelect}>
      <span className="editor-palette-module-art" style={{ width: artworkWidth }}>
        <ModuleArtwork definition={module} animationTime={0} renderMode="sprite" compact showGrid={false}/>
      </span>
      <span className="editor-palette-module-copy">
        <strong>{displayName}</strong>
        <small>
          {module.name} · {module.width}×{module.height}
        </small>
        <span className="editor-palette-module-tags">
          <em>{t(module.isGameModule ? "原版" : "Mod")}</em>
          {module.flipped && <em>{t("翻转")}</em>}
          {module.hasBarrel && <em>{t("炮管")}</em>}
          {module.hasBump && <em>Bump</em>}
        </span>
      </span>
      <span className="editor-palette-select-mark">
        {selected ? t("已选") : ""}
      </span>
    </button>);
}
export default function ModuleCatalogPage({ project, onEditDocument, onProjectUpdated, onNotify }: ModuleCatalogPageProps) {
    const [catalog, setCatalog] = useState<ModuleCatalog | null>(null);
    const [loading, setLoading] = useState(true);
    const [loadError, setLoadError] = useState("");
    const [searchText, setSearchText] = useState("");
    const deferredSearchText = useDeferredValue(searchText);
    const [showGameModules, setShowGameModules] = useState(false);
    const [categoryFilter, setCategoryFilter] = useState("all");
    const [displayMode, setDisplayMode] = useState<DisplayMode>("id");
    const [viewMode, setViewMode] = useState<ModuleViewMode>("catalog");
    const [openEditorCategories, setOpenEditorCategories] = useState(new Set<string>(["BASIC"]));
    const [chineseLabels, setChineseLabels] = useState<Map<string, string>>(new Map());
    const [selectedName, setSelectedName] = useState("");
    const [currentPage, setCurrentPage] = useState(1);
    const [organizing, setOrganizing] = useState(false);
    const [organizationResult, setOrganizationResult] = useState<ModuleOrganizationResult | null>(null);
    const [copiedModule, setCopiedModule] = useState<CopiedModuleDefinition | null>(null);
    const { language, t } = useI18n();
    const [copyingModule, setCopyingModule] = useState(false);
    const [pastingModule, setPastingModule] = useState(false);
    const inspectorColumns = useResizableColumns("acbric-layout:modules-inspector", [430], [320], [640]);
    const paletteColumns = useResizableColumns("acbric-layout:modules-palette", [340], [240], [560]);
    function localizedCategoryLabel(category: string): string {
        return (chineseLabels.get(`modulecategory_${category}`) ||
            chineseLabels.get(category) ||
            t(categoryLabel(category)));
    }
    useEffect(() => {
        let isCancelled = false;
        setLoading(true);
        setLoadError("");
        window.acbricStudio
            .getModuleCatalog()
            .then((nextCatalog) => {
            if (!isCancelled) {
                setCatalog(nextCatalog);
                setSelectedName((currentName) => nextCatalog.modules.some((module) => module.name === currentName)
                    ? currentName
                    : nextCatalog.modules[0]?.name || "");
            }
        })
            .catch((error: Error) => {
            if (!isCancelled) {
                setLoadError(error.message);
            }
        })
            .finally(() => {
            if (!isCancelled) {
                setLoading(false);
            }
        });
        return () => {
            isCancelled = true;
        };
    }, [project.gameDataPath, project.rootPath]);
    useEffect(() => {
        let isCancelled = false;
        loadMergedLanguageLabels(project.textFiles)
            .then((languageLabels) => {
            if (!isCancelled) {
                setChineseLabels((language === "en"
                    ? languageLabels.en ||
                        languageLabels.eng ||
                        languageLabels.chi ||
                        languageLabels.zho
                    : languageLabels.chi ||
                        languageLabels.zho ||
                        languageLabels.en) || new Map<string, string>());
            }
        })
            .catch(() => {
            if (!isCancelled) {
                setChineseLabels(new Map<string, string>());
            }
        });
        return () => {
            isCancelled = true;
        };
    }, [language, project.textFiles]);
    const categories = useMemo(() => {
        const categorySet = new Set<string>();
        for (const module of catalog?.modules || []) {
            for (const category of module.categories) {
                categorySet.add(category);
            }
        }
        const categoryOrder = new Map((catalog?.categories || []).map((category, index) => [
            category.name,
            index
        ]));
        return [...categorySet].sort((left, right) => {
            const leftIndex = categoryOrder.get(left);
            const rightIndex = categoryOrder.get(right);
            if (leftIndex !== undefined || rightIndex !== undefined) {
                return ((leftIndex ?? Number.MAX_SAFE_INTEGER) -
                    (rightIndex ?? Number.MAX_SAFE_INTEGER));
            }
            return localizedCategoryLabel(left).localeCompare(localizedCategoryLabel(right), "zh-CN");
        });
    }, [catalog?.categories, catalog?.modules, chineseLabels]);
    const filteredModules = useMemo(() => {
        const normalizedSearch = deferredSearchText
            .trim()
            .toLocaleLowerCase("zh-CN");
        return (catalog?.modules || []).filter((module) => {
            if (!showGameModules && module.source === "game") {
                return false;
            }
            if (categoryFilter !== "all" &&
                !module.categories.includes(categoryFilter)) {
                return false;
            }
            if (normalizedSearch === "") {
                return true;
            }
            return (module.name
                .toLocaleLowerCase("zh-CN")
                .includes(normalizedSearch) ||
                moduleDisplayName(module.name, chineseLabels)
                    .toLocaleLowerCase("zh-CN")
                    .includes(normalizedSearch) ||
                module.categories.some((category) => [
                    category,
                    localizedCategoryLabel(category)
                ].some((label) => label
                    .toLocaleLowerCase("zh-CN")
                    .includes(normalizedSearch))) ||
                module.fileName
                    .toLocaleLowerCase("zh-CN")
                    .includes(normalizedSearch));
        });
    }, [
        catalog?.modules,
        categoryFilter,
        chineseLabels,
        deferredSearchText,
        showGameModules
    ]);
    const variantMemberNames = useMemo(() => {
        const names = new Set<string>();
        for (const module of catalog?.modules || []) {
            for (const variantName of module.variants) {
                names.add(variantName);
            }
        }
        return names;
    }, [catalog?.modules]);
    const editorModules = useMemo(() => filteredModules.filter((module) => module.categories.length > 0 &&
        module.flippedFrom === "" &&
        !variantMemberNames.has(module.name)), [filteredModules, variantMemberNames]);
    const editorCategoryGroups = useMemo(() => {
        const groupedModules = new Map<string, ModuleCatalogEntry[]>();
        for (const module of editorModules) {
            for (const category of new Set(module.categories)) {
                const modules = groupedModules.get(category) || [];
                modules.push(module);
                groupedModules.set(category, modules);
            }
        }
        const categoryOrder = new Map((catalog?.categories || []).map((category, index) => [
            category.name,
            index
        ]));
        return [...groupedModules.entries()]
            .map(([category, modules]) => ({
            category,
            modules
        }))
            .sort((left, right) => {
            const leftIndex = categoryOrder.get(left.category);
            const rightIndex = categoryOrder.get(right.category);
            if (leftIndex !== undefined || rightIndex !== undefined) {
                return ((leftIndex ?? Number.MAX_SAFE_INTEGER) -
                    (rightIndex ?? Number.MAX_SAFE_INTEGER));
            }
            return localizedCategoryLabel(left.category).localeCompare(localizedCategoryLabel(right.category), "zh-CN");
        });
    }, [catalog?.categories, chineseLabels, editorModules]);
    useEffect(() => {
        if (viewMode === "editor" &&
            editorModules.length > 0 &&
            !editorModules.some((module) => module.name === selectedName)) {
            setSelectedName(editorModules[0].name);
        }
    }, [editorModules, selectedName, viewMode]);
    useEffect(() => {
        setCurrentPage(1);
    }, [categoryFilter, deferredSearchText, showGameModules]);
    const totalPages = Math.max(1, Math.ceil(filteredModules.length / MODULES_PER_PAGE));
    const activePage = Math.min(currentPage, totalPages);
    const pageStart = (activePage - 1) * MODULES_PER_PAGE;
    const pageModules = filteredModules.slice(pageStart, pageStart + MODULES_PER_PAGE);
    const selectedModule = catalog?.modules.find((module) => module.name === selectedName) ||
        null;
    const modModules = catalog?.modules.filter((module) => module.source === "mod");
    const selectedDisplayName = selectedModule
        ? moduleDisplayName(selectedModule.name, chineseLabels)
        : "";
    function pageNumbers(): number[] {
        const firstPage = Math.max(1, activePage - 2);
        const lastPage = Math.min(totalPages, firstPage + 4);
        return Array.from({ length: Math.max(0, lastPage - firstPage + 1) }, (_value, index) => firstPage + index);
    }
    function toggleEditorCategory(category: string) {
        setOpenEditorCategories((currentCategories) => {
            const nextCategories = new Set(currentCategories);
            if (nextCategories.has(category)) {
                nextCategories.delete(category);
            }
            else {
                nextCategories.add(category);
            }
            return nextCategories;
        });
    }
    function setAllEditorCategories(open: boolean) {
        setOpenEditorCategories(open
            ? new Set(editorCategoryGroups.map((group) => group.category))
            : new Set());
    }
    async function organizeModules() {
        if (organizing) {
            return;
        }
        setOrganizing(true);
        try {
            const result = await window.acbricStudio.organizeModules();
            setOrganizationResult(result);
            onNotify({
                message: t("已整理 {modules} 个模块到 {files} 个 JSON 文件。", {
                    modules: result.moduleCount,
                    files: result.fileCount
                }),
                tone: "success"
            });
        }
        catch (error) {
            onNotify({
                message: (error as Error).message,
                tone: "error"
            });
        }
        finally {
            setOrganizing(false);
        }
    }
    async function copySelectedModule() {
        if (!selectedModule || copyingModule) {
            return;
        }
        setCopyingModule(true);
        try {
            const copied = await window.acbricStudio.copyModuleDefinition(selectedModule.name);
            setCopiedModule(copied);
            onNotify({
                message: t("已复制模块定义：{name}", { name: copied.name }),
                tone: "success"
            });
        }
        catch (error) {
            onNotify({
                message: (error as Error).message,
                tone: "error"
            });
        }
        finally {
            setCopyingModule(false);
        }
    }
    async function pasteModuleAsNew() {
        if (!copiedModule || pastingModule) {
            return;
        }
        setPastingModule(true);
        try {
            const result = await window.acbricStudio.pasteModuleDefinition({
                definition: copiedModule.definition
            });
            const nextCatalog = await window.acbricStudio.getModuleCatalog();
            setCatalog(nextCatalog);
            setSelectedName(result.moduleName);
            onProjectUpdated(result.project);
            onNotify({
                message: t("已创建模块 {name}：{path}", {
                    name: result.moduleName,
                    path: result.filePath
                }),
                tone: "success"
            });
        }
        catch (error) {
            onNotify({
                message: (error as Error).message,
                tone: "error"
            });
        }
        finally {
            setPastingModule(false);
        }
    }
    return (<div className={`module-catalog-page ${viewMode === "editor" ? "editor-view-active" : ""}`} style={viewMode === "editor"
            ? undefined
            : {
                gridTemplateColumns: `minmax(0, 1fr) 6px ${inspectorColumns.widths[0]}px`,
                columnGap: 0
            }}>
      <section className="module-catalog-main">
        <div className="module-catalog-heading">
          <div>
            <span className="eyebrow">MODULE LIBRARY</span>
            <h2>{t("模块视图")}</h2>
            <p>
              {viewMode === "editor"
            ? t("按游戏编辑器分类折叠浏览，并隐藏翻转和变种副本。")
            : t("按模块而不是文件浏览；同一 JSON 中的全部模块都会单独列出。")}
            </p>
          </div>
          <div className="module-catalog-heading-actions">
            <div className="segmented-control module-view-mode">
              <button className={viewMode === "catalog" ? "active" : ""} onClick={() => setViewMode("catalog")}>
                <LayoutGrid size={13}/>
                {t("图库")}
              </button>
              <button className={viewMode === "editor" ? "active" : ""} onClick={() => setViewMode("editor")}>
                <List size={13}/>
                {t("原版编辑器")}
              </button>
            </div>
            <button className="button button-primary" disabled={organizing || !modModules?.length} onClick={() => void organizeModules()}>
              {organizing ? (<LoaderCircle className="spin" size={15}/>) : (<Archive size={15}/>)}
              {t("整理模块 JSON")}
            </button>
          </div>
        </div>

        <div className="module-catalog-toolbar">
          <div className="entity-search wide">
            <Search size={16}/>
            <input value={searchText} placeholder={t("搜索模块 ID、分类或来源文件")} onChange={(event) => setSearchText(event.target.value)}/>
          </div>
          <button className={`module-game-toggle ${showGameModules ? "active" : ""}`} aria-pressed={showGameModules} title={t("选择是否在模块列表中显示游戏原版模块")} onClick={() => setShowGameModules((current) => !current)}>
            <Boxes size={14}/>
            <span>{t("显示原版模块")}</span>
            <strong>{showGameModules ? t("开") : t("关")}</strong>
          </button>
          <label className="module-filter">
            <span>{t("分类")}</span>
            <select value={categoryFilter} onChange={(event) => setCategoryFilter(event.target.value)}>
              <option value="all">{t("全部")}</option>
              {categories.map((category) => (<option value={category} key={category}>
                  {localizedCategoryLabel(category)}
                </option>))}
            </select>
          </label>
          <div className="segmented-control module-name-mode">
            <button className={displayMode === "id" ? "active" : ""} onClick={() => setDisplayMode("id")}>
              {t("模块 ID")}
            </button>
            <button className={displayMode === "chinese" ? "active" : ""} disabled={chineseLabels.size === 0} onClick={() => setDisplayMode("chinese")}>
              <Languages size={12}/>
              {t("中文名")}
            </button>
          </div>
          <span className="module-count">
            {viewMode === "editor"
            ? editorModules.length
            : filteredModules.length}{" "}
            / {catalog?.modules.length || 0}
          </span>
        </div>

        {loading ? (<div className="center-state panel">
            <LoaderCircle className="spin" size={28}/>
            <p>{t("正在汇总全部模块…")}</p>
          </div>) : loadError ? (<div className="empty-editor-state">{loadError}</div>) : viewMode === "editor" ? (<div className="editor-module-layout" style={{
                gridTemplateColumns: `${paletteColumns.widths[0]}px 6px minmax(0, 1fr)`,
                columnGap: 0
            }}>
            <div className="editor-module-palette">
            <div className="editor-module-palette-heading">
              <div>
                <span className="eyebrow">SHIP EDITOR PALETTE</span>
                <strong>{t("原版编辑器模块栏")}</strong>
                <small>
                  {t("{count} 个可见模块", { count: editorModules.length })}
                </small>
              </div>
              <div className="editor-module-palette-actions">
                <button className="button button-compact" onClick={() => setAllEditorCategories(true)}>
                  {t("展开全部")}
                </button>
                <button className="button button-compact" onClick={() => setAllEditorCategories(false)}>
                  {t("折叠全部")}
                </button>
              </div>
            </div>

            <div className="editor-module-palette-scroll">
              {deferredSearchText.trim() !== "" ? (<section className="editor-palette-category">
                  <header className="editor-palette-category-heading">
                    <span>
                      <Search size={14}/>
                      {t("搜索结果")}
                    </span>
                    <small>{editorModules.length}</small>
                  </header>
                  <div className="editor-palette-module-list">
                    {editorModules.map((module) => (<EditorModuleRow key={module.name} module={module} displayName={displayMode === "chinese"
                        ? moduleDisplayName(module.name, chineseLabels)
                        : module.name} selected={module.name === selectedName} onSelect={() => setSelectedName(module.name)}/>))}
                  </div>
                </section>) : (editorCategoryGroups.map((group) => {
                const isOpen = openEditorCategories.has(group.category);
                return (<section className="editor-palette-category" key={group.category}>
                      <button className="editor-palette-category-heading" onClick={() => toggleEditorCategory(group.category)}>
                        <span>
                          {isOpen ? (<ChevronDown size={15}/>) : (<ChevronRight size={15}/>)}
                          {localizedCategoryLabel(group.category)}
                        </span>
                        <small>{group.modules.length}</small>
                      </button>
                      {isOpen && (<div className="editor-palette-module-list">
                          {group.modules.map((module) => (<EditorModuleRow key={module.name} module={module} displayName={displayMode === "chinese"
                                ? moduleDisplayName(module.name, chineseLabels)
                                : module.name} selected={module.name === selectedName} onSelect={() => setSelectedName(module.name)}/>))}
                        </div>)}
                    </section>);
            }))}
              {editorModules.length === 0 && (<div className="empty-editor-state">
                  <Boxes size={28}/>
                  <p>{t("没有可供原版编辑器视图显示的模块。")}</p>
                </div>)}
            </div>
            </div>

            <ColumnResizer label={t("调整原版编辑器模块栏宽度")} onResize={(delta) => paletteColumns.resizeBy(0, delta)} onReset={paletteColumns.resetWidths}/>

            <section className="editor-module-stage">
              {selectedModule ? (<>
                  <div className="editor-module-stage-heading">
                    <div>
                      <span className="eyebrow">SELECTED MODULE</span>
                      <h3>
                        {displayMode === "chinese"
                    ? selectedDisplayName
                    : selectedModule.name}
                      </h3>
                      <p>
                        {selectedModule.categories
                    .map((category) => localizedCategoryLabel(category))
                    .join(" / ") || t("未分类")}
                        {" · "}
                        {selectedModule.width}×{selectedModule.height}
                      </p>
                    </div>
                    {!selectedModule.isGameModule && (<button className="button button-compact" onClick={() => onEditDocument(selectedModule.filePath, selectedModule.itemIndex)}>
                        <FileJson2 size={14}/>
                        {t("编辑 JSON")}
                      </button>)}
                  </div>
                  <ModulePreview moduleName={selectedModule.name} catalogEntry={selectedModule}/>
                </>) : (<div className="editor-empty">
                  <Boxes size={32}/>
                  <h3>{t("选择一个模块")}</h3>
                  <p>{t("使用左侧原版分类栏选择模块。")}</p>
                </div>)}
            </section>
          </div>) : (<>
            <div className="module-catalog-grid">
              {pageModules.map((module) => (<ModuleCard module={module} displayName={displayMode === "chinese"
                    ? moduleDisplayName(module.name, chineseLabels)
                    : module.name} selected={module.name === selectedName} onSelect={() => setSelectedName(module.name)} key={module.name}/>))}
            </div>
            {pageModules.length === 0 && (<div className="empty-editor-state">
                <Boxes size={28}/>
                <p>{t("没有符合筛选条件的模块。")}</p>
              </div>)}
            <nav className="module-pagination" aria-label={t("模块分页")}>
              <button className="button button-compact" disabled={activePage <= 1} onClick={() => setCurrentPage((page) => Math.max(1, page - 1))}>
                {t("上一页")}
              </button>
              <div className="module-page-numbers">
                {pageNumbers().map((page) => (<button className={page === activePage ? "active" : ""} key={page} onClick={() => setCurrentPage(page)}>
                    {page}
                  </button>))}
              </div>
              <span>
                {t("第 {page} / {total} 页 · {count} 个模块", {
                page: activePage,
                total: totalPages,
                count: filteredModules.length
            })}
              </span>
              <button className="button button-compact" disabled={activePage >= totalPages} onClick={() => setCurrentPage((page) => Math.min(totalPages, page + 1))}>
                {t("下一页")}
              </button>
            </nav>
          </>)}
      </section>

      {viewMode !== "editor" && (<ColumnResizer label={t("调整模块检查器宽度")} onResize={(delta) => inspectorColumns.resizeBy(0, -delta)} onReset={inspectorColumns.resetWidths}/>)}

      <aside className="module-catalog-inspector">
        {selectedModule ? (<>
            <div className="module-inspector-heading">
              <div>
                <span className="eyebrow">
                  {selectedModule.isGameModule
                ? "BASE GAME MODULE"
                : "MOD MODULE"}
                </span>
                <h3>
                  {displayMode === "chinese"
                ? selectedDisplayName
                : selectedModule.name}
                </h3>
                {displayMode === "chinese" &&
                selectedDisplayName !== selectedModule.name && (<code>{selectedModule.name}</code>)}
                <p>
                  {selectedModule.isGameModule
                ? t("原版模块 · 只读")
                : selectedModule.filePath}
                </p>
              </div>
              {!selectedModule.isGameModule && (<button className="icon-button" title={t("打开原始 JSON")} onClick={() => onEditDocument(selectedModule.filePath, selectedModule.itemIndex)}>
                  <FileJson2 size={16}/>
                </button>)}
            </div>

            <ModulePreview moduleName={selectedModule.name} catalogEntry={selectedModule}/>

            <div className="module-inspector-facts">
              <span>
                <small>{t("尺寸")}</small>
                <strong>
                  {selectedModule.width} × {selectedModule.height}
                </strong>
              </span>
              <span>
                <small>{t("分类")}</small>
                <strong>
                  {selectedModule.categories
                .slice(0, 2)
                .map((category) => localizedCategoryLabel(category))
                .join(" / ") || t("未分类")}
                </strong>
              </span>
              <span>
                <small>{t("变种")}</small>
                <strong>{selectedModule.variants.length}</strong>
              </span>
              <span>
                <small>{t("翻转来源")}</small>
                <strong>
                  {selectedModule.flippedFrom || t("无")}
                </strong>
              </span>
            </div>

            <div className="module-copy-actions">
              <button className="button" disabled={copyingModule} onClick={() => void copySelectedModule()}>
                {copyingModule ? (<LoaderCircle className="spin" size={15}/>) : (<Copy size={15}/>)}
                {t("复制模块")}
              </button>
              <button className="button button-primary" disabled={!copiedModule || pastingModule} title={copiedModule
                ? t("将 {name} 粘贴为新的模块", { name: copiedModule.name })
                : t("请先复制一个模块")} onClick={() => void pasteModuleAsNew()}>
                {pastingModule ? (<LoaderCircle className="spin" size={15}/>) : (<ClipboardPaste size={15}/>)}
                {t("粘贴为新模块")}
              </button>
            </div>

            {organizationResult && (<div className="module-organization-result">
                <Archive size={16}/>
                <div>
                  <strong>{t("整理结果")}</strong>
                  <span>
                    {t("{files} 个文件，{modules} 个模块", {
                    files: organizationResult.fileCount,
                    modules: organizationResult.moduleCount
                })}
                  </span>
                  <code>{organizationResult.outputPath}</code>
                </div>
                <button className="icon-button" title={t("打开整理目录")} onClick={() => void window.acbricStudio.openProjectFolder(organizationResult.outputPath)}>
                  <FolderOpen size={15}/>
                </button>
              </div>)}

            {!selectedModule.isGameModule && (<button className="button module-file-button" onClick={() => onEditDocument(selectedModule.filePath, selectedModule.itemIndex)}>
                <ExternalLink size={15}/>
                {t("打开所在文件并编辑")}
              </button>)}
          </>) : (<div className="editor-empty">
            <Boxes size={32}/>
            <h3>{t("选择一个模块")}</h3>
            <p>{t("预览、来源与整理信息会显示在这里。")}</p>
          </div>)}
      </aside>
    </div>);
}
