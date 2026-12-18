import { useEffect, useMemo, useState } from "react";
import { BadgeInfo, Crosshair, Database, Eye, FileJson2, Grid3X3, Layers3, LoaderCircle, Maximize2, Minus, Plus, Search, Users } from "lucide-react";
import ShipCanvas from "./ShipCanvas";
import ColumnResizer from "./ColumnResizer";
import { formatCount } from "../lib/format";
import { useResizableColumns } from "../lib/useResizableColumns";
import { useI18n } from "../lib/i18n";
import type { JsonFileSummary, ModulePreviewDefinition, PreviewResources, ProjectSummary } from "../types";
interface ShipStudioPageProps {
    project: ProjectSummary;
    onEditDocument: (filePath: string, itemIndex: number) => void;
}
interface SerializedShip {
    name?: string;
    type?: string;
    w?: number;
    h?: number;
    modules?: Array<{
        type?: string;
        x?: number;
        y?: number;
        hp?: number;
    }>;
    tiles?: unknown[];
    crew?: unknown[];
    [key: string]: unknown;
}
type ShipViewMode = "appearance" | "structure";
const SHIP_CATEGORY_LABELS: Record<string, string> = {
    all: "全部",
    ships: "飞艇",
    landships: "陆舰",
    monsters: "怪物",
    buildings: "建筑",
    bonusconstructions: "奖励建筑"
};
export default function ShipStudioPage({ project, onEditDocument }: ShipStudioPageProps) {
    const { language, t } = useI18n();
    const shipFiles = useMemo(() => project.files.filter((file) => file.isShipFolder && file.status === "ok"), [project.files]);
    const [category, setCategory] = useState("all");
    const [searchText, setSearchText] = useState("");
    const [selectedFilePath, setSelectedFilePath] = useState("");
    const [ship, setShip] = useState<SerializedShip | null>(null);
    const [isLoading, setIsLoading] = useState(false);
    const [loadError, setLoadError] = useState("");
    const [previewResources, setPreviewResources] = useState<PreviewResources | null>(null);
    const [zoom, setZoom] = useState(1);
    const [showArmor, setShowArmor] = useState(true);
    const [viewMode, setViewMode] = useState<ShipViewMode>("appearance");
    const studioColumns = useResizableColumns("acbric-layout:ships", [292, 315], [220, 260], [460, 520]);
    useEffect(() => {
        void window.acbricStudio
            .getPreviewResources()
            .then(setPreviewResources)
            .catch((error: Error) => setLoadError(error.message));
    }, [project.rootPath, project.gameDataPath]);
    const filteredShips = useMemo(() => {
        const normalizedSearch = searchText.trim().toLocaleLowerCase("zh-CN");
        return shipFiles.filter((file) => {
            if (category !== "all" &&
                file.directory.toLowerCase() !== category.toLowerCase()) {
                return false;
            }
            if (normalizedSearch === "") {
                return true;
            }
            const itemName = file.items[0]?.name || file.fileName;
            return (itemName.toLocaleLowerCase("zh-CN").includes(normalizedSearch) ||
                file.relativePath.toLocaleLowerCase("zh-CN").includes(normalizedSearch));
        });
    }, [category, searchText, shipFiles]);
    useEffect(() => {
        if (selectedFilePath !== "" &&
            filteredShips.some((file) => file.relativePath === selectedFilePath)) {
            return;
        }
        setSelectedFilePath(filteredShips[0]?.relativePath || "");
    }, [filteredShips, selectedFilePath]);
    useEffect(() => {
        if (selectedFilePath === "") {
            setShip(null);
            return;
        }
        let isCancelled = false;
        setIsLoading(true);
        setLoadError("");
        window.acbricStudio
            .loadJsonFile(selectedFilePath)
            .then((loadedFile) => {
            if (!isCancelled) {
                setShip(loadedFile.data as SerializedShip);
            }
        })
            .catch((error: Error) => {
            if (!isCancelled) {
                setLoadError(error.message);
                setShip(null);
            }
        })
            .finally(() => {
            if (!isCancelled) {
                setIsLoading(false);
            }
        });
        return () => {
            isCancelled = true;
        };
    }, [selectedFilePath]);
    const selectedFile = shipFiles.find((file) => file.relativePath === selectedFilePath) || null;
    const modules = previewResources?.modules || {};
    const decals = previewResources?.decals || {};
    const shipModules = Array.isArray(ship?.modules) ? ship.modules : [];
    const unresolvedModules = shipModules.filter((module) => !modules[String(module.type)]).length;
    const currentHp = shipModules.reduce((total, module) => total + Number(module.hp || 0), 0);
    const moduleGroups = useMemo(() => {
        const counts = new Map<string, number>();
        for (const module of shipModules) {
            const typeName = String(module.type || t("未知模块"));
            counts.set(typeName, (counts.get(typeName) || 0) + 1);
        }
        return [...counts.entries()]
            .map(([name, count]) => ({ name, count, definition: modules[name] }))
            .sort((left, right) => right.count - left.count);
    }, [modules, shipModules]);
    useEffect(() => {
        setZoom(1);
    }, [selectedFilePath]);
    function categoryCount(categoryName: string): number {
        if (categoryName === "all") {
            return shipFiles.length;
        }
        return shipFiles.filter((file) => file.directory.toLowerCase() === categoryName.toLowerCase()).length;
    }
    return (<div className="ship-studio-page" style={{
            gridTemplateColumns: `${studioColumns.widths[0]}px 6px minmax(400px, 1fr) 6px ${studioColumns.widths[1]}px`,
            columnGap: 0
        }}>
      <aside className="ship-list-panel">
        <div className="entity-search">
          <Search size={16}/>
          <input value={searchText} placeholder={t("搜索舰船设计")} onChange={(event) => setSearchText(event.target.value)}/>
        </div>
        <div className="ship-category-tabs">
          {["all", "ships", "landships", "monsters", "buildings"].map((categoryName) => (<button key={categoryName} className={category === categoryName ? "active" : ""} onClick={() => setCategory(categoryName)}>
                {t(SHIP_CATEGORY_LABELS[categoryName])}
                <span>{categoryCount(categoryName)}</span>
              </button>))}
        </div>
        <div className="ship-list">
          {filteredShips.slice(0, 600).map((file) => (<button key={file.relativePath} className={`ship-list-row ${selectedFilePath === file.relativePath ? "active" : ""}`} onClick={() => setSelectedFilePath(file.relativePath)}>
              <span className="ship-list-icon">
                <FileJson2 size={16}/>
              </span>
              <span>
                <strong>{file.items[0]?.name || file.fileName}</strong>
                <small>
                  {t(file.directory)} · {(file.byteSize / 1024).toFixed(0)} KB
                </small>
              </span>
            </button>))}
          {filteredShips.length === 0 && (<div className="empty-list">{t("没有符合条件的舰船设计。")}</div>)}
        </div>
      </aside>

      <ColumnResizer label={t("调整舰船列表宽度")} onResize={(delta) => studioColumns.resizeBy(0, delta)} onReset={studioColumns.resetWidths}/>

      <section className="ship-workspace">
        {isLoading ? (<div className="center-state">
            <LoaderCircle className="spin" size={28}/>
            <p>{t("正在载入舰船设计…")}</p>
          </div>) : loadError ? (<div className="empty-editor-state">{loadError}</div>) : ship ? (<>
            <div className="ship-view-heading">
              <div>
                <div className="editor-title-row">
                  <span className="type-chip">
                    {selectedFile ? t(selectedFile.directory) : ""}
                  </span>
                  <span className="file-state">
                    {String(ship.type || "AIRSHIP")}
                  </span>
                </div>
                <h2>
                  {String(ship.name || selectedFile?.items[0]?.name || t("未命名设计"))}
                </h2>
                <code>{selectedFilePath}</code>
              </div>
              <div className="ship-view-actions">
                <div className="segmented-control ship-view-mode-control">
                  <button className={viewMode === "appearance" ? "active" : ""} onClick={() => setViewMode("appearance")}>
                    <Eye size={13}/>
                    {t("外观")}
                  </button>
                  <button className={viewMode === "structure" ? "active" : ""} onClick={() => setViewMode("structure")}>
                    <Grid3X3 size={13}/>
                    {t("结构")}
                  </button>
                </div>
                {viewMode === "structure" && (<button className={`button button-compact ${showArmor ? "button-active" : ""}`} onClick={() => setShowArmor((currentValue) => !currentValue)}>
                    <Layers3 size={15}/>
                    {t("装甲层")}
                  </button>)}
                <div className="zoom-control">
                  <button className="icon-button" title={t("缩小")} onClick={() => setZoom((currentZoom) => Math.max(0.5, currentZoom - 0.1))}>
                    <Minus size={15}/>
                  </button>
                  <button className="zoom-value" title={t("恢复适配")} onClick={() => setZoom(1)}>
                    {Math.round(zoom * 100)}%
                  </button>
                  <button className="icon-button" title={t("放大")} onClick={() => setZoom((currentZoom) => Math.min(3, currentZoom + 0.1))}>
                    <Plus size={15}/>
                  </button>
                  <button className="icon-button" title={t("适配窗口")} onClick={() => setZoom(1)}>
                    <Maximize2 size={14}/>
                  </button>
                </div>
              </div>
            </div>

            <div className={`preview-note ${project.gameDataPath ? "is-ready" : ""}`} title={project.gameDataPath || undefined}>
              <Database size={15}/>
              <span>
                {project.gameDataPath
                ? t("游戏数据已只读载入，原版模块与贴图可直接用于预览。")
                : t("尚未找到游戏数据。本 Mod 内的模块会正常绘制，原版模块会显示为占位块。")}
              </span>
            </div>

            <div className={`ship-canvas-card ${viewMode === "appearance" ? "appearance-mode" : ""}`}>
              <ShipCanvas ship={ship} modules={modules} decals={decals} zoom={zoom} showArmor={showArmor && viewMode === "structure"} viewMode={viewMode}/>
              {viewMode === "appearance" ? (<div className="canvas-legend">
                  <span>
                    <Eye size={13}/> {t("外观渲染")}
                  </span>
                  <span>
                    <i className="legend-swatch module"/> {t("模块与炮管")}
                  </span>
                  <span>{t("贴花、装饰与中性背景")}</span>
                </div>) : (<div className="canvas-legend">
                  <span>
                    <i className="legend-swatch module"/> {t("模块")}
                  </span>
                  <span>
                    <i className="legend-swatch armor"/> {t("装甲格")}
                  </span>
                  <span>
                    <Grid3X3 size={13}/> {t("每格 16 px")}
                  </span>
                </div>)}
            </div>
          </>) : (<div className="editor-empty">
            <Crosshair size={34}/>
            <h3>{t("选择一艘舰船")}</h3>
            <p>{t("画布会按模块坐标和游戏图集绘制设计。")}</p>
          </div>)}
      </section>

      <ColumnResizer label={t("调整设计摘要栏宽度")} onResize={(delta) => studioColumns.resizeBy(1, -delta)} onReset={studioColumns.resetWidths}/>

      <aside className="ship-inspector">
        {ship ? (<>
            <div className="inspector-section">
              <span className="eyebrow">DESIGN SUMMARY</span>
              <h3>{t("设计摘要")}</h3>
              <div className="inspector-metrics">
                <div>
                  <strong>{ship.w || 0} × {ship.h || 0}</strong>
                  <small>{t("尺寸 / 格")}</small>
                </div>
                <div>
                  <strong>{formatCount(shipModules.length)}</strong>
                  <small>{t("模块")}</small>
                </div>
                <div>
                  <strong>{formatCount(Number(ship.crew?.length || 0))}</strong>
                  <small>{t("船员记录")}</small>
                </div>
                <div>
                  <strong>{formatCount(currentHp)}</strong>
                  <small>{t("当前模块 HP")}</small>
                </div>
              </div>
            </div>

            {unresolvedModules > 0 && (<div className="inspector-warning">
                <BadgeInfo size={16}/>
                <span>
                  {t("{count} 个模块需要关联游戏目录才能显示原版外观。", {
                    count: unresolvedModules
                })}
                </span>
              </div>)}

            <div className="inspector-section module-breakdown">
              <div className="section-heading compact">
                <div>
                  <span className="eyebrow">MODULE MIX</span>
                  <h3>{t("模块构成")}</h3>
                </div>
                <span className="count-badge">{moduleGroups.length}</span>
              </div>
              <div className="module-group-list">
                {moduleGroups.slice(0, 16).map((moduleGroup) => (<div className="module-group-row" key={moduleGroup.name}>
                    <span className="module-color-block"/>
                    <span>
                      <strong>{moduleGroup.name}</strong>
                      <small>
                        {moduleGroup.definition
                    ? `${moduleGroup.definition.width}×${moduleGroup.definition.height}`
                    : t("原版模块 / 未载入")}
                      </small>
                    </span>
                    <em>×{moduleGroup.count}</em>
                  </div>))}
              </div>
            </div>

            <div className="inspector-footer">
              <button className="button button-primary button-full" onClick={() => selectedFile &&
                onEditDocument(selectedFile.relativePath, 0)}>
                <FileJson2 size={15}/>
                {t("编辑此设计的 JSON")}
              </button>
              <p>
                {t("预览是编辑器级视觉检查，战斗物理与完整损毁表现仍以游戏加载结果为准。")}
              </p>
            </div>
          </>) : (<div className="inspector-empty">
            <Users size={24}/>
            <p>{t("选择设计后显示统计与模块构成。")}</p>
          </div>)}
      </aside>
    </div>);
}
