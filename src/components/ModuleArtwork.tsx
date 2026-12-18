import { useEffect, useMemo, useRef, useState } from "react";
import type { ModulePreviewDefinition, SpriteRect } from "../types";
import { translate as tr } from "../lib/i18n";
type RenderMode = "sprite" | "bump";
interface ModuleArtworkProps {
    definition: ModulePreviewDefinition | null;
    animationTime: number;
    renderMode: RenderMode;
    compact?: boolean;
    showGrid?: boolean;
    className?: string;
}
interface CanvasSize {
    width: number;
    height: number;
}
const imagePromises = new Map<string, Promise<HTMLImageElement | null>>();
const bumpCanvasCache = new Map<string, HTMLCanvasElement>();
function loadImage(url: string): Promise<HTMLImageElement | null> {
    if (!url) {
        return Promise.resolve(null);
    }
    if (!imagePromises.has(url)) {
        imagePromises.set(url, new Promise((resolve) => {
            const image = new Image();
            image.onload = () => resolve(image);
            image.onerror = () => resolve(null);
            image.src = url;
        }));
    }
    return imagePromises.get(url)!;
}
function activeFrame(frames: SpriteRect[] | undefined, fallback: SpriteRect | null, interval: number, animationTime: number): SpriteRect | null {
    if (frames && frames.length > 0) {
        return frames[Math.floor(animationTime / Math.max(50, interval)) % frames.length];
    }
    return fallback;
}
function drawCroppedImage(context: CanvasRenderingContext2D, image: HTMLImageElement, frame: SpriteRect, destinationX: number, destinationY: number, destinationWidth: number, destinationHeight: number, flipped: boolean) {
    context.save();
    if (flipped) {
        context.translate(destinationX + destinationWidth, destinationY);
        context.scale(-1, 1);
        context.drawImage(image, Number(frame.x || 0), Number(frame.y || 0), Number(frame.w || 1), Number(frame.h || 1), 0, 0, destinationWidth, destinationHeight);
    }
    else {
        context.drawImage(image, Number(frame.x || 0), Number(frame.y || 0), Number(frame.w || 1), Number(frame.h || 1), destinationX, destinationY, destinationWidth, destinationHeight);
    }
    context.restore();
}
function renderBumpShadedSprite(spriteImage: HTMLImageElement, bumpImage: HTMLImageElement, frame: SpriteRect, flipped: boolean, width: number, height: number): HTMLCanvasElement | null {
    const integerWidth = Math.max(1, Math.round(width));
    const integerHeight = Math.max(1, Math.round(height));
    const spriteCanvas = document.createElement("canvas");
    const bumpCanvas = document.createElement("canvas");
    spriteCanvas.width = integerWidth;
    spriteCanvas.height = integerHeight;
    bumpCanvas.width = integerWidth;
    bumpCanvas.height = integerHeight;
    const spriteContext = spriteCanvas.getContext("2d");
    const bumpContext = bumpCanvas.getContext("2d");
    if (!spriteContext || !bumpContext) {
        return null;
    }
    spriteContext.imageSmoothingEnabled = false;
    bumpContext.imageSmoothingEnabled = false;
    drawCroppedImage(spriteContext, spriteImage, frame, 0, 0, integerWidth, integerHeight, flipped);
    drawCroppedImage(bumpContext, bumpImage, frame, 0, 0, integerWidth, integerHeight, flipped);
    const spriteData = spriteContext.getImageData(0, 0, integerWidth, integerHeight);
    const bumpData = bumpContext.getImageData(0, 0, integerWidth, integerHeight);
    const spritePixels = spriteData.data;
    const bumpPixels = bumpData.data;
    for (let index = 0; index < spritePixels.length; index += 4) {
        if (spritePixels[index + 3] === 0) {
            continue;
        }
        const bumpX = bumpPixels[index] / 255;
        const bumpY = bumpPixels[index + 1] / 255;
        const bumpHeight = bumpPixels[index + 2] / 255;
        const leftLight = Math.max(bumpY - 0.32, 0) * 2 * bumpHeight;
        const rightLight = Math.max(0.68 - bumpY, 0) * 2 * bumpHeight;
        const topLight = Math.max(bumpX - 0.32, 0) * 2 * bumpHeight;
        const bottomLight = Math.max(0.68 - bumpX, 0) * 2 * bumpHeight;
        const ambient = 0.82 + bumpHeight * 0.18;
        const redLight = leftLight * 1.12 +
            topLight * 1.02 +
            rightLight * 0.82 +
            bottomLight * 0.7;
        const greenLight = leftLight * 1.02 +
            topLight * 1.06 +
            rightLight * 0.94 +
            bottomLight * 0.8;
        const blueLight = leftLight * 0.86 +
            topLight * 1.02 +
            rightLight * 1.16 +
            bottomLight * 0.92;
        spritePixels[index] = Math.min(255, spritePixels[index] * ambient + redLight * 52);
        spritePixels[index + 1] = Math.min(255, spritePixels[index + 1] * ambient + greenLight * 48);
        spritePixels[index + 2] = Math.min(255, spritePixels[index + 2] * ambient + blueLight * 44);
    }
    spriteContext.putImageData(spriteData, 0, 0);
    return spriteCanvas;
}
export default function ModuleArtwork({ definition, animationTime, renderMode, compact = false, showGrid = true, className = "" }: ModuleArtworkProps) {
    const wrapperRef = useRef<HTMLDivElement>(null);
    const canvasRef = useRef<HTMLCanvasElement>(null);
    const [canvasSize, setCanvasSize] = useState<CanvasSize>({
        width: compact ? 180 : 640,
        height: compact ? 120 : 420
    });
    const [loadedImages, setLoadedImages] = useState<Record<string, HTMLImageElement | null>>({});
    const appearance = definition?.appearance || null;
    const weaponAppearance = definition?.weaponAppearance || null;
    const spriteSource = appearance?.src || "";
    const barrelAnimation = weaponAppearance?.barrelAnimation;
    const barrelFrame = activeFrame(barrelAnimation?.frames, weaponAppearance?.barrel || null, Number(barrelAnimation?.interval || 160), animationTime);
    const sourceUrls = useMemo(() => {
        const urls: Record<string, string> = {
            ...(definition?.assetUrls || {})
        };
        if (spriteSource && definition?.spriteUrl && !urls[spriteSource]) {
            urls[spriteSource] = definition.spriteUrl;
        }
        if (barrelFrame?.src &&
            definition?.assetUrls?.[barrelFrame.src]) {
            urls[barrelFrame.src] =
                definition.assetUrls[barrelFrame.src];
        }
        return urls;
    }, [
        barrelFrame?.src,
        definition?.assetUrls,
        definition?.spriteUrl,
        spriteSource
    ]);
    const bumpSourceUrls = useMemo(() => {
        const urls: Record<string, string> = {
            ...(definition?.bumpUrls || {})
        };
        if (spriteSource &&
            definition?.bumpUrl &&
            !urls[spriteSource]) {
            urls[spriteSource] = definition.bumpUrl;
        }
        return urls;
    }, [
        definition?.bumpUrl,
        definition?.bumpUrls,
        spriteSource
    ]);
    useEffect(() => {
        let isCancelled = false;
        Promise.all([
            ...Object.entries(sourceUrls).map(async ([sourceName, url]) => [
                sourceName,
                await loadImage(url)
            ] as const),
            ...Object.entries(bumpSourceUrls).map(async ([sourceName, url]) => [
                `__bump__:${sourceName}`,
                await loadImage(url)
            ] as const)
        ]).then((entries) => {
            if (!isCancelled) {
                setLoadedImages(Object.fromEntries(entries));
            }
        });
        return () => {
            isCancelled = true;
        };
    }, [bumpSourceUrls, sourceUrls]);
    useEffect(() => {
        const wrapper = wrapperRef.current;
        if (!wrapper) {
            return;
        }
        const observer = new ResizeObserver((entries) => {
            const entry = entries[0];
            if (!entry) {
                return;
            }
            setCanvasSize({
                width: Math.max(compact ? 100 : 320, entry.contentRect.width),
                height: Math.max(compact ? 74 : 280, entry.contentRect.height)
            });
        });
        observer.observe(wrapper);
        return () => observer.disconnect();
    }, [compact]);
    useEffect(() => {
        const canvas = canvasRef.current;
        if (!canvas) {
            return;
        }
        const pixelRatio = window.devicePixelRatio || 1;
        canvas.width = Math.round(canvasSize.width * pixelRatio);
        canvas.height = Math.round(canvasSize.height * pixelRatio);
        canvas.style.width = `${canvasSize.width}px`;
        canvas.style.height = `${canvasSize.height}px`;
        const context = canvas.getContext("2d");
        if (!context) {
            return;
        }
        context.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
        context.clearRect(0, 0, canvasSize.width, canvasSize.height);
        context.imageSmoothingEnabled = false;
        if (!definition || !appearance) {
            context.fillStyle = "rgba(225, 232, 231, 0.72)";
            context.font = `${compact ? 11 : 13}px system-ui`;
            context.fillText(tr("无可绘制外观"), 18, 28);
            return;
        }
        const tileSize = 16;
        const moduleWidth = Math.max(1, definition.width) * tileSize;
        const moduleHeight = Math.max(1, definition.height) * tileSize;
        const availableWidth = canvasSize.width - (compact ? 30 : 110);
        const availableHeight = canvasSize.height - (compact ? 34 : 110);
        const scale = Math.max(0.35, Math.min(availableWidth / moduleWidth, availableHeight / moduleHeight, compact ? 4 : 12));
        const displayWidth = moduleWidth * scale;
        const displayHeight = moduleHeight * scale;
        const destinationX = (canvasSize.width - displayWidth) / 2;
        const destinationY = (canvasSize.height - displayHeight) / 2;
        if (showGrid && !compact) {
            context.strokeStyle = "rgba(126, 149, 162, 0.13)";
            context.lineWidth = 1;
            for (let x = 0; x <= definition.width; x += 1) {
                const gridX = destinationX + x * tileSize * scale;
                context.beginPath();
                context.moveTo(Math.round(gridX) + 0.5, destinationY);
                context.lineTo(Math.round(gridX) + 0.5, destinationY + displayHeight);
                context.stroke();
            }
            for (let y = 0; y <= definition.height; y += 1) {
                const gridY = destinationY + y * tileSize * scale;
                context.beginPath();
                context.moveTo(destinationX, Math.round(gridY) + 0.5);
                context.lineTo(destinationX + displayWidth, Math.round(gridY) + 0.5);
                context.stroke();
            }
        }
        const frames = appearance.frames || [];
        const frame = activeFrame(frames, appearance, Number(appearance.interval || 300), animationTime);
        const spriteImage = spriteSource
            ? loadedImages[spriteSource]
            : null;
        const bumpImage = spriteSource
            ? loadedImages[`__bump__:${spriteSource}`]
            : null;
        if (frame && spriteImage) {
            const sourceRect: SpriteRect = {
                src: spriteSource,
                x: Number(frame.x || 0) * tileSize,
                y: Number(frame.y || 0) * tileSize,
                w: Number(frame.w || definition.width) * tileSize,
                h: Number(frame.h || definition.height) * tileSize,
                flipped: Boolean(appearance.flipped) !== Boolean(frame.flipped)
            };
            const bumpCacheKey = [
                spriteSource,
                sourceRect.x,
                sourceRect.y,
                sourceRect.w,
                sourceRect.h,
                sourceRect.flipped,
                Math.round(displayWidth),
                Math.round(displayHeight)
            ].join(":");
            let shadedSprite = renderMode === "bump" && bumpImage
                ? bumpCanvasCache.get(bumpCacheKey) || null
                : null;
            if (renderMode === "bump" && bumpImage && !shadedSprite) {
                shadedSprite = renderBumpShadedSprite(spriteImage, bumpImage, sourceRect, Boolean(sourceRect.flipped), displayWidth, displayHeight);
                if (shadedSprite) {
                    bumpCanvasCache.set(bumpCacheKey, shadedSprite);
                }
            }
            if (shadedSprite) {
                context.drawImage(shadedSprite, destinationX, destinationY, displayWidth, displayHeight);
            }
            else {
                drawCroppedImage(context, spriteImage, sourceRect, destinationX, destinationY, displayWidth, displayHeight, Boolean(sourceRect.flipped));
            }
        }
        else {
            context.fillStyle = "#63757e";
            context.fillRect(destinationX, destinationY, displayWidth, displayHeight);
            context.fillStyle = "rgba(255, 255, 255, 0.85)";
            context.font = `${compact ? 10 : 12}px system-ui`;
            context.fillText(spriteSource
                ? tr("未找到图集 {source}", { source: spriteSource })
                : tr("模块没有可绘制的外观"), destinationX + 8, destinationY + 20);
        }
        if (barrelFrame?.src &&
            loadedImages[barrelFrame.src]) {
            const barrelImage = loadedImages[barrelFrame.src]!;
            const barrelWidth = Number(barrelFrame.w || 1) * scale;
            const barrelHeight = Number(barrelFrame.h || 1) * scale;
            const moduleBarrelFlipped = Boolean(appearance.flipped) ||
                Boolean(weaponAppearance?.flipped);
            const barrelSpriteFlipped = moduleBarrelFlipped !== Boolean(barrelFrame.flipped);
            const sourceBarrelX = Number(weaponAppearance?.barrelX || 0);
            const sourceBarrelY = Number(weaponAppearance?.barrelY || 0);
            const barrelOffsetX = moduleBarrelFlipped
                ? moduleWidth - sourceBarrelX - Number(barrelFrame.w || 1)
                : sourceBarrelX;
            const barrelOffsetY = sourceBarrelY;
            const barrelLeft = destinationX + barrelOffsetX * scale;
            const barrelTop = destinationY + barrelOffsetY * scale;
            const barrelPivotX = barrelLeft + barrelWidth / 2;
            const barrelPivotY = barrelTop + barrelHeight / 2;
            const angle = weaponAppearance?.ignoreBarrelRotation === true
                ? 0
                : Math.sin(animationTime / 720) * 0.28;
            const barrelBumpImage = loadedImages[`__bump__:${barrelFrame.src}`];
            const barrelBumpCacheKey = [
                "barrel",
                barrelFrame.src,
                barrelFrame.x,
                barrelFrame.y,
                barrelFrame.w,
                barrelFrame.h,
                barrelSpriteFlipped,
                Math.round(barrelWidth),
                Math.round(barrelHeight)
            ].join(":");
            let shadedBarrel = renderMode === "bump" && barrelBumpImage
                ? bumpCanvasCache.get(barrelBumpCacheKey) || null
                : null;
            if (renderMode === "bump" &&
                barrelBumpImage &&
                !shadedBarrel) {
                shadedBarrel = renderBumpShadedSprite(barrelImage, barrelBumpImage, barrelFrame, barrelSpriteFlipped, barrelWidth, barrelHeight);
                if (shadedBarrel) {
                    bumpCanvasCache.set(barrelBumpCacheKey, shadedBarrel);
                }
            }
            context.save();
            context.translate(barrelPivotX, barrelPivotY);
            context.rotate(angle);
            if (shadedBarrel) {
                context.drawImage(shadedBarrel, -barrelWidth / 2, -barrelHeight / 2, barrelWidth, barrelHeight);
            }
            else {
                drawCroppedImage(context, barrelImage, barrelFrame, -barrelWidth / 2, -barrelHeight / 2, barrelWidth, barrelHeight, barrelSpriteFlipped);
            }
            context.restore();
        }
        if (!compact) {
            context.strokeStyle = "rgba(242, 218, 195, 0.72)";
            context.lineWidth = 1;
            context.strokeRect(Math.round(destinationX) + 0.5, Math.round(destinationY) + 0.5, Math.round(displayWidth), Math.round(displayHeight));
        }
    }, [
        animationTime,
        appearance,
        barrelFrame,
        canvasSize,
        compact,
        definition,
        loadedImages,
        renderMode,
        showGrid,
        spriteSource,
        weaponAppearance
    ]);
    return (<div className={`module-artwork ${compact ? "is-compact" : ""} ${className}`} ref={wrapperRef}>
      <canvas ref={canvasRef} className="module-artwork-canvas"/>
      {renderMode === "bump" &&
            Object.keys(bumpSourceUrls).length === 0 &&
            !compact && (<span className="module-artwork-warning">
          {tr("无 bump 贴图，显示普通外观")}
        </span>)}
    </div>);
}
