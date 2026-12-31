import { useEffect, useMemo, useRef, useState } from "react";
import { Flame, LoaderCircle, Pause, Play, RotateCcw, Sparkles, Square } from "lucide-react";
import type { SpriteRect } from "../types";
import { EMPTY_PARTICLE_LIBRARY, ParticleSimulation, loadParticleLibrary, parseParticleEmitters, readStoredParticleVisibility, selectSkeletalEmitters, storeParticleVisibility, type ParticleEmitter, type ParticleLibrary } from "../lib/animationParticles";
import { translate as tr, useI18n } from "../lib/i18n";
import type { LocalizedText } from "../lib/moddingHelp";
import { pickLocalized } from "../lib/moddingHelp";
interface CrewPreviewProps {
    crewName?: string;
    liveEntity?: Record<string, unknown> | null;
}
interface CrewPartMotion {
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
    holdsResource: boolean;
}
interface CrewFrameClip {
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
interface CrewSkeletalImage extends SpriteRect {
    part: string;
    side: string;
    emitters: ParticleEmitter[];
    deadEmitters: ParticleEmitter[];
}
interface CrewSkeletalClip {
    id: string;
    label: string;
    kind: "skeletal";
    side: string;
    length: number;
    parts: CrewPartMotion[];
    drawOrder: string[];
    appearanceImages: CrewSkeletalImage[];
    spritesheet: string;
    width: number;
    height: number;
}
type CrewClip = CrewFrameClip | CrewSkeletalClip;
interface AnimationTypeInfo extends LocalizedText {
    once?: boolean;
}
const ANIMATION_TYPE_INFO: Record<string, AnimationTypeInfo> = {
    STANDING: { zh: "面向玩家站立", en: "Stand facing the player" },
    STANDING_LEFT: { zh: "朝左站立", en: "Stand facing left" },
    STANDING_RIGHT: { zh: "朝右站立", en: "Stand facing right" },
    WALK_LEFT: { zh: "向左行走", en: "Walk left" },
    WALK_RIGHT: { zh: "向右行走", en: "Walk right" },
    CLIMB: { zh: "攀爬梯子或上下移动", en: "Climb ladders up or down" },
    FALL: { zh: "失控坠落", en: "Uncontrolled fall" },
    JUMP_LEFT: { zh: "受控向左跳跃", en: "Controlled jump left" },
    JUMP_RIGHT: { zh: "受控向右跳跃", en: "Controlled jump right" },
    SHOOT_LEFT: { zh: "向左射击（单次）", en: "Shoot left (once)", once: true },
    SHOOT_RIGHT: { zh: "向右射击（单次）", en: "Shoot right (once)", once: true },
    REPAIR: { zh: "维修物件", en: "Repair something" },
    WORK: { zh: "操作机械", en: "Operate machinery" },
    GIVE_LEFT: { zh: "向左递交物品（单次）", en: "Give an item to the left (once)", once: true },
    GIVE_RIGHT: { zh: "向右递交物品（单次）", en: "Give an item to the right (once)", once: true },
    HANG_IN_THERE: { zh: "抓附在舰船外表面", en: "Cling to the outside hull" },
    CLIMB_SIDEWAYS: { zh: "沿舰船外侧横向攀爬", en: "Climb sideways along the outside hull" },
    INJURED: { zh: "受伤失去行动能力但未死亡", en: "Injured but alive" },
    HAPPY: { zh: "己方获胜时的情绪", en: "Happy when the crew's side wins" },
    SAD: { zh: "己方失败时的情绪", en: "Sad when the crew's side loses" },
    COLLAPSE: { zh: "从站立倒下（单次）", en: "Collapse from standing (once)", once: true },
    SHOT_FROM_LEFT: { zh: "被来自左侧的攻击击中（单次）", en: "Hit from the left (once)", once: true },
    SHOT_FROM_RIGHT: { zh: "被来自右侧的攻击击中（单次）", en: "Hit from the right (once)", once: true },
    WALK_LEFT_ARMED: { zh: "持械向左行走", en: "Walk left armed" },
    WALK_RIGHT_ARMED: { zh: "持械向右行走", en: "Walk right armed" },
    STANDING_ARMED: { zh: "持械站岗", en: "Stand guard armed" },
    DEAD: { zh: "死亡或损毁", en: "Dead or destroyed" },
    FLY_LEFT: { zh: "向左飞行", en: "Fly left" },
    FLY_RIGHT: { zh: "向右飞行", en: "Fly right" },
    FLY_DEAD_LEFT: { zh: "死亡后向左坠落", en: "Dead, falling left" },
    FLY_DEAD_RIGHT: { zh: "死亡后向右坠落", en: "Dead, falling right" },
    FLY_INJURED_LEFT: { zh: "受伤向左飞行", en: "Injured, flying left" },
    FLY_INJURED_RIGHT: { zh: "受伤向右飞行", en: "Injured, flying right" },
    CARRIED: { zh: "被携带状态", en: "Carried" },
    DROWNING: { zh: "溺水中", en: "Drowning" },
    DROWNED: { zh: "已溺水", en: "Drowned" }
};
const ANIMATION_ORDER = Object.keys(ANIMATION_TYPE_INFO);
function animationInfo(label: string): AnimationTypeInfo | undefined {
    return ANIMATION_TYPE_INFO[label];
}
function asObject(value: unknown): Record<string, unknown> | null {
    return value && typeof value === "object" && !Array.isArray(value)
        ? (value as Record<string, unknown>)
        : null;
}
function collectClipEmitterTypes(clips: CrewClip[]): string[] {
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
function clipEmitterTypes(clip: CrewClip | null): string[] {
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
function makeFrameClips(frameAnimations: Record<string, unknown>): CrewFrameClip[] {
    const clips: CrewFrameClip[] = [];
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
function makeSkeletalClips(bundle: Record<string, unknown>, appearance: Record<string, unknown>, bodyPlan: Record<string, unknown> | null): CrewSkeletalClip[] {
    const images = Array.isArray(appearance.images)
        ? appearance.images
            .map(asObject)
            .filter((image): image is Record<string, unknown> => image !== null)
            .map((image) => ({
            src: typeof appearance.spritesheet === "string" ? appearance.spritesheet : "",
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
    const clips: CrewSkeletalClip[] = [];
    bundle.animations
        .map(asObject)
        .filter((animation): animation is Record<string, unknown> => animation !== null)
        .forEach((animation) => {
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
                waveEnd: Number(part.wEnd || 0),
                holdsResource: part.holdsResource === true
            }))
            : [];
        const animationType = String(animation.type || "UNKNOWN");
        const side = String(animation.side || "FRONT");
        const sideOrder = bodyPlan && Array.isArray(bodyPlan[side])
            ? (bodyPlan[side] as unknown[])
                .filter((name): name is string => typeof name === "string")
            : [];
        const drawOrder = sideOrder.length > 0
            ? sideOrder
            : parts.map((part) => part.name);
        clips.push({
            id: `skeletal:${animationType}`,
            label: animationType,
            kind: "skeletal",
            side,
            length: Math.max(0, Number(animation.length || 0)),
            parts,
            drawOrder,
            appearanceImages: images,
            spritesheet,
            width: Number(bundle.width || 100),
            height: Number(bundle.height || 120)
        });
    });
    return clips;
}
export default function CrewPreview({ crewName = "", liveEntity }: CrewPreviewProps) {
    const { language, t } = useI18n();
    const pick = (text: LocalizedText) => pickLocalized(text, language === "en" ? "en" : "zh");
    const canvasRef = useRef<HTMLCanvasElement>(null);
    const wrapperRef = useRef<HTMLDivElement>(null);
    const elapsedRef = useRef(0);
    const lastFrameRef = useRef(0);
    const simulationRef = useRef<ParticleSimulation | null>(null);
    if (!simulationRef.current) {
        simulationRef.current = new ParticleSimulation();
    }
    const [selectedLookName, setSelectedLookName] = useState("");
    const [appearanceData, setAppearanceData] = useState<Record<string, unknown> | null>(null);
    const [bundleData, setBundleData] = useState<Record<string, unknown> | null>(null);
    const [bodyPlanData, setBodyPlanData] = useState<Record<string, unknown> | null>(null);
    const [clips, setClips] = useState<CrewClip[]>([]);
    const [selectedClipId, setSelectedClipId] = useState("");
    const [loading, setLoading] = useState(true);
    const [loadError, setLoadError] = useState("");
    const [assetUrls, setAssetUrls] = useState<Record<string, string>>({});
    const [loadedImages, setLoadedImages] = useState<Record<string, HTMLImageElement>>({});
    const [particleLibrary, setParticleLibrary] = useState<ParticleLibrary>(EMPTY_PARTICLE_LIBRARY);
    const [playing, setPlaying] = useState(true);
    const [speed, setSpeed] = useState(1);
    const [showBounds, setShowBounds] = useState(true);
    const [showParticles, setShowParticles] = useState(readStoredParticleVisibility);
    const [resetToken, setResetToken] = useState(0);
    const [canvasSize, setCanvasSize] = useState({ width: 640, height: 360 });
    const lookNames = useMemo(() => {
        const entity = liveEntity || {};
        if (Array.isArray(entity.animLooks)) {
            return entity.animLooks.filter((value): value is string => typeof value === "string");
        }
        if (typeof entity.animLook === "string" && entity.animLook !== "") {
            return [entity.animLook];
        }
        return [];
    }, [liveEntity]);
    const lookKey = lookNames.join("|");
    useEffect(() => {
        if (!lookNames.includes(selectedLookName)) {
            setSelectedLookName(lookNames[0] || "");
        }
    }, [lookKey, lookNames, selectedLookName]);
    useEffect(() => {
        let isCancelled = false;
        setLoading(true);
        setLoadError("");
        setClips([]);
        setParticleLibrary(EMPTY_PARTICLE_LIBRARY);
        setAppearanceData(null);
        setBundleData(null);
        setBodyPlanData(null);
        async function loadClips() {
            if (!selectedLookName) {
                throw new Error(tr("该船员没有 animLook 或 animLooks 动画外观引用。"));
            }
            const appearance = await window.acbricStudio.findEntity("AnimationAppearance", selectedLookName);
            if (!appearance) {
                throw new Error(tr("没有找到动画外观 {name}。", { name: selectedLookName }));
            }
            let bundle: Record<string, unknown> | null = null;
            let bodyPlan: Record<string, unknown> | null = null;
            if (typeof appearance.bundle === "string" && appearance.bundle !== "") {
                bundle = await window.acbricStudio.findEntity("AnimationBundle", appearance.bundle);
                if (bundle && typeof bundle.bodyPlan === "string" && bundle.bodyPlan !== "") {
                    bodyPlan = await window.acbricStudio.findEntity("BodyPlan", bundle.bodyPlan);
                }
            }
            const frameAnimations = asObject(appearance.frameAnimations);
            let nextClips: CrewClip[] = [];
            if (frameAnimations) {
                nextClips = makeFrameClips(frameAnimations);
            }
            else if (bundle) {
                nextClips = makeSkeletalClips(bundle, appearance, bodyPlan);
            }
            if (nextClips.length === 0) {
                throw new Error(tr("该动画外观中没有可预览的动画。"));
            }
            const library = await loadParticleLibrary(collectClipEmitterTypes(nextClips));
            if (isCancelled) {
                return;
            }
            setAppearanceData(appearance);
            setBundleData(bundle);
            setBodyPlanData(bodyPlan);
            setParticleLibrary(library);
            setClips(nextClips);
            const sorted = sortClips(nextClips);
            setSelectedClipId(sorted[0]?.id || nextClips[0].id);
        }
        loadClips()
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
    }, [selectedLookName, crewName]);
    const sortedClips = useMemo(() => sortClips(clips), [clips]);
    const selectedClip = clips.find((clip) => clip.id === selectedClipId) || sortedClips[0] || null;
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
        Promise.all(assetSourceNames.map(async (sourceName) => [
            sourceName,
            await window.acbricStudio.resolveAsset(sourceName)
        ]))
            .then((entries) => {
            if (!isCancelled) {
                setAssetUrls(Object.fromEntries(entries));
            }
        })
            .catch(() => undefined);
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
        const wrapper = wrapperRef.current;
        if (!wrapper) {
            return;
        }
        function measure() {
            const target = wrapperRef.current;
            if (!target) {
                return;
            }
            const rect = target.getBoundingClientRect();
            if (rect.width > 0 && rect.height > 0) {
                setCanvasSize({
                    width: Math.max(300, rect.width),
                    height: Math.max(240, rect.height)
                });
            }
        }
        measure();
        const observer = new ResizeObserver(measure);
        observer.observe(wrapper);
        window.addEventListener("resize", measure);
        return () => {
            observer.disconnect();
            window.removeEventListener("resize", measure);
        };
    }, [loading, loadError]);
    useEffect(() => {
        elapsedRef.current = 0;
        lastFrameRef.current = 0;
        simulationRef.current?.reset();
    }, [selectedClip?.id, resetToken]);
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
        lastFrameRef.current = performance.now();
        function draw(now: number) {
            context.clearRect(0, 0, canvasSize.width, canvasSize.height);
            const delta = Math.min(100, Math.max(0, now - lastFrameRef.current));
            lastFrameRef.current = now;
            const scaledDelta = delta * speed;
            if (playing) {
                elapsedRef.current += scaledDelta;
            }
            const simDelta = playing ? scaledDelta : 0;
            const elapsed = elapsedRef.current;
            if (!selectedClip) {
                return;
            }
            if (selectedClip.kind === "frames") {
                const frameDuration = Math.max(16, selectedClip.interval);
                const frameCount = selectedClip.frames.length;
                const cycle = frameCount * frameDuration + (selectedClip.loop ? 0 : 700);
                const localElapsed = selectedClip.loop
                    ? elapsed
                    : elapsed % cycle;
                const rawFrameIndex = Math.floor(localElapsed / frameDuration);
                const frameIndex = selectedClip.loop
                    ? rawFrameIndex % frameCount
                    : Math.min(frameCount - 1, rawFrameIndex);
                const frame = selectedClip.frames[frameIndex];
                const width = Number(frame.w || 32);
                const height = Number(frame.h || 32);
                const scale = Math.max(1, Math.min((canvasSize.width - 70) / width, (canvasSize.height - 70) / height, 12));
                const destinationX = canvasSize.width / 2 - (width * scale) / 2 + selectedClip.dx * scale;
                const destinationY = canvasSize.height / 2 - (height * scale) / 2 + selectedClip.dy * scale;
                const image = loadedImages[selectedClip.src];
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
                if (showBounds) {
                    context.save();
                    context.setLineDash([5, 4]);
                    context.strokeStyle = "rgba(120, 220, 232, 0.65)";
                    context.lineWidth = 1;
                    context.strokeRect(destinationX, destinationY, width * scale, height * scale);
                    context.restore();
                }
            }
            else {
                const clipLength = selectedClip.length;
                const cycle = clipLength > 0 ? clipLength + 650 : 0;
                const animTime = clipLength > 0
                    ? Math.min(clipLength, elapsed % cycle)
                    : elapsed;
                const sideImages = selectedClip.appearanceImages.filter((image) => image.side === selectedClip.side);
                const sourceImage = loadedImages[selectedClip.spritesheet];
                const posedByPart = new Map(selectedClip.parts.map((part) => {
                    const x = part.x +
                        Math.cos((2 * Math.PI * (animTime + part.rotationOffset)) /
                            part.rotationPeriod) *
                            part.rotationWidth;
                    const y = part.y +
                        Math.sin((2 * Math.PI * (animTime + part.rotationOffset)) /
                            part.rotationPeriod) *
                            part.rotationHeight;
                    const angle = part.waveStart +
                        (part.waveEnd - part.waveStart) *
                            (0.5 -
                                0.5 *
                                    Math.cos(((animTime + part.waveOffset) * 2 * Math.PI) /
                                        part.wavePeriod));
                    const image = sideImages.find((candidate) => candidate.part === part.name);
                    return [
                        part.name,
                        { part, image, x, y, angle }
                    ] as const;
                }));
                const poseParts = selectedClip.drawOrder
                    .map((partName) => posedByPart.get(partName))
                    .filter((posed): posed is NonNullable<typeof posed> => posed !== undefined);
                const positions = poseParts
                    .map((posedPart) => posedPart.image
                    ? {
                        minX: posedPart.x,
                        minY: posedPart.y,
                        maxX: posedPart.x + Number(posedPart.image.w || 1),
                        maxY: posedPart.y + Number(posedPart.image.h || 1)
                    }
                    : null)
                    .filter((position): position is NonNullable<typeof position> => position !== null);
                const minX = Math.min(0, ...positions.map((position) => position.minX));
                const minY = Math.min(0, ...positions.map((position) => position.minY));
                const maxX = Math.max(selectedClip.width, ...positions.map((position) => position.maxX));
                const maxY = Math.max(selectedClip.height, ...positions.map((position) => position.maxY));
                const naturalWidth = Math.max(1, maxX - minX);
                const naturalHeight = Math.max(1, maxY - minY);
                const scale = Math.max(1, Math.min((canvasSize.width - 80) / naturalWidth, (canvasSize.height - 80) / naturalHeight, 10));
                const offsetX = canvasSize.width / 2 - (naturalWidth * scale) / 2;
                const offsetY = canvasSize.height / 2 - (naturalHeight * scale) / 2;
                if (showBounds && selectedClip.width > 0 && selectedClip.height > 0) {
                    context.save();
                    context.setLineDash([5, 4]);
                    context.strokeStyle = "rgba(120, 220, 232, 0.6)";
                    context.lineWidth = 1;
                    context.strokeRect(offsetX - minX * scale, offsetY - minY * scale, selectedClip.width * scale, selectedClip.height * scale);
                    context.restore();
                }
                for (const posedPart of poseParts) {
                    if (!posedPart.image) {
                        continue;
                    }
                    const imageWidth = Number(posedPart.image.w || 1);
                    const imageHeight = Number(posedPart.image.h || 1);
                    const centerX = offsetX + (posedPart.x - minX + imageWidth / 2) * scale;
                    const centerY = offsetY + (posedPart.y - minY + imageHeight / 2) * scale;
                    if (sourceImage) {
                        context.save();
                        context.translate(centerX, centerY);
                        context.rotate(posedPart.angle);
                        context.drawImage(sourceImage, Number(posedPart.image.x || 0), Number(posedPart.image.y || 0), imageWidth, imageHeight, (-imageWidth * scale) / 2, (-imageHeight * scale) / 2, imageWidth * scale, imageHeight * scale);
                        context.restore();
                    }
                    else {
                        context.strokeStyle = "#c47b59";
                        context.strokeRect(centerX - (imageWidth * scale) / 2, centerY - (imageHeight * scale) / 2, imageWidth * scale, imageHeight * scale);
                    }
                    if (posedPart.part.holdsResource) {
                        const markerSize = Math.max(4, Math.min(9, 3 * scale));
                        const markerX = centerX;
                        const markerY = offsetY + (posedPart.y - minY + imageHeight) * scale - markerSize / 2;
                        context.save();
                        context.fillStyle = "#ffd866";
                        context.strokeStyle = "#221f22";
                        context.lineWidth = 1;
                        context.fillRect(markerX - markerSize / 2, markerY - markerSize / 2, markerSize, markerSize);
                        context.strokeRect(markerX - markerSize / 2, markerY - markerSize / 2, markerSize, markerSize);
                        context.restore();
                    }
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
                if (!sourceImage) {
                    context.fillStyle = "#edd8cb";
                    context.font = "12px system-ui";
                    context.fillText(tr("未找到图集 {name}", { name: selectedClip.spritesheet }), 16, 24);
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
        showBounds,
        showParticles,
        speed
    ]);
    const activeInfo = selectedClip ? animationInfo(selectedClip.label) : undefined;
    const activeDescription = activeInfo ? pick(activeInfo) : "";
    const appearanceName = typeof appearanceData?.name === "string" ? appearanceData.name : "";
    const bundleName = typeof appearanceData?.bundle === "string"
        ? appearanceData.bundle
        : typeof bundleData?.name === "string"
            ? bundleData.name
            : "";
    const bodyPlanName = typeof bundleData?.bodyPlan === "string"
        ? bundleData.bodyPlan
        : typeof bodyPlanData?.name === "string"
            ? bodyPlanData.name
            : "";
    const frameBoundingBoxWidth = Number(appearanceData?.frameAnimationBoundingBoxWidth || 0);
    const frameBoundingBoxHeight = Number(appearanceData?.frameAnimationBoundingBoxHeight || 0);
    const sheetsUsed = assetSourceNames.join(", ");
    const nonLoopingClip = selectedClip
        ? selectedClip.kind === "frames"
            ? !selectedClip.loop
            : selectedClip.length > 0
        : false;
    return (<div className="module-preview-panel crew-preview-panel">
      <div className="module-preview-heading">
        <div>
          <span className="eyebrow">CREW ANIMATION PREVIEW</span>
          <h3>{t("船员动画预览")}</h3>
          <p>
            {crewName || appearanceName || t("未命名")}
            {" · "}
            {t("{looks} 个动画外观 · {clips} 个动画", {
            looks: lookNames.length,
            clips: clips.length
        })}
          </p>
        </div>
        <div className="module-preview-actions">
          <label className="crew-preview-speed" title={t("播放速度")}>
            <select value={speed} aria-label={t("播放速度")} onChange={(event) => setSpeed(Number(event.target.value))}>
              {[0.25, 0.5, 1, 1.5, 2].map((option) => (<option value={option} key={option}>
                  {option}x
                </option>))}
            </select>
          </label>
          <button className={`button button-compact ${showBounds ? "button-active" : ""}`} title={t("显示或隐藏动画判定框")} aria-pressed={showBounds} onClick={() => setShowBounds((current) => !current)}>
            <Square size={13}/>
            {t("判定框")}
          </button>
          <button className={`button button-compact ${showParticles ? "button-active" : ""}`} title={t("显示或隐藏动画粒子效果")} aria-pressed={showParticles} onClick={() => setShowParticles((current) => !current)}>
            <Flame size={13}/>
            {t("粒子效果")}
          </button>
          <button className="button button-compact" onClick={() => {
            setResetToken((token) => token + 1);
            setPlaying(true);
        }}>
            <RotateCcw size={14}/>
            {t("重置")}
          </button>
          <button className="button button-compact" onClick={() => setPlaying((current) => !current)}>
            {playing ? <Pause size={14}/> : <Play size={14}/>}
            {playing ? t("暂停") : t("播放")}
          </button>
        </div>
      </div>

      {lookNames.length > 1 && (<div className="module-bonus-panel crew-look-panel">
          <div className="module-bonus-head">
            <span className="module-bonus-title">
              <Sparkles size={12}/>
              {t("动画外观（animLook / animLooks）")}
            </span>
            <span className="module-bonus-empty">
              {t("每个船员随机使用其中一个外观")}
            </span>
          </div>
          <div className="module-bonus-list">
            {lookNames.map((name) => (<label className={`module-bonus-toggle ${name === selectedLookName ? "is-checked" : ""}`} key={name} title={name}>
                <input type="radio" name="crew-animation-look" checked={name === selectedLookName} onChange={() => setSelectedLookName(name)}/>
                <span>{name}</span>
              </label>))}
          </div>
        </div>)}

      {loading ? (<div className="center-state crew-preview-center">
          <LoaderCircle className="spin" size={26}/>
          <p>{t("正在读取动画外观、动画包与图集…")}</p>
        </div>) : loadError ? (<div className="empty-editor-state crew-preview-center">
          <p>{loadError}</p>
          {lookNames.length === 0 && (<p className="crew-preview-empty-hint">
              {t("请先在该 CrewType 的 animLook 或 animLooks 中填写 AnimationAppearance 名称。")}
            </p>)}
        </div>) : (<>
          <div className="crew-preview-clip-panel">
            <div className="crew-preview-clip-head">
              <span className="eyebrow">ANIMATION CLIPS</span>
              <small>{t("{count} 个动画片段", { count: sortedClips.length })}</small>
            </div>
            <div className="crew-preview-clips" role="listbox">
              {sortedClips.map((clip) => {
                const info = animationInfo(clip.label);
                const isNonLooping = clip.kind === "frames" ? !clip.loop : clip.length > 0;
                return (<button type="button" role="option" aria-selected={clip.id === selectedClip?.id} key={clip.id} className={`crew-preview-clip ${clip.id === selectedClip?.id ? "active" : ""}`} title={info ? pick(info) : clip.label} onClick={() => {
                        setSelectedClipId(clip.id);
                        setResetToken((token) => token + 1);
                    }}>
                    <strong>
                      {clip.label}
                      {isNonLooping && <em>{t("单次")}</em>}
                    </strong>
                    <span>{info ? pick(info) : clip.label}</span>
                    <small>
                      {clip.kind === "frames"
                        ? t("{count} 帧 · {interval} ms", {
                            count: clip.frames.length,
                            interval: clip.interval
                        })
                        : t("{count} 部件 · {side}", {
                            count: clip.parts.length,
                            side: clip.side
                        })}
                    </small>
                  </button>);
            })}
            </div>
          </div>

          <div className="module-preview-canvas-shell crew-preview-canvas-shell" ref={wrapperRef}>
            <canvas ref={canvasRef} className="crew-preview-canvas"/>
            <div className="module-preview-source">
              {selectedClip?.label || ""}
              {selectedClip?.kind === "skeletal"
                ? ` · ${selectedClip.side}`
                : ""}
            </div>
          </div>

          <div className="crew-preview-caption">
            <div>
              <strong>{selectedClip?.label || ""}</strong>
              {activeDescription && <span>{activeDescription}</span>}
            </div>
            <small>
              {nonLoopingClip ? t("单次播放，结束后短暂停留再重播") : t("循环播放")}
              {" · "}
              {t("速度 {speed}x", { speed })}
            </small>
          </div>

          <div className="module-preview-details">
            <span>
              <small>{t("动画外观")}</small>
              <strong>{selectedLookName || t("无")}</strong>
            </span>
            <span>
              <small>{t("动画系统")}</small>
              <strong>
                {selectedClip?.kind === "frames"
                ? t("逐帧动画")
                : t("身体部件动画")}
              </strong>
            </span>
            <span>
              <small>{t("当前片段")}</small>
              <strong>
                {selectedClip?.kind === "skeletal"
                ? `${selectedClip.side} · ${selectedClip.length > 0
                    ? t("{ms} ms", { ms: selectedClip.length })
                    : t("循环")}`
                : t("{interval} ms / 帧", {
                    interval: selectedClip?.interval || 0
                })}
              </strong>
            </span>
            <span>
              <small>{t("判定框")}</small>
              <strong>
                {selectedClip?.kind === "skeletal"
                ? `${selectedClip.width} × ${selectedClip.height} px`
                : frameBoundingBoxWidth > 0 && frameBoundingBoxHeight > 0
                    ? `${frameBoundingBoxWidth} × ${frameBoundingBoxHeight} px`
                    : t("未定义")}
              </strong>
            </span>
          </div>

          <div className="crew-preview-info">
            <span>
              <small>{t("动画包")}</small>
              <strong>{bundleName || t("无")}</strong>
            </span>
            <span>
              <small>{t("身体计划")}</small>
              <strong>{bodyPlanName || t("无")}</strong>
            </span>
            <span>
              <small>{t("图集")}</small>
              <strong>{sheetsUsed || t("无")}</strong>
            </span>
            {activeEmitterTypes.length > 0 && (<span>
                <small>{t("粒子发射器")}</small>
                <strong title={activeEmitterTypes.join(", ")}>
                  {activeEmitterTypes.join(", ")}
                </strong>
              </span>)}
          </div>

          <p className="module-preview-note">
            {t("船员动画预览按 BodyPlan 绘制顺序、AnimationBundle 部件运动、AnimationAppearance 图集与 ParticleType 粒子定义还原；黄色方块表示 holdsResource 部件，虚线框为判定框。emitters / deadEmitters 的粒子发射（如 flame、fire、smoke）为近似回放，音效、动态光照与游戏内碰撞/物理仍以游戏加载结果为准。")}
          </p>
        </>)}
    </div>);
}
function clipOrder(label: string): number {
    const index = ANIMATION_ORDER.indexOf(label);
    return index === -1 ? ANIMATION_ORDER.length : index;
}
function sortClips<T extends CrewClip>(clips: T[]): T[] {
    return [...clips].sort((left, right) => clipOrder(left.label) - clipOrder(right.label));
}
