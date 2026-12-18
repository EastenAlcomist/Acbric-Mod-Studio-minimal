import { useEffect, useState } from "react";
import { Boxes, Pin, PinOff, X } from "lucide-react";
import ModulePreview from "./ModulePreview";
import { useI18n } from "../lib/i18n";
import type { ModulePreviewWindowState } from "../types";
export default function ModulePreviewWindow() {
    const { t } = useI18n();
    const [previewState, setPreviewState] = useState<ModulePreviewWindowState | null>(null);
    const [pinned, setPinned] = useState(true);
    useEffect(() => {
        window.acbricStudio.onModulePreviewState((state) => {
            setPreviewState(state && state.moduleName ? state : null);
        });
        window.acbricStudio
            .getModulePreviewState()
            .then((state) => {
            if (state && state.moduleName) {
                setPreviewState(state);
            }
        })
            .catch(() => undefined);
        window.acbricStudio
            .getModulePreviewAlwaysOnTop()
            .then((flag) => setPinned(Boolean(flag)))
            .catch(() => undefined);
        document.title = t("模块预览");
        return () => {
            window.acbricStudio.offModulePreviewState();
        };
    }, []);
    async function togglePinned() {
        const nextPinned = await window.acbricStudio.setModulePreviewAlwaysOnTop(!pinned);
        setPinned(Boolean(nextPinned));
    }
    return (<div className="detached-preview-window">
      <header className="detached-preview-titlebar">
        <span className="detached-preview-title">
          <Boxes size={13}/>
          <span>{t("模块预览")}</span>
          {previewState?.moduleName && (<code>{previewState.moduleName}</code>)}
        </span>
        <div className="detached-preview-controls">
          <button className={pinned ? "active" : ""} title={pinned ? t("取消置顶") : t("始终显示在编辑器上方")} aria-label={pinned ? t("取消置顶") : t("始终置顶")} onClick={() => void togglePinned()}>
            {pinned ? <Pin size={13}/> : <PinOff size={13}/>}
          </button>
          <button title={t("关闭预览窗口")} aria-label={t("关闭预览窗口")} onClick={() => void window.acbricStudio.controlWindow("close")}>
            <X size={14}/>
          </button>
        </div>
      </header>
      <div className="detached-preview-body">
        {previewState?.moduleName ? (<ModulePreview moduleName={previewState.moduleName} liveEntity={previewState.entity}/>) : (<div className="detached-preview-empty">
            <Boxes size={28}/>
            <p>
              {t("在“内容”页选择一个 ModuleType 模块，然后点击“显示模块预览”。")}
            </p>
          </div>)}
      </div>
    </div>);
}
