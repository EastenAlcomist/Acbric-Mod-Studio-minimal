import { useEffect, useId, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import { Check, Image as ImageIcon, Maximize2, Search, X, ZoomIn, ZoomOut } from "lucide-react";
import { imageReferenceUsesFileName, type ImagePickerRequest, type ImageUnit } from "../lib/formSchema";
import { useI18n } from "../lib/i18n";
import type { ImageLibraryItem } from "../types";
const TILE_SIZE = 16;
const MIN_ZOOM = 0.05;
const MAX_ZOOM = 16;
const FALLBACK_VIEW_WIDTH = 720;
const FALLBACK_VIEW_HEIGHT = 480;
interface RectSelection {
    x: number;
    y: number;
    w: number;
    h: number;
}
interface ImageSpritePickerModalProps {
    request: ImagePickerRequest;
    onClose: () => void;
}
function clamp(value: number, min: number, max: number): number {
    return Math.min(max, Math.max(min, value));
}
function cleanCoordinate(value: number): number {
    return Math.round(value * 1000) / 1000;
}
function maxZoomFor(width: number, height: number): number {
    const longest = Math.max(width || 1, height || 1);
    return clamp(Math.floor((8192 / longest) * 100) / 100 || 1, 1, MAX_ZOOM);
}
function selectionFromCurrent(request: ImagePickerRequest, imageWidth: number, imageHeight: number, unit: ImageUnit): RectSelection | null {
    if (request.control.kind !== "image-rect") {
        return null;
    }
    const { x, y, w, h } = request.current;
    if (typeof x !== "number" || typeof y !== "number") {
        return null;
    }
    const factor = unit === "tile" ? TILE_SIZE : 1;
    const fallbackSize = unit === "tile" ? TILE_SIZE : 64;
    const pixelX = clamp(Math.round(x * factor), 0, Math.max(0, imageWidth - 1));
    const pixelY = clamp(Math.round(y * factor), 0, Math.max(0, imageHeight - 1));
    const rawWidth = typeof w === "number" ? Math.max(1, Math.round(w * factor)) : fallbackSize;
    const rawHeight = typeof h === "number" ? Math.max(1, Math.round(h * factor)) : fallbackSize;
    return {
        x: pixelX,
        y: pixelY,
        w: Math.max(1, Math.min(rawWidth, imageWidth - pixelX)),
        h: Math.max(1, Math.min(rawHeight, imageHeight - pixelY))
    };
}
function SelectionCoordinateInput({ label, value, onCommit }: {
    label: string;
    value: number;
    onCommit: (value: number) => number;
}) {
    const [text, setText] = useState(String(value));
    useEffect(() => {
        setText(String(value));
    }, [value]);
    function commit() {
        const trimmed = text.trim();
        const numeric = Number(trimmed);
        if (trimmed !== "" && Number.isFinite(numeric)) {
            const committed = onCommit(numeric);
            setText(String(committed));
        }
        else {
            setText(String(value));
        }
    }
    return (<label className="image-picker-coord">
      <em>{label}</em>
      <input type="number" step={1} value={text} aria-label={label} onChange={(event) => setText(event.target.value)} onBlur={commit} onKeyDown={(event) => {
            if (event.key === "Enter") {
                commit();
                event.currentTarget.blur();
            }
        }}/>
    </label>);
}
export default function ImageSpritePickerModal({ request, onClose }: ImageSpritePickerModalProps) {
    const { t } = useI18n();
    const patternPrefix = useId().replace(/[^a-zA-Z0-9_-]/g, "");
    const isRect = request.control.kind === "image-rect";
    const rectFields = request.control.kind === "image-rect" ? request.control.fields : [];
    const initialUnit: ImageUnit = request.control.kind === "image-rect"
        ? request.control.defaultUnit
        : "pixel";
    const [images, setImages] = useState<ImageLibraryItem[]>([]);
    const [libraryLoading, setLibraryLoading] = useState(true);
    const [libraryError, setLibraryError] = useState("");
    const [searchText, setSearchText] = useState("");
    const [sourceFilter, setSourceFilter] = useState<"all" | "mod" | "game">("all");
    const [selectedId, setSelectedId] = useState("");
    const [unit, setUnit] = useState<ImageUnit>(initialUnit);
    const [selection, setSelection] = useState<RectSelection | null>(null);
    const [naturalSize, setNaturalSize] = useState({ width: 0, height: 0 });
    const [imageStatus, setImageStatus] = useState<"idle" | "loading" | "ready" | "error">("idle");
    const [zoom, setZoom] = useState(1);
    const [dragging, setDragging] = useState(false);
    const [panning, setPanning] = useState(false);
    const stageViewportRef = useRef<HTMLDivElement | null>(null);
    const canvasWrapRef = useRef<HTMLDivElement | null>(null);
    const activeItemRef = useRef<HTMLButtonElement | null>(null);
    const dragAnchorRef = useRef<{
        x: number;
        y: number;
    } | null>(null);
    const pendingScrollToSelectionRef = useRef(false);
    const panStateRef = useRef<{
        pointerId: number;
        clientX: number;
        clientY: number;
        scrollLeft: number;
        scrollTop: number;
    } | null>(null);
    const pendingInitialSelectionRef = useRef(true);
    const unitRef = useRef<ImageUnit>(initialUnit);
    useEffect(() => {
        let cancelled = false;
        async function loadLibrary() {
            try {
                const list = await window.acbricStudio.getImageLibrary();
                if (cancelled) {
                    return;
                }
                let nextImages = Array.isArray(list) ? [...list] : [];
                const targetSrc = request.current.src.trim();
                let matched: ImageLibraryItem | null = null;
                if (targetSrc) {
                    const lowerTarget = targetSrc.toLowerCase();
                    if (imageReferenceUsesFileName(targetSrc)) {
                        matched =
                            nextImages.find((image) => image.fileName.toLowerCase() === lowerTarget) ||
                                nextImages.find((image) => image.name.toLowerCase() === lowerTarget) ||
                                null;
                    }
                    else {
                        matched =
                            nextImages.find((image) => image.name.toLowerCase() === lowerTarget) ||
                                nextImages.find((image) => image.fileName.toLowerCase() === lowerTarget) ||
                                null;
                    }
                    if (!matched) {
                        const resolvedUrl = await window.acbricStudio
                            .resolveAsset(targetSrc)
                            .catch(() => "");
                        if (cancelled) {
                            return;
                        }
                        if (resolvedUrl) {
                            const dotIndex = targetSrc.lastIndexOf(".");
                            const synthetic: ImageLibraryItem = {
                                id: `current:${targetSrc}`,
                                name: dotIndex > 0 ? targetSrc.slice(0, dotIndex) : targetSrc,
                                fileName: targetSrc,
                                relativePath: targetSrc,
                                directory: "",
                                url: resolvedUrl,
                                source: "mod"
                            };
                            nextImages = [synthetic, ...nextImages];
                            matched = synthetic;
                        }
                    }
                }
                setImages(nextImages);
                if (matched) {
                    setSelectedId(matched.id);
                }
            }
            catch (error) {
                if (!cancelled) {
                    setLibraryError(error instanceof Error ? error.message : t("无法加载图片资源。"));
                }
            }
            finally {
                if (!cancelled) {
                    setLibraryLoading(false);
                }
            }
        }
        void loadLibrary();
        return () => {
            cancelled = true;
        };
    }, [request, t]);
    useEffect(() => {
        if (libraryLoading || !selectedId) {
            return;
        }
        activeItemRef.current?.scrollIntoView({ block: "nearest" });
    }, [libraryLoading, selectedId]);
    useEffect(() => {
        function handleKeyDown(event: KeyboardEvent) {
            if (event.key === "Escape") {
                event.preventDefault();
                event.stopPropagation();
                onClose();
            }
        }
        window.addEventListener("keydown", handleKeyDown, true);
        return () => window.removeEventListener("keydown", handleKeyDown, true);
    }, [onClose]);
    const selectedImage = useMemo(() => images.find((image) => image.id === selectedId) || null, [images, selectedId]);
    const filteredImages = useMemo(() => {
        const needle = searchText.trim().toLowerCase();
        return images.filter((image) => {
            if (sourceFilter !== "all" && image.source !== sourceFilter) {
                return false;
            }
            if (!needle) {
                return true;
            }
            return (image.name.toLowerCase().includes(needle) ||
                image.fileName.toLowerCase().includes(needle) ||
                image.relativePath.toLowerCase().includes(needle));
        });
    }, [images, searchText, sourceFilter]);
    const sourceCounts = useMemo(() => ({
        all: images.length,
        mod: images.filter((image) => image.source === "mod").length,
        game: images.filter((image) => image.source === "game").length
    }), [images]);
    useEffect(() => {
        if (!selectedImage) {
            setImageStatus("idle");
            setNaturalSize({ width: 0, height: 0 });
            setSelection(null);
            return;
        }
        if (!selectedImage.url) {
            setImageStatus("error");
            setNaturalSize({ width: 0, height: 0 });
            setSelection(null);
            return;
        }
        let cancelled = false;
        setImageStatus("loading");
        setNaturalSize({ width: 0, height: 0 });
        const bitmap = new window.Image();
        bitmap.decoding = "async";
        bitmap.onload = () => {
            if (cancelled) {
                return;
            }
            const width = bitmap.naturalWidth || bitmap.width;
            const height = bitmap.naturalHeight || bitmap.height;
            if (!width || !height) {
                setImageStatus("error");
                setSelection(null);
                return;
            }
            setNaturalSize({ width, height });
            setImageStatus("ready");
            if (isRect) {
                const shouldUseCurrent = pendingInitialSelectionRef.current;
                pendingInitialSelectionRef.current = false;
                const fromCurrent = shouldUseCurrent
                    ? selectionFromCurrent(request, width, height, unitRef.current)
                    : null;
                setSelection(fromCurrent || { x: 0, y: 0, w: width, h: height });
            }
            else {
                setSelection(null);
            }
            const viewport = stageViewportRef.current;
            const availableWidth = viewport
                ? Math.max(160, viewport.clientWidth - 32)
                : FALLBACK_VIEW_WIDTH;
            const availableHeight = viewport
                ? Math.max(160, viewport.clientHeight - 32)
                : FALLBACK_VIEW_HEIGHT;
            const fit = Math.min(availableWidth / width, availableHeight / height);
            pendingScrollToSelectionRef.current = true;
            setZoom(clamp(fit, MIN_ZOOM, maxZoomFor(width, height)));
        };
        bitmap.onerror = () => {
            if (!cancelled) {
                setImageStatus("error");
                setNaturalSize({ width: 0, height: 0 });
                setSelection(null);
            }
        };
        bitmap.src = selectedImage.url;
        return () => {
            cancelled = true;
        };
    }, [selectedImage?.id, selectedImage?.url, isRect, request]);
    useEffect(() => {
        if (!pendingScrollToSelectionRef.current) {
            return;
        }
        if (imageStatus !== "ready" ||
            !selection ||
            !naturalSize.width ||
            !naturalSize.height) {
            return;
        }
        pendingScrollToSelectionRef.current = false;
        centerSelectionInViewport(selection);
    }, [imageStatus, selection, naturalSize.width, naturalSize.height, zoom]);
    useEffect(() => {
        const viewport = stageViewportRef.current;
        if (!viewport || !naturalSize.width) {
            return;
        }
        function handleWheel(event: WheelEvent) {
            if (!event.ctrlKey && !event.metaKey) {
                return;
            }
            event.preventDefault();
            const limit = maxZoomFor(naturalSize.width, naturalSize.height);
            const factor = event.deltaY < 0 ? 1.25 : 0.8;
            setZoom((current) => clamp(current * factor, MIN_ZOOM, limit));
        }
        viewport.addEventListener("wheel", handleWheel, { passive: false });
        return () => viewport.removeEventListener("wheel", handleWheel);
    }, [naturalSize.width, naturalSize.height, imageStatus]);
    function chooseLibraryImage(image: ImageLibraryItem) {
        pendingInitialSelectionRef.current = false;
        setSelectedId(image.id);
    }
    function fitStage() {
        if (!naturalSize.width || !naturalSize.height) {
            return;
        }
        const viewport = stageViewportRef.current;
        const availableWidth = viewport
            ? Math.max(160, viewport.clientWidth - 32)
            : FALLBACK_VIEW_WIDTH;
        const availableHeight = viewport
            ? Math.max(160, viewport.clientHeight - 32)
            : FALLBACK_VIEW_HEIGHT;
        const fit = Math.min(availableWidth / naturalSize.width, availableHeight / naturalSize.height);
        setZoom(clamp(fit, MIN_ZOOM, maxZoomFor(naturalSize.width, naturalSize.height)));
    }
    function centerSelectionInViewport(rect: RectSelection) {
        const viewport = stageViewportRef.current;
        const wrap = canvasWrapRef.current;
        if (!viewport || !wrap || !naturalSize.width || !naturalSize.height) {
            return;
        }
        const wrapRect = wrap.getBoundingClientRect();
        const viewportRect = viewport.getBoundingClientRect();
        if (!wrapRect.width || !wrapRect.height) {
            return;
        }
        const wrapLeft = wrapRect.left - viewportRect.left + viewport.scrollLeft;
        const wrapTop = wrapRect.top - viewportRect.top + viewport.scrollTop;
        const centerX = wrapLeft +
            ((rect.x + rect.w / 2) / naturalSize.width) * wrapRect.width;
        const centerY = wrapTop +
            ((rect.y + rect.h / 2) / naturalSize.height) * wrapRect.height;
        viewport.scrollLeft = Math.max(0, centerX - viewport.clientWidth / 2);
        viewport.scrollTop = Math.max(0, centerY - viewport.clientHeight / 2);
    }
    function applyCoordinate(axis: "x" | "y" | "w" | "h", rawValue: number): number {
        if (!selection || !naturalSize.width || !naturalSize.height) {
            return 0;
        }
        const factor = unit === "tile" ? TILE_SIZE : 1;
        const rounded = Math.round(rawValue);
        const next = { ...selection };
        if (axis === "x" || axis === "y") {
            const dimension = axis === "x" ? naturalSize.width : naturalSize.height;
            const currentSize = axis === "x" ? selection.w : selection.h;
            const maxUnits = Math.max(0, Math.floor((dimension - currentSize) / factor));
            const units = Math.round(clamp(rounded, 0, maxUnits));
            if (axis === "x") {
                next.x = units * factor;
            }
            else {
                next.y = units * factor;
            }
            setSelection(next);
            centerSelectionInViewport(next);
            return units;
        }
        const dimension = axis === "w" ? naturalSize.width : naturalSize.height;
        const offset = axis === "w" ? selection.x : selection.y;
        const maxUnits = Math.max(1, Math.floor((dimension - offset) / factor));
        const units = Math.round(clamp(rounded, 1, maxUnits));
        if (axis === "w") {
            next.w = units * factor;
        }
        else {
            next.h = units * factor;
        }
        setSelection(next);
        centerSelectionInViewport(next);
        return units;
    }
    function adjustZoom(factor: number) {
        if (!naturalSize.width) {
            return;
        }
        const limit = maxZoomFor(naturalSize.width, naturalSize.height);
        setZoom((current) => clamp(current * factor, MIN_ZOOM, limit));
    }
    function changeUnit(nextUnit: ImageUnit) {
        if (nextUnit === unit) {
            return;
        }
        unitRef.current = nextUnit;
        setUnit(nextUnit);
        setSelection((current) => {
            if (!current || !naturalSize.width || nextUnit !== "tile") {
                return current;
            }
            const startX = Math.floor(current.x / TILE_SIZE) * TILE_SIZE;
            const startY = Math.floor(current.y / TILE_SIZE) * TILE_SIZE;
            const right = Math.min(naturalSize.width, Math.max(startX + TILE_SIZE, Math.ceil((current.x + current.w) / TILE_SIZE) * TILE_SIZE));
            const bottom = Math.min(naturalSize.height, Math.max(startY + TILE_SIZE, Math.ceil((current.y + current.h) / TILE_SIZE) * TILE_SIZE));
            return {
                x: startX,
                y: startY,
                w: Math.max(1, right - startX),
                h: Math.max(1, bottom - startY)
            };
        });
    }
    function pointFromEvent(event: ReactPointerEvent<HTMLDivElement>) {
        const rect = event.currentTarget.getBoundingClientRect();
        if (!rect.width || !rect.height || !naturalSize.width) {
            return null;
        }
        return {
            x: clamp(((event.clientX - rect.left) / rect.width) * naturalSize.width, 0, naturalSize.width),
            y: clamp(((event.clientY - rect.top) / rect.height) * naturalSize.height, 0, naturalSize.height)
        };
    }
    function snapPoint(point: {
        x: number;
        y: number;
    }) {
        if (unit === "tile") {
            const columns = Math.max(1, Math.ceil(naturalSize.width / TILE_SIZE));
            const rows = Math.max(1, Math.ceil(naturalSize.height / TILE_SIZE));
            return {
                x: clamp(Math.floor(point.x / TILE_SIZE), 0, columns - 1) * TILE_SIZE,
                y: clamp(Math.floor(point.y / TILE_SIZE), 0, rows - 1) * TILE_SIZE
            };
        }
        return {
            x: clamp(Math.floor(point.x), 0, Math.max(0, naturalSize.width - 1)),
            y: clamp(Math.floor(point.y), 0, Math.max(0, naturalSize.height - 1))
        };
    }
    function rectFromAnchor(anchor: {
        x: number;
        y: number;
    }, point: {
        x: number;
        y: number;
    }): RectSelection {
        if (unit === "tile") {
            const anchorCol = anchor.x / TILE_SIZE;
            const anchorRow = anchor.y / TILE_SIZE;
            const pointCol = point.x / TILE_SIZE;
            const pointRow = point.y / TILE_SIZE;
            const x = Math.min(anchorCol, pointCol) * TILE_SIZE;
            const y = Math.min(anchorRow, pointRow) * TILE_SIZE;
            const width = (Math.abs(anchorCol - pointCol) + 1) * TILE_SIZE;
            const height = (Math.abs(anchorRow - pointRow) + 1) * TILE_SIZE;
            return {
                x,
                y,
                w: Math.max(1, Math.min(width, naturalSize.width - x)),
                h: Math.max(1, Math.min(height, naturalSize.height - y))
            };
        }
        const x = Math.min(anchor.x, point.x);
        const y = Math.min(anchor.y, point.y);
        const width = Math.abs(anchor.x - point.x) + 1;
        const height = Math.abs(anchor.y - point.y) + 1;
        return {
            x,
            y,
            w: Math.max(1, Math.min(width, naturalSize.width - x)),
            h: Math.max(1, Math.min(height, naturalSize.height - y))
        };
    }
    function handlePointerDown(event: ReactPointerEvent<HTMLDivElement>) {
        if (!isRect ||
            imageStatus !== "ready" ||
            !naturalSize.width ||
            event.button !== 0) {
            return;
        }
        const point = pointFromEvent(event);
        if (!point) {
            return;
        }
        const snapped = snapPoint(point);
        dragAnchorRef.current = snapped;
        setSelection(rectFromAnchor(snapped, snapped));
        setDragging(true);
        event.currentTarget.setPointerCapture(event.pointerId);
        event.preventDefault();
    }
    function handlePointerMove(event: ReactPointerEvent<HTMLDivElement>) {
        if (!dragging || !dragAnchorRef.current) {
            return;
        }
        const point = pointFromEvent(event);
        if (!point) {
            return;
        }
        const snapped = snapPoint(point);
        setSelection(rectFromAnchor(dragAnchorRef.current, snapped));
    }
    function handlePointerUp(event: ReactPointerEvent<HTMLDivElement>) {
        if (!dragging) {
            return;
        }
        setDragging(false);
        dragAnchorRef.current = null;
        if (event.currentTarget.hasPointerCapture(event.pointerId)) {
            event.currentTarget.releasePointerCapture(event.pointerId);
        }
    }
    function handleStagePointerDown(event: ReactPointerEvent<HTMLDivElement>) {
        if (event.button !== 2 ||
            !selectedImage ||
            imageStatus !== "ready") {
            return;
        }
        event.preventDefault();
        const stage = event.currentTarget;
        panStateRef.current = {
            pointerId: event.pointerId,
            clientX: event.clientX,
            clientY: event.clientY,
            scrollLeft: stage.scrollLeft,
            scrollTop: stage.scrollTop
        };
        stage.setPointerCapture(event.pointerId);
        setPanning(true);
    }
    function handleStagePointerMove(event: ReactPointerEvent<HTMLDivElement>) {
        const pan = panStateRef.current;
        if (!pan || pan.pointerId !== event.pointerId) {
            return;
        }
        const stage = event.currentTarget;
        stage.scrollLeft = pan.scrollLeft - (event.clientX - pan.clientX);
        stage.scrollTop = pan.scrollTop - (event.clientY - pan.clientY);
    }
    function handleStagePointerUp(event: ReactPointerEvent<HTMLDivElement>) {
        const pan = panStateRef.current;
        if (!pan || pan.pointerId !== event.pointerId) {
            return;
        }
        panStateRef.current = null;
        setPanning(false);
        if (event.currentTarget.hasPointerCapture(event.pointerId)) {
            event.currentTarget.releasePointerCapture(event.pointerId);
        }
    }
    function selectWholeImage() {
        if (!naturalSize.width || !naturalSize.height) {
            return;
        }
        setSelection({
            x: 0,
            y: 0,
            w: naturalSize.width,
            h: naturalSize.height
        });
    }
    function confirmSelection() {
        if (!selectedImage || imageStatus !== "ready") {
            return;
        }
        const usesFileName = request.control.valueKind === "filename" ||
            (request.control.valueKind === "auto" &&
                imageReferenceUsesFileName(request.current.src));
        const imageReference = usesFileName
            ? selectedImage.fileName
            : selectedImage.name;
        if (isRect) {
            if (!selection || request.control.kind !== "image-rect") {
                return;
            }
            const factor = unit === "tile" ? TILE_SIZE : 1;
            const result: {
                src: string;
                x?: number;
                y?: number;
                w?: number;
                h?: number;
                unit?: ImageUnit;
            } = {
                src: imageReference,
                x: cleanCoordinate(selection.x / factor),
                y: cleanCoordinate(selection.y / factor),
                unit
            };
            if (rectFields.includes("w")) {
                result.w = cleanCoordinate(selection.w / factor);
            }
            if (rectFields.includes("h")) {
                result.h = cleanCoordinate(selection.h / factor);
            }
            request.onApply(result);
        }
        else {
            request.onApply({ src: imageReference });
        }
        onClose();
    }
    const displayWidth = Math.max(1, Math.round(naturalSize.width * zoom));
    const displayHeight = Math.max(1, Math.round(naturalSize.height * zoom));
    const showTileGrid = isRect && zoom * TILE_SIZE >= 6;
    const showPixelGrid = isRect && unit === "pixel" && zoom >= 4;
    const unitFactor = unit === "tile" ? TILE_SIZE : 1;
    const selectionUnitX = selection
        ? cleanCoordinate(selection.x / unitFactor)
        : 0;
    const selectionUnitY = selection
        ? cleanCoordinate(selection.y / unitFactor)
        : 0;
    const selectionUnitW = selection
        ? cleanCoordinate(selection.w / unitFactor)
        : 0;
    const selectionUnitH = selection
        ? cleanCoordinate(selection.h / unitFactor)
        : 0;
    const canConfirm = Boolean(selectedImage) &&
        imageStatus === "ready" &&
        (!isRect || Boolean(selection));
    const tilePatternId = `${patternPrefix}-tile-grid`;
    const pixelPatternId = `${patternPrefix}-pixel-grid`;
    return (<div className="image-picker-backdrop" onMouseDown={(event) => {
            if (event.target === event.currentTarget) {
                onClose();
            }
        }}>
      <div className="image-picker-modal" role="dialog" aria-modal="true" aria-labelledby="image-picker-title">
        <header className="image-picker-header">
          <div className="image-picker-heading">
            <span className="image-picker-heading-icon">
              <ImageIcon size={17}/>
            </span>
            <div>
              <h2 id="image-picker-title">
                {isRect ? t("选择图像并框选区域") : t("选择图片")}
              </h2>
              <p>
                {isRect
            ? t("从 Mod 图片或原版图集中选择图片，按 16×16 格或像素框选内容。")
            : t("从 Mod 图片或原版图集中选择图片资源。")}
              </p>
            </div>
          </div>
          <button className="icon-button" title={t("关闭")} onClick={onClose}>
            <X size={17}/>
          </button>
        </header>

        <div className="image-picker-body">
          <aside className="image-picker-library">
            <div className="image-picker-search">
              <Search size={14}/>
              <input value={searchText} placeholder={t("搜索图片名称或路径")} onChange={(event) => setSearchText(event.target.value)}/>
              {searchText && (<button className="image-picker-search-clear" title={t("清空搜索")} onClick={() => setSearchText("")}>
                  <X size={12}/>
                </button>)}
            </div>
            <div className="image-picker-filters">
              {([
            ["all", t("全部"), sourceCounts.all],
            ["mod", "Mod", sourceCounts.mod],
            ["game", t("原版"), sourceCounts.game]
        ] as Array<[
            ("all" | "mod" | "game"),
            string,
            number
        ]>).map(([value, label, count]) => (<button key={value} className={sourceFilter === value ? "active" : ""} onClick={() => setSourceFilter(value)}>
                  {label}
                  <small>{count}</small>
                </button>))}
            </div>
            <div className="image-picker-list">
              {libraryLoading && (<div className="image-picker-list-state">
                  {t("正在加载图片资源…")}
                </div>)}
              {!libraryLoading && libraryError && (<div className="image-picker-list-state error">
                  {libraryError}
                </div>)}
              {!libraryLoading && !libraryError && filteredImages.length === 0 && (<div className="image-picker-list-state">
                  {t("没有符合条件的图片。")}
                </div>)}
              {!libraryLoading &&
            !libraryError &&
            filteredImages.map((image) => (<button key={image.id} ref={selectedId === image.id ? activeItemRef : undefined} className={`image-picker-item ${selectedId === image.id ? "active" : ""}`} title={image.relativePath || image.fileName} onClick={() => chooseLibraryImage(image)}>
                    <span className="image-picker-thumb checkerboard">
                      {image.url && (<img src={image.url} alt="" loading="lazy" draggable={false}/>)}
                    </span>
                    <span className="image-picker-item-text">
                      <strong>{image.name}</strong>
                      <small>{image.fileName}</small>
                    </span>
                    <span className={`image-picker-source source-${image.source}`}>
                      {image.source === "mod" ? "Mod" : t("原版")}
                    </span>
                  </button>))}
            </div>
            <div className="image-picker-library-footer">
              {t("显示 {shown} / {total} 张图片", {
            shown: filteredImages.length,
            total: images.length
        })}
            </div>
          </aside>

          <main className="image-picker-main">
            {isRect ? (<div className="image-picker-toolbar">
                <div className="segmented-control image-picker-mode">
                  <button className={unit === "tile" ? "active" : ""} title={t("按 16×16 像素为一格框选")} onClick={() => changeUnit("tile")}>
                    {t("16×16 格选")}
                  </button>
                  <button className={unit === "pixel" ? "active" : ""} title={t("按单个像素框选")} onClick={() => changeUnit("pixel")}>
                    {t("像素级框选")}
                  </button>
                </div>
                <span className="image-picker-mode-hint">
                  {unit === "tile"
                ? t("拖动框选，每次以 16×16 像素为一格")
                : t("拖动框选，精确到单个像素")}
                  {` · ${t("右键拖动平移")}`}
                </span>
                <div className="image-picker-zoom">
                  <button title={t("缩小")} disabled={!naturalSize.width} onClick={() => adjustZoom(1 / 1.5)}>
                    <ZoomOut size={14}/>
                  </button>
                  <span title={t("Ctrl + 滚轮缩放")}>
                    {Math.round(zoom * 100)}%
                  </span>
                  <button title={t("放大")} disabled={!naturalSize.width} onClick={() => adjustZoom(1.5)}>
                    <ZoomIn size={14}/>
                  </button>
                  <button title={t("适配窗口")} disabled={!naturalSize.width} onClick={fitStage}>
                    <Maximize2 size={14}/>
                  </button>
                </div>
              </div>) : (<div className="image-picker-toolbar">
                <span className="image-picker-mode-hint">
                  {t("预览所选图片，确认后只更新当前图片引用")}
                  {` · ${t("右键拖动平移")}`}
                </span>
                <div className="image-picker-zoom">
                  <button title={t("缩小")} disabled={!naturalSize.width} onClick={() => adjustZoom(1 / 1.5)}>
                    <ZoomOut size={14}/>
                  </button>
                  <span title={t("Ctrl + 滚轮缩放")}>
                    {Math.round(zoom * 100)}%
                  </span>
                  <button title={t("放大")} disabled={!naturalSize.width} onClick={() => adjustZoom(1.5)}>
                    <ZoomIn size={14}/>
                  </button>
                  <button title={t("适配窗口")} disabled={!naturalSize.width} onClick={fitStage}>
                    <Maximize2 size={14}/>
                  </button>
                </div>
              </div>)}

            <div className="image-picker-stage-shell">
              <div className={`image-picker-stage ${selectedImage && imageStatus === "ready" ? "" : "is-empty"} ${panning ? "is-panning" : ""}`} ref={stageViewportRef} title={t("右键拖动平移")} onPointerDown={handleStagePointerDown} onPointerMove={handleStagePointerMove} onPointerUp={handleStagePointerUp} onPointerCancel={handleStagePointerUp} onContextMenu={(event) => event.preventDefault()}>
                {!selectedImage && (<div className="image-picker-empty">
                    <ImageIcon size={28}/>
                    <p>
                      {libraryLoading
                ? t("正在加载图片资源…")
                : t("从左侧图片资源中选择一张图片")}
                    </p>
                  </div>)}
                {selectedImage && imageStatus === "loading" && (<div className="image-picker-empty">
                    <p>{t("正在载入图片…")}</p>
                  </div>)}
                {selectedImage && imageStatus === "error" && (<div className="image-picker-empty">
                    <p>{t("无法读取所选图片。")}</p>
                  </div>)}
                {selectedImage && imageStatus === "ready" && (<div ref={canvasWrapRef} className={`image-picker-canvas-wrap checkerboard ${isRect ? "is-selectable" : ""} ${dragging ? "is-dragging" : ""}`} style={{ width: displayWidth, height: displayHeight }} onPointerDown={handlePointerDown} onPointerMove={handlePointerMove} onPointerUp={handlePointerUp} onPointerCancel={handlePointerUp}>
                    <img className="image-picker-image" src={selectedImage.url} alt={selectedImage.name} style={{ width: displayWidth, height: displayHeight }} draggable={false}/>
                    {showTileGrid && (<svg className="image-picker-grid" viewBox={`0 0 ${naturalSize.width} ${naturalSize.height}`} width={displayWidth} height={displayHeight} aria-hidden="true">
                        <defs>
                          <pattern id={tilePatternId} width={TILE_SIZE} height={TILE_SIZE} patternUnits="userSpaceOnUse">
                            <path className="image-picker-grid-line" d={`M ${TILE_SIZE} 0 L 0 0 0 ${TILE_SIZE}`} fill="none" strokeWidth={1 / zoom}/>
                          </pattern>
                        </defs>
                        <rect width={naturalSize.width} height={naturalSize.height} fill={`url(#${tilePatternId})`}/>
                      </svg>)}
                    {showPixelGrid && (<svg className="image-picker-grid" viewBox={`0 0 ${naturalSize.width} ${naturalSize.height}`} width={displayWidth} height={displayHeight} aria-hidden="true">
                        <defs>
                          <pattern id={pixelPatternId} width={1} height={1} patternUnits="userSpaceOnUse">
                            <path className="image-picker-grid-line fine" d="M 1 0 L 0 0 0 1" fill="none" strokeWidth={1 / zoom}/>
                          </pattern>
                        </defs>
                        <rect width={naturalSize.width} height={naturalSize.height} fill={`url(#${pixelPatternId})`}/>
                      </svg>)}
                    {isRect && selection && (<svg className="image-picker-selection" viewBox={`0 0 ${naturalSize.width} ${naturalSize.height}`} width={displayWidth} height={displayHeight} aria-hidden="true">
                        <rect className="image-picker-selection-rect" x={selection.x} y={selection.y} width={selection.w} height={selection.h}/>
                      </svg>)}
                  </div>)}
              </div>
              {selectedImage && imageStatus === "ready" && (<div className="image-picker-stage-badge">
                  {selectedImage.name} · {naturalSize.width} ×{" "}
                  {naturalSize.height} px
                </div>)}
            </div>

            <div className="image-picker-readout">
              {isRect ? (selectedImage && selection ? (<>
                    <div className="image-picker-coords">
                      <SelectionCoordinateInput label="X" value={selectionUnitX} onCommit={(value) => applyCoordinate("x", value)}/>
                      <SelectionCoordinateInput label="Y" value={selectionUnitY} onCommit={(value) => applyCoordinate("y", value)}/>
                      <SelectionCoordinateInput label="W" value={selectionUnitW} onCommit={(value) => applyCoordinate("w", value)}/>
                      <SelectionCoordinateInput label="H" value={selectionUnitH} onCommit={(value) => applyCoordinate("h", value)}/>
                      <small>
                        {unit === "tile"
                ? t("单位：格（16×16 像素）")
                : t("单位：像素")}
                        {(!rectFields.includes("w") ||
                !rectFields.includes("h")) &&
                ` · ${t("当前字段只写入 src / x / y")}`}
                      </small>
                    </div>
                    <button className="mini-button" onClick={selectWholeImage}>
                      {t("选择整张图片")}
                    </button>
                  </>) : (<span className="image-picker-readout-hint">
                    {t("在图片上拖动以框选区域")}
                  </span>)) : selectedImage && imageStatus === "ready" ? (<div className="image-picker-selected-info">
                  <strong>{selectedImage.name}</strong>
                  <span>
                    {naturalSize.width} × {naturalSize.height} px
                  </span>
                  <span className={`image-picker-source source-${selectedImage.source}`}>
                    {selectedImage.source === "mod" ? "Mod" : t("原版")}
                  </span>
                  <code>{selectedImage.relativePath}</code>
                </div>) : (<span className="image-picker-readout-hint">
                  {t("从左侧选择图片")}
                </span>)}
            </div>
          </main>
        </div>

        <footer className="image-picker-footer">
          <span className="image-picker-footer-hint">
            {isRect
            ? unit === "tile"
                ? t("框选区域按 16×16 格换算后写入 src / x / y / w / h，其余字段保持不变。")
                : t("框选区域按像素写入 src / x / y / w / h，其余字段保持不变。")
            : t("只更新当前图片引用，不修改其他字段。")}
          </span>
          <div className="image-picker-footer-actions">
            <button className="button button-compact" onClick={onClose}>
              {t("取消")}
            </button>
            <button className="button button-primary button-compact" disabled={!canConfirm} onClick={confirmSelection}>
              <Check size={14}/>
              {t("应用选择")}
            </button>
          </div>
        </footer>
      </div>
    </div>);
}
