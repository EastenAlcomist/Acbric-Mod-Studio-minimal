import { useEffect, useState } from "react";
import { Pin, PinOff, Users, X } from "lucide-react";
import CrewPreview from "./CrewPreview";
import { useI18n } from "../lib/i18n";
import type { CrewPreviewWindowState } from "../types";
export default function CrewPreviewWindow() {
    const { t } = useI18n();
    const [previewState, setPreviewState] = useState<CrewPreviewWindowState | null>(null);
    const [pinned, setPinned] = useState(true);
    useEffect(() => {
        window.acbricStudio.onCrewPreviewState((state) => {
            setPreviewState(state && state.crewName ? state : null);
        });
        window.acbricStudio
            .getCrewPreviewState()
            .then((state) => {
            if (state && state.crewName) {
                setPreviewState(state);
            }
        })
            .catch(() => undefined);
        window.acbricStudio
            .getCrewPreviewAlwaysOnTop()
            .then((flag) => setPinned(Boolean(flag)))
            .catch(() => undefined);
        document.title = t("船员预览");
        return () => {
            window.acbricStudio.offCrewPreviewState();
        };
    }, []);
    async function togglePinned() {
        const nextPinned = await window.acbricStudio.setCrewPreviewAlwaysOnTop(!pinned);
        setPinned(Boolean(nextPinned));
    }
    return (<div className="detached-preview-window">
      <header className="detached-preview-titlebar">
        <span className="detached-preview-title">
          <Users size={13}/>
          <span>{t("船员预览")}</span>
          {previewState?.crewName && <code>{previewState.crewName}</code>}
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
        {previewState?.crewName ? (<CrewPreview crewName={previewState.crewName} liveEntity={previewState.entity}/>) : (<div className="detached-preview-empty">
            <Users size={28}/>
            <p>
              {t("在“内容”页选择一个 CrewType 船员，然后点击“显示船员预览”。")}
            </p>
          </div>)}
      </div>
    </div>);
}
