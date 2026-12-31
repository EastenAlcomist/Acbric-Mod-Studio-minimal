import { useEffect, useMemo, useRef, useState } from "react";
import { Flame, LoaderCircle, Pause, Play, RotateCcw, X } from "lucide-react";
import type { ProjectSummary, SpriteRect } from "../types";
import { EMPTY_PARTICLE_LIBRARY, ParticleSimulation, loadParticleLibrary, parseParticleEmitters, readStoredParticleVisibility, selectSkeletalEmitters, storeParticleVisibility, type ParticleEmitter, type ParticleLibrary } from "../lib/animationParticles";
import { useResizableColumns } from "../lib/useResizableColumns";
import ColumnResizer from "./ColumnResizer";
import { translate as tr, useI18n } from "../lib/i18n";
interface AnimationPreviewModalProps {
    project: ProjectSummary;
    entityType: string;
    entityData: Record<string, unknown>;
    onClose: () => void;
}
interface FrameAnimationClip {
    id: string;
    label: string;
    kind: "frames";
    src: string;
    interval: number;
    dx: number;
    dy: number;
    loop: boolean;
    frames: SpriteRect[];
    emitters: ParticleEmitter[];
}
interface PartMotion {
    name: string;
    x: number;
    y: number;
    rotationOffset: number;
    rotationPeriod: number;
    rotationWidth: number;
    rotationHeight: number;
    waveOffset: number;
    wavePeriod: number;
    waveStart: number;
    waveEnd: number;
}
interface SkeletalAnimationClip {
    id: string;
    label: string;
    kind: "skeletal";
    side: string;
    bodyPlan: Record<string, unknown>;
    appearanceImages: Array<SpriteRect & {
        part: string;
        side: string;
        emitters: ParticleEmitter[];
        deadEmitters: ParticleEmitter[];
    }>;
    parts: PartMotion[];
    spritesheet: string;
    width: number;
    height: number;
}
type PreviewClip = FrameAnimationClip | SkeletalAnimationClip;
function asObject(value: unknown): Record<string, unknown> | null {
    return value && typeof value === "object" && !Array.isArray(value)
        ? (value as Record<string, unknown>)
        : null;
}
function stringArray(value: unknown): string[] {
    return Array.isArray(value)
        ? value.filter((item): item is string => typeof item === "string")
        : [];
}
function collectClipEmitterTypes(clips: PreviewClip[]): string[] {
    const names = new Set<string>();
    for (const clip of clips) {
        if (clip.kind === "frames") {
            clip.emitters.forEach((emitter) => names.add(emitter.type));
        }
        else {
            clip.appearanceImages.forEach((image) => {
                image.emitters.forEach((emitter) => names.add(emitter.type));
                image.deadEmitters.forEach((emitter) => names.add(emitter.type));
            });
        }
    }
    return [...names];
}
function clipEmitterTypes(clip: PreviewClip | null): string[] {
    if (!clip) {
        return [];
    }
    const names = new Set<string>();
    if (clip.kind === "frames") {
        clip.emitters.forEach((emitter) => names.add(emitter.type));
        return [...names];
    }
    const partNames = new Set(clip.parts.map((part) => part.name));
    clip.appearanceImages
        .filter((image) => image.side === clip.side && partNames.has(image.part))
        .forEach((image) => {
        selectSkeletalEmitters(image.emitters, image.deadEmitters, clip.label)
            .forEach((emitter) => names.add(emitter.type));
    });
    return [...names];
}
function makeFrameClips(frameAnimations: Record<string, unknown>): FrameAnimationClip[] {
    const clips: FrameAnimationClip[] = [];
    for (const [animationType, rawAnimation] of Object.entries(frameAnimations)) {
        const animation = asObject(rawAnimation);
        if (!animation || typeof animation.src !== "string") {
            continue;
        }
        const frames = Array.isArray(animation.frames)
            ? animation.frames
                .map(asObject)
                .filter((frame): frame is Record<string, unknown> => frame !== null)
                .map((frame) => ({
                x: Number(frame.x || 0),
                y: Number(frame.y || 0),
                w: Number(frame.w || 1),
                h: Number(frame.h || 1),
                flipped: frame.flipped === true
            }))
            : [];
        if (frames.length === 0) {
            continue;
        }
        clips.push({
            id: `frames:${animationType}`,
            label: animationType,
            kind: "frames",
            src: animation.src,
            interval: Number(animation.interval || 160),
            dx: Number(animation.dx || 0),
            dy: Number(animation.dy || 0),
            loop: animation.loop !== false,
            frames,
            emitters: parseParticleEmitters(animation.emitters)
        });
    }
    return clips;
}
function makeSkeletalClips(bundle: Record<string, unknown>, appearance: Record<string, unknown>): SkeletalAnimationClip[] {
    const bodyPlan = asObject(bundle.bodyPlan);
    const images = Array.isArray(appearance.images)
        ? appearance.images
            .map(asObject)
            .filter((image): image is Record<string, unknown> => image !== null)
            .map((image) => ({
            src: typeof appearance.spritesheet === "string"
                ? appearance.spritesheet
                : "",
            x: Number(image.x || 0),
            y: Number(image.y || 0),
            w: Number(image.w || 1),
            h: Number(image.h || 1),
            flipped: image.flipped === true,
            part: String(image.part || ""),
            side: String(image.side || ""),
            emitters: parseParticleEmitters(image.emitters),
            deadEmitters: parseParticleEmitters(image.deadEmitters)
        }))
        : [];
    if (!Array.isArray(bundle.animations) || typeof appearance.spritesheet !== "string") {
        return [];
    }
    const spritesheet = appearance.spritesheet;
    return bundle.animations
        .map(asObject)
        .filter((animation): animation is Record<string, unknown> => animation !== null)
        .map((animation) => {
        const parts = Array.isArray(animation.parts)
            ? animation.parts
                .map(asObject)
                .filter((part): part is Record<string, unknown> => part !== null)
                .map((part) => ({
                name: String(part.name || ""),
                x: Number(part.x || 0),
                y: Number(part.y || 0),
                rotationOffset: Number(part.cOff || 0),
                rotationPeriod: Math.max(1, Number(part.cPeriod || 1000)),
                rotationWidth: Number(part.cW || 0),
                rotationHeight: Number(part.cH || 0),
                waveOffset: Number(part.wOff || 0),
                wavePeriod: Math.max(1, Number(part.wPeriod || 1000)),
                waveStart: Number(part.wStart || 0),
                waveEnd: Number(part.wEnd || 0)
            }))
            : [];
        const animationType = String(animation.type || "UNKNOWN");
        return {
            id: `skeletal:${animationType}`,
            label: animationType,
            kind: "skeletal" as const,
            side: String(animation.side || "FRONT"),
            bodyPlan: bodyPlan || {},
            appearanceImages: images,
            parts,
            spritesheet,
            width: Number(bundle.width || 100),
            height: Number(bundle.height || 120)
        };
    });
}
async function findNamedEntity(project: ProjectSummary, directoryName: string, entityName: string): Promise<Record<string, unknown> | null> {
    const candidateFiles = project.files.filter((file) => file.directory.toLowerCase() === directoryName.toLowerCase() &&
        file.status === "ok" &&
        file.items.some((item) => item.name === entityName));
    for (const file of candidateFiles) {
        const loaded = await window.acbricStudio.loadJsonFile(file.relativePath);
        if (!Array.isArray(loaded.data)) {
            continue;
        }
        const found = loaded.data.find((item) => asObject(item)?.name === entityName);
        if (found) {
            return asObject(found);
        }
    }
    return null;
}
async function findAppearanceForBundle(project: ProjectSummary, bundleName: string): Promise<Record<string, unknown> | null> {
    const candidateFiles = project.files.filter((file) => file.directory.toLowerCase() === "animationappearance" &&
        file.status === "ok");
    for (const file of candidateFiles) {
        const loaded = await window.acbricStudio.loadJsonFile(file.relativePath);
        if (!Array.isArray(loaded.data)) {
            continue;
        }
        for (const item of loaded.data) {
            const appearance = asObject(item);
            if (appearance?.bundle === bundleName) {
                return appearance;
            }
        }
    }
    return null;
}
export default function AnimationPreviewModal({ project, entityType, entityData, onClose }: AnimationPreviewModalProps) {
    const { t } = useI18n();
    const canvasRef = useRef<HTMLCanvasElement>(null);
    const wrapperRef = useRef<HTMLDivElement>(null);
    const lastFrameRef = useRef(0);
    const simulationRef = useRef<ParticleSimulation | null>(null);
    if (!simulationRef.current) {
        simulationRef.current = new ParticleSimulation();
    }
    const [clips, setClips] = useState<PreviewClip[]>([]);
    const [particleLibrary, setParticleLibrary] = useState<ParticleLibrary>(EMPTY_PARTICLE_LIBRARY);
    const [selectedClipId, setSelectedClipId] = useState("");
    const [assetUrls, setAssetUrls] = useState<Record<string, string>>({});
    const [loadedImages, setLoadedImages] = useState<Record<string, HTMLImageElement>>({});
    const [loading, setLoading] = useState(true);
    const [loadError, setLoadError] = useState("");
    const [playing, setPlaying] = useState(true);
    const [showParticles, setShowParticles] = useState(readStoredParticleVisibility);
    const [resetToken, setResetToken] = useState(0);
    const [canvasSize, setCanvasSize] = useState({ width: 640, height: 480 });
    const clipColumns = useResizableColumns("acbric-layout:animation-clips", [210], [150], [360]);
    const selectedClip = clips.find((clip) => clip.id === selectedClipId) || clips[0] || null;
    const activeEmitterTypes = useMemo(() => clipEmitterTypes(selectedClip), [selectedClip]);
    const assetSourceNames = useMemo(() => {
        const names = new Set<string>();
        for (const clip of clips) {
            if (clip.kind === "frames" && clip.src) {
                names.add(clip.src);
            }
            else if (clip.kind === "skeletal" && clip.spritesheet) {
                names.add(clip.spritesheet);
            }
        }
        for (const sheetName of particleLibrary.sheetNames) {
            names.add(sheetName);
        }
        return [...names];
    }, [clips, particleLibrary]);
    useEffect(() => {
        let isCancelled = false;
        setLoading(true);
        setLoadError("");
        setParticleLibrary(EMPTY_PARTICLE_LIBRARY);
        simulationRef.current?.reset();
        async function loadClips() {
            let appearanceData: Record<string, unknown> | null = null;
            if (entityType.toLowerCase() === "animationappearance") {
                appearanceData = entityData;
            }
            else if (entityType.toLowerCase() === "animationbundle") {
                if (typeof entityData.name === "string") {
                    appearanceData = await findAppearanceForBundle(project, entityData.name);
                }
            }
            else if (entityType.toLowerCase() === "crewtype" ||
                entityType.toLowerCase() === "crew") {
                const lookNames = typeof entityData.animLook === "string"
                    ? [entityData.animLook]
                    : stringArray(entityData.animLooks);
                if (lookNames[0]) {
                    appearanceData = await findNamedEntity(project, "AnimationAppearance", lookNames[0]);
                }
            }
            if (!appearanceData) {
                throw new Error(tr("没有找到与该条目关联的 AnimationAppearance。"));
            }
            let nextClips: PreviewClip[] = [];
            const frameAnimations = asObject(appearanceData.frameAnimations);
            if (frameAnimations) {
                nextClips = makeFrameClips(frameAnimations);
                if (nextClips.length === 0) {
                    throw new Error(tr("frameAnimations 中没有可预览的帧。"));
                }
            }
            else {
                let bundleData = entityType.toLowerCase() === "animationbundle" ? entityData : null;
                if (!bundleData && typeof appearanceData.bundle === "string") {
                    bundleData = await findNamedEntity(project, "AnimationBundle", appearanceData.bundle);
                }
                if (!bundleData) {
                    throw new Error(tr("动画外观引用的 AnimationBundle 无法读取。"));
                }
                nextClips = makeSkeletalClips(bundleData, appearanceData);
                if (nextClips.length === 0) {
                    throw new Error(tr("AnimationBundle 中没有可预览的动画部件。"));
                }
            }
            const library = await loadParticleLibrary(collectClipEmitterTypes(nextClips));
            return { clips: nextClips, particleLibrary: library };
        }
        loadClips()
            .then(({ clips: nextClips, particleLibrary: library }) => {
            if (!isCancelled) {
                setParticleLibrary(library);
                setClips(nextClips);
                const preferredClip = nextClips.find((clip) => clip.label === "STANDING") ||
                    nextClips[0];
                setSelectedClipId(preferredClip?.id || "");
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
    }, [entityData, entityType, project]);
    useEffect(() => {
        const wrapper = wrapperRef.current;
        if (!wrapper) {
            return;
        }
        const observer = new ResizeObserver((entries) => {
            const entry = entries[0];
            if (entry) {
                setCanvasSize({
                    width: Math.max(420, entry.contentRect.width),
                    height: Math.max(360, entry.contentRect.height)
                });
            }
        });
        observer.observe(wrapper);
        return () => observer.disconnect();
    }, []);
    useEffect(() => {
        let isCancelled = false;
        Promise.all(assetSourceNames.map(async (sourceName) => [
            sourceName,
            await window.acbricStudio.resolveAsset(sourceName)
        ])).then((entries) => {
            if (!isCancelled) {
                setAssetUrls(Object.fromEntries(entries));
            }
        });
        return () => {
            isCancelled = true;
        };
    }, [assetSourceNames]);
    useEffect(() => {
        let isCancelled = false;
        Promise.all(Object.entries(assetUrls).map(([sourceName, url]) => new Promise<[
            string,
            HTMLImageElement
        ] | null>((resolve) => {
            if (!url) {
                resolve(null);
                return;
            }
            const image = new Image();
            image.onload = () => resolve([sourceName, image]);
            image.onerror = () => resolve(null);
            image.src = url;
        }))).then((entries) => {
            if (!isCancelled) {
                setLoadedImages(Object.fromEntries(entries.filter((entry): entry is [
                    string,
                    HTMLImageElement
                ] => entry !== null)));
            }
        });
        return () => {
            isCancelled = true;
        };
    }, [assetUrls]);
    useEffect(() => {
        simulationRef.current?.reset();
    }, [selectedClipId, resetToken]);
    useEffect(() => {
        storeParticleVisibility(showParticles);
    }, [showParticles]);
    useEffect(() => {
        if (!showParticles) {
            simulationRef.current?.reset();
        }
    }, [showParticles]);
    useEffect(() => {
        const canvas = canvasRef.current;
        if (!canvas || !selectedClip) {
            return;
        }
        const pixelRatio = window.devicePixelRatio || 1;
        canvas.width = Math.round(canvasSize.width * pixelRatio);
        canvas.height = Math.round(canvasSize.height * pixelRatio);
        canvas.style.width = `${canvasSize.width}px`;
        canvas.style.height = `${canvasSize.height}px`;
        const drawingContext = canvas.getContext("2d");
        if (!drawingContext) {
            return;
        }
        const context: CanvasRenderingContext2D = drawingContext;
        context.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
        context.imageSmoothingEnabled = false;
        const simulation = simulationRef.current;
        let animationFrameId = 0;
        const startedAt = performance.now();
        lastFrameRef.current = performance.now();
        function draw(now: number) {
            context.clearRect(0, 0, canvasSize.width, canvasSize.height);
            const elapsed = Math.max(0, now - startedAt);
            const delta = Math.min(100, Math.max(0, now - lastFrameRef.current));
            lastFrameRef.current = now;
            const simDelta = playing ? delta : 0;
            if (selectedClip.kind === "frames") {
                const image = loadedImages[selectedClip.src];
                const rawFrameIndex = Math.max(0, Math.floor(elapsed / Math.max(30, selectedClip.interval)));
                const frameIndex = selectedClip.loop
                    ? rawFrameIndex % selectedClip.frames.length
                    : Math.min(selectedClip.frames.length - 1, rawFrameIndex);
                const frame = selectedClip.frames[frameIndex];
                const width = Number(frame.w || 32);
                const height = Number(frame.h || 32);
                const scale = Math.max(1, Math.min((canvasSize.width - 100) / width, (canvasSize.height - 100) / height, 10));
                const destinationX = canvasSize.width / 2 - (width * scale) / 2 + selectedClip.dx * scale;
                const destinationY = canvasSize.height / 2 - (height * scale) / 2 + selectedClip.dy * scale;
                if (image) {
                    context.save();
                    if (frame.flipped) {
                        context.translate(destinationX + width * scale, destinationY);
                        context.scale(-1, 1);
                        context.drawImage(image, Number(frame.x || 0), Number(frame.y || 0), width, height, 0, 0, width * scale, height * scale);
                    }
                    else {
                        context.drawImage(image, Number(frame.x || 0), Number(frame.y || 0), width, height, destinationX, destinationY, width * scale, height * scale);
                    }
                    context.restore();
                }
                else {
                    context.strokeStyle = "#c47b59";
                    context.strokeRect(destinationX, destinationY, width * scale, height * scale);
                    context.fillStyle = "#edd8cb";
                    context.font = "12px system-ui";
                    context.fillText(tr("缺少图集 {source}", { source: selectedClip.src }), destinationX + 8, destinationY + 18);
                }
                if (showParticles && simulation) {
                    if (simDelta > 0) {
                        for (const emitter of selectedClip.emitters) {
                            if (emitter.freq > 0 &&
                                Math.random() < Math.min(1, emitter.freq * simDelta)) {
                                simulation.emit(emitter, particleLibrary, emitter.x - selectedClip.dx, emitter.y - selectedClip.dy);
                            }
                        }
                        simulation.tick(simDelta);
                    }
                    simulation.draw(context, {
                        originX: destinationX,
                        originY: destinationY,
                        scale,
                        images: loadedImages
                    });
                }
            }
            else {
                const sideImages = selectedClip.appearanceImages.filter((image) => image.side === selectedClip.side);
                const sourceImage = loadedImages[selectedClip.spritesheet];
                const poseParts = selectedClip.parts.map((part) => {
                    const image = sideImages.find((candidate) => candidate.part === part.name);
                    const x = part.x +
                        Math.cos((2 * Math.PI * (elapsed + part.rotationOffset)) /
                            part.rotationPeriod) *
                            part.rotationWidth;
                    const y = part.y +
                        Math.sin((2 * Math.PI * (elapsed + part.rotationOffset)) /
                            part.rotationPeriod) *
                            part.rotationHeight;
                    const angle = part.waveStart +
                        (part.waveEnd - part.waveStart) *
                            (0.5 -
                                0.5 *
                                    Math.cos(((elapsed + part.waveOffset) * 2 * Math.PI) /
                                        part.wavePeriod));
                    return { part, image, x, y, angle };
                });
                const positions = poseParts
                    .map((posedPart) => posedPart.image
                    ? {
                        minX: posedPart.x,
                        minY: posedPart.y,
                        maxX: posedPart.x + posedPart.image.w!,
                        maxY: posedPart.y + posedPart.image.h!
                    }
                    : null)
                    .filter((position): position is NonNullable<typeof position> => position !== null);
                const minX = Math.min(0, ...positions.map((position) => position.minX));
                const minY = Math.min(0, ...positions.map((position) => position.minY));
                const maxX = Math.max(selectedClip.width, ...positions.map((position) => position.maxX));
                const maxY = Math.max(selectedClip.height, ...positions.map((position) => position.maxY));
                const naturalWidth = Math.max(1, maxX - minX);
                const naturalHeight = Math.max(1, maxY - minY);
                const scale = Math.max(1, Math.min((canvasSize.width - 90) / naturalWidth, (canvasSize.height - 90) / naturalHeight, 8));
                const offsetX = canvasSize.width / 2 - (naturalWidth * scale) / 2;
                const offsetY = canvasSize.height / 2 - (naturalHeight * scale) / 2;
                for (const posedPart of poseParts) {
                    if (!sourceImage || !posedPart.image) {
                        continue;
                    }
                    const imageWidth = Number(posedPart.image.w || 1);
                    const imageHeight = Number(posedPart.image.h || 1);
                    context.save();
                    context.translate(offsetX +
                        (posedPart.x - minX + imageWidth / 2) * scale, offsetY +
                        (posedPart.y - minY + imageHeight / 2) * scale);
                    context.rotate(posedPart.angle);
                    context.drawImage(sourceImage, Number(posedPart.image.x || 0), Number(posedPart.image.y || 0), imageWidth, imageHeight, (-imageWidth * scale) / 2, (-imageHeight * scale) / 2, imageWidth * scale, imageHeight * scale);
                    context.restore();
                }
                if (showParticles && simulation) {
                    if (simDelta > 0) {
                        for (const posedPart of poseParts) {
                            if (!posedPart.image) {
                                continue;
                            }
                            const imageWidth = Number(posedPart.image.w || 1);
                            const imageHeight = Number(posedPart.image.h || 1);
                            const emitters = selectSkeletalEmitters(posedPart.image.emitters, posedPart.image.deadEmitters, selectedClip.label);
                            if (emitters.length === 0) {
                                continue;
                            }
                            const centerX = posedPart.x + imageWidth / 2;
                            const centerY = posedPart.y + imageHeight / 2;
                            const cosAngle = Math.cos(posedPart.angle);
                            const sinAngle = Math.sin(posedPart.angle);
                            for (const emitter of emitters) {
                                if (emitter.freq <= 0 ||
                                    Math.random() >= Math.min(1, emitter.freq * simDelta)) {
                                    continue;
                                }
                                const localX = emitter.x - imageWidth / 2;
                                const localY = emitter.y - imageHeight / 2;
                                const worldX = centerX + cosAngle * localX - sinAngle * localY;
                                const worldY = centerY + sinAngle * localX + cosAngle * localY;
                                simulation.emit(emitter, particleLibrary, worldX, worldY);
                            }
                        }
                        simulation.tick(simDelta);
                    }
                    simulation.draw(context, {
                        originX: offsetX - minX * scale,
                        originY: offsetY - minY * scale,
                        scale,
                        images: loadedImages
                    });
                }
            }
            if (playing) {
                animationFrameId = requestAnimationFrame(draw);
            }
        }
        animationFrameId = requestAnimationFrame(draw);
        return () => cancelAnimationFrame(animationFrameId);
    }, [
        canvasSize,
        loadedImages,
        particleLibrary,
        playing,
        resetToken,
        selectedClip,
        showParticles
    ]);
    return (<div className="modal-backdrop" onMouseDown={onClose}>
      <section className="animation-preview-modal" onMouseDown={(event) => event.stopPropagation()}>
        <div className="modal-header">
          <div>
            <span className="eyebrow">ANIMATION PREVIEW</span>
            <h3>
              {String(entityData.name || t("动画预览"))}
            </h3>
            <small>{entityType}</small>
          </div>
          <button className="icon-button" onClick={onClose} aria-label={t("关闭")}>
            <X size={17}/>
          </button>
        </div>

        {loading ? (<div className="center-state animation-preview-center">
            <LoaderCircle className="spin" size={28}/>
            <p>{t("正在读取动画与图集…")}</p>
          </div>) : loadError ? (<div className="empty-editor-state animation-preview-center">
            {loadError}
          </div>) : (<div className="animation-preview-layout" style={{
                gridTemplateColumns: `${clipColumns.widths[0]}px 6px minmax(0, 1fr)`,
                columnGap: 0
            }}>
            <aside className="animation-clip-list">
              <span className="eyebrow">CLIPS</span>
              {clips.map((clip) => (<button key={clip.id} className={clip.id === selectedClip?.id ? "active" : ""} onClick={() => {
                    setSelectedClipId(clip.id);
                    setResetToken((token) => token + 1);
                }}>
                  <strong>{clip.label}</strong>
                  <small>
                    {clip.kind === "frames"
                    ? t("{count} 帧", { count: clip.frames.length })
                    : t("{count} 部件 · {side}", {
                        count: clip.parts.length,
                        side: clip.side
                    })}
                  </small>
                </button>))}
            </aside>
            <ColumnResizer label={t("调整动画片段列表宽度")} onResize={(delta) => clipColumns.resizeBy(0, delta)} onReset={clipColumns.resetWidths}/>
            <div className="animation-stage-column">
              <div className="animation-stage checkerboard" ref={wrapperRef}>
                <canvas ref={canvasRef}/>
                <div className="animation-stage-label">
                  {selectedClip?.label}
                </div>
              </div>
              <div className="animation-controls">
                <button className="button button-compact" onClick={() => setPlaying((currentValue) => !currentValue)}>
                  {playing ? <Pause size={14}/> : <Play size={14}/>}
                  {playing ? t("暂停") : t("播放")}
                </button>
                <button className="button button-compact" onClick={() => setResetToken((token) => token + 1)}>
                  <RotateCcw size={14}/>
                  {t("重置")}
                </button>
                <button className={`button button-compact ${showParticles ? "button-active" : ""}`} title={t("显示或隐藏动画粒子效果")} aria-pressed={showParticles} onClick={() => setShowParticles((current) => !current)}>
                  <Flame size={14}/>
                  {t("粒子效果")}
                </button>
                <span>
                  {selectedClip?.kind === "frames"
                ? t("{interval} ms / 帧", {
                    interval: selectedClip.interval
                })
                : t("侧向 {side}", { side: selectedClip?.side || "-" })}
                  {activeEmitterTypes.length > 0 &&
                ` · ${t("粒子：{types}", {
                    types: activeEmitterTypes.join(", ")
                })}`}
                </span>
              </div>
            </div>
          </div>)}
      </section>
    </div>);
}
