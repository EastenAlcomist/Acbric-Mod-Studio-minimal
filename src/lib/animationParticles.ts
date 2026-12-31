export interface ParticleEmitter {
    type: string;
    freq: number;
    x: number;
    y: number;
    scale: number;
}
export interface ParticleColor {
    r: number;
    g: number;
    b: number;
    a: number;
}
export interface ParticlePicture {
    src: string;
    x: number;
    y: number;
    w: number;
    h: number;
}
export interface ResolvedParticleType {
    name: string;
    directional: boolean;
    lit: boolean;
    grav: number;
    windMult: number;
    offset: number;
    minDx: number;
    maxDx: number;
    minDy: number;
    maxDy: number;
    minLifespan: number;
    maxLifespan: number;
    startSize: number;
    endSize: number;
    gradient: ParticleColor[];
    tintGradient: ParticleColor[] | null;
    pictures: ParticlePicture[];
}
export interface ParticleLibrary {
    types: Record<string, ResolvedParticleType>;
    sheetNames: string[];
}
export const EMPTY_PARTICLE_LIBRARY: ParticleLibrary = {
    types: {},
    sheetNames: []
};
const PARTICLE_VISIBILITY_STORAGE_KEY = "acbric-animation-particles";
export function readStoredParticleVisibility(): boolean {
    try {
        return window.localStorage.getItem(PARTICLE_VISIBILITY_STORAGE_KEY) !== "off";
    }
    catch {
        return true;
    }
}
export function storeParticleVisibility(visible: boolean): void {
    try {
        window.localStorage.setItem(PARTICLE_VISIBILITY_STORAGE_KEY, visible ? "on" : "off");
    }
    catch {
    }
}
export interface ParticleDrawTransform {
    originX: number;
    originY: number;
    scale: number;
    images: Record<string, HTMLImageElement>;
}
interface SimParticle {
    type: ResolvedParticleType;
    pic: ParticlePicture | null;
    x: number;
    y: number;
    dx: number;
    dy: number;
    direction: number;
    life: number;
    lifespan: number;
    startSize: number;
    endSize: number;
}
function asRecord(value: unknown): Record<string, unknown> | null {
    return value && typeof value === "object" && !Array.isArray(value)
        ? (value as Record<string, unknown>)
        : null;
}
function finiteNumber(value: unknown, fallback: number): number {
    if (typeof value === "number" && Number.isFinite(value)) {
        return value;
    }
    if (typeof value === "string" && value.trim() !== "") {
        const numeric = Number(value);
        if (Number.isFinite(numeric)) {
            return numeric;
        }
    }
    return fallback;
}
function clampByte(value: number): number {
    return Math.min(255, Math.max(0, value));
}
function parseColor(value: unknown): ParticleColor | null {
    const record = asRecord(value);
    if (!record) {
        return null;
    }
    return {
        r: clampByte(finiteNumber(record.r, 255)),
        g: clampByte(finiteNumber(record.g, 255)),
        b: clampByte(finiteNumber(record.b, 255)),
        a: clampByte(finiteNumber(record.a, 255))
    };
}
function mixColor(from: ParticleColor, to: ParticleColor, amount: number): ParticleColor {
    return {
        r: from.r + (to.r - from.r) * amount,
        g: from.g + (to.g - from.g) * amount,
        b: from.b + (to.b - from.b) * amount,
        a: from.a + (to.a - from.a) * amount
    };
}
function buildGradient(start: ParticleColor, early: ParticleColor | null, end: ParticleColor): ParticleColor[] {
    const gradient: ParticleColor[] = [];
    if (early) {
        for (let index = 0; index < 3; index += 1) {
            gradient.push(mixColor(start, early, index / 5));
        }
        for (let index = 3; index < 30; index += 1) {
            gradient.push(mixColor(early, end, (index - 3) / 27));
        }
        return gradient;
    }
    for (let index = 0; index < 30; index += 1) {
        gradient.push(mixColor(start, end, index / 30));
    }
    return gradient;
}
function buildLinearGradient(start: ParticleColor, end: ParticleColor): ParticleColor[] {
    const gradient: ParticleColor[] = [];
    for (let index = 0; index < 30; index += 1) {
        gradient.push(mixColor(start, end, index / 30));
    }
    return gradient;
}
const tintedMaskCache = new Map<string, HTMLCanvasElement>();
const TINTED_MASK_CACHE_LIMIT = 600;
function quantizeChannel(value: number): number {
    return Math.min(255, Math.max(0, Math.round(value / 16) * 16));
}
function tintedPictureMask(image: HTMLImageElement, picture: ParticlePicture, color: ParticleColor): HTMLCanvasElement | null {
    if (typeof document === "undefined") {
        return null;
    }
    const red = quantizeChannel(color.r);
    const green = quantizeChannel(color.g);
    const blue = quantizeChannel(color.b);
    const cacheKey = `${image.src}:${picture.src}:${picture.x},${picture.y},${picture.w},${picture.h}:${red},${green},${blue}`;
    const cached = tintedMaskCache.get(cacheKey);
    if (cached) {
        return cached;
    }
    if (tintedMaskCache.size >= TINTED_MASK_CACHE_LIMIT) {
        const oldestKey = tintedMaskCache.keys().next().value;
        if (typeof oldestKey === "string") {
            tintedMaskCache.delete(oldestKey);
        }
    }
    const mask = document.createElement("canvas");
    mask.width = Math.max(1, picture.w);
    mask.height = Math.max(1, picture.h);
    const maskContext = mask.getContext("2d");
    if (!maskContext) {
        return null;
    }
    maskContext.imageSmoothingEnabled = false;
    maskContext.drawImage(image, picture.x, picture.y, picture.w, picture.h, 0, 0, mask.width, mask.height);
    maskContext.globalCompositeOperation = "source-in";
    maskContext.fillStyle = `rgb(${red}, ${green}, ${blue})`;
    maskContext.fillRect(0, 0, mask.width, mask.height);
    maskContext.globalCompositeOperation = "source-over";
    tintedMaskCache.set(cacheKey, mask);
    return mask;
}
export function parseParticleEmitters(value: unknown): ParticleEmitter[] {
    if (!Array.isArray(value)) {
        return [];
    }
    const emitters: ParticleEmitter[] = [];
    for (const item of value) {
        const record = asRecord(item);
        if (!record || typeof record.type !== "string" || record.type.trim() === "") {
            continue;
        }
        const scale = finiteNumber(record.scale, 1);
        emitters.push({
            type: record.type,
            freq: Math.max(0, finiteNumber(record.freq, 0)),
            x: finiteNumber(record.x, 0),
            y: finiteNumber(record.y, 0),
            scale: scale === 0 ? 1 : scale
        });
    }
    return emitters;
}
export function selectSkeletalEmitters(emitters: ParticleEmitter[], deadEmitters: ParticleEmitter[], clipLabel: string): ParticleEmitter[] {
    const deadClip = clipLabel === "DEAD" ||
        clipLabel === "COLLAPSE" ||
        clipLabel.startsWith("FLY_DEAD");
    if (deadClip && deadEmitters.length > 0) {
        return deadEmitters;
    }
    if (emitters.length > 0) {
        return emitters;
    }
    return deadEmitters;
}
async function resolveParticleType(requestedName: string): Promise<ResolvedParticleType | null> {
    const name = requestedName.trim();
    if (!name) {
        return null;
    }
    let rawValue: Record<string, unknown> | null = null;
    try {
        rawValue = asRecord(await window.acbricStudio.findEntity("ParticleType", name));
    }
    catch {
        return null;
    }
    if (!rawValue) {
        return null;
    }
    const pictureTypeName = typeof rawValue.pictureType === "string" ? rawValue.pictureType.trim() : "";
    let pictures: ParticlePicture[] = [];
    if (pictureTypeName) {
        try {
            const pictureDefinition = asRecord(await window.acbricStudio.findEntity("ParticlePictureType", pictureTypeName));
            const rawPictures = Array.isArray(pictureDefinition?.pictures)
                ? pictureDefinition.pictures
                : [];
            pictures = rawPictures
                .map((item) => {
                const record = asRecord(item);
                if (!record || typeof record.src !== "string" || record.src === "") {
                    return null;
                }
                return {
                    src: record.src,
                    x: finiteNumber(record.x, 0),
                    y: finiteNumber(record.y, 0),
                    w: Math.max(1, finiteNumber(record.w, 1)),
                    h: Math.max(1, finiteNumber(record.h, 1))
                };
            })
                .filter((picture): picture is ParticlePicture => picture !== null);
        }
        catch {
            pictures = [];
        }
    }
    const startClr = parseColor(rawValue.startClr) || {
        r: 255,
        g: 255,
        b: 255,
        a: 200
    };
    const earlyClr = parseColor(rawValue.earlyClr);
    const endClr = parseColor(rawValue.endClr) || {
        r: startClr.r,
        g: startClr.g,
        b: startClr.b,
        a: 0
    };
    const tintStartClr = parseColor(rawValue.tintStartClr);
    const tintEndClr = parseColor(rawValue.tintEndClr) || tintStartClr || null;
    const minLifespan = Math.max(10, finiteNumber(rawValue.minLifespan, 500));
    const maxLifespan = Math.max(minLifespan, Math.max(10, finiteNumber(rawValue.maxLifespan, minLifespan)));
    const startSize = Math.max(0, finiteNumber(rawValue.startSize, 4));
    return {
        name: typeof rawValue.name === "string" ? rawValue.name : name,
        directional: rawValue.directional === true,
        lit: rawValue.lit === true,
        grav: finiteNumber(rawValue.grav, 0),
        windMult: finiteNumber(rawValue.windMult, 1),
        offset: finiteNumber(rawValue.offset, 0),
        minDx: finiteNumber(rawValue.minDx, 0),
        maxDx: finiteNumber(rawValue.maxDx, 0),
        minDy: finiteNumber(rawValue.minDy, 0),
        maxDy: finiteNumber(rawValue.maxDy, 0),
        minLifespan,
        maxLifespan,
        startSize,
        endSize: Math.max(0, finiteNumber(rawValue.endSize, startSize)),
        gradient: buildGradient(startClr, earlyClr, endClr),
        tintGradient: tintStartClr && tintEndClr
            ? buildLinearGradient(tintStartClr, tintEndClr)
            : null,
        pictures
    };
}
export async function loadParticleLibrary(typeNames: string[]): Promise<ParticleLibrary> {
    const uniqueNames = [
        ...new Set(typeNames
            .map((name) => (typeof name === "string" ? name.trim() : ""))
            .filter((name) => name !== ""))
    ];
    if (uniqueNames.length === 0) {
        return EMPTY_PARTICLE_LIBRARY;
    }
    const resolved = await Promise.all(uniqueNames.map(async (name) => {
        return [name, await resolveParticleType(name)] as const;
    }));
    const types: Record<string, ResolvedParticleType> = {};
    const sheetNames = new Set<string>();
    for (const [name, type] of resolved) {
        if (!type) {
            continue;
        }
        types[name] = type;
        for (const picture of type.pictures) {
            sheetNames.add(picture.src);
        }
    }
    return {
        types,
        sheetNames: [...sheetNames]
    };
}
export class ParticleSimulation {
    private particles: SimParticle[] = [];
    private readonly maxParticles: number;
    constructor(maxParticles = 800) {
        this.maxParticles = maxParticles;
    }
    reset(): void {
        this.particles = [];
    }
    get count(): number {
        return this.particles.length;
    }
    emit(emitter: ParticleEmitter, library: ParticleLibrary, worldX: number, worldY: number): void {
        if (this.particles.length >= this.maxParticles) {
            return;
        }
        const type = library.types[emitter.type];
        if (!type) {
            return;
        }
        const scale = emitter.scale === 0 ? 1 : emitter.scale;
        const direction = Math.random() * Math.PI * 2;
        const directionDistance = Math.random();
        const x = worldX + Math.cos(direction) * type.offset * directionDistance * scale;
        const y = worldY + Math.sin(direction) * type.offset * directionDistance * scale;
        let dx: number;
        let dy: number;
        if (type.directional) {
            const speed = (Math.random() * 0.4 + 0.8) * type.maxDx;
            dx = Math.cos(direction) * speed;
            dy = Math.sin(direction) * speed;
        }
        else {
            dx = type.minDx + Math.random() * (type.maxDx - type.minDx);
            dy = type.minDy + Math.random() * (type.maxDy - type.minDy);
        }
        let lifespan = type.minLifespan;
        if (type.maxLifespan > type.minLifespan) {
            lifespan += Math.floor(Math.random() * (type.maxLifespan - type.minLifespan));
        }
        const picture = type.pictures.length > 0
            ? type.pictures[Math.floor(Math.random() * type.pictures.length)]
            : null;
        this.particles.push({
            type,
            pic: picture,
            x,
            y,
            dx,
            dy,
            direction,
            life: lifespan,
            lifespan,
            startSize: type.startSize * (0.8 + Math.random() * 0.5) * scale,
            endSize: type.endSize * scale
        });
    }
    tick(deltaMs: number): void {
        if (deltaMs <= 0 || this.particles.length === 0) {
            return;
        }
        const alive: SimParticle[] = [];
        for (const particle of this.particles) {
            particle.dy += (particle.type.grav * deltaMs) / 16;
            particle.x += (particle.dx * deltaMs) / 16;
            particle.y += (particle.dy * deltaMs) / 16;
            particle.life -= deltaMs;
            if (particle.life > 0) {
                alive.push(particle);
            }
        }
        this.particles = alive;
    }
    draw(context: CanvasRenderingContext2D, transform: ParticleDrawTransform): void {
        if (this.particles.length === 0) {
            return;
        }
        const { originX, originY, scale: viewScale, images } = transform;
        for (const particle of this.particles) {
            const progress = Math.min(1, Math.max(0, (particle.lifespan - particle.life) / particle.lifespan));
            const size = particle.startSize +
                (particle.endSize - particle.startSize) * progress;
            const screenSize = Math.max(0.5, size * viewScale);
            const gradient = particle.type.gradient;
            const colorIndex = Math.min(gradient.length - 1, Math.max(0, Math.floor((gradient.length - 1) * progress)));
            const color = gradient[colorIndex];
            const screenX = originX + particle.x * viewScale;
            const screenY = originY + particle.y * viewScale;
            if (particle.pic) {
                const image = images[particle.pic.src];
                if (!image) {
                    continue;
                }
                const tint = particle.type.lit && particle.type.tintGradient
                    ? particle.type.tintGradient[colorIndex]
                    : color;
                const alpha = Math.max(0, Math.min(1, tint.a / 255));
                if (alpha <= 0.003) {
                    continue;
                }
                const width = screenSize;
                const height = particle.pic.w > 0
                    ? screenSize * (particle.pic.h / particle.pic.w)
                    : screenSize;
                let sourceImage: CanvasImageSource = image;
                let sourceX = particle.pic.x;
                let sourceY = particle.pic.y;
                let sourceWidth = particle.pic.w;
                let sourceHeight = particle.pic.h;
                if (particle.type.lit) {
                    const mask = tintedPictureMask(image, particle.pic, tint);
                    if (mask) {
                        sourceImage = mask;
                        sourceX = 0;
                        sourceY = 0;
                        sourceWidth = mask.width;
                        sourceHeight = mask.height;
                    }
                }
                context.save();
                context.imageSmoothingEnabled = false;
                context.globalAlpha = alpha;
                if (particle.type.directional) {
                    context.translate(screenX, screenY);
                    context.rotate(particle.direction);
                    context.drawImage(sourceImage, sourceX, sourceY, sourceWidth, sourceHeight, -width / 2, -height / 2, width, height);
                }
                else {
                    context.drawImage(sourceImage, sourceX, sourceY, sourceWidth, sourceHeight, screenX - width / 2, screenY - height / 2, width, height);
                }
                context.restore();
                continue;
            }
            const alpha = Math.max(0, Math.min(1, color.a / 255));
            if (alpha <= 0.003) {
                continue;
            }
            context.fillStyle = `rgba(${Math.round(color.r)}, ${Math.round(color.g)}, ${Math.round(color.b)}, ${alpha.toFixed(3)})`;
            context.fillRect(screenX - screenSize / 2, screenY - screenSize / 2, screenSize, screenSize);
        }
    }
}
