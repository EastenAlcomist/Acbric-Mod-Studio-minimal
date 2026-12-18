import { useEffect, useMemo, useState } from "react";
import { AlertTriangle, FileText, Languages, LoaderCircle, Save, Search } from "lucide-react";
import PlainCodeEditor from "./PlainCodeEditor";
import ColumnResizer from "./ColumnResizer";
import { formatBytes, formatDate } from "../lib/format";
import { useResizableColumns } from "../lib/useResizableColumns";
import { useI18n } from "../lib/i18n";
import type { ProjectSummary, TextFileSummary } from "../types";
interface TextsPageProps {
    project: ProjectSummary;
    onProjectUpdated: (project: ProjectSummary) => void;
    onNotify: (toast: {
        message: string;
        tone: "success" | "error" | "info";
    }) => void;
}
export default function TextsPage({ project, onProjectUpdated, onNotify }: TextsPageProps) {
    const { t } = useI18n();
    const [searchText, setSearchText] = useState("");
    const [selectedPath, setSelectedPath] = useState("");
    const [text, setText] = useState("");
    const [originalHash, setOriginalHash] = useState("");
    const [dirty, setDirty] = useState(false);
    const [loading, setLoading] = useState(false);
    const [saving, setSaving] = useState(false);
    const [loadError, setLoadError] = useState("");
    const textColumns = useResizableColumns("acbric-layout:texts", [292], [220], [480]);
    const filteredFiles = useMemo(() => {
        const normalizedSearch = searchText.trim().toLocaleLowerCase("zh-CN");
        return project.textFiles.filter((file) => normalizedSearch === "" ||
            file.relativePath.toLocaleLowerCase("zh-CN").includes(normalizedSearch));
    }, [project.textFiles, searchText]);
    const selectedFile = project.textFiles.find((file) => file.relativePath === selectedPath) || null;
    useEffect(() => {
        if (selectedPath !== "" &&
            project.textFiles.some((file) => file.relativePath === selectedPath)) {
            return;
        }
        const preferredFile = project.textFiles.find((file) => file.relativePath === "strings/en.properties") ||
            project.textFiles[0];
        setSelectedPath(preferredFile?.relativePath || "");
    }, [project.textFiles, selectedPath]);
    useEffect(() => {
        if (!selectedFile) {
            setText("");
            return;
        }
        let isCancelled = false;
        setLoading(true);
        setLoadError("");
        window.acbricStudio
            .loadTextFile(selectedFile.relativePath)
            .then((loadedFile) => {
            if (!isCancelled) {
                setText(loadedFile.text);
                setOriginalHash(loadedFile.hash);
                setDirty(false);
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
    }, [selectedFile?.relativePath]);
    function selectFile(file: TextFileSummary) {
        if (dirty &&
            selectedPath !== file.relativePath &&
            !window.confirm(t("当前文本尚未保存。仍要打开另一个文件吗？"))) {
            return;
        }
        setSelectedPath(file.relativePath);
    }
    async function saveText() {
        if (!selectedFile || !dirty || saving) {
            return;
        }
        setSaving(true);
        try {
            const result = await window.acbricStudio.saveTextFile({
                relativePath: selectedFile.relativePath,
                text,
                expectedHash: originalHash
            });
            if (result.conflict) {
                onNotify({
                    message: result.message || t("文件发生外部修改，未保存。"),
                    tone: "error"
                });
                return;
            }
            if (result.project) {
                onProjectUpdated(result.project);
            }
            const reloaded = await window.acbricStudio.loadTextFile(selectedFile.relativePath);
            setText(reloaded.text);
            setOriginalHash(reloaded.hash);
            setDirty(false);
            onNotify({
                message: result.backupPath
                    ? t("文本已保存，备份位于 {path}。", { path: result.backupPath })
                    : t("文本已保存。"),
                tone: "success"
            });
        }
        catch (error) {
            onNotify({ message: (error as Error).message, tone: "error" });
        }
        finally {
            setSaving(false);
        }
    }
    return (<div className="texts-page" style={{
            gridTemplateColumns: `${textColumns.widths[0]}px 6px minmax(0, 1fr)`,
            columnGap: 0
        }}>
      <aside className="text-list-panel">
        <div className="entity-search">
          <Search size={16}/>
          <input value={searchText} placeholder={t("搜索文本文件")} onChange={(event) => setSearchText(event.target.value)}/>
        </div>
        <div className="panel-topline text-panel-topline">
          <span className="eyebrow">TEXT RESOURCES</span>
          <span className="count-badge">{filteredFiles.length}</span>
        </div>
        <div className="text-file-list">
          {filteredFiles.map((file) => (<button key={file.relativePath} className={`text-file-row ${file.relativePath === selectedPath ? "active" : ""}`} onClick={() => selectFile(file)}>
              <span className="text-file-icon">
                <FileText size={16}/>
              </span>
              <span>
                <strong>{file.fileName}</strong>
                <small>{file.relativePath}</small>
              </span>
              {file.duplicateKeys.length > 0 && (<AlertTriangle className="warning-icon" size={14}/>)}
            </button>))}
        </div>
      </aside>

      <ColumnResizer label={t("调整文本文件列表宽度")} onResize={(delta) => textColumns.resizeBy(0, delta)} onReset={textColumns.resetWidths}/>

      <section className="text-editor-panel">
        {selectedFile ? (<>
            <div className="text-editor-header">
              <div>
                <span className="eyebrow">LOCALIZATION / TEXT</span>
                <h2>{selectedFile.fileName}</h2>
                <code>{selectedFile.relativePath}</code>
              </div>
              <div className="editor-header-actions">
                <span className="text-entry-count">
                  <Languages size={15}/>
                  {t("{count} 项文本", { count: selectedFile.entryCount })}
                </span>
                <button className="button button-primary" onClick={() => void saveText()} disabled={!dirty || saving}>
                  <Save size={15}/>
                  {saving ? t("保存中…") : t("保存文本")}
                </button>
              </div>
            </div>
            <div className="editor-meta-strip">
              <span>{t("{count} 行", { count: selectedFile.lineCount })}</span>
              <span>{formatBytes(selectedFile.byteSize)}</span>
              <span>
                {t("修改于 {date}", { date: formatDate(selectedFile.modifiedAt) })}
              </span>
              {dirty && <strong>{t("有未保存修改")}</strong>}
              {selectedFile.duplicateKeys.length > 0 && (<span className="meta-warning">
                  {t("{count} 个重复键", {
                    count: selectedFile.duplicateKeys.length
                })}
                </span>)}
            </div>
            <div className="text-editor-body">
              {loading ? (<div className="center-state">
                  <LoaderCircle className="spin" size={26}/>
                  <p>{t("正在读取文本…")}</p>
                </div>) : loadError ? (<div className="empty-editor-state">{loadError}</div>) : (<PlainCodeEditor value={text} onChange={(nextText) => {
                    setText(nextText);
                    setDirty(true);
                }}/>)}
            </div>
          </>) : (<div className="editor-empty">
            <Languages size={30}/>
            <h3>{t("选择一个文本文件")}</h3>
            <p>{t("可编辑 strings 目录中的属性文件和其他文本资源。")}</p>
          </div>)}
      </section>
    </div>);
}
