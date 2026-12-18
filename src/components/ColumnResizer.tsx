import type { PointerEvent as ReactPointerEvent } from "react";
import { useI18n } from "../lib/i18n";
interface ColumnResizerProps {
    onResize: (delta: number) => void;
    onReset?: () => void;
    label?: string;
}
export default function ColumnResizer({ onResize, onReset, label }: ColumnResizerProps) {
    const { t } = useI18n();
    function handlePointerDown(event: ReactPointerEvent<HTMLDivElement>) {
        if (event.button !== 0) {
            return;
        }
        event.preventDefault();
        event.stopPropagation();
        const handle = event.currentTarget;
        try {
            handle.setPointerCapture(event.pointerId);
        }
        catch {
        }
        handle.classList.add("is-dragging");
        document.body.classList.add("is-resizing-columns");
        let lastClientX = event.clientX;
        function handlePointerMove(moveEvent: PointerEvent) {
            const delta = moveEvent.clientX - lastClientX;
            if (delta === 0) {
                return;
            }
            lastClientX = moveEvent.clientX;
            onResize(delta);
        }
        function stopResizing(upEvent: PointerEvent) {
            handle.classList.remove("is-dragging");
            document.body.classList.remove("is-resizing-columns");
            try {
                if (handle.hasPointerCapture(upEvent.pointerId)) {
                    handle.releasePointerCapture(upEvent.pointerId);
                }
            }
            catch {
            }
            window.removeEventListener("pointermove", handlePointerMove);
            window.removeEventListener("pointerup", stopResizing);
            window.removeEventListener("pointercancel", stopResizing);
        }
        window.addEventListener("pointermove", handlePointerMove);
        window.addEventListener("pointerup", stopResizing);
        window.addEventListener("pointercancel", stopResizing);
    }
    return (<div className="column-resizer" role="separator" aria-orientation="vertical" aria-label={label || t("调整栏宽")} title={t("拖动调整栏宽，双击恢复默认")} onPointerDown={handlePointerDown} onDoubleClick={onReset}/>);
}
