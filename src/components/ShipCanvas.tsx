import { useEffect, useMemo, useRef, useState } from "react";
import { useI18n } from "../lib/i18n";
import type { DecalPreviewDefinition, ModulePreviewDefinition } from "../types";
interface ShipCanvasProps {
    ship: Record<string, unknown>;
    modules: Record<string, ModulePreviewDefinition>;
    decals: Record<string, DecalPreviewDefinition>;
    zoom: number;
    showArmor: boolean;
    viewMode: "appearance" | "structure";
}
interface HoveredModule {
    name: string;
    x: number;
    y: number;
    typeName: string;
}
interface ShipModule {
    type?: string;
    x?: number;
    y?: number;
    hp?: number;
    [key: string]: unknown;
}
interface ShipArmorTile {
    x?: number;
    y?: number;
    armour?: {
        hp?: number;
        type?: string;
    };
}
interface ShipDecal {
    type?: string;
    x?: number;
    y?: number;
    layer?: number;
    enabled?: boolean;
}
function drawSpriteFrame(context: CanvasRenderingContext2D, image: HTMLImageElement, appearance: ModulePreviewDefinition["appearance"], moduleWidth: number, moduleHeight: number, destinationX: number, destinationY: number, scale: number, flipped: boolean) {
    if (!appearance) {
        return false;
    }
    const frame = appearance.frames?.[0];
    const sourceX = Number(frame?.x ?? appearance.x ?? 0) * 16;
    const sourceY = Number(frame?.y ?? appearance.y ?? 0) * 16;
    const sourceWidth = Number(frame?.w ?? appearance.w ?? moduleWidth) * 16;
    const sourceHeight = Number(frame?.h ?? appearance.h ?? moduleHeight) * 16;
    const destinationWidth = moduleWidth * 16 * scale;
    const destinationHeight = moduleHeight * 16 * scale;
    context.save();
    if (flipped) {
        context.translate(destinationX + destinationWidth, destinationY);
        context.scale(-1, 1);
        context.drawImage(image, sourceX, sourceY, sourceWidth, sourceHeight, 0, 0, destinationWidth, destinationHeight);
    }
    else {
        context.drawImage(image, sourceX, sourceY, sourceWidth, sourceHeight, destinationX, destinationY, destinationWidth, destinationHeight);
    }
    context.restore();
    return true;
}
function drawWeaponBarrel(context: CanvasRenderingContext2D, definition: ModulePreviewDefinition, loadedImages: Map<string, HTMLImageElement>, destinationX: number, destinationY: number, scale: number) {
    const weaponAppearance = definition.weaponAppearance;
    const barrelFrame = weaponAppearance?.barrelAnimation?.frames?.[0] ||
        weaponAppearance?.barrel;
    if (!barrelFrame?.src) {
        return;
    }
    const barrelImage = loadedImages.get(barrelFrame.src);
    if (!barrelImage) {
        return;
    }
    const sourceX = Number(barrelFrame.x || 0);
    const sourceY = Number(barrelFrame.y || 0);
    const sourceWidth = Number(barrelFrame.w || 1);
    const sourceHeight = Number(barrelFrame.h || 1);
    const barrelWidth = sourceWidth * scale;
    const barrelHeight = sourceHeight * scale;
    const moduleFlipped = definition.appearance?.flipped === true;
    const barrelFlipped = (moduleFlipped || weaponAppearance?.flipped === true) !==
        Boolean(barrelFrame.flipped);
    const modulePixelWidth = Math.max(1, definition.width) * 16;
    const sourceBarrelX = Number(weaponAppearance?.barrelX || 0);
    const sourceBarrelY = Number(weaponAppearance?.barrelY || 0);
    const barrelOffsetX = barrelFlipped
        ? modulePixelWidth - sourceBarrelX - sourceWidth
        : sourceBarrelX;
    const barrelLeft = destinationX + barrelOffsetX * scale;
    const barrelTop = destinationY + sourceBarrelY * scale;
    context.save();
    if (barrelFlipped) {
        context.translate(barrelLeft + barrelWidth, barrelTop);
        context.scale(-1, 1);
        context.drawImage(barrelImage, sourceX, sourceY, sourceWidth, sourceHeight, 0, 0, barrelWidth, barrelHeight);
    }
    else {
        context.drawImage(barrelImage, sourceX, sourceY, sourceWidth, sourceHeight, barrelLeft, barrelTop, barrelWidth, barrelHeight);
    }
    context.restore();
}
function fallbackColor(typeName: string): string {
    let hash = 0;
    for (const character of typeName) {
        hash = (hash * 31 + character.charCodeAt(0)) % 360;
    }
    return `hsl(${hash} 36% 52%)`;
}
export default function ShipCanvas({ ship, modules, decals, zoom, showArmor, viewMode }: ShipCanvasProps) {
    const { t } = useI18n();
    const canvasRef = useRef<HTMLCanvasElement>(null);
    const wrapperRef = useRef<HTMLDivElement>(null);
    const [canvasSize, setCanvasSize] = useState({ width: 800, height: 540 });
    const [loadedImages, setLoadedImages] = useState<Map<string, HTMLImageElement>>(new Map());
    const [hoveredModule, setHoveredModule] = useState<HoveredModule | null>(null);
    const [hoverPosition, setHoverPosition] = useState({ x: 0, y: 0 });
    const lastTransformRef = useRef({
        scale: 1,
        offsetX: 0,
        offsetY: 0
    });
    const appearanceMode = viewMode === "appearance";
    const shipModules = useMemo(() => Array.isArray(ship.modules)
        ? (ship.modules as ShipModule[])
        : [], [ship.modules]);
    const armorTiles = useMemo(() => Array.isArray(ship.tiles)
        ? (ship.tiles as ShipArmorTile[])
        : [], [ship.tiles]);
    const shipDecals = useMemo(() => Array.isArray(ship.decals)
        ? [...(ship.decals as ShipDecal[])].sort((left, right) => Number(left.layer || 0) - Number(right.layer || 0))
        : [], [ship.decals]);
    useEffect(() => {
        const wrapper = wrapperRef.current;
        if (!wrapper) {
            return;
        }
        const observer = new ResizeObserver((entries) => {
            const entry = entries[0];
            if (entry) {
                setCanvasSize({
                    width: Math.max(320, entry.contentRect.width),
                    height: Math.max(280, entry.contentRect.height)
                });
            }
        });
        observer.observe(wrapper);
        return () => observer.disconnect();
    }, []);
    useEffect(() => {
        let isCancelled = false;
        const moduleDefinitions = shipModules
            .map((module) => modules[String(module.type)])
            .filter((definition): definition is ModulePreviewDefinition => Boolean(definition));
        const decalDefinitions = shipDecals
            .map((decal) => decals[String(decal.type)])
            .filter((definition): definition is DecalPreviewDefinition => Boolean(definition));
        const urls = [
            ...new Set([
                ...moduleDefinitions.flatMap((definition) => [
                    definition.spriteUrl,
                    ...Object.values(definition.assetUrls || {})
                ]),
                ...decalDefinitions.flatMap((definition) => Object.values(definition.assetUrls || {}))
            ])
        ].filter((url): url is string => Boolean(url));
        Promise.all(urls.map((url) => new Promise<[
            string,
            HTMLImageElement
        ] | null>((resolve) => {
            const image = new Image();
            image.onload = () => resolve([url, image]);
            image.onerror = () => resolve(null);
            image.src = url;
        }))).then((results) => {
            if (!isCancelled) {
                setLoadedImages(new Map(results.filter((result): result is [
                    string,
                    HTMLImageElement
                ] => result !== null)));
            }
        });
        return () => {
            isCancelled = true;
        };
    }, [decals, modules, shipDecals, shipModules]);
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
        const shipWidth = Math.max(1, Number(ship.w || 1)) * 16;
        const shipHeight = Math.max(1, Number(ship.h || 1)) * 16;
        const fitPadding = appearanceMode ? 48 : 100;
        const fitScale = Math.min((canvasSize.width - fitPadding) / shipWidth, (canvasSize.height - fitPadding) / shipHeight);
        const scale = Math.max(0.25, fitScale * zoom);
        const offsetX = (canvasSize.width - shipWidth * scale) / 2;
        const offsetY = (canvasSize.height - shipHeight * scale) / 2;
        lastTransformRef.current = { scale, offsetX, offsetY };
        context.save();
        if (!appearanceMode) {
            const gridStep = 16 * scale;
            context.strokeStyle = "rgba(125, 146, 166, 0.15)";
            context.lineWidth = 1;
            context.beginPath();
            for (let gridX = offsetX; gridX <= offsetX + shipWidth * scale; gridX += gridStep) {
                context.moveTo(Math.round(gridX) + 0.5, offsetY);
                context.lineTo(Math.round(gridX) + 0.5, offsetY + shipHeight * scale);
            }
            for (let gridY = offsetY; gridY <= offsetY + shipHeight * scale; gridY += gridStep) {
                context.moveTo(offsetX, Math.round(gridY) + 0.5);
                context.lineTo(offsetX + shipWidth * scale, Math.round(gridY) + 0.5);
            }
            context.stroke();
        }
        if (showArmor && !appearanceMode) {
            for (const tile of armorTiles) {
                const tileX = offsetX + Number(tile.x || 0) * 16 * scale;
                const tileY = offsetY + Number(tile.y || 0) * 16 * scale;
                const armorHp = Number(tile.armour?.hp || 0);
                const intensity = Math.max(0.06, Math.min(0.2, armorHp / 1000));
                context.fillStyle = `rgba(212, 145, 95, ${intensity})`;
                context.fillRect(tileX, tileY, 16 * scale, 16 * scale);
                context.strokeStyle = "rgba(218, 175, 142, 0.22)";
                context.strokeRect(Math.round(tileX) + 0.5, Math.round(tileY) + 0.5, Math.round(16 * scale), Math.round(16 * scale));
            }
        }
        context.imageSmoothingEnabled = false;
        shipModules.forEach((module, index) => {
            const typeName = String(module.type || "");
            const definition = modules[typeName];
            const moduleWidth = Number(definition?.width || 1);
            const moduleHeight = Number(definition?.height || 1);
            const destinationX = offsetX + Number(module.x || 0) * 16 * scale;
            const destinationY = offsetY + Number(module.y || 0) * 16 * scale;
            const image = definition?.spriteUrl
                ? loadedImages.get(definition.spriteUrl)
                : null;
            let renderedWithSprite = false;
            if (image && definition?.appearance) {
                renderedWithSprite = drawSpriteFrame(context, image, definition.appearance, moduleWidth, moduleHeight, destinationX, destinationY, scale, Boolean(definition.appearance.flipped));
            }
            if (!renderedWithSprite) {
                context.fillStyle = fallbackColor(typeName || String(index));
                context.fillRect(destinationX + 1, destinationY + 1, moduleWidth * 16 * scale - 2, moduleHeight * 16 * scale - 2);
                if (moduleWidth * 16 * scale > 36) {
                    context.fillStyle = "rgba(255, 255, 255, 0.82)";
                    context.font = `${Math.max(9, Math.min(13, 8 + scale))}px system-ui`;
                    context.fillText(typeName.slice(0, 14), destinationX + 5, destinationY + Math.max(12, 14 * scale));
                }
            }
            if (appearanceMode && definition) {
                drawWeaponBarrel(context, definition, loadedImages, destinationX, destinationY, scale);
            }
            if (!appearanceMode) {
                context.strokeStyle = "rgba(236, 222, 199, 0.22)";
                context.lineWidth = 1;
                context.strokeRect(Math.round(destinationX) + 0.5, Math.round(destinationY) + 0.5, Math.round(moduleWidth * 16 * scale), Math.round(moduleHeight * 16 * scale));
            }
        });
        if (appearanceMode) {
            for (const decal of shipDecals) {
                if (decal.enabled === false) {
                    continue;
                }
                const decalDefinition = decals[String(decal.type || "")];
                if (!decalDefinition) {
                    continue;
                }
                for (const decalAppearance of decalDefinition.appearances) {
                    const appearance = decalAppearance.appearance;
                    if (!appearance?.src) {
                        continue;
                    }
                    const image = loadedImages.get(appearance.src);
                    if (!image) {
                        continue;
                    }
                    const appearanceWidth = Number(appearance.w || decalDefinition.width || 1);
                    const appearanceHeight = Number(appearance.h || decalDefinition.height || 1);
                    const destinationX = offsetX +
                        Number(decal.x || 0) * 16 * scale +
                        Number(decalAppearance.x || 0) * scale;
                    const destinationY = offsetY +
                        Number(decal.y || 0) * 16 * scale +
                        Number(decalAppearance.y || 0) * scale;
                    drawSpriteFrame(context, image, appearance, appearanceWidth, appearanceHeight, destinationX, destinationY, scale, Boolean(ship.flipped) && decalDefinition.flipWithShip);
                }
            }
        }
        context.restore();
    }, [
        armorTiles,
        canvasSize,
        decals,
        loadedImages,
        modules,
        ship.h,
        shipDecals,
        ship.w,
        shipModules,
        showArmor,
        viewMode,
        zoom
    ]);
    function handlePointerMove(event: React.PointerEvent<HTMLDivElement>) {
        const wrapper = wrapperRef.current;
        if (!wrapper) {
            return;
        }
        const wrapperRect = wrapper.getBoundingClientRect();
        const pointerX = event.clientX - wrapperRect.left;
        const pointerY = event.clientY - wrapperRect.top;
        const { scale, offsetX, offsetY } = lastTransformRef.current;
        const worldX = (pointerX - offsetX) / scale / 16;
        const worldY = (pointerY - offsetY) / scale / 16;
        let foundModule: ShipModule | null = null;
        for (const module of shipModules) {
            const definition = modules[String(module.type)];
            const moduleWidth = Number(definition?.width || 1);
            const moduleHeight = Number(definition?.height || 1);
            const moduleX = Number(module.x || 0);
            const moduleY = Number(module.y || 0);
            if (worldX >= moduleX &&
                worldX <= moduleX + moduleWidth &&
                worldY >= moduleY &&
                worldY <= moduleY + moduleHeight) {
                foundModule = module;
            }
        }
        if (!foundModule) {
            setHoveredModule(null);
            return;
        }
        setHoveredModule({
            name: `${Number(foundModule.x || 0)}, ${Number(foundModule.y || 0)}`,
            x: pointerX,
            y: pointerY,
            typeName: String(foundModule.type || "")
        });
        setHoverPosition({ x: pointerX, y: pointerY });
    }
    return (<div className={`ship-canvas-wrapper ${appearanceMode ? "appearance-mode" : ""}`} ref={wrapperRef} onPointerMove={handlePointerMove} onPointerLeave={() => setHoveredModule(null)}>
      <canvas ref={canvasRef} className="ship-canvas"/>
      {!appearanceMode && (<>
          <div className="canvas-axis horizontal"/>
          <div className="canvas-axis vertical"/>
        </>)}
      {hoveredModule && (<div className="module-tooltip" style={{
                left: Math.min(hoverPosition.x + 14, canvasSize.width - 190),
                top: Math.min(hoverPosition.y + 14, canvasSize.height - 60)
            }}>
          <strong>{hoveredModule.typeName}</strong>
          <span>{t("模块坐标 · {name}", { name: hoveredModule.name })}</span>
        </div>)}
      {!appearanceMode && (<div className="canvas-size-label">
          {t("{w} × {h} 格", {
                w: String(ship.w || "?"),
                h: String(ship.h || "?")
            })}
        </div>)}
    </div>);
}
