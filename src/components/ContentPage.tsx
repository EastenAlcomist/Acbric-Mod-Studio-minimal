import { useDeferredValue, useEffect, useMemo, useState } from "react";
import { Activity, BookOpen, Braces, ChevronRight, CopyPlus, FileCode2, FileJson2, FolderOpen, Info, ListTree, Monitor, Plus, Save, Search, Trash2, Users } from "lucide-react";
import AnimationPreviewModal from "./AnimationPreviewModal";
import ColumnResizer from "./ColumnResizer";
import CrewPreview from "./CrewPreview";
import ImageSpritePickerModal from "./ImageSpritePickerModal";
import JsonCodeEditor from "./JsonCodeEditor";
import JsonTreeEditor from "./JsonTreeEditor";
import ModulePreview from "./ModulePreview";
import { useResizableColumns } from "../lib/useResizableColumns";
import { useI18n } from "../lib/i18n";
import { hasEntityPropertyDocs } from "../lib/entityPropertyDocs";
import type { ImagePickerRequest } from "../lib/formSchema";
import { fieldLabel, flattenEntityItems, formatBytes, formatCount, itemStatusLabel } from "../lib/format";
import type { EntityItemSummary, JsonDocumentState, JsonFileSummary, ProjectSummary, Selection } from "../types";
interface ContentPageProps {
    project: ProjectSummary;
    selection: Selection | null;
    document: JsonDocumentState | null;
    onOpenDocument: (filePath: string, itemIndex?: number) => Promise<void>;
    onSelectItem: (filePath: string, itemIndex: number) => void;
    onDraftChange: (value: unknown) => void;
    onRawTextChange: (value: string) => void;
    onSave: () => void;
    isSaving: boolean;
    onOpenHelp?: (chapterId?: string, entityType?: string) => void;
}
type EditorMode = "form" | "preview" | "raw";
function entityFromDocument(document: JsonDocumentState | null, itemIndex: number): unknown {
    if (!document) {
        return undefined;
    }
    if (Array.isArray(document.data)) {
        return document.data[itemIndex];
    }
    return document.data;
}
export default function ContentPage({ project, selection, document, onSelectItem, onDraftChange, onRawTextChange, onSave, isSaving, onOpenHelp }: ContentPageProps) {
    const { t } = useI18n();
    const [selectedDirectory, setSelectedDirectory] = useState("all");
    const [searchText, setSearchText] = useState("");
    const deferredSearchText = useDeferredValue(searchText);
    const [visibleEntityCount, setVisibleEntityCount] = useState(180);
    const [editorMode, setEditorMode] = useState<EditorMode>("form");
    const [animationPreviewOpen, setAnimationPreviewOpen] = useState(false);
    const [imagePickerRequest, setImagePickerRequest] = useState<ImagePickerRequest | null>(null);
    const [modulePreviewOpen, setModulePreviewOpen] = useState(false);
    const [crewPreviewOpen, setCrewPreviewOpen] = useState(false);
    const [propertyHintsEnabled, setPropertyHintsEnabled] = useState(() => {
        try {
            return window.localStorage.getItem("acbric-property-hints") !== "off";
        }
        catch {
            return true;
        }
    });
    const contentColumns = useResizableColumns("acbric-layout:content", [218, 326], [170, 240], [420, 600]);
    const currentFile = useMemo(() => project.files.find((file) => file.relativePath === selection?.filePath) ||
        null, [project.files, selection?.filePath]);
    const currentItem = currentFile?.items.find((item) => item.index === selection?.itemIndex);
    function fileStatusLabel(file: JsonFileSummary): string {
        if (file.status === "invalid") {
            return t("解析失败");
        }
        if (file.compatibleSyntax) {
            return t("兼容解析");
        }
        return t("已读取");
    }
    useEffect(() => {
        setEditorMode(currentFile?.isShipFolder ? "raw" : "form");
        setAnimationPreviewOpen(false);
        setImagePickerRequest(null);
    }, [currentFile?.relativePath, selection?.itemIndex]);
    useEffect(() => {
        try {
            window.localStorage.setItem("acbric-property-hints", propertyHintsEnabled ? "on" : "off");
        }
        catch {
        }
    }, [propertyHintsEnabled]);
    const directoryCounts = useMemo(() => {
        const counts = new Map<string, number>();
        for (const file of project.files) {
            counts.set(file.directory, (counts.get(file.directory) || 0) + Math.max(1, file.itemCount));
        }
        return [...counts.entries()]
            .map(([name, itemCount]) => ({ name, itemCount }))
            .sort((left, right) => right.itemCount - left.itemCount);
    }, [project.files]);
    const filteredItems = useMemo(() => {
        const normalizedSearch = deferredSearchText.trim().toLocaleLowerCase("zh-CN");
        return flattenEntityItems(project.files).filter(({ file, item }) => {
            if (selectedDirectory !== "all" && file.directory !== selectedDirectory) {
                return false;
            }
            if (normalizedSearch === "") {
                return true;
            }
            return (item.name.toLocaleLowerCase("zh-CN").includes(normalizedSearch) ||
                file.relativePath.toLocaleLowerCase("zh-CN").includes(normalizedSearch));
        });
    }, [deferredSearchText, project.files, selectedDirectory]);
    useEffect(() => {
        setVisibleEntityCount(180);
    }, [deferredSearchText, selectedDirectory]);
    const visibleItems = filteredItems.slice(0, visibleEntityCount);
    const currentEntity = entityFromDocument(document, selection?.itemIndex || 0);
    const canEditCurrentItem = document &&
        currentFile &&
        selection &&
        selection.filePath === document.relativePath;
    const currentEntityFieldCount = currentEntity &&
        typeof currentEntity === "object" &&
        !Array.isArray(currentEntity)
        ? Object.keys(currentEntity).length
        : 0;
    const currentEntityRecord = currentEntity &&
        typeof currentEntity === "object" &&
        !Array.isArray(currentEntity)
        ? (currentEntity as Record<string, unknown>)
        : null;
    const isModuleEditor = currentFile?.directory.toLowerCase() === "moduletype";
    const isCrewEditor = currentFile?.directory.toLowerCase() === "crewtype";
    const supportsPropertyDocs = hasEntityPropertyDocs(currentFile?.directory);
    const supportsAnimationPreview = Boolean(currentFile &&
        ["animationappearance", "animationbundle"].includes(currentFile.directory.toLowerCase()));
    useEffect(() => {
        let isMounted = true;
        window.acbricStudio
            .isModulePreviewWindowOpen()
            .then((isOpen) => {
            if (isMounted && isOpen) {
                setModulePreviewOpen(true);
            }
        })
            .catch(() => undefined);
        window.acbricStudio.onModulePreviewWindowClosed(() => {
            setModulePreviewOpen(false);
        });
        return () => {
            isMounted = false;
            window.acbricStudio.offModulePreviewWindowClosed();
            void window.acbricStudio.closeModulePreviewWindow();
        };
    }, []);
    useEffect(() => {
        let isMounted = true;
        window.acbricStudio
            .isCrewPreviewWindowOpen()
            .then((isOpen) => {
            if (isMounted && isOpen) {
                setCrewPreviewOpen(true);
            }
        })
            .catch(() => undefined);
        window.acbricStudio.onCrewPreviewWindowClosed(() => {
            setCrewPreviewOpen(false);
        });
        return () => {
            isMounted = false;
            window.acbricStudio.offCrewPreviewWindowClosed();
            void window.acbricStudio.closeCrewPreviewWindow();
        };
    }, []);
    useEffect(() => {
        if (!modulePreviewOpen) {
            return;
        }
        if (!isModuleEditor || !currentItem || !currentEntityRecord) {
            void window.acbricStudio.closeModulePreviewWindow();
            return;
        }
        void window.acbricStudio.updateModulePreviewState({
            moduleName: currentItem.name,
            entity: currentEntityRecord
        });
    }, [
        modulePreviewOpen,
        isModuleEditor,
        currentItem?.name,
        currentEntityRecord
    ]);
    async function toggleModulePreviewWindow() {
        if (modulePreviewOpen) {
            setModulePreviewOpen(false);
            await window.acbricStudio.closeModulePreviewWindow();
            return;
        }
        if (!currentItem || !currentEntityRecord) {
            return;
        }
        await window.acbricStudio.updateModulePreviewState({
            moduleName: currentItem.name,
            entity: currentEntityRecord
        });
        await window.acbricStudio.openModulePreviewWindow();
        setModulePreviewOpen(true);
    }
    useEffect(() => {
        if (!crewPreviewOpen) {
            return;
        }
        if (!isCrewEditor || !currentItem || !currentEntityRecord) {
            void window.acbricStudio.closeCrewPreviewWindow();
            return;
        }
        void window.acbricStudio.updateCrewPreviewState({
            crewName: currentItem.name,
            entity: currentEntityRecord
        });
    }, [
        crewPreviewOpen,
        isCrewEditor,
        currentItem?.name,
        currentEntityRecord
    ]);
    async function toggleCrewPreviewWindow() {
        if (crewPreviewOpen) {
            setCrewPreviewOpen(false);
            await window.acbricStudio.closeCrewPreviewWindow();
            return;
        }
        if (!currentItem || !currentEntityRecord) {
            return;
        }
        await window.acbricStudio.updateCrewPreviewState({
            crewName: currentItem.name,
            entity: currentEntityRecord
        });
        await window.acbricStudio.openCrewPreviewWindow();
        setCrewPreviewOpen(true);
    }
    function updateSelectedEntity(nextEntity: unknown) {
        if (!document || !selection) {
            return;
        }
        if (Array.isArray(document.data)) {
            const nextFileData = structuredClone(document.data);
            nextFileData[selection.itemIndex] = nextEntity;
            onDraftChange(nextFileData);
            return;
        }
        onDraftChange(nextEntity);
    }
    function selectEditorMode(mode: EditorMode) {
        setEditorMode(mode);
    }
    function uniqueEntityName(baseName: string): string {
        if (!document || !Array.isArray(document.data)) {
            return baseName;
        }
        const existingNames = new Set(document.data
            .map((item) => item &&
            typeof item === "object" &&
            !Array.isArray(item) &&
            typeof item.name === "string"
            ? item.name
            : "")
            .filter(Boolean));
        if (!existingNames.has(baseName)) {
            return baseName;
        }
        let suffix = 2;
        while (existingNames.has(`${baseName}_${suffix}`)) {
            suffix += 1;
        }
        return `${baseName}_${suffix}`;
    }
    function addBlankEntity() {
        if (!document || !Array.isArray(document.data) || !currentFile) {
            return;
        }
        const baseName = currentFile.directory.toUpperCase().replace(/[^A-Z0-9_]+/gu, "_");
        const nextEntity = {
            name: uniqueEntityName(`${baseName}_NEW`)
        };
        const nextFileData = [...document.data, nextEntity];
        onDraftChange(nextFileData);
        onSelectItem(currentFile.relativePath, nextFileData.length - 1);
    }
    function duplicateCurrentEntity() {
        if (!document ||
            !Array.isArray(document.data) ||
            !currentFile ||
            !currentEntity ||
            typeof currentEntity !== "object" ||
            Array.isArray(currentEntity)) {
            return;
        }
        const sourceName = typeof (currentEntity as Record<string, unknown>).name === "string"
            ? String((currentEntity as Record<string, unknown>).name)
            : "ENTITY";
        const copiedEntity = structuredClone(currentEntity) as Record<string, unknown>;
        copiedEntity.name = uniqueEntityName(`${sourceName}_COPY`);
        const nextFileData = [...document.data, copiedEntity];
        onDraftChange(nextFileData);
        onSelectItem(currentFile.relativePath, nextFileData.length - 1);
    }
    function deleteCurrentEntity() {
        if (!document ||
            !Array.isArray(document.data) ||
            !currentFile ||
            !selection) {
            return;
        }
        if (!window.confirm(t("删除条目 {name}？保存文件后才会写入磁盘。", {
            name: currentItem?.name || ""
        }))) {
            return;
        }
        const nextFileData = document.data.filter((_item, index) => index !== selection.itemIndex);
        onDraftChange(nextFileData);
        if (nextFileData.length > 0) {
            onSelectItem(currentFile.relativePath, Math.min(selection.itemIndex, nextFileData.length - 1));
        }
    }
    return (<div className="content-page" style={{
            gridTemplateColumns: `${contentColumns.widths[0]}px 6px ${contentColumns.widths[1]}px 6px minmax(360px, 1fr)`,
            columnGap: 0
        }}>
      <aside className="library-panel">
        <div className="panel-topline">
          <span className="eyebrow">CONTENT TYPES</span>
          <span className="count-badge">{directoryCounts.length}</span>
        </div>
        <button className={`directory-row ${selectedDirectory === "all" ? "active" : ""}`} onClick={() => setSelectedDirectory("all")}>
          <span className="directory-icon">
            <ListTree size={16}/>
          </span>
          <span>{t("全部内容")}</span>
          <small>{formatCount(project.counts.entityRecords)}</small>
        </button>
        <div className="directory-scroll">
          {directoryCounts.map((directory) => (<button key={directory.name} className={`directory-row ${selectedDirectory === directory.name ? "active" : ""}`} onClick={() => setSelectedDirectory(directory.name)}>
              <span className="directory-icon folder-letter">
                {t(directory.name).slice(0, 1).toUpperCase()}
              </span>
              <span>{t(directory.name)}</span>
              <small>{formatCount(directory.itemCount)}</small>
            </button>))}
        </div>
      </aside>

      <ColumnResizer label={t("调整内容类型栏宽度")} onResize={(delta) => contentColumns.resizeBy(0, delta)} onReset={contentColumns.resetWidths}/>

      <section className="entity-list-panel">
        <div className="entity-search">
          <Search size={16}/>
          <input value={searchText} placeholder={t("搜索名称、文件或路径")} onChange={(event) => setSearchText(event.target.value)}/>
        </div>
        <div className="entity-list-heading">
          <div>
            <strong>
              {selectedDirectory === "all" ? t("全部条目") : selectedDirectory}
            </strong>
            <span>
              {t("{count} 项", { count: formatCount(filteredItems.length) })}
            </span>
          </div>
          {filteredItems.length > visibleItems.length && (<small>
              {t("显示 {shown} / {total}", {
                shown: visibleItems.length,
                total: filteredItems.length
            })}
            </small>)}
        </div>
        <div className="entity-list">
          {visibleItems.map(({ file, item }) => {
            const isSelected = selection?.filePath === file.relativePath &&
                selection.itemIndex === item.index;
            return (<button key={`${file.relativePath}:${item.index}`} className={`entity-row ${isSelected ? "active" : ""}`} onClick={() => {
                    if (file.status === "invalid") {
                        return;
                    }
                    onSelectItem(file.relativePath, item.index);
                }}>
                <span className="entity-icon">
                  {file.isShipFolder ? (<FileCode2 size={16}/>) : (<FileJson2 size={16}/>)}
                </span>
                <span className="entity-main">
                  <strong>{item.name}</strong>
                  <small>{file.relativePath}</small>
                </span>
                <span className={`entity-kind kind-${itemStatusLabel(item)}`}>
                  {t(itemStatusLabel(item))}
                </span>
                <ChevronRight className="row-chevron" size={15}/>
              </button>);
        })}
          {visibleItems.length === 0 && (<div className="empty-list">{t("没有符合当前筛选条件的条目。")}</div>)}
          {visibleItems.length < filteredItems.length && (<button className="entity-load-more" onClick={() => setVisibleEntityCount((currentCount) => currentCount + 180)}>
              {t("加载更多（剩余 {count} 项）", {
                count: filteredItems.length - visibleItems.length
            })}
            </button>)}
        </div>
      </section>

      <ColumnResizer label={t("调整条目列表宽度")} onResize={(delta) => contentColumns.resizeBy(1, delta)} onReset={contentColumns.resetWidths}/>

      <section className="editor-panel">
        {!canEditCurrentItem || !currentFile || !currentItem || !document ? (<div className="editor-empty">
            <span className="empty-illustration">
              <Braces size={30}/>
            </span>
            <h3>{t("选择一个内容条目")}</h3>
            <p>{t("属性表单与原始 JSON 会在这里显示。")}</p>
          </div>) : (<>
            <div className="editor-header">
              <div className="editor-title">
                <div className="editor-title-row">
                  <span className="type-chip">{t(currentFile.directory)}</span>
                  <span className="file-state">{fileStatusLabel(currentFile)}</span>
                  {document.compatibleSyntax && (<span className="compat-chip">{t("兼容尾随逗号")}</span>)}
                </div>
                <h2>{currentItem.name}</h2>
                <code>{currentFile.relativePath}</code>
              </div>
              <div className="editor-header-actions">
                {currentFile.dataTopLevel === "array" && (<>
                    <button className="button button-compact" title={t("在文件末尾添加一个只含 name 的新条目")} onClick={addBlankEntity}>
                      <Plus size={14}/>
                      {t("新条目")}
                    </button>
                    <button className="button button-compact" title={t("复制当前条目并追加到文件末尾")} onClick={duplicateCurrentEntity}>
                      <CopyPlus size={14}/>
                      {t("复制")}
                    </button>
                    <button className="icon-button" title={t("删除当前条目")} onClick={deleteCurrentEntity}>
                      <Trash2 size={15}/>
                    </button>
                  </>)}
                <button className="icon-button" title={t("在文件管理器中打开")} onClick={() => void window.acbricStudio.openProjectFolder(currentFile.relativePath)}>
                  <FolderOpen size={17}/>
                </button>
                <div className="segmented-control">
                  <button className={editorMode === "form" ? "active" : ""} onClick={() => selectEditorMode("form")}>
                    {t("属性")}
                  </button>
                  <button className={editorMode === "preview" ? "active" : ""} disabled={!isModuleEditor && !isCrewEditor} onClick={() => selectEditorMode("preview")}>
                    {t("预览")}
                  </button>
                  <button className={editorMode === "raw" ? "active" : ""} onClick={() => selectEditorMode("raw")}>
                    JSON
                  </button>
                </div>
                {supportsAnimationPreview && (<button className="button button-compact" onClick={() => setAnimationPreviewOpen(true)}>
                    <Activity size={14}/>
                    {t("动画预览")}
                  </button>)}
                {isModuleEditor && (<button className={`button button-compact ${modulePreviewOpen ? "button-active" : ""}`} title={t("弹出始终显示在编辑器上方的模块预览小窗，修改外观参数时实时刷新")} onClick={() => void toggleModulePreviewWindow()}>
                    <Monitor size={14}/>
                    {modulePreviewOpen ? t("关闭模块预览") : t("显示模块预览")}
                  </button>)}
                {isCrewEditor && (<button className={`button button-compact ${crewPreviewOpen ? "button-active" : ""}`} title={t("弹出始终显示在编辑器上方的船员动画预览小窗，修改动画外观引用时实时刷新")} onClick={() => void toggleCrewPreviewWindow()}>
                    <Users size={14}/>
                    {crewPreviewOpen ? t("关闭船员预览") : t("显示船员预览")}
                  </button>)}
                {supportsPropertyDocs && editorMode === "form" && (<>
                    <button className={`button button-compact ${propertyHintsEnabled ? "button-active" : ""}`} title={t("显示或隐藏当前实体的属性提示")} aria-pressed={propertyHintsEnabled} onClick={() => setPropertyHintsEnabled((enabled) => !enabled)}>
                      <Info size={14}/>
                      {t("属性提示")}
                    </button>
                    {onOpenHelp && (<button className="button button-compact" title={t("打开当前实体类型的属性帮助文档")} onClick={() => onOpenHelp("entity-properties", currentFile?.directory)}>
                        <BookOpen size={14}/>
                        {t("属性说明")}
                      </button>)}
                  </>)}
                <button className="button button-primary" disabled={!document.dirty || Boolean(document.rawError) || isSaving} onClick={onSave}>
                  <Save size={15}/>
                  {isSaving ? t("保存中…") : t("保存文件")}
                </button>
              </div>
            </div>

            <div className="editor-meta-strip">
              <span>{formatBytes(currentFile.byteSize)}</span>
              <span>{t("{count} 个条目", { count: currentFile.itemCount })}</span>
              <span>
                {t("{count} 个顶层字段", { count: currentEntityFieldCount })}
              </span>
              {document.dirty && <strong>{t("有未保存修改")}</strong>}
            </div>

            <div className="editor-body">
              {editorMode === "form" ? (<JsonTreeEditor value={currentEntity} onChange={updateSelectedEntity} showPropertyHints={propertyHintsEnabled} entityDirectory={currentFile.directory} onPickImage={setImagePickerRequest}/>) : editorMode === "preview" && currentEntityRecord && isModuleEditor ? (<ModulePreview moduleName={currentItem?.name || ""} liveEntity={currentEntityRecord}/>) : editorMode === "preview" && currentEntityRecord && isCrewEditor ? (<CrewPreview crewName={currentItem?.name || ""} liveEntity={currentEntityRecord}/>) : (<div className="raw-editor-space">
                  <div className="raw-editor-note">
                    <Braces size={15}/>
                    <span>
                      {t("当前显示整个文件。修改会保留对象顺序和未在表单中展示的字段。")}
                    </span>
                    <code>{t(fieldLabel(currentFile.directory))}</code>
                  </div>
                  <JsonCodeEditor value={document.rawText} onChange={onRawTextChange} error={document.rawError}/>
                </div>)}
            </div>
          </>)}
      </section>
      {animationPreviewOpen &&
            supportsAnimationPreview &&
            currentEntityRecord && (<AnimationPreviewModal project={project} entityType={currentFile?.directory || ""} entityData={currentEntityRecord} onClose={() => setAnimationPreviewOpen(false)}/>)}
      {imagePickerRequest && (<ImageSpritePickerModal request={imagePickerRequest} onClose={() => setImagePickerRequest(null)}/>)}
    </div>);
}
