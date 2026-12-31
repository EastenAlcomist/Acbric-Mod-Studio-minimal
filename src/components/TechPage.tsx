import { useEffect, useMemo, useRef, useState } from "react";
import type { PointerEvent as ReactPointerEvent } from "react";
import { ArrowRight, ChevronLeft, ChevronRight, FlaskConical, Gift, GitBranch, Languages, LayoutGrid, Link2, ListTree, LoaderCircle, Minus, Plus, Save, Search, Sparkles, Workflow, X } from "lucide-react";
import { LANGUAGE_NAMES, loadMergedLanguageLabels } from "../lib/localization";
import TechBlueprintView from "./TechBlueprintView";
import { useI18n } from "../lib/i18n";
import type { BlueprintPosition } from "./TechBlueprintView";
import type { JsonFileSummary, ProjectSummary, SpriteRect } from "../types";
interface TechPageProps {
    project: ProjectSummary;
    onProjectUpdated: (project: ProjectSummary) => void;
    onEditDocument: (filePath: string, itemIndex: number) => void;
    onOpenBonus: (bonusName: string) => void;
}
export interface TechEntry {
    file: JsonFileSummary;
    index: number;
    name: string;
    tier: number;
    sort: number;
    bonuses: string[];
    dependencies: string[];
    aliases: string[];
    choices: Array<{
        name: string;
        bonuses: string[];
        icon: SpriteRect | null;
    }>;
    icon: SpriteRect | null;
    requiresBonus: string;
    patch: boolean;
}
export interface TechTreeNode {
    entry: TechEntry;
    x: number;
    y: number;
    width: number;
    height: number;
}
interface TechTreeEdge {
    from: TechTreeNode;
    to: TechTreeNode;
}
type TechViewMode = "tree" | "board" | "blueprint";
function sameStringArray(left: string[], right: string[]): boolean {
    return (left.length === right.length &&
        left.every((value, index) => value === right[index]));
}
function readBlueprintPositions(rootPath: string): Record<string, BlueprintPosition> {
    try {
        const rawValue = window.localStorage.getItem(`acbric-blueprint-positions:${rootPath}`);
        if (!rawValue) {
            return {};
        }
        const parsedValue: unknown = JSON.parse(rawValue);
        if (!parsedValue || typeof parsedValue !== "object" || Array.isArray(parsedValue)) {
            return {};
        }
        const positions: Record<string, BlueprintPosition> = {};
        for (const [name, value] of Object.entries(parsedValue)) {
            if (value &&
                typeof value === "object" &&
                Number.isFinite((value as BlueprintPosition).x) &&
                Number.isFinite((value as BlueprintPosition).y)) {
                positions[name] = {
                    x: Math.round((value as BlueprintPosition).x),
                    y: Math.round((value as BlueprintPosition).y)
                };
            }
        }
        return positions;
    }
    catch {
        return {};
    }
}
function writeBlueprintPositions(rootPath: string, positions: Record<string, BlueprintPosition>) {
    try {
        const storageKey = `acbric-blueprint-positions:${rootPath}`;
        if (Object.keys(positions).length === 0) {
            window.localStorage.removeItem(storageKey);
        }
        else {
            window.localStorage.setItem(storageKey, JSON.stringify(positions));
        }
    }
    catch {
    }
}
function textArray(value: unknown): string[] {
    return Array.isArray(value)
        ? value.filter((item): item is string => typeof item === "string")
        : [];
}
function deserializeTechEntry(file: JsonFileSummary, item: unknown, index: number): TechEntry | null {
    if (!item || typeof item !== "object" || Array.isArray(item)) {
        return null;
    }
    const record = item as Record<string, unknown>;
    if (typeof record.name !== "string") {
        return null;
    }
    const choices = Array.isArray(record.choices)
        ? record.choices
            .filter((choice): choice is Record<string, unknown> => Boolean(choice) && typeof choice === "object" && !Array.isArray(choice))
            .map((choice) => ({
            name: typeof choice.name === "string" ? choice.name : "",
            bonuses: textArray(choice.bonuses),
            icon: spriteRect(choice.img)
        }))
        : [];
    return {
        file,
        index,
        name: record.name,
        tier: Number(record.tier || 0),
        sort: Number(record.sort || 0),
        bonuses: textArray(record.bonuses),
        dependencies: textArray(record.dependencies),
        aliases: textArray(record.aliases),
        choices,
        icon: spriteRect(record.img),
        requiresBonus: typeof record.requiresBonus === "string" ? record.requiresBonus : "",
        patch: record.patch === true
    };
}
function spriteRect(value: unknown): SpriteRect | null {
    if (!value || typeof value !== "object" || Array.isArray(value)) {
        return null;
    }
    const record = value as Record<string, unknown>;
    if (typeof record.src !== "string") {
        return null;
    }
    return {
        src: record.src,
        x: Number(record.x || 0),
        y: Number(record.y || 0),
        w: Number(record.w || 64),
        h: Number(record.h || 64),
        flipped: record.flipped === true
    };
}
const iconUrlPromises = new Map<string, Promise<string>>();
const iconImagePromises = new Map<string, Promise<HTMLImageElement | null>>();
function loadIconUrl(scope: string, sourceName: string): Promise<string> {
    const cacheKey = `${scope}::${sourceName}`;
    if (!iconUrlPromises.has(cacheKey)) {
        iconUrlPromises.set(cacheKey, window.acbricStudio.resolveAsset(sourceName));
    }
    return iconUrlPromises.get(cacheKey)!;
}
function loadIconImage(scope: string, sourceName: string): Promise<HTMLImageElement | null> {
    const cacheKey = `${scope}::${sourceName}`;
    if (!iconImagePromises.has(cacheKey)) {
        iconImagePromises.set(cacheKey, loadIconUrl(scope, sourceName).then((url) => new Promise<HTMLImageElement | null>((resolve) => {
            if (!url) {
                resolve(null);
                return;
            }
            const image = new Image();
            image.onload = () => resolve(image);
            image.onerror = () => resolve(null);
            image.src = url;
        })));
    }
    return iconImagePromises.get(cacheKey)!;
}
export function TechIcon({ sprite, className, scope, size }: {
    sprite: SpriteRect | null;
    className: string;
    scope: string;
    size: number;
}) {
    const canvasRef = useRef<HTMLCanvasElement>(null);
    const [hasImage, setHasImage] = useState(false);
    useEffect(() => {
        if (!sprite?.src) {
            setHasImage(false);
            return;
        }
        let isCancelled = false;
        loadIconImage(scope, sprite.src).then((image) => {
            const canvas = canvasRef.current;
            if (isCancelled || !canvas || !image) {
                if (!isCancelled) {
                    setHasImage(false);
                }
                return;
            }
            const displaySize = size;
            const pixelRatio = window.devicePixelRatio || 1;
            canvas.width = Math.round(displaySize * pixelRatio);
            canvas.height = Math.round(displaySize * pixelRatio);
            canvas.style.width = `${size}px`;
            canvas.style.height = `${size}px`;
            const context = canvas.getContext("2d");
            if (!context) {
                return;
            }
            context.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
            context.clearRect(0, 0, displaySize, displaySize);
            context.imageSmoothingEnabled = false;
            const sourceWidth = Number(sprite.w || 64);
            const sourceHeight = Number(sprite.h || 64);
            const scale = Math.min(displaySize / sourceWidth, displaySize / sourceHeight);
            const drawWidth = sourceWidth * scale;
            const drawHeight = sourceHeight * scale;
            context.save();
            if (sprite.flipped) {
                context.translate(displaySize, 0);
                context.scale(-1, 1);
            }
            context.drawImage(image, Number(sprite.x || 0), Number(sprite.y || 0), sourceWidth, sourceHeight, (displaySize - drawWidth) / 2, (displaySize - drawHeight) / 2, drawWidth, drawHeight);
            context.restore();
            setHasImage(true);
        });
        return () => {
            isCancelled = true;
        };
    }, [scope, size, sprite]);
    if (!sprite?.src) {
        return (<span className={className}>
        <FlaskConical size={16}/>
      </span>);
    }
    return (<span className={`${className} tech-real-icon`}>
      {!hasImage && <FlaskConical size={16}/>}
      <canvas ref={canvasRef} style={{
            display: hasImage ? "block" : "none",
            width: `${size}px`,
            height: `${size}px`
        }}/>
    </span>);
}
export function entryBonuses(entry: TechEntry): string[] {
    return entry.choices.length > 0
        ? [...new Set(entry.choices.flatMap((choice) => choice.bonuses))]
        : entry.bonuses;
}
function primaryIcon(entry: TechEntry): SpriteRect | null {
    return entry.icon || entry.choices[0]?.icon || null;
}
function TechCard({ entry, displayName, technicalName, onSelect, onOpenBonus, isSelected, scope }: {
    entry: TechEntry;
    displayName: string;
    technicalName: string;
    onSelect: () => void;
    onOpenBonus: (bonusName: string) => void;
    isSelected: boolean;
    scope: string;
}) {
    const { t } = useI18n();
    const bonuses = entryBonuses(entry);
    return (<article className={`tech-card ${isSelected ? "selected" : ""}`} onClick={onSelect} onKeyDown={(event) => {
            if (event.key === "Enter" || event.key === " ") {
                event.preventDefault();
                onSelect();
            }
        }} role="button" tabIndex={0}>
      <div className="tech-card-top">
        <TechIcon sprite={primaryIcon(entry)} className="tech-icon" scope={scope} size={34}/>
        {entry.patch && <span className="mini-badge">{t("补丁")}</span>}
        {entry.requiresBonus && (<span className="mini-badge subtle">{entry.requiresBonus}</span>)}
      </div>
      <strong title={displayName}>{displayName}</strong>
      {displayName !== technicalName && (<span className="tech-technical-name">{technicalName}</span>)}
      <div className="tech-card-facts">
        <span>
          <GitBranch size={13}/>
          {t("{count} 依赖", { count: entry.dependencies.length })}
        </span>
        <span>
          <ArrowRight size={13}/>
          {t("{count} 奖励", { count: bonuses.length })}
        </span>
      </div>
      {bonuses.length > 0 && (<div className="tech-bonus-list">
          {bonuses.slice(0, 3).map((bonus) => (<button type="button" key={bonus} title={t("打开奖励 {bonus}", { bonus })} onClick={(event) => {
                    event.stopPropagation();
                    onOpenBonus(bonus);
                }}>
              <Gift size={10}/>
              {bonus}
            </button>))}
          {bonuses.length > 3 && (<span className="more-bonus">+{bonuses.length - 3}</span>)}
        </div>)}
      <small className="tech-source">{entry.file.fileName}</small>
    </article>);
}
export default function TechPage({ project, onProjectUpdated, onEditDocument, onOpenBonus }: TechPageProps) {
    const { language, t } = useI18n();
    const techFiles = useMemo(() => project.files.filter((file) => file.directory.toLowerCase() === "tech" && file.status === "ok"), [project.files]);
    const [techEntries, setTechEntries] = useState<TechEntry[]>([]);
    const [loading, setLoading] = useState(true);
    const [loadError, setLoadError] = useState("");
    const [searchText, setSearchText] = useState("");
    const [viewMode, setViewMode] = useState<TechViewMode>("tree");
    const [treeZoom, setTreeZoom] = useState(0.9);
    const [languageLabels, setLanguageLabels] = useState<Record<string, Map<string, string>>>({});
    const [displayLanguage, setDisplayLanguage] = useState("technical");
    const [selectedTechKey, setSelectedTechKey] = useState("");
    const [dependencyDrafts, setDependencyDrafts] = useState<Record<string, string[]>>({});
    const [requiresBonusDrafts, setRequiresBonusDrafts] = useState<Record<string, string>>({});
    const [knownBonusNames, setKnownBonusNames] = useState<string[]>([]);
    const [dependencyToAdd, setDependencyToAdd] = useState("");
    const [linkFileHash, setLinkFileHash] = useState("");
    const [linkError, setLinkError] = useState("");
    const [linkStatus, setLinkStatus] = useState("");
    const [savingLink, setSavingLink] = useState(false);
    const [blueprintState, setBlueprintState] = useState(() => ({
        rootPath: project.rootPath,
        positions: readBlueprintPositions(project.rootPath)
    }));
    const [horizontalOffset, setHorizontalOffset] = useState(0);
    const [horizontalMaximum, setHorizontalMaximum] = useState(0);
    const [isPanning, setIsPanning] = useState(false);
    const [connectionMode, setConnectionMode] = useState(false);
    const [linkSourceName, setLinkSourceName] = useState("");
    const treeScrollRef = useRef<HTMLDivElement>(null);
    const panGestureRef = useRef<{
        pointerId: number;
        startX: number;
        startY: number;
        scrollLeft: number;
        scrollTop: number;
    } | null>(null);
    const pendingLinkSourceRef = useRef("");
    useEffect(() => {
        let isCancelled = false;
        setLoading(true);
        setLoadError("");
        Promise.all(techFiles.map(async (file) => {
            const loadedFile = await window.acbricStudio.loadJsonFile(file.relativePath);
            if (!Array.isArray(loadedFile.data)) {
                return [];
            }
            return loadedFile.data
                .map((item, index) => deserializeTechEntry(file, item, index))
                .filter((entry): entry is TechEntry => entry !== null);
        }))
            .then((groups) => {
            if (!isCancelled) {
                setTechEntries(groups.flat());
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
    }, [techFiles]);
    useEffect(() => {
        let isCancelled = false;
        window.acbricStudio
            .getBonusNames()
            .then((names) => {
            if (!isCancelled) {
                setKnownBonusNames(names);
            }
        })
            .catch(() => undefined);
        return () => {
            isCancelled = true;
        };
    }, [project.gameDataPath, project.rootPath]);
    useEffect(() => {
        let isCancelled = false;
        loadMergedLanguageLabels(project.textFiles)
            .then((nextLabels) => {
            if (isCancelled) {
                return;
            }
            setLanguageLabels(nextLabels);
            const availableLanguages = Object.keys(nextLabels);
            setDisplayLanguage((currentLanguage) => {
                if (currentLanguage === "technical") {
                    return currentLanguage;
                }
                if (availableLanguages.includes(currentLanguage)) {
                    return currentLanguage;
                }
                const preferred = language === "en"
                    ? ["en", "eng", "chi", "zho"]
                    : ["chi", "zho", "en", "eng"];
                return (preferred.find((code) => availableLanguages.includes(code)) ||
                    "technical");
            });
        })
            .catch((error: Error) => {
            if (!isCancelled) {
                console.error("Unable to load localization text:", error);
                setLanguageLabels({});
            }
        });
        return () => {
            isCancelled = true;
        };
    }, [language, project.gameDataPath, project.textFiles]);
    useEffect(() => {
        if (blueprintState.rootPath === project.rootPath) {
            writeBlueprintPositions(blueprintState.rootPath, blueprintState.positions);
        }
    }, [blueprintState, project.rootPath]);
    useEffect(() => {
        if (blueprintState.rootPath !== project.rootPath) {
            setBlueprintState({
                rootPath: project.rootPath,
                positions: readBlueprintPositions(project.rootPath)
            });
        }
    }, [blueprintState.rootPath, project.rootPath]);
    const entryByName = useMemo(() => {
        const map = new Map<string, TechEntry>();
        for (const entry of techEntries) {
            map.set(entry.name, entry);
            for (const alias of entry.aliases) {
                map.set(alias, entry);
            }
            for (const choice of entry.choices) {
                if (choice.name) {
                    map.set(choice.name, entry);
                }
            }
        }
        return map;
    }, [techEntries]);
    function resolveDependencies(entry: TechEntry): string[] {
        return dependencyDrafts[entry.name] ?? entry.dependencies;
    }
    function resolveRequiresBonus(entry: TechEntry): string {
        return requiresBonusDrafts[entry.name] ?? entry.requiresBonus;
    }
    function draftDiffForEntry(entry: TechEntry): {
        dependenciesChanged: boolean;
        requiresBonusChanged: boolean;
    } {
        const draft = dependencyDrafts[entry.name];
        const dependenciesChanged = draft !== undefined && !sameStringArray(draft, entry.dependencies);
        const requiresBonusDraft = requiresBonusDrafts[entry.name];
        const requiresBonusValue = (requiresBonusDraft ?? entry.requiresBonus).trim();
        const requiresBonusChanged = requiresBonusValue !== entry.requiresBonus;
        return { dependenciesChanged, requiresBonusChanged };
    }
    function updateEntryRequiresBonus(entryName: string, nextValue: string) {
        const entry = techEntries.find((candidate) => candidate.name === entryName);
        setRequiresBonusDrafts((currentDrafts) => {
            const nextDrafts = { ...currentDrafts };
            if (entry && nextValue === entry.requiresBonus) {
                delete nextDrafts[entryName];
            }
            else {
                nextDrafts[entryName] = nextValue;
            }
            return nextDrafts;
        });
    }
    function updateEntryDependencies(entryName: string, updater: (currentDependencies: string[]) => string[]) {
        setDependencyDrafts((currentDrafts) => {
            const entry = techEntries.find((candidate) => candidate.name === entryName);
            const baseDependencies = currentDrafts[entryName] ?? entry?.dependencies ?? [];
            const nextDependencies = updater(baseDependencies);
            const nextDrafts = { ...currentDrafts };
            if (entry && sameStringArray(entry.dependencies, nextDependencies)) {
                delete nextDrafts[entryName];
            }
            else {
                nextDrafts[entryName] = nextDependencies;
            }
            return nextDrafts;
        });
    }
    function dependencyNamesForEntry(entry: TechEntry): string[] {
        return resolveDependencies(entry).map((dependencyName) => entryByName.get(dependencyName)?.name ?? dependencyName);
    }
    const languageOptions = useMemo(() => Object.keys(languageLabels).sort((left, right) => {
        const preferredOrder = ["chi", "zho", "en", "eng"];
        const leftIndex = preferredOrder.indexOf(left);
        const rightIndex = preferredOrder.indexOf(right);
        if (leftIndex !== -1 || rightIndex !== -1) {
            return ((leftIndex === -1 ? 99 : leftIndex) -
                (rightIndex === -1 ? 99 : rightIndex));
        }
        return left.localeCompare(right);
    }), [languageLabels]);
    function localizedNameForEntry(entry: TechEntry): string {
        if (displayLanguage === "technical") {
            return entry.name;
        }
        const labels = languageLabels[displayLanguage];
        if (!labels) {
            return entry.name;
        }
        const choiceNames = entry.choices.length > 0
            ? entry.choices.map((choice) => labels.get(`tech_${choice.name}`) ||
                labels.get(`tech_${entry.name}`) ||
                choice.name)
            : [labels.get(`tech_${entry.name}`) || entry.name];
        if (choiceNames.length === 1) {
            return choiceNames[0];
        }
        return `${choiceNames.slice(0, 2).join(" / ")}${choiceNames.length > 2 ? ` +${choiceNames.length - 2}` : ""}`;
    }
    function localizedChoiceNames(entry: TechEntry): string[] {
        if (displayLanguage === "technical") {
            return [];
        }
        const labels = languageLabels[displayLanguage];
        if (!labels) {
            return [];
        }
        return entry.choices
            .map((choice) => labels.get(`tech_${choice.name}`) || "")
            .filter(Boolean);
    }
    const filteredEntries = useMemo(() => {
        const normalizedSearch = searchText.trim().toLocaleLowerCase("zh-CN");
        if (normalizedSearch === "") {
            return techEntries;
        }
        return techEntries.filter((entry) => {
            const bonusNames = entryBonuses(entry);
            const localizedNames = [
                localizedNameForEntry(entry),
                ...localizedChoiceNames(entry)
            ];
            return (entry.name.toLocaleLowerCase("zh-CN").includes(normalizedSearch) ||
                localizedNames.some((name) => name.toLocaleLowerCase("zh-CN").includes(normalizedSearch)) ||
                entry.aliases.some((alias) => alias.toLocaleLowerCase("zh-CN").includes(normalizedSearch)) ||
                bonusNames.some((bonus) => bonus.toLocaleLowerCase("zh-CN").includes(normalizedSearch)) ||
                entry.dependencies.some((dependency) => dependency.toLocaleLowerCase("zh-CN").includes(normalizedSearch)));
        });
    }, [displayLanguage, languageLabels, searchText, techEntries]);
    const tiers = useMemo(() => {
        const tierMap = new Map<number, TechEntry[]>();
        for (const entry of filteredEntries) {
            const tierEntries = tierMap.get(entry.tier) || [];
            tierEntries.push(entry);
            tierMap.set(entry.tier, tierEntries);
        }
        return [...tierMap.entries()]
            .sort(([leftTier], [rightTier]) => leftTier - rightTier)
            .map(([tier, entries]) => ({
            tier,
            entries: entries.sort((leftEntry, rightEntry) => {
                if (leftEntry.sort === rightEntry.sort) {
                    return leftEntry.name.localeCompare(rightEntry.name, "zh-CN");
                }
                return leftEntry.sort - rightEntry.sort;
            })
        }));
    }, [filteredEntries]);
    const treeLayout = useMemo(() => {
        const nodeWidth = 218;
        const nodeHeight = 72;
        const horizontalGap = 76;
        const verticalGap = 24;
        const entryByName = new Map<string, TechEntry>();
        for (const entry of filteredEntries) {
            entryByName.set(entry.name, entry);
            for (const alias of entry.aliases) {
                entryByName.set(alias, entry);
            }
            for (const choice of entry.choices) {
                if (choice.name) {
                    entryByName.set(choice.name, entry);
                }
            }
        }
        const orderedTiers = tiers.map(({ entries }) => entries.map((entry) => entry));
        const yPositions = new Map<string, number>();
        for (let pass = 0; pass < 3; pass += 1) {
            orderedTiers.forEach((entries) => {
                entries.sort((left, right) => {
                    const averageDependencyY = (entry: TechEntry) => {
                        const positions = entry.dependencies
                            .map((dependency) => entryByName.get(dependency))
                            .filter((dependency): dependency is TechEntry => Boolean(dependency))
                            .map((dependency) => yPositions.get(dependency.name))
                            .filter((position): position is number => position !== undefined);
                        if (positions.length === 0) {
                            return Number.MAX_SAFE_INTEGER;
                        }
                        return (positions.reduce((sum, position) => sum + position, 0) /
                            positions.length);
                    };
                    const leftBarycenter = averageDependencyY(left);
                    const rightBarycenter = averageDependencyY(right);
                    if (leftBarycenter !== rightBarycenter) {
                        return leftBarycenter - rightBarycenter;
                    }
                    if (left.sort !== right.sort) {
                        return left.sort - right.sort;
                    }
                    return left.name.localeCompare(right.name, "en");
                });
                entries.forEach((entry, rowIndex) => {
                    yPositions.set(entry.name, 54 + rowIndex * (nodeHeight + verticalGap));
                });
            });
        }
        const maxRows = Math.max(1, ...orderedTiers.map((entries) => entries.length));
        const nodes: TechTreeNode[] = [];
        const nodeByName = new Map<string, TechTreeNode>();
        orderedTiers.forEach((entries, tierIndex) => {
            entries.forEach((entry, rowIndex) => {
                const node = {
                    entry,
                    x: 36 + tierIndex * (nodeWidth + horizontalGap),
                    y: 54 + rowIndex * (nodeHeight + verticalGap),
                    width: nodeWidth,
                    height: nodeHeight
                };
                nodes.push(node);
                nodeByName.set(entry.name, node);
                for (const alias of entry.aliases) {
                    nodeByName.set(alias, node);
                }
                for (const choice of entry.choices) {
                    if (choice.name) {
                        nodeByName.set(choice.name, node);
                    }
                }
            });
        });
        const edges: TechTreeEdge[] = [];
        const seenEdges = new Set<string>();
        for (const node of nodes) {
            for (const dependencyName of dependencyDrafts[node.entry.name] ??
                node.entry.dependencies) {
                const dependencyNode = nodeByName.get(dependencyName);
                if (!dependencyNode || dependencyNode === node) {
                    continue;
                }
                const edgeKey = `${dependencyNode.entry.name}\u0000${node.entry.name}`;
                if (seenEdges.has(edgeKey)) {
                    continue;
                }
                seenEdges.add(edgeKey);
                edges.push({ from: dependencyNode, to: node });
            }
        }
        return {
            nodes,
            edges,
            width: 72 +
                Math.max(1, orderedTiers.length) * (nodeWidth + horizontalGap),
            height: 86 + maxRows * (nodeHeight + verticalGap),
            tiers
        };
    }, [dependencyDrafts, filteredEntries, tiers]);
    useEffect(() => {
        if (viewMode !== "tree") {
            return;
        }
        const scrollElement = treeScrollRef.current;
        if (!scrollElement) {
            return;
        }
        const scrollElementRef: HTMLDivElement = scrollElement;
        function updateRange() {
            const maximum = Math.max(0, scrollElementRef.scrollWidth - scrollElementRef.clientWidth);
            setHorizontalMaximum(maximum);
            setHorizontalOffset(Math.min(maximum, scrollElementRef.scrollLeft));
        }
        updateRange();
        scrollElementRef.addEventListener("scroll", updateRange, {
            passive: true
        });
        const observer = new ResizeObserver(updateRange);
        observer.observe(scrollElementRef);
        return () => {
            scrollElementRef.removeEventListener("scroll", updateRange);
            observer.disconnect();
        };
    }, [searchText, techEntries.length, treeLayout.width, treeZoom, viewMode]);
    const selectedTech = techEntries.find((entry) => `${entry.file.relativePath}:${entry.index}` === selectedTechKey) || null;
    const selectedDependencies = selectedTech
        ? resolveDependencies(selectedTech)
        : [];
    const selectedRequiresBonus = selectedTech
        ? resolveRequiresBonus(selectedTech)
        : "";
    const selectedRequiresBonusChanged = Boolean(selectedTech &&
        selectedRequiresBonus.trim() !== selectedTech.requiresBonus);
    const dependencyDraftCount = useMemo(() => techEntries.filter((entry) => {
        const diff = draftDiffForEntry(entry);
        return diff.dependenciesChanged || diff.requiresBonusChanged;
    }).length, [dependencyDrafts, requiresBonusDrafts, techEntries]);
    const bonusSuggestions = useMemo(() => {
        const names = new Set(knownBonusNames);
        for (const entry of techEntries) {
            if (entry.requiresBonus) {
                names.add(entry.requiresBonus);
            }
            for (const bonus of entryBonuses(entry)) {
                names.add(bonus);
            }
        }
        for (const value of Object.values(requiresBonusDrafts)) {
            const trimmed = value.trim();
            if (trimmed) {
                names.add(trimmed);
            }
        }
        return [...names].sort((left, right) => left.localeCompare(right, "en"));
    }, [knownBonusNames, requiresBonusDrafts, techEntries]);
    useEffect(() => {
        if (!selectedTech) {
            return;
        }
        let isCancelled = false;
        const pendingLinkSource = pendingLinkSourceRef.current;
        pendingLinkSourceRef.current = "";
        if (pendingLinkSource && pendingLinkSource !== selectedTech.name) {
            const pendingResolvedName = entryByName.get(pendingLinkSource)?.name ?? pendingLinkSource;
            updateEntryDependencies(selectedTech.name, (currentDependencies) => currentDependencies.some((dependency) => dependency === pendingLinkSource ||
                (entryByName.get(dependency)?.name ?? dependency) ===
                    pendingResolvedName)
                ? currentDependencies
                : [...currentDependencies, pendingResolvedName]);
            setLinkStatus(t("已将 {source} 设为 {target} 的前置科技，保存后生效。", {
                source: pendingLinkSource,
                target: selectedTech.name
            }));
        }
        else {
            setLinkStatus("");
        }
        setDependencyToAdd("");
        setLinkError("");
        window.acbricStudio
            .loadJsonFile(selectedTech.file.relativePath)
            .then((loadedFile) => {
            if (!isCancelled) {
                setLinkFileHash(loadedFile.hash);
            }
        })
            .catch((error: Error) => {
            if (!isCancelled) {
                setLinkError(error.message);
            }
        });
        return () => {
            isCancelled = true;
        };
    }, [selectedTech?.file.relativePath, selectedTech?.index]);
    const dependencyOptions = useMemo(() => {
        const optionMap = new Map<string, string>();
        for (const entry of techEntries) {
            if (!optionMap.has(entry.name)) {
                optionMap.set(entry.name, localizedNameForEntry(entry));
            }
        }
        const selectedResolvedNames = new Set((selectedTech
            ? dependencyDrafts[selectedTech.name] ?? selectedTech.dependencies
            : []).map((dependencyName) => entryByName.get(dependencyName)?.name ?? dependencyName));
        return [...optionMap.entries()]
            .filter(([name]) => name !== selectedTech?.name && !selectedResolvedNames.has(name))
            .sort((left, right) => left[1].localeCompare(right[1], "zh-CN"));
    }, [
        dependencyDrafts,
        displayLanguage,
        entryByName,
        languageLabels,
        selectedTech?.name,
        techEntries
    ]);
    function selectTech(entry: TechEntry) {
        const nextKey = `${entry.file.relativePath}:${entry.index}`;
        if (connectionMode) {
            if (linkSourceName === "") {
                setLinkSourceName(entry.name);
                setSelectedTechKey(nextKey);
                setLinkStatus(t("已选择前置科技 {name}，请再选择需要连接它的科技。", {
                    name: entry.name
                }));
                return;
            }
            if (linkSourceName === entry.name) {
                setLinkSourceName("");
                setLinkStatus(t("已取消本次科技连接选择。"));
                return;
            }
            pendingLinkSourceRef.current = linkSourceName;
            setLinkSourceName("");
            setSelectedTechKey(nextKey);
            return;
        }
        setLinkSourceName("");
        setSelectedTechKey(nextKey);
        setLinkStatus("");
    }
    function organizeTechView() {
        setSearchText("");
        setViewMode("tree");
        setTreeZoom(0.8);
        setSelectedTechKey("");
        setConnectionMode(false);
        setLinkSourceName("");
        window.requestAnimationFrame(() => {
            if (treeScrollRef.current) {
                treeScrollRef.current.scrollLeft = 0;
                treeScrollRef.current.scrollTop = 0;
            }
        });
    }
    function startTreePan(event: ReactPointerEvent<HTMLDivElement>) {
        if (event.button !== 2) {
            return;
        }
        const scrollElement = event.currentTarget;
        event.preventDefault();
        scrollElement.setPointerCapture(event.pointerId);
        panGestureRef.current = {
            pointerId: event.pointerId,
            startX: event.clientX,
            startY: event.clientY,
            scrollLeft: scrollElement.scrollLeft,
            scrollTop: scrollElement.scrollTop
        };
        setIsPanning(true);
    }
    function moveTreePan(event: ReactPointerEvent<HTMLDivElement>) {
        const gesture = panGestureRef.current;
        if (!gesture || gesture.pointerId !== event.pointerId) {
            return;
        }
        event.currentTarget.scrollLeft =
            gesture.scrollLeft - (event.clientX - gesture.startX);
        event.currentTarget.scrollTop =
            gesture.scrollTop - (event.clientY - gesture.startY);
    }
    function endTreePan(event: ReactPointerEvent<HTMLDivElement>) {
        if (panGestureRef.current?.pointerId !== event.pointerId) {
            return;
        }
        if (event.currentTarget.hasPointerCapture(event.pointerId)) {
            event.currentTarget.releasePointerCapture(event.pointerId);
        }
        panGestureRef.current = null;
        setIsPanning(false);
    }
    function addDependency() {
        if (!selectedTech || !dependencyToAdd) {
            return;
        }
        const dependencyName = dependencyToAdd;
        const resolvedName = entryByName.get(dependencyName)?.name ?? dependencyName;
        updateEntryDependencies(selectedTech.name, (currentDependencies) => currentDependencies.some((dependency) => (entryByName.get(dependency)?.name ?? dependency) === resolvedName)
            ? currentDependencies
            : [...currentDependencies, dependencyName]);
        setDependencyToAdd("");
    }
    function addDependencyBetween(targetName: string, sourceName: string) {
        if (!targetName || !sourceName || targetName === sourceName) {
            return;
        }
        const resolvedSourceName = entryByName.get(sourceName)?.name ?? sourceName;
        updateEntryDependencies(targetName, (currentDependencies) => currentDependencies.some((dependency) => (entryByName.get(dependency)?.name ?? dependency) ===
            resolvedSourceName)
            ? currentDependencies
            : [...currentDependencies, sourceName]);
        setLinkError("");
    }
    function removeDependencyBetween(targetName: string, dependencyName: string) {
        const resolvedDependencyName = entryByName.get(dependencyName)?.name ?? dependencyName;
        updateEntryDependencies(targetName, (currentDependencies) => currentDependencies.filter((dependency) => dependency !== dependencyName &&
            (entryByName.get(dependency)?.name ?? dependency) !==
                resolvedDependencyName));
        setLinkError("");
    }
    function moveBlueprintNode(name: string, position: BlueprintPosition) {
        setBlueprintState((currentState) => ({
            ...currentState,
            positions: { ...currentState.positions, [name]: position }
        }));
    }
    function resetBlueprintLayout() {
        setBlueprintState((currentState) => ({
            ...currentState,
            positions: {}
        }));
    }
    async function saveDependencyDrafts(onlySelected: boolean) {
        if (savingLink) {
            return;
        }
        const changedEntries = techEntries.filter((entry) => {
            if (onlySelected && entry.name !== selectedTech?.name) {
                return false;
            }
            const diff = draftDiffForEntry(entry);
            return diff.dependenciesChanged || diff.requiresBonusChanged;
        });
        if (changedEntries.length === 0) {
            return;
        }
        setSavingLink(true);
        setLinkError("");
        setLinkStatus("");
        try {
            const entriesByFile = new Map<string, TechEntry[]>();
            for (const entry of changedEntries) {
                const fileEntries = entriesByFile.get(entry.file.relativePath) || [];
                fileEntries.push(entry);
                entriesByFile.set(entry.file.relativePath, fileEntries);
            }
            const savedByKey = new Map<string, string[]>();
            const savedRequiresByKey = new Map<string, string>();
            let updatedProject: ProjectSummary | null = null;
            for (const [relativePath, fileEntries] of entriesByFile) {
                const loadedFile = await window.acbricStudio.loadJsonFile(relativePath);
                if (!Array.isArray(loadedFile.data)) {
                    throw new Error(t("科技文件不是数组，不能编辑连接。"));
                }
                const nextFileData = structuredClone(loadedFile.data);
                for (const entry of fileEntries) {
                    const targetRecord = nextFileData[entry.index];
                    if (!targetRecord || typeof targetRecord !== "object") {
                        throw new Error(t("目标科技条目 {name} 不存在或格式无效。", {
                            name: entry.name
                        }));
                    }
                    const nextDependencies = [
                        ...(dependencyDrafts[entry.name] ?? entry.dependencies)
                    ];
                    const nextRequiresBonus = (requiresBonusDrafts[entry.name] ?? entry.requiresBonus).trim();
                    const targetObject = targetRecord as Record<string, unknown>;
                    targetObject.dependencies = nextDependencies;
                    if (nextRequiresBonus === "") {
                        delete targetObject.requiresBonus;
                    }
                    else {
                        targetObject.requiresBonus = nextRequiresBonus;
                    }
                    const key = `${entry.file.relativePath}:${entry.index}`;
                    savedByKey.set(key, nextDependencies);
                    savedRequiresByKey.set(key, nextRequiresBonus);
                }
                const result = await window.acbricStudio.saveJsonFile({
                    relativePath,
                    data: nextFileData,
                    expectedHash: loadedFile.hash
                });
                if (result.conflict) {
                    throw new Error(result.message ||
                        t("科技文件 {path} 在编辑器外被修改，请重新载入后再保存。", {
                            path: relativePath
                        }));
                }
                if (result.project) {
                    updatedProject = result.project;
                }
                if (selectedTech && selectedTech.file.relativePath === relativePath) {
                    const reloaded = await window.acbricStudio.loadJsonFile(relativePath);
                    setLinkFileHash(reloaded.hash);
                }
            }
            if (updatedProject) {
                onProjectUpdated(updatedProject);
            }
            setTechEntries((currentEntries) => currentEntries.map((entry) => {
                const key = `${entry.file.relativePath}:${entry.index}`;
                const savedDependencies = savedByKey.get(key);
                const savedRequiresBonus = savedRequiresByKey.get(key);
                if (savedDependencies === undefined &&
                    savedRequiresBonus === undefined) {
                    return entry;
                }
                return {
                    ...entry,
                    ...(savedDependencies !== undefined
                        ? { dependencies: savedDependencies }
                        : {}),
                    ...(savedRequiresBonus !== undefined
                        ? { requiresBonus: savedRequiresBonus }
                        : {})
                };
            }));
            setDependencyDrafts((currentDrafts) => {
                const nextDrafts = { ...currentDrafts };
                for (const entry of changedEntries) {
                    delete nextDrafts[entry.name];
                }
                return nextDrafts;
            });
            setRequiresBonusDrafts((currentDrafts) => {
                const nextDrafts = { ...currentDrafts };
                for (const entry of changedEntries) {
                    delete nextDrafts[entry.name];
                }
                return nextDrafts;
            });
            setLinkStatus(changedEntries.length > 1
                ? t("已保存 {count} 项科技连接。", {
                    count: changedEntries.length
                })
                : t("科技连接已保存。"));
        }
        catch (error) {
            setLinkError((error as Error).message);
            setLinkStatus("");
        }
        finally {
            setSavingLink(false);
        }
    }
    const selectedDraftDiff = selectedTech
        ? draftDiffForEntry(selectedTech)
        : { dependenciesChanged: false, requiresBonusChanged: false };
    const linkChanged = selectedDraftDiff.dependenciesChanged ||
        selectedDraftDiff.requiresBonusChanged;
    return (<div className="tech-page page-scroll blueprint-tech-page">
      <div className="tech-page-heading">
        <div>
          <span className="eyebrow">RESEARCH NETWORK</span>
          <h2>{t("科技树浏览")}</h2>
          <p>
            {t("树状视图按源码中的 tier 分列，并使用 dependencies 建立连接；同层内按依赖重心排列。")}
          </p>
        </div>
        <div className="tech-toolbar">
          <div className="segmented-control tech-view-control">
            <button className={viewMode === "tree" ? "active" : ""} onClick={() => setViewMode("tree")}>
              <ListTree size={13}/>
              {t("树状")}
            </button>
            <button className={viewMode === "board" ? "active" : ""} onClick={() => setViewMode("board")}>
              <LayoutGrid size={13}/>
              {t("分栏")}
            </button>
            <button className={viewMode === "blueprint" ? "active" : ""} title={t("蓝图模式：拖动引脚连线来编辑科技依赖")} onClick={() => setViewMode("blueprint")}>
              <Workflow size={13}/>
              {t("蓝图")}
            </button>
          </div>
          <button className="button button-compact" title={t("整理布局并回到科技树起点")} onClick={organizeTechView}>
            <Sparkles size={13}/>
            {t("一键整理")}
          </button>
          <button className={`button button-compact ${connectionMode ? "active" : ""}`} title={t("先选择前置科技，再选择需要连接的科技")} onClick={() => {
            setConnectionMode((currentMode) => !currentMode);
            setLinkSourceName("");
            setLinkStatus("");
        }}>
            <Link2 size={13}/>
            {t("连接科技")}
          </button>
          <label className="tech-language-select" title={t("科技名称显示语言")}>
            <Languages size={14}/>
            <select value={displayLanguage} onChange={(event) => setDisplayLanguage(event.target.value)}>
              <option value="technical">{t("属性名")}</option>
              {languageOptions.map((language) => (<option value={language} key={language}>
                  {LANGUAGE_NAMES[language] || language.toUpperCase()}
                </option>))}
            </select>
          </label>
          <div className="entity-search wide">
            <Search size={16}/>
            <input value={searchText} placeholder={t("搜索科技、奖励或依赖")} onChange={(event) => setSearchText(event.target.value)}/>
          </div>
          <span className="tech-count">
            {filteredEntries.length} / {techEntries.length}
          </span>
        </div>
      </div>

      {connectionMode && (<div className="tech-link-mode-banner">
          <Link2 size={15}/>
          <span>
            {linkSourceName
                ? t("已选前置科技：{name}。请选择需要连接它的科技。", {
                    name: linkSourceName
                })
                : t("连接模式：先选择一个前置科技，再选择需要连接它的科技。")}
          </span>
          <button className="button button-compact" onClick={() => {
                setConnectionMode(false);
                setLinkSourceName("");
                setLinkStatus("");
            }}>
            {t("退出连接模式")}
          </button>
        </div>)}

      {loading ? (<div className="center-state panel">
          <LoaderCircle className="spin" size={28}/>
          <p>{t("正在读取科技定义…")}</p>
        </div>) : loadError ? (<div className="empty-editor-state">{loadError}</div>) : tiers.length === 0 ? (<div className="empty-editor-state">
          <FlaskConical size={28}/>
          <p>{t("没有符合条件的科技。")}</p>
        </div>) : viewMode === "tree" ? (<div className="tech-tree-shell">
          <div className="tech-tree-toolbar">
            <span>
              <GitBranch size={14}/>
              {t("{count} 条依赖连接", { count: treeLayout.edges.length })}
            </span>
            <div className="tree-horizontal-control">
              <button className="icon-button" title={t("向左移动")} disabled={horizontalOffset <= 0} onClick={() => {
                if (treeScrollRef.current) {
                    treeScrollRef.current.scrollLeft -= 340;
                }
            }}>
                <ChevronLeft size={14}/>
              </button>
              <input type="range" min={0} max={Math.max(1, horizontalMaximum)} value={Math.min(horizontalOffset, Math.max(1, horizontalMaximum))} disabled={horizontalMaximum <= 0} onChange={(event) => {
                const nextOffset = Number(event.target.value);
                setHorizontalOffset(nextOffset);
                if (treeScrollRef.current) {
                    treeScrollRef.current.scrollLeft = nextOffset;
                }
            }} aria-label={t("科技树横向位置")}/>
              <button className="icon-button" title={t("向右移动")} disabled={horizontalOffset >= horizontalMaximum} onClick={() => {
                if (treeScrollRef.current) {
                    treeScrollRef.current.scrollLeft += 340;
                }
            }}>
                <ChevronRight size={14}/>
              </button>
              <span className="tree-horizontal-readout">
                {Math.round(horizontalOffset)} / {Math.round(horizontalMaximum)}
              </span>
            </div>
            <div className="zoom-control">
              <button className="icon-button" title={t("缩小")} onClick={() => setTreeZoom((currentZoom) => Math.max(0.55, currentZoom - 0.1))}>
                <Minus size={14}/>
              </button>
              <span className="zoom-value tree-zoom-value">
                {Math.round(treeZoom * 100)}%
              </span>
              <button className="icon-button" title={t("放大")} onClick={() => setTreeZoom((currentZoom) => Math.min(1.35, currentZoom + 0.1))}>
                <Plus size={14}/>
              </button>
            </div>
          </div>
          <div className={`tech-tree-scroll ${isPanning ? "is-panning" : ""} ${connectionMode ? "is-linking" : ""}`} ref={treeScrollRef} onContextMenu={(event) => event.preventDefault()} onPointerDown={startTreePan} onPointerMove={moveTreePan} onPointerUp={endTreePan} onPointerCancel={endTreePan}>
            <div className="tech-tree-scale-frame" style={{
                width: treeLayout.width * treeZoom,
                height: treeLayout.height * treeZoom
            }}>
              <div className="tech-tree-canvas" style={{
                width: treeLayout.width,
                height: treeLayout.height,
                transform: `scale(${treeZoom})`
            }}>
                <svg className="tech-tree-edges" width={treeLayout.width} height={treeLayout.height} aria-hidden="true">
                  {treeLayout.edges.map((edge, index) => {
                const startX = edge.from.x + edge.from.width;
                const startY = edge.from.y + edge.from.height / 2;
                const endX = edge.to.x;
                const endY = edge.to.y + edge.to.height / 2;
                const middleX = (startX + endX) / 2;
                return (<path key={`${edge.from.entry.name}-${edge.to.entry.name}-${index}`} d={`M ${startX} ${startY} C ${middleX} ${startY}, ${middleX} ${endY}, ${endX} ${endY}`}/>);
            })}
                </svg>
                {treeLayout.tiers.map((tier, tierIndex) => (<span className="tech-tree-tier-label" key={tier.tier} style={{
                    left: 36 + tierIndex * (218 + 76)
                }}>
                    TIER {tier.tier}
                  </span>))}
                {treeLayout.nodes.map((node) => (<button className={`tech-tree-node ${node.entry.patch ? "is-patch" : ""} ${selectedTechKey ===
                    `${node.entry.file.relativePath}:${node.entry.index}`
                    ? "selected"
                    : ""} ${linkSourceName === node.entry.name
                    ? "link-source"
                    : ""}`} key={`${node.entry.file.relativePath}:${node.entry.index}`} style={{
                    left: node.x,
                    top: node.y,
                    width: node.width,
                    height: node.height
                }} onClick={() => selectTech(node.entry)} title={localizedNameForEntry(node.entry)}>
                    <TechIcon sprite={primaryIcon(node.entry)} className="tree-node-icon" scope={project.rootPath} size={29}/>
                    <span className="tree-node-copy">
                      <strong>{localizedNameForEntry(node.entry)}</strong>
                      <small>
                        {displayLanguage !== "technical"
                    ? `${node.entry.name} · `
                    : ""}
                        {t("{deps} 依赖 · {bonuses} 奖励", {
                    deps: (dependencyDrafts[node.entry.name] ??
                        node.entry.dependencies).length,
                    bonuses: entryBonuses(node.entry).length
                })}
                        {node.entry.choices.length > 0
                    ? ` · ${t("{count} 选项", {
                        count: node.entry.choices.length
                    })}`
                    : ""}
                      </small>
                    </span>
                    {node.entry.patch && <em>PATCH</em>}
                  </button>))}
              </div>
            </div>
          </div>
        </div>) : viewMode === "blueprint" ? (<TechBlueprintView entries={filteredEntries} scope={project.rootPath} baseNodes={treeLayout.nodes} positions={blueprintState.positions} onMoveNode={moveBlueprintNode} resolveDependencies={resolveDependencies} resolveRequiresBonus={resolveRequiresBonus} onChangeRequiresBonus={(entryName, value) => updateEntryRequiresBonus(entryName, value)} bonusOptions={bonusSuggestions} draftCount={dependencyDraftCount} saving={savingLink} selectedTechKey={selectedTechKey} onSelect={selectTech} onAddDependency={addDependencyBetween} onRemoveDependency={removeDependencyBetween} onSave={() => void saveDependencyDrafts(false)} onResetLayout={resetBlueprintLayout} localizedName={localizedNameForEntry} statusMessage={linkError || linkStatus} statusTone={linkError ? "error" : linkStatus ? "success" : ""}/>) : (<div className="tech-board">
          {tiers.map(({ tier, entries }) => (<section className="tech-column" key={tier}>
              <div className="tech-tier-heading">
                <span>TIER {tier}</span>
                <small>{t("{count} 项", { count: entries.length })}</small>
              </div>
              <div className="tech-card-stack">
                {entries.map((entry) => (<TechCard key={`${entry.file.relativePath}:${entry.index}`} entry={entry} scope={project.rootPath} displayName={localizedNameForEntry(entry)} technicalName={entry.name} isSelected={selectedTechKey ===
                        `${entry.file.relativePath}:${entry.index}`} onSelect={() => selectTech(entry)} onOpenBonus={onOpenBonus}/>))}
              </div>
            </section>))}
        </div>)}
      {selectedTech && (<aside className="tech-link-panel">
          <div className="tech-link-panel-header">
            <div>
              <span className="eyebrow">TECH CONNECTIONS</span>
              <h3>{localizedNameForEntry(selectedTech)}</h3>
              <code>{selectedTech.name}</code>
            </div>
            <button className="icon-button" aria-label={t("关闭科技连接面板")} onClick={() => setSelectedTechKey("")}>
              <X size={16}/>
            </button>
          </div>

          <div className="tech-link-summary">
            <span>
              <small>{t("层级")}</small>
              <strong>TIER {selectedTech.tier}</strong>
            </span>
            <span>
              <small>{t("依赖")}</small>
              <strong>{selectedDependencies.length}</strong>
            </span>
            <span>
              <small>{t("选项")}</small>
              <strong>{selectedTech.choices.length || 1}</strong>
            </span>
          </div>

          <div className="tech-link-section">
            <div className="tech-link-section-title">
              <span>{t("当前前置科技")}</span>
              <small>{t("移除后可重新添加")}</small>
            </div>
            <div className="tech-dependency-list">
              {selectedDependencies.map((dependency) => {
                const dependencyEntry = entryByName.get(dependency);
                return (<span className="tech-dependency-chip" key={dependency}>
                    <Link2 size={12}/>
                    <span>
                      {dependencyEntry
                        ? localizedNameForEntry(dependencyEntry)
                        : dependency}
                    </span>
                    <button title={t("移除此依赖")} onClick={() => updateEntryDependencies(selectedTech.name, (currentDependencies) => currentDependencies.filter((currentDependency) => currentDependency !== dependency))}>
                      <X size={12}/>
                    </button>
                  </span>);
            })}
              {selectedDependencies.length === 0 && (<span className="tech-no-dependencies">
                  {t("该科技没有前置依赖。")}
                </span>)}
            </div>
          </div>

          <div className="tech-link-section">
            <div className="tech-link-section-title">
              <span>{t("前置奖励（requiresBonus）")}</span>
              <small>{t("拥有该奖励后才可研究此科技")}</small>
            </div>
            <div className="tech-add-dependency-row tech-requires-bonus-row">
              <input className="field-input" list="tech-panel-bonus-options" value={selectedRequiresBonus} placeholder={t("留空表示不需要前置奖励")} onChange={(event) => updateEntryRequiresBonus(selectedTech.name, event.target.value)}/>
              {selectedRequiresBonus && (<button className="icon-button" title={t("清除前置奖励")} aria-label={t("清除前置奖励")} onClick={() => updateEntryRequiresBonus(selectedTech.name, "")}>
                  <X size={14}/>
                </button>)}
              <datalist id="tech-panel-bonus-options">
                {bonusSuggestions.map((bonusName) => (<option value={bonusName} key={bonusName}/>))}
              </datalist>
            </div>
            {selectedRequiresBonusChanged && (<small className="tech-requires-bonus-dirty">
                {t("有未保存修改，保存连接后写入科技文件。")}
              </small>)}
          </div>

          {entryBonuses(selectedTech).length > 0 && (<div className="tech-link-section">
              <div className="tech-link-section-title">
                <span>{t("科技奖励")}</span>
                <small>{t("点击跳转到奖励引用页")}</small>
              </div>
              <div className="tech-reward-jump-list">
                {entryBonuses(selectedTech).map((bonusName) => (<button className="tech-reward-jump" key={bonusName} onClick={() => onOpenBonus(bonusName)}>
                    <Gift size={12}/>
                    <span>{bonusName}</span>
                  </button>))}
              </div>
            </div>)}

          <div className="tech-link-section">
            <div className="tech-link-section-title">
              <span>{t("添加前置科技")}</span>
              <small>{t("新科技依赖所选项")}</small>
            </div>
            <div className="tech-add-dependency-row">
              <select value={dependencyToAdd} onChange={(event) => setDependencyToAdd(event.target.value)}>
                <option value="">{t("选择科技…")}</option>
                {dependencyOptions.map(([name, label]) => (<option value={name} key={name}>
                    {label} · {name}
                  </option>))}
              </select>
              <button className="icon-button" title={t("添加依赖")} disabled={!dependencyToAdd} onClick={addDependency}>
                <Plus size={15}/>
              </button>
            </div>
          </div>

          {selectedTech.choices.length > 1 && (<div className="tech-link-section">
              <div className="tech-link-section-title">
                <span>{t("科技选项")}</span>
                <small>{t("保存连接时不会改变选项")}</small>
              </div>
              <div className="tech-choice-name-list">
                {selectedTech.choices.map((choice) => (<span key={choice.name}>
                    {languageLabels[displayLanguage]?.get(`tech_${choice.name}`) || choice.name}
                  </span>))}
              </div>
            </div>)}

          {linkError && <div className="tech-link-error">{linkError}</div>}
          {linkStatus && (<div className="tech-link-success">{linkStatus}</div>)}

          <div className="tech-link-actions">
            <button className="button" disabled={entryBonuses(selectedTech).length === 0} onClick={() => onOpenBonus(entryBonuses(selectedTech)[0])}>
              <Gift size={15}/>
              {t("查看奖励")}
            </button>
            <button className="button" onClick={() => onEditDocument(selectedTech.file.relativePath, selectedTech.index)}>
              JSON
            </button>
            <button className="button button-primary" disabled={!linkChanged || !linkFileHash || savingLink} onClick={() => void saveDependencyDrafts(true)}>
              {savingLink ? (<LoaderCircle className="spin" size={15}/>) : (<Save size={15}/>)}
              {t("保存连接")}
            </button>
          </div>
        </aside>)}
    </div>);
}
