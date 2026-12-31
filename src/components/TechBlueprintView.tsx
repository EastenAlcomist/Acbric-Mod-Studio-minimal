import { useEffect, useMemo, useRef, useState } from "react";
import type { PointerEvent as ReactPointerEvent } from "react";
import { Crosshair, Link2, LoaderCircle, Save, Trash2, X } from "lucide-react";
import { TechIcon, entryBonuses } from "./TechPage";
import { useI18n } from "../lib/i18n";
import type { TechEntry, TechTreeNode } from "./TechPage";
export interface BlueprintPosition {
    x: number;
    y: number;
}
interface TechBlueprintViewProps {
    entries: TechEntry[];
    scope: string;
    baseNodes: TechTreeNode[];
    positions: Record<string, BlueprintPosition>;
    onMoveNode: (name: string, position: BlueprintPosition) => void;
    resolveDependencies: (entry: TechEntry) => string[];
    resolveRequiresBonus: (entry: TechEntry) => string;
    onChangeRequiresBonus: (entryName: string, value: string) => void;
    bonusOptions: string[];
    draftCount: number;
    saving: boolean;
    selectedTechKey: string;
    onSelect: (entry: TechEntry) => void;
    onAddDependency: (targetName: string, sourceName: string) => void;
    onRemoveDependency: (targetName: string, dependencyName: string) => void;
    onSave: () => void;
    onResetLayout: () => void;
    localizedName: (entry: TechEntry) => string;
    statusMessage: string;
    statusTone: "" | "success" | "error";
}
interface WireEdge {
    key: string;
    source: TechEntry;
    target: TechEntry;
    dependencyName: string;
    isDraft: boolean;
}
interface WireDragState {
    direction: "out" | "in";
    anchor: TechEntry;
    pointer: BlueprintPosition;
    candidate: TechEntry | null;
}
const NODE_WIDTH = 252;
const NODE_HEIGHT = 120;
const COLUMN_PITCH = 372;
const ROW_PITCH = 144;
const PIN_OFFSET_Y = 64;
const MIN_ZOOM = 0.35;
const MAX_ZOOM = 1.8;
const TIER_ACCENTS = [
    "var(--monokai-cyan)",
    "var(--monokai-green)",
    "var(--monokai-yellow)",
    "var(--monokai-orange)",
    "var(--monokai-pink)",
    "var(--monokai-purple)"
];
function wirePath(from: BlueprintPosition, to: BlueprintPosition): string {
    const bend = Math.max(46, Math.min(190, Math.abs(to.x - from.x) * 0.5));
    return `M ${from.x} ${from.y} C ${from.x + bend} ${from.y}, ${to.x - bend} ${to.y}, ${to.x} ${to.y}`;
}
function entryKey(entry: TechEntry): string {
    return `${entry.file.relativePath}:${entry.index}`;
}
export default function TechBlueprintView({ entries, scope, baseNodes, positions, onMoveNode, resolveDependencies, resolveRequiresBonus, onChangeRequiresBonus, bonusOptions, draftCount, saving, selectedTechKey, onSelect, onAddDependency, onRemoveDependency, onSave, onResetLayout, localizedName, statusMessage, statusTone }: TechBlueprintViewProps) {
    const { t } = useI18n();
    const canvasRef = useRef<HTMLDivElement>(null);
    const [view, setView] = useState({ x: 28, y: 18, zoom: 0.78 });
    const [isPanning, setIsPanning] = useState(false);
    const [selectedEdgeKey, setSelectedEdgeKey] = useState("");
    const [wireDrag, setWireDrag] = useState<WireDragState | null>(null);
    const entryByName = useMemo(() => {
        const map = new Map<string, TechEntry>();
        for (const entry of entries) {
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
    }, [entries]);
    const basePositions = useMemo(() => {
        const yByEntry = new Map<string, number>();
        for (const node of baseNodes) {
            yByEntry.set(entryKey(node.entry), node.y);
        }
        const tierMap = new Map<number, TechEntry[]>();
        for (const entry of entries) {
            const list = tierMap.get(entry.tier) || [];
            list.push(entry);
            tierMap.set(entry.tier, list);
        }
        const map = new Map<string, BlueprintPosition>();
        const sortedTiers = [...tierMap.entries()].sort(([leftTier], [rightTier]) => leftTier - rightTier);
        sortedTiers.forEach(([, tierEntries], tierIndex) => {
            tierEntries.sort((left, right) => (yByEntry.get(entryKey(left)) ?? 0) -
                (yByEntry.get(entryKey(right)) ?? 0));
            tierEntries.forEach((entry, rowIndex) => {
                map.set(entryKey(entry), {
                    x: 48 + tierIndex * COLUMN_PITCH,
                    y: 44 + rowIndex * ROW_PITCH
                });
            });
        });
        return {
            map,
            tiers: sortedTiers.map(([tier], tierIndex) => ({ tier, tierIndex }))
        };
    }, [baseNodes, entries]);
    function positionOf(entry: TechEntry): BlueprintPosition {
        const key = entryKey(entry);
        return (positions[key] ??
            basePositions.map.get(key) ?? { x: 48, y: 44 });
    }
    const edges = useMemo(() => {
        const result: WireEdge[] = [];
        const seen = new Set<string>();
        for (const target of entries) {
            for (const dependencyName of resolveDependencies(target)) {
                const source = entryByName.get(dependencyName);
                if (!source || source === target) {
                    continue;
                }
                const key = `${source.name}->${target.name}`;
                if (seen.has(key)) {
                    continue;
                }
                seen.add(key);
                const isDraft = !target.dependencies.some((savedDependency) => (entryByName.get(savedDependency)?.name ?? savedDependency) ===
                    source.name);
                result.push({
                    key,
                    source,
                    target,
                    dependencyName,
                    isDraft
                });
            }
        }
        return result;
    }, [entries, entryByName, resolveDependencies]);
    useEffect(() => {
        if (selectedEdgeKey && !edges.some((edge) => edge.key === selectedEdgeKey)) {
            setSelectedEdgeKey("");
        }
    }, [edges, selectedEdgeKey]);
    useEffect(() => {
        if (!selectedEdgeKey) {
            return;
        }
        function handleKeyDown(event: KeyboardEvent) {
            const targetElement = event.target as HTMLElement | null;
            if (targetElement &&
                ["INPUT", "TEXTAREA", "SELECT"].includes(targetElement.tagName)) {
                return;
            }
            if (event.key === "Delete" || event.key === "Backspace") {
                const edge = edges.find((item) => item.key === selectedEdgeKey);
                if (edge) {
                    event.preventDefault();
                    onRemoveDependency(edge.target.name, edge.dependencyName);
                }
                setSelectedEdgeKey("");
            }
            else if (event.key === "Escape") {
                setSelectedEdgeKey("");
            }
        }
        window.addEventListener("keydown", handleKeyDown);
        return () => window.removeEventListener("keydown", handleKeyDown);
    }, [edges, onRemoveDependency, selectedEdgeKey]);
    useEffect(() => {
        const canvas = canvasRef.current;
        if (!canvas) {
            return;
        }
        function handleWheel(event: WheelEvent) {
            event.preventDefault();
            const rect = canvas!.getBoundingClientRect();
            const pointerX = event.clientX - rect.left;
            const pointerY = event.clientY - rect.top;
            setView((currentView) => {
                const nextZoom = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, currentView.zoom * Math.exp(-event.deltaY * 0.0012)));
                if (nextZoom === currentView.zoom) {
                    return currentView;
                }
                const worldX = (pointerX - currentView.x) / currentView.zoom;
                const worldY = (pointerY - currentView.y) / currentView.zoom;
                return {
                    zoom: nextZoom,
                    x: pointerX - worldX * nextZoom,
                    y: pointerY - worldY * nextZoom
                };
            });
        }
        canvas.addEventListener("wheel", handleWheel, { passive: false });
        return () => canvas.removeEventListener("wheel", handleWheel);
    }, []);
    function clientToWorld(clientX: number, clientY: number, currentView = view): BlueprintPosition {
        const rect = canvasRef.current?.getBoundingClientRect();
        if (!rect) {
            return { x: 0, y: 0 };
        }
        return {
            x: (clientX - rect.left - currentView.x) / currentView.zoom,
            y: (clientY - rect.top - currentView.y) / currentView.zoom
        };
    }
    function candidateAt(clientX: number, clientY: number, anchor: TechEntry): {
        world: BlueprintPosition;
        candidate: TechEntry | null;
    } {
        const world = clientToWorld(clientX, clientY);
        let candidate: TechEntry | null = null;
        for (const entry of entries) {
            if (entry === anchor) {
                continue;
            }
            const position = positionOf(entry);
            if (!position) {
                continue;
            }
            if (world.x >= position.x - 12 &&
                world.x <= position.x + NODE_WIDTH + 12 &&
                world.y >= position.y - 12 &&
                world.y <= position.y + NODE_HEIGHT + 12) {
                candidate = entry;
                break;
            }
        }
        return { world, candidate };
    }
    function startPan(event: ReactPointerEvent<HTMLDivElement>) {
        if (event.button !== 0 && event.button !== 1 && event.button !== 2) {
            return;
        }
        event.preventDefault();
        setSelectedEdgeKey("");
        const startX = event.clientX;
        const startY = event.clientY;
        const startView = view;
        setIsPanning(true);
        function handleMove(moveEvent: PointerEvent) {
            setView({
                ...startView,
                x: startView.x + (moveEvent.clientX - startX),
                y: startView.y + (moveEvent.clientY - startY)
            });
        }
        function stopPan() {
            setIsPanning(false);
            window.removeEventListener("pointermove", handleMove);
            window.removeEventListener("pointerup", stopPan);
            window.removeEventListener("pointercancel", stopPan);
        }
        window.addEventListener("pointermove", handleMove);
        window.addEventListener("pointerup", stopPan);
        window.addEventListener("pointercancel", stopPan);
    }
    function startNodeDrag(event: ReactPointerEvent<HTMLDivElement>, entry: TechEntry) {
        if (event.button !== 0) {
            return;
        }
        if ((event.target as HTMLElement).closest(".blueprint-pin")) {
            return;
        }
        event.stopPropagation();
        event.preventDefault();
        onSelect(entry);
        const startX = event.clientX;
        const startY = event.clientY;
        const origin = positionOf(entry);
        const zoom = view.zoom;
        let moved = false;
        function handleMove(moveEvent: PointerEvent) {
            const deltaX = (moveEvent.clientX - startX) / zoom;
            const deltaY = (moveEvent.clientY - startY) / zoom;
            if (!moved && Math.abs(deltaX) + Math.abs(deltaY) < 3) {
                return;
            }
            moved = true;
            onMoveNode(entryKey(entry), {
                x: Math.round(origin.x + deltaX),
                y: Math.round(origin.y + deltaY)
            });
        }
        function stopDrag() {
            window.removeEventListener("pointermove", handleMove);
            window.removeEventListener("pointerup", stopDrag);
            window.removeEventListener("pointercancel", stopDrag);
        }
        window.addEventListener("pointermove", handleMove);
        window.addEventListener("pointerup", stopDrag);
        window.addEventListener("pointercancel", stopDrag);
    }
    function startWireDrag(event: ReactPointerEvent<HTMLButtonElement>, direction: "out" | "in", anchor: TechEntry) {
        if (event.button !== 0) {
            return;
        }
        event.stopPropagation();
        event.preventDefault();
        setSelectedEdgeKey("");
        setWireDrag({
            direction,
            anchor,
            pointer: clientToWorld(event.clientX, event.clientY),
            candidate: null
        });
        function handleMove(moveEvent: PointerEvent) {
            const { world, candidate } = candidateAt(moveEvent.clientX, moveEvent.clientY, anchor);
            setWireDrag({ direction, anchor, pointer: world, candidate });
        }
        function stopWire(upEvent: PointerEvent) {
            window.removeEventListener("pointermove", handleMove);
            window.removeEventListener("pointerup", stopWire);
            window.removeEventListener("pointercancel", stopWire);
            setWireDrag(null);
            if (upEvent.type !== "pointerup") {
                return;
            }
            const { candidate } = candidateAt(upEvent.clientX, upEvent.clientY, anchor);
            if (!candidate) {
                return;
            }
            if (direction === "out") {
                onAddDependency(candidate.name, anchor.name);
            }
            else {
                onAddDependency(anchor.name, candidate.name);
            }
        }
        window.addEventListener("pointermove", handleMove);
        window.addEventListener("pointerup", stopWire);
        window.addEventListener("pointercancel", stopWire);
    }
    function removeSelectedEdge() {
        const edge = edges.find((item) => item.key === selectedEdgeKey);
        if (edge) {
            onRemoveDependency(edge.target.name, edge.dependencyName);
        }
        setSelectedEdgeKey("");
    }
    const canvasWidth = Math.max(2200, ...entries.map((entry) => positionOf(entry).x + NODE_WIDTH + 420));
    const canvasHeight = Math.max(1500, ...entries.map((entry) => positionOf(entry).y + NODE_HEIGHT + 320));
    let previewWire = "";
    if (wireDrag) {
        const anchorPosition = positionOf(wireDrag.anchor);
        if (wireDrag.direction === "out") {
            previewWire = wirePath({ x: anchorPosition.x + NODE_WIDTH, y: anchorPosition.y + PIN_OFFSET_Y }, wireDrag.candidate
                ? {
                    x: positionOf(wireDrag.candidate).x,
                    y: positionOf(wireDrag.candidate).y + PIN_OFFSET_Y
                }
                : wireDrag.pointer);
        }
        else {
            previewWire = wirePath(wireDrag.candidate
                ? {
                    x: positionOf(wireDrag.candidate).x + NODE_WIDTH,
                    y: positionOf(wireDrag.candidate).y + PIN_OFFSET_Y
                }
                : wireDrag.pointer, { x: anchorPosition.x, y: anchorPosition.y + PIN_OFFSET_Y });
        }
    }
    const selectedEdge = edges.find((edge) => edge.key === selectedEdgeKey) || null;
    const selectedEntry = entries.find((entry) => entryKey(entry) === selectedTechKey) || null;
    const selectedRequiresBonus = selectedEntry
        ? resolveRequiresBonus(selectedEntry)
        : "";
    const selectedRequiresBonusChanged = Boolean(selectedEntry &&
        selectedRequiresBonus.trim() !== selectedEntry.requiresBonus);
    return (<div className="blueprint-shell">
      <div className="blueprint-toolbar">
        <span className="blueprint-hint">
          <Link2 size={14}/>
          {t("从节点右侧输出引脚拖到目标节点建立依赖；点击连线后按 Delete 移除；滚轮缩放，拖动空白平移。")}
        </span>
        <div className="blueprint-toolbar-actions">
          {statusMessage && (<span className={`blueprint-status ${statusTone}`}>
              {statusMessage}
            </span>)}
          {selectedEdge && (<span className="blueprint-selected-edge">
              {t("已选连线：")}
              {localizedName(selectedEdge.source)} →{" "}
              {localizedName(selectedEdge.target)}
              <button title={t("删除所选连线 (Delete)")} onClick={removeSelectedEdge}>
                <Trash2 size={12}/>
              </button>
            </span>)}
          <button className="button button-compact" title={t("重置缩放与平移")} onClick={() => setView({ x: 28, y: 18, zoom: 0.78 })}>
            <Crosshair size={13}/>
            {t("重置视图")}
          </button>
          <button className="button button-compact" title={t("清除手动拖动的位置，按层级重新排列节点")} onClick={onResetLayout}>
            {t("整理节点布局")}
          </button>
          {draftCount > 0 && (<button className="button button-compact button-primary" disabled={saving} onClick={onSave}>
              {saving ? (<LoaderCircle className="spin" size={13}/>) : (<Save size={13}/>)}
              {t("保存连接 ({count})", { count: draftCount })}
            </button>)}
        </div>
      </div>

      <div ref={canvasRef} className={`blueprint-canvas ${isPanning ? "is-panning" : ""} ${wireDrag ? "is-wiring" : ""}`} style={{
            backgroundPosition: `${view.x}px ${view.y}px, ${view.x}px ${view.y}px, ${view.x}px ${view.y}px, ${view.x}px ${view.y}px`,
            backgroundSize: `${24 * view.zoom}px ${24 * view.zoom}px, ${24 * view.zoom}px ${24 * view.zoom}px, ${120 * view.zoom}px ${120 * view.zoom}px, ${120 * view.zoom}px ${120 * view.zoom}px`
        }} onPointerDown={startPan} onContextMenu={(event) => event.preventDefault()}>
        <div className="blueprint-world" style={{
            transform: `translate(${view.x}px, ${view.y}px) scale(${view.zoom})`
        }}>
          <svg className="blueprint-wires" width={canvasWidth} height={canvasHeight} aria-hidden="true">
            {edges.map((edge) => {
            const sourcePosition = positionOf(edge.source);
            const targetPosition = positionOf(edge.target);
            const pathData = wirePath({
                x: sourcePosition.x + NODE_WIDTH,
                y: sourcePosition.y + PIN_OFFSET_Y
            }, {
                x: targetPosition.x,
                y: targetPosition.y + PIN_OFFSET_Y
            });
            const isSelected = edge.key === selectedEdgeKey;
            return (<g key={edge.key}>
                  <path className={`blueprint-wire ${edge.isDraft ? "is-draft" : ""} ${isSelected ? "is-selected" : ""}`} d={pathData}/>
                  <path className="blueprint-wire-hit" d={pathData} onPointerDown={(event) => {
                    event.stopPropagation();
                }} onClick={(event) => {
                    event.stopPropagation();
                    setSelectedEdgeKey(edge.key);
                }} onDoubleClick={(event) => {
                    event.stopPropagation();
                    onRemoveDependency(edge.target.name, edge.dependencyName);
                    setSelectedEdgeKey("");
                }}>
                    <title>
                      {t("{source} → {target}（点击选中，Delete 移除，双击直接删除）", {
                    source: localizedName(edge.source),
                    target: localizedName(edge.target)
                })}
                    </title>
                  </path>
                </g>);
        })}
            {previewWire && (<path className={`blueprint-wire is-preview ${wireDrag?.candidate ? "is-snapped" : ""}`} d={previewWire}/>)}
          </svg>

          {basePositions.tiers.map(({ tier, tierIndex }) => (<span className="blueprint-tier-label" key={tier} style={{ left: 48 + tierIndex * COLUMN_PITCH, top: 12 }}>
              TIER {tier}
            </span>))}

          {entries.map((entry) => {
            const position = positionOf(entry);
            const isSelected = selectedTechKey === entryKey(entry);
            const isTarget = wireDrag?.direction === "out" && wireDrag.candidate === entry;
            const isSource = wireDrag?.direction === "in" && wireDrag.candidate === entry;
            const dependencies = resolveDependencies(entry);
            const requiresBonus = resolveRequiresBonus(entry);
            const accent = TIER_ACCENTS[((entry.tier % TIER_ACCENTS.length) + TIER_ACCENTS.length) %
                TIER_ACCENTS.length];
            return (<div key={entryKey(entry)} className={`blueprint-node ${isSelected ? "selected" : ""} ${entry.patch ? "is-patch" : ""} ${isTarget ? "is-link-target" : ""} ${isSource ? "is-link-source" : ""}`} style={{
                    left: position.x,
                    top: position.y,
                    width: NODE_WIDTH,
                    height: NODE_HEIGHT,
                    ["--node-accent" as string]: accent
                }} onPointerDown={(event) => startNodeDrag(event, entry)} title={entry.name}>
                <div className="blueprint-node-header">
                  <TechIcon sprite={entry.icon || entry.choices[0]?.icon || null} className="blueprint-node-icon" scope={scope} size={20}/>
                  <span className="blueprint-node-title">
                    {localizedName(entry)}
                  </span>
                  {entry.patch && <em>PATCH</em>}
                </div>
                <div className="blueprint-node-body">
                  <span className="blueprint-node-meta">
                    TIER {entry.tier}
                    {localizedName(entry) !== entry.name
                    ? ` · ${entry.name}`
                    : ""}
                  </span>
                  <span className="blueprint-node-facts">
                    {t("{deps} 依赖 · {bonuses} 奖励", {
                    deps: dependencies.length,
                    bonuses: entryBonuses(entry).length
                })}
                  </span>
                  {requiresBonus && (<span className="blueprint-node-requirement" title={t("需要前置奖励：{bonus}", {
                        bonus: requiresBonus
                    })}>
                      {t("需要奖励：{bonus}", { bonus: requiresBonus })}
                    </span>)}
                </div>
                <span className="blueprint-pin-caption caption-left">
                  {t("前置依赖")}
                </span>
                <span className="blueprint-pin-caption caption-right">
                  {t("后续输出")}
                </span>
                <button type="button" className={`blueprint-pin blueprint-pin-input ${wireDrag?.direction === "in" &&
                    wireDrag.anchor === entry
                    ? "is-active"
                    : ""}`} title={t("前置依赖输入：拖到前置科技节点以添加依赖")} aria-label={t("{name} 前置依赖输入", { name: entry.name })} onPointerDown={(event) => startWireDrag(event, "in", entry)}/>
                <button type="button" className={`blueprint-pin blueprint-pin-output ${wireDrag?.direction === "out" &&
                    wireDrag.anchor === entry
                    ? "is-active"
                    : ""}`} title={t("后续输出：拖到目标科技节点，使其依赖此科技")} aria-label={t("{name} 后续输出", { name: entry.name })} onPointerDown={(event) => startWireDrag(event, "out", entry)}/>
              </div>);
        })}
        </div>
      </div>

      {selectedEntry && (<div className="blueprint-requires-inspector" onPointerDown={(event) => event.stopPropagation()} onWheel={(event) => event.stopPropagation()}>
          <div className="blueprint-inspector-title">
            <div>
              <span className="eyebrow">TECH REQUIREMENT</span>
              <strong>{localizedName(selectedEntry)}</strong>
            </div>
            <code>{selectedEntry.name}</code>
          </div>
          <label className="blueprint-requires-field">
            <span>{t("前置奖励（requiresBonus）")}</span>
            <div className="blueprint-requires-input-row">
              <input list="blueprint-requires-bonus-options" value={selectedRequiresBonus} placeholder={t("留空表示不需要前置奖励")} onChange={(event) => onChangeRequiresBonus(selectedEntry.name, event.target.value)}/>
              {selectedRequiresBonus && (<button type="button" title={t("清除前置奖励")} aria-label={t("清除前置奖励")} onClick={() => onChangeRequiresBonus(selectedEntry.name, "")}>
                  <X size={12}/>
                </button>)}
            </div>
            <datalist id="blueprint-requires-bonus-options">
              {bonusOptions.map((bonusName) => (<option value={bonusName} key={bonusName}/>))}
            </datalist>
          </label>
          <p>
            {t("玩家帝国需先拥有该 Bonus 才能看到并研究此科技；留空表示无前置奖励。")}
          </p>
          {selectedRequiresBonusChanged && (<em className="blueprint-inspector-dirty">{t("有未保存修改")}</em>)}
        </div>)}
    </div>);
}
