import { Fragment, useEffect, useMemo, useState } from "react";
import { ArrowRight, ChevronDown, ChevronUp, Copy, FolderOpen, Layers, LoaderCircle, Plus, RefreshCw, RotateCcw, Save, Search, Ship, Trash2, X } from "lucide-react";
import ColumnResizer from "./ColumnResizer";
import { useResizableColumns } from "../lib/useResizableColumns";
import { translate as tr, useI18n } from "../lib/i18n";
import { formatCount } from "../lib/format";
import type { FleetCatalog, FleetDesignOption, FleetStrategy, ProjectSummary } from "../types";
interface FleetPageProps {
    project: ProjectSummary;
    onProjectUpdated: (project: ProjectSummary) => void;
    onNotify: (toast: {
        message: string;
        tone: "success" | "error" | "info";
    }) => void;
}
type FleetShipClass = "ships" | "landships" | "buildings";
type TierKey = "shipTiers" | "landshipTiers" | "buildingTiers";
type UpgradeKey = "shipUpgradeSequences" | "landshipUpgradeSequences" | "buildingUpgradeSequences";
const SHIP_CLASSES: FleetShipClass[] = ["ships", "landships", "buildings"];
const SHIP_CLASS_META: Record<FleetShipClass, {
    label: string;
    tiersKey: TierKey;
    upgradesKey: UpgradeKey;
}> = {
    ships: {
        label: "飞艇",
        tiersKey: "shipTiers",
        upgradesKey: "shipUpgradeSequences"
    },
    landships: {
        label: "陆行舰",
        tiersKey: "landshipTiers",
        upgradesKey: "landshipUpgradeSequences"
    },
    buildings: {
        label: "建筑",
        tiersKey: "buildingTiers",
        upgradesKey: "buildingUpgradeSequences"
    }
};
interface FleetDraft {
    key: string;
    source: "mod" | "game";
    isNew: boolean;
    filePath: string;
    itemIndex: number;
    fileHash: string;
    strategy: FleetStrategy;
    original: FleetStrategy | null;
}
function cloneStrategy(strategy: FleetStrategy): FleetStrategy {
    return JSON.parse(JSON.stringify(strategy)) as FleetStrategy;
}
function normalizeFleetStrategy(raw: FleetStrategy): FleetStrategy {
    const strategy: FleetStrategy = { ...raw };
    for (const key of [
        "shipTiers",
        "landshipTiers",
        "buildingTiers",
        "shipUpgradeSequences",
        "landshipUpgradeSequences",
        "buildingUpgradeSequences",
        "techs",
        "charges"
    ] as const) {
        if (!Array.isArray(strategy[key])) {
            (strategy as Record<string, unknown>)[key] = [];
        }
    }
    return strategy;
}
function prepareStrategyForSave(raw: FleetStrategy): FleetStrategy {
    const strategy = normalizeFleetStrategy(cloneStrategy(raw));
    strategy.name = String(strategy.name || "").trim();
    if (typeof strategy.displayName === "string" &&
        strategy.displayName.trim() === "") {
        delete strategy.displayName;
    }
    if (Array.isArray(strategy.charges) && strategy.charges.length === 0) {
        delete strategy.charges;
    }
    if (!strategy.requiredCharge) {
        delete strategy.requiredCharge;
    }
    if (!strategy.minDifficultyLevel) {
        delete strategy.minDifficultyLevel;
    }
    if (!strategy.maxDifficultyLevel) {
        delete strategy.maxDifficultyLevel;
    }
    return strategy;
}
function tierNumberLabel(tierNumber: number, shipClass: FleetShipClass) {
    return tierNumber === 0 && shipClass !== "landships"
        ? tr("T0（无科技）")
        : `T${tierNumber}`;
}
function countTierItems(tiers: string[][] | undefined): number {
    return (tiers || []).reduce((total, tier) => total + (Array.isArray(tier) ? tier.length : 0), 0);
}
function uniqueStrategyName(base: string, drafts: FleetDraft[]): string {
    const names = new Set(drafts.map((draft) => draft.strategy.name));
    if (!names.has(base)) {
        return base;
    }
    let suffix = 2;
    while (names.has(`${base}_${suffix}`)) {
        suffix += 1;
    }
    return `${base}_${suffix}`;
}
function createBlankStrategy(name: string): FleetStrategy {
    return {
        name,
        displayName: tr("新 AI 舰队"),
        enabled: true,
        shipTiers: [[]],
        shipUpgradeSequences: [],
        landshipTiers: [[]],
        landshipUpgradeSequences: [],
        buildingTiers: [[]],
        buildingUpgradeSequences: [],
        techs: [],
        charges: []
    };
}
export default function FleetPage({ project, onProjectUpdated, onNotify }: FleetPageProps) {
    const { t } = useI18n();
    const [catalog, setCatalog] = useState<FleetCatalog | null>(null);
    const [drafts, setDrafts] = useState<FleetDraft[]>([]);
    const [selectedKey, setSelectedKey] = useState("");
    const [loading, setLoading] = useState(true);
    const [loadError, setLoadError] = useState("");
    const [saving, setSaving] = useState(false);
    const [deleting, setDeleting] = useState(false);
    const [activeClass, setActiveClass] = useState<FleetShipClass>("ships");
    const [pickerTier, setPickerTier] = useState<{
        shipClass: FleetShipClass;
        tierNumber: number;
    } | null>(null);
    const [pickerSearch, setPickerSearch] = useState("");
    const [upgradeFrom, setUpgradeFrom] = useState("");
    const [upgradeTo, setUpgradeTo] = useState("");
    const [chargeToAdd, setChargeToAdd] = useState("");
    const [techToAdd, setTechToAdd] = useState("");
    const [newDraftCounter, setNewDraftCounter] = useState(1);
    const [reloadToken, setReloadToken] = useState(0);
    const fleetColumns = useResizableColumns("acbric-layout:fleets", [264, 340], [200, 270], [400, 540]);
    useEffect(() => {
        let isCancelled = false;
        setLoading(true);
        setLoadError("");
        window.acbricStudio
            .getFleetCatalog()
            .then((nextCatalog) => {
            if (isCancelled) {
                return;
            }
            setCatalog(nextCatalog);
            const nextDrafts: FleetDraft[] = nextCatalog.strategies.map((summary) => {
                const normalized = normalizeFleetStrategy(summary.strategy);
                return {
                    key: summary.id,
                    source: summary.source,
                    isNew: false,
                    filePath: summary.filePath,
                    itemIndex: summary.itemIndex,
                    fileHash: summary.fileHash || "",
                    strategy: normalized,
                    original: cloneStrategy(normalized)
                };
            });
            setDrafts(nextDrafts);
            setSelectedKey((currentKey) => nextDrafts.some((draft) => draft.key === currentKey)
                ? currentKey
                : nextDrafts[0]?.key || "");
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
    }, [project.rootPath, reloadToken]);
    const activeDraft = drafts.find((draft) => draft.key === selectedKey) || null;
    const readOnly = activeDraft?.source === "game";
    const strategy = activeDraft?.strategy || null;
    const isDirty = Boolean(activeDraft &&
        (activeDraft.isNew ||
            JSON.stringify(activeDraft.strategy) !==
                JSON.stringify(activeDraft.original)));
    const modDrafts = drafts.filter((draft) => draft.source === "mod");
    const gameDrafts = drafts.filter((draft) => draft.source === "game");
    const activeMeta = SHIP_CLASS_META[activeClass];
    const classTiers = useMemo(() => strategy
        ? ((strategy[activeMeta.tiersKey] as string[][] | undefined) || [])
        : [], [activeMeta.tiersKey, strategy]);
    const displayTiers = useMemo(() => [...classTiers].reverse(), [classTiers]);
    const upgradeSequences = strategy
        ? ((strategy[activeMeta.upgradesKey] as string[][] | undefined) || [])
        : [];
    const classShipNames = useMemo(() => {
        const names: string[] = [];
        for (const tier of classTiers) {
            for (const name of tier) {
                if (!names.includes(name)) {
                    names.push(name);
                }
            }
        }
        return names;
    }, [classTiers]);
    const designsForActiveClass: FleetDesignOption[] = useMemo(() => catalog?.designs[activeClass] || [], [activeClass, catalog]);
    const filteredPickerDesigns = useMemo(() => {
        const normalizedSearch = pickerSearch
            .trim()
            .toLocaleLowerCase("zh-CN");
        const usedNames = new Set(classShipNames);
        return designsForActiveClass
            .filter((design) => !usedNames.has(design.name))
            .filter((design) => normalizedSearch === "" ||
            design.name.toLocaleLowerCase("zh-CN").includes(normalizedSearch) ||
            (design.title || "")
                .toLocaleLowerCase("zh-CN")
                .includes(normalizedSearch));
    }, [classShipNames, designsForActiveClass, pickerSearch]);
    useEffect(() => {
        setPickerTier(null);
        setPickerSearch("");
        setUpgradeFrom("");
        setUpgradeTo("");
        setChargeToAdd("");
        setTechToAdd("");
    }, [selectedKey]);
    function updateActiveStrategy(updater: (strategy: FleetStrategy) => FleetStrategy) {
        if (!activeDraft || activeDraft.source === "game") {
            return;
        }
        const draftKey = activeDraft.key;
        setDrafts((currentDrafts) => currentDrafts.map((draft) => draft.key === draftKey
            ? { ...draft, strategy: normalizeFleetStrategy(updater(draft.strategy)) }
            : draft));
    }
    function selectDraft(key: string) {
        setSelectedKey(key);
    }
    function createNewFleet() {
        const name = uniqueStrategyName("new_fleet", drafts);
        const key = `new:${Date.now()}:${newDraftCounter}`;
        setNewDraftCounter((counter) => counter + 1);
        const nextDraft: FleetDraft = {
            key,
            source: "mod",
            isNew: true,
            filePath: "",
            itemIndex: 0,
            fileHash: "",
            strategy: createBlankStrategy(name),
            original: null
        };
        setDrafts((currentDrafts) => [...currentDrafts, nextDraft]);
        setSelectedKey(key);
        setActiveClass("ships");
    }
    function duplicateActiveDraft() {
        if (!activeDraft) {
            return;
        }
        const name = uniqueStrategyName(`${activeDraft.strategy.name}_copy`, drafts);
        const key = `new:${Date.now()}:${newDraftCounter}`;
        setNewDraftCounter((counter) => counter + 1);
        const copied = cloneStrategy(activeDraft.strategy);
        copied.name = name;
        copied.displayName = `${activeDraft.strategy.displayName || activeDraft.strategy.name}${t(" (副本)")}`;
        copied.enabled = true;
        const nextDraft: FleetDraft = {
            key,
            source: "mod",
            isNew: true,
            filePath: "",
            itemIndex: 0,
            fileHash: "",
            strategy: normalizeFleetStrategy(copied),
            original: null
        };
        setDrafts((currentDrafts) => [...currentDrafts, nextDraft]);
        setSelectedKey(key);
    }
    function resetActiveDraft() {
        if (!activeDraft || readOnly) {
            return;
        }
        if (activeDraft.isNew) {
            const remaining = drafts.filter((draft) => draft.key !== activeDraft.key);
            setDrafts(remaining);
            setSelectedKey(remaining[0]?.key || "");
            return;
        }
        updateActiveStrategy((current) => cloneStrategy(activeDraft.original || current));
    }
    async function saveActiveDraft() {
        if (!activeDraft || readOnly || saving) {
            return;
        }
        const strategyToSave = prepareStrategyForSave(activeDraft.strategy);
        if (strategyToSave.name === "") {
            onNotify({ message: t("舰队 ID 不能为空。"), tone: "error" });
            return;
        }
        setSaving(true);
        try {
            const result = await window.acbricStudio.saveFleetStrategy({
                filePath: activeDraft.isNew ? undefined : activeDraft.filePath,
                itemIndex: activeDraft.isNew ? undefined : activeDraft.itemIndex,
                expectedHash: activeDraft.isNew ? undefined : activeDraft.fileHash,
                strategy: strategyToSave
            });
            if (result.conflict) {
                onNotify({
                    message: result.message || t("策略文件已被外部修改，未保存。"),
                    tone: "error"
                });
                return;
            }
            if (result.project) {
                onProjectUpdated(result.project);
            }
            const savedNormalized = normalizeFleetStrategy(strategyToSave);
            setDrafts((currentDrafts) => currentDrafts.map((draft) => draft.key === activeDraft.key
                ? {
                    ...draft,
                    isNew: false,
                    source: "mod",
                    filePath: result.filePath || draft.filePath,
                    itemIndex: result.itemIndex ?? draft.itemIndex,
                    fileHash: result.hash || "",
                    strategy: savedNormalized,
                    original: cloneStrategy(savedNormalized)
                }
                : draft));
            onNotify({ message: t("AI 舰队已保存。"), tone: "success" });
        }
        catch (error) {
            onNotify({ message: (error as Error).message, tone: "error" });
        }
        finally {
            setSaving(false);
        }
    }
    async function deleteActiveDraft() {
        if (!activeDraft || activeDraft.source !== "mod" || deleting) {
            return;
        }
        if (activeDraft.isNew) {
            resetActiveDraft();
            return;
        }
        const label = activeDraft.strategy.displayName || activeDraft.strategy.name;
        if (!window.confirm(t("删除 AI 舰队「{label}」？原文件会先备份到 .acbric-studio/backups。", {
            label
        }))) {
            return;
        }
        setDeleting(true);
        try {
            const result = await window.acbricStudio.deleteFleetStrategy({
                filePath: activeDraft.filePath,
                itemIndex: activeDraft.itemIndex,
                expectedHash: activeDraft.fileHash
            });
            if (!result.deleted) {
                onNotify({
                    message: result.message || t("策略文件已被外部修改，未删除。"),
                    tone: "error"
                });
                return;
            }
            if (result.project) {
                onProjectUpdated(result.project);
            }
            const remaining = drafts.filter((draft) => draft.key !== activeDraft.key);
            setDrafts(remaining);
            setSelectedKey(remaining[0]?.key || "");
            onNotify({
                message: t("AI 舰队已删除，原文件已备份到 .acbric-studio/backups。"),
                tone: "success"
            });
        }
        catch (error) {
            onNotify({ message: (error as Error).message, tone: "error" });
        }
        finally {
            setDeleting(false);
        }
    }
    function addTier() {
        updateActiveStrategy((current) => {
            const tiers = (current[activeMeta.tiersKey] as string[][]) || [];
            return { ...current, [activeMeta.tiersKey]: [[], ...tiers] };
        });
    }
    function removeTier(tierNumber: number) {
        updateActiveStrategy((current) => {
            const tiers = (current[activeMeta.tiersKey] as string[][]) || [];
            const jsonIndex = tiers.length - 1 - tierNumber;
            if (jsonIndex < 0 || jsonIndex >= tiers.length || tiers[jsonIndex].length > 0) {
                return current;
            }
            return {
                ...current,
                [activeMeta.tiersKey]: tiers.filter((_tier, index) => index !== jsonIndex)
            };
        });
    }
    function addShipToTier(tierNumber: number, designName: string) {
        if (readOnly) {
            return;
        }
        updateActiveStrategy((current) => {
            const tiers = (current[activeMeta.tiersKey] as string[][]) || [];
            const jsonIndex = tiers.length - 1 - tierNumber;
            if (jsonIndex < 0 || jsonIndex >= tiers.length) {
                return current;
            }
            if (tiers.some((tier) => tier.includes(designName))) {
                return current;
            }
            const nextTiers = tiers.map((tier, index) => index === jsonIndex ? [...tier, designName] : tier);
            return { ...current, [activeMeta.tiersKey]: nextTiers };
        });
    }
    function removeShipFromTier(tierNumber: number, designName: string) {
        if (readOnly) {
            return;
        }
        updateActiveStrategy((current) => {
            const tiers = (current[activeMeta.tiersKey] as string[][]) || [];
            const jsonIndex = tiers.length - 1 - tierNumber;
            if (jsonIndex < 0 || jsonIndex >= tiers.length) {
                return current;
            }
            const nextTiers = tiers.map((tier, index) => index === jsonIndex
                ? tier.filter((name) => name !== designName)
                : tier);
            return { ...current, [activeMeta.tiersKey]: nextTiers };
        });
    }
    function addUpgradeSequence() {
        if (readOnly || !upgradeFrom || !upgradeTo || upgradeFrom === upgradeTo) {
            return;
        }
        updateActiveStrategy((current) => {
            const sequences = (current[activeMeta.upgradesKey] as string[][]) || [];
            return {
                ...current,
                [activeMeta.upgradesKey]: [
                    ...sequences,
                    [upgradeFrom, upgradeTo]
                ]
            };
        });
        setUpgradeFrom("");
        setUpgradeTo("");
    }
    function removeUpgradeSequence(index: number) {
        if (readOnly) {
            return;
        }
        updateActiveStrategy((current) => {
            const sequences = (current[activeMeta.upgradesKey] as string[][]) || [];
            return {
                ...current,
                [activeMeta.upgradesKey]: sequences.filter((_sequence, sequenceIndex) => sequenceIndex !== index)
            };
        });
    }
    function addCharge() {
        if (readOnly || !chargeToAdd) {
            return;
        }
        updateActiveStrategy((current) => {
            const charges = current.charges || [];
            if (charges.includes(chargeToAdd)) {
                return current;
            }
            return { ...current, charges: [...charges, chargeToAdd] };
        });
        setChargeToAdd("");
    }
    function removeCharge(chargeName: string) {
        if (readOnly) {
            return;
        }
        updateActiveStrategy((current) => ({
            ...current,
            charges: (current.charges || []).filter((name) => name !== chargeName)
        }));
    }
    function addTech() {
        if (readOnly || !techToAdd) {
            return;
        }
        updateActiveStrategy((current) => {
            const techs = current.techs || [];
            if (techs.includes(techToAdd)) {
                return current;
            }
            return { ...current, techs: [...techs, techToAdd] };
        });
        setTechToAdd("");
    }
    function removeTech(index: number) {
        if (readOnly) {
            return;
        }
        updateActiveStrategy((current) => ({
            ...current,
            techs: (current.techs || []).filter((_tech, techIndex) => techIndex !== index)
        }));
    }
    function moveTech(index: number, offset: -1 | 1) {
        if (readOnly) {
            return;
        }
        updateActiveStrategy((current) => {
            const techs = [...(current.techs || [])];
            const targetIndex = index + offset;
            if (targetIndex < 0 || targetIndex >= techs.length) {
                return current;
            }
            [techs[index], techs[targetIndex]] = [techs[targetIndex], techs[index]];
            return { ...current, techs };
        });
    }
    const difficultyOptions = catalog?.difficulties || [];
    const chargeOptions = catalog?.charges || [];
    const techOptions = catalog?.techNames || [];
    const availableTechOptions = techOptions.filter((name) => !(strategy?.techs || []).includes(name));
    const availableChargeOptions = chargeOptions.filter((name) => !(strategy?.charges || []).includes(name));
    function renderDraftRow(draft: FleetDraft) {
        const rowDirty = draft.isNew ||
            JSON.stringify(draft.strategy) !== JSON.stringify(draft.original);
        return (<button className={`fleet-row ${draft.key === selectedKey ? "active" : ""}`} key={draft.key} onClick={() => selectDraft(draft.key)}>
        <span className="fleet-row-icon">
          <Ship size={15}/>
        </span>
        <span className="fleet-row-copy">
          <strong>
            {draft.strategy.displayName || draft.strategy.name || t("未命名")}
          </strong>
          <small>
            {draft.strategy.name}
            {draft.isNew ? t(" · 未保存的新舰队") : ""}
          </small>
          <small>
            {t("飞艇 {ships} · 陆行舰 {landships} · 建筑 {buildings}", {
                ships: countTierItems(draft.strategy.shipTiers),
                landships: countTierItems(draft.strategy.landshipTiers),
                buildings: countTierItems(draft.strategy.buildingTiers)
            })}
          </small>
        </span>
        {rowDirty && <i className="fleet-row-dirty" title={t("有未保存修改")}/>}
        {draft.strategy.enabled === false && (<em className="fleet-row-disabled">{t("停用")}</em>)}
      </button>);
    }
    return (<div className="fleets-page" style={{
            gridTemplateColumns: `${fleetColumns.widths[0]}px 6px minmax(380px, 1fr) 6px ${fleetColumns.widths[1]}px`,
            columnGap: 0
        }}>
      <aside className="fleet-list-panel">
        <div className="fleet-panel-head">
          <div>
            <span className="eyebrow">AI FLEET CREATOR</span>
            <h3>{t("AI 舰队")}</h3>
          </div>
          <button className="button button-compact" title={t("重新读取 ConstructionStrategy 与设计列表")} onClick={() => setReloadToken((token) => token + 1)}>
            <RefreshCw size={13}/>
          </button>
        </div>
        <div className="fleet-panel-actions">
          <button className="button button-primary button-compact button-full" onClick={createNewFleet}>
            <Plus size={14}/>
            {t("新建 AI 舰队")}
          </button>
        </div>
        <div className="fleet-list-scroll">
          {loading ? (<div className="fleet-list-empty">{t("正在读取舰队策略…")}</div>) : loadError ? (<div className="fleet-list-empty">{loadError}</div>) : (<>
              <div className="fleet-group-title">
                <span>{t("当前 Mod · 可编辑")}</span>
                <small>{modDrafts.length}</small>
              </div>
              {modDrafts.length === 0 && (<div className="fleet-list-empty">
                  {t("当前 Mod 还没有 AI 舰队策略，点击“新建 AI 舰队”开始。")}
                </div>)}
              {modDrafts.map(renderDraftRow)}
              <div className="fleet-group-title">
                <span>{t("原版参考 · 只读")}</span>
                <small>{gameDrafts.length}</small>
              </div>
              {gameDrafts.length === 0 && (<div className="fleet-list-empty">
                  {t("未找到游戏原版 ConstructionStrategy 数据。")}
                </div>)}
              {gameDrafts.map(renderDraftRow)}
            </>)}
        </div>
      </aside>

      <ColumnResizer label={t("调整 AI 舰队列表宽度")} onResize={(delta) => fleetColumns.resizeBy(0, delta)} onReset={fleetColumns.resetWidths}/>

      <section className="fleet-editor-panel">
        {activeDraft && strategy ? (<>
            <div className="fleet-editor-header">
              <div className="fleet-editor-title">
                <div className="editor-title-row">
                  <span className="type-chip">ConstructionStrategy</span>
                  {readOnly && (<span className="file-state">{t("原版 · 只读")}</span>)}
                  {activeDraft.isNew && (<span className="compat-chip">{t("新舰队 · 未保存")}</span>)}
                  {isDirty && !activeDraft.isNew && (<span className="compat-chip">{t("有未保存修改")}</span>)}
                </div>
                <h2>
                  {strategy.displayName || strategy.name || t("未命名舰队")}
                </h2>
                <code>
                  {activeDraft.isNew
                ? t("{folder}/{name}.json（保存后创建）", {
                    folder: catalog?.strategyFolderName || "ConstructionStrategy",
                    name: strategy.name || "fleet"
                })
                : activeDraft.filePath}
                </code>
              </div>
            </div>

            <div className="fleet-class-tabs">
              {SHIP_CLASSES.map((shipClass) => {
                const meta = SHIP_CLASS_META[shipClass];
                const count = countTierItems(strategy[meta.tiersKey] as string[][] | undefined);
                return (<button key={shipClass} className={activeClass === shipClass ? "active" : ""} onClick={() => setActiveClass(shipClass)}>
                    {t(meta.label)}
                    <span>{count}</span>
                  </button>);
            })}
              <span className="fleet-class-summary">
                {t("{tiers} 个等级 · {designs} 个设计 · {upgrades} 条升级序列", {
                tiers: classTiers.length,
                designs: classShipNames.length,
                upgrades: upgradeSequences.length
            })}
              </span>
            </div>

            <div className="fleet-editor-body">
              {displayTiers.length === 0 && (<div className="empty-editor-state">
                  {t("该舰队没有{type}等级，点击下方“添加等级”开始配置。", {
                    type: t(activeMeta.label)
                })}
                </div>)}
              {displayTiers.map((tier, tierNumber) => {
                const pickerOpen = pickerTier?.shipClass === activeClass &&
                    pickerTier?.tierNumber === tierNumber;
                return (<div className="fleet-tier-card" key={tierNumber}>
                    <div className="fleet-tier-head">
                      <strong>
                        {tierNumberLabel(tierNumber, activeClass)}
                      </strong>
                      <span className="fleet-tier-count">
                        {t("{count} 个{type}", {
                        count: tier.length,
                        type: t(activeMeta.label)
                    })}
                      </span>
                      <div className="fleet-tier-actions">
                        <button className={`mini-button ${pickerOpen ? "active" : ""}`} disabled={readOnly} onClick={() => {
                        setPickerTier(pickerOpen
                            ? null
                            : { shipClass: activeClass, tierNumber });
                        setPickerSearch("");
                    }}>
                          <Plus size={13}/>
                          {t("添加{type}", { type: t(activeMeta.label) })}
                        </button>
                        <button className="icon-button subtle" title={tier.length > 0
                        ? t("只能删除空等级")
                        : t("删除此等级")} disabled={readOnly || tier.length > 0} onClick={() => removeTier(tierNumber)}>
                          <Trash2 size={13}/>
                        </button>
                      </div>
                    </div>

                    {tier.length > 0 ? (<div className="fleet-ship-chips">
                        {tier.map((designName) => (<span className="fleet-ship-chip" key={designName} title={designName}>
                            <Ship size={12}/>
                            <span>{designName}</span>
                            {!readOnly && (<button title={t("从该等级移除此设计")} onClick={() => removeShipFromTier(tierNumber, designName)}>
                                <X size={11}/>
                              </button>)}
                          </span>))}
                      </div>) : (<div className="fleet-tier-empty">{t("（空等级）")}</div>)}

                    {pickerOpen && (<div className="fleet-ship-picker">
                        <div className="entity-search fleet-picker-search">
                          <Search size={14}/>
                          <input autoFocus value={pickerSearch} placeholder={t("搜索 {type} 设计名称", {
                            type: t(activeMeta.label)
                        })} onChange={(event) => setPickerSearch(event.target.value)}/>
                          <span className="fleet-picker-count">
                            {filteredPickerDesigns.length} /{" "}
                            {designsForActiveClass.length}
                          </span>
                        </div>
                        <div className="fleet-picker-list">
                          {filteredPickerDesigns
                            .slice(0, 120)
                            .map((design) => (<button className="fleet-picker-row" key={`${design.source}:${design.name}`} onClick={() => {
                                addShipToTier(tierNumber, design.name);
                            }}>
                                <span className="fleet-picker-name">
                                  {design.name}
                                </span>
                                {design.title &&
                                design.title !== design.name && (<small>{design.title}</small>)}
                                <em className={design.source === "mod"
                                ? "is-mod"
                                : "is-game"}>
                                  {design.source === "mod" ? "Mod" : t("原版")}
                                </em>
                              </button>))}
                          {filteredPickerDesigns.length === 0 && (<div className="fleet-list-empty">
                              {t("没有可添加的{type}设计。", {
                                type: t(activeMeta.label)
                            })}
                            </div>)}
                        </div>
                      </div>)}
                  </div>);
            })}

              {!readOnly && (<button className="button button-compact fleet-add-tier" onClick={addTier}>
                  <Plus size={14}/>
                  {t("添加等级（作为新的最高等级 T{count}）", {
                    count: displayTiers.length
                })}
                </button>)}

              <div className="fleet-upgrade-section">
                <div className="section-heading compact">
                  <div>
                    <span className="eyebrow">UPGRADE SEQUENCES</span>
                    <h3>
                      {t("{type}升级序列", { type: t(activeMeta.label) })}
                    </h3>
                  </div>
                  <span className="count-badge">
                    {upgradeSequences.length}
                  </span>
                </div>
                <p className="fleet-hint">
                  {t("用“下级设计 → 升级目标”描述旧设计在获得新技术后可以改装成什么；同一升级目标可以来自多个顺序。")}
                </p>
                <div className="fleet-upgrade-list">
                  {upgradeSequences.map((sequence, sequenceIndex) => (<div className="fleet-upgrade-chain" key={`${sequenceIndex}:${sequence.join("|")}`}>
                      <span className="fleet-upgrade-chain-text">
                        {sequence.map((name, index) => (<Fragment key={`${name}:${index}`}>
                            {index > 0 && <ArrowRight size={12}/>}
                            <span title={name}>{name}</span>
                          </Fragment>))}
                      </span>
                      {!readOnly && (<button className="icon-button subtle" title={t("移除这条升级序列")} onClick={() => removeUpgradeSequence(sequenceIndex)}>
                          <X size={12}/>
                        </button>)}
                    </div>))}
                  {upgradeSequences.length === 0 && (<div className="fleet-tier-empty">
                      {t("尚未设置升级序列。")}
                    </div>)}
                </div>
                {!readOnly && (<div className="fleet-upgrade-add">
                    <select value={upgradeFrom} onChange={(event) => setUpgradeFrom(event.target.value)}>
                      <option value="">{t("选择下级设计…")}</option>
                      {classShipNames.map((name) => (<option value={name} key={name}>
                          {name}
                        </option>))}
                    </select>
                    <ArrowRight size={13}/>
                    <select value={upgradeTo} onChange={(event) => setUpgradeTo(event.target.value)}>
                      <option value="">{t("选择升级目标…")}</option>
                      {classShipNames.map((name) => (<option value={name} key={name}>
                          {name}
                        </option>))}
                    </select>
                    <button className="mini-button" disabled={!upgradeFrom ||
                    !upgradeTo ||
                    upgradeFrom === upgradeTo} onClick={addUpgradeSequence}>
                      <Plus size={13}/>
                      {t("添加升级")}
                    </button>
                  </div>)}
              </div>
            </div>
          </>) : (<div className="editor-empty">
            <Layers size={34}/>
            <h3>{t("选择一个 AI 舰队")}</h3>
            <p>
              {t("从左侧选择 Mod 或原版舰队策略，或新建一个 AI 舰队来配置舰船等级、升级序列与科技列表。")}
            </p>
          </div>)}
      </section>

      <ColumnResizer label={t("调整 AI 舰队设置栏宽度")} onResize={(delta) => fleetColumns.resizeBy(1, -delta)} onReset={fleetColumns.resetWidths}/>

      <aside className="fleet-settings-panel">
        {activeDraft && strategy ? (<>
            <div className="fleet-settings-scroll">
              <section className="fleet-setting-section">
                <div className="section-heading compact">
                  <div>
                    <span className="eyebrow">FLEET IDENTITY</span>
                    <h3>{t("舰队信息")}</h3>
                  </div>
                </div>
                <label className="merge-field">
                  <span>{t("舰队 ID（name）")}</span>
                  <input value={strategy.name} disabled={readOnly} placeholder={t("例如 my_ai_fleet")} onChange={(event) => updateActiveStrategy((current) => ({
                ...current,
                name: event.target.value
            }))}/>
                </label>
                <p className="fleet-hint">
                  {t("与预存舰队 ID 相同时会替换该舰队（fleet id override）。")}
                </p>
                <label className="merge-field">
                  <span>{t("显示名称（displayName）")}</span>
                  <input value={typeof strategy.displayName === "string"
                ? strategy.displayName
                : ""} disabled={readOnly} placeholder={t("留空则使用舰队 ID")} onChange={(event) => updateActiveStrategy((current) => ({
                ...current,
                displayName: event.target.value
            }))}/>
                </label>
                <label className="switch-control fleet-switch">
                  <input type="checkbox" checked={strategy.enabled !== false} disabled={readOnly} onChange={(event) => updateActiveStrategy((current) => ({
                ...current,
                enabled: event.target.checked
            }))}/>
                  <span className="switch-track">
                    <span />
                  </span>
                  <em>
                    {strategy.enabled !== false
                ? t("启用（AI 可随机使用此舰队）")
                : t("停用（保留定义但不参与生成）")}
                  </em>
                </label>
                <div className="fleet-file-strip">
                  <FolderOpen size={13}/>
                  <code>
                    {activeDraft.isNew
                ? `${catalog?.strategyFolderName || "ConstructionStrategy"}/${strategy.name || "fleet"}.json`
                : activeDraft.filePath}
                  </code>
                </div>
              </section>

              <section className="fleet-setting-section">
                <div className="section-heading compact">
                  <div>
                    <span className="eyebrow">DIFFICULTY & CHARGES</span>
                    <h3>{t("难度与纹章")}</h3>
                  </div>
                </div>
                <div className="fleet-field-grid">
                  <label className="merge-field">
                    <span>{t("最低难度")}</span>
                    <select value={strategy.minDifficultyLevel || ""} disabled={readOnly} onChange={(event) => updateActiveStrategy((current) => ({
                ...current,
                minDifficultyLevel: event.target.value || undefined
            }))}>
                      <option value="">{t("不限")}</option>
                      {difficultyOptions.map((difficulty) => (<option value={difficulty.name} key={difficulty.name}>
                          {difficulty.name}
                        </option>))}
                    </select>
                  </label>
                  <label className="merge-field">
                    <span>{t("最高难度")}</span>
                    <select value={strategy.maxDifficultyLevel || ""} disabled={readOnly} onChange={(event) => updateActiveStrategy((current) => ({
                ...current,
                maxDifficultyLevel: event.target.value || undefined
            }))}>
                      <option value="">{t("不限")}</option>
                      {difficultyOptions.map((difficulty) => (<option value={difficulty.name} key={difficulty.name}>
                          {difficulty.name}
                        </option>))}
                    </select>
                  </label>
                </div>
                <label className="merge-field">
                  <span>{t("必需纹章（requiredCharge）")}</span>
                  <select value={strategy.requiredCharge || ""} disabled={readOnly} onChange={(event) => updateActiveStrategy((current) => ({
                ...current,
                requiredCharge: event.target.value || undefined
            }))}>
                    <option value="">{t("不要求")}</option>
                    {chargeOptions.map((charge) => (<option value={charge} key={charge}>
                        {charge}
                      </option>))}
                  </select>
                </label>
                <div className="fleet-chip-field">
                  <span className="fleet-field-label">
                    {t("可用纹章（charges）")}
                  </span>
                  <div className="fleet-chip-list">
                    {(strategy.charges || []).map((charge) => (<span className="fleet-chip" key={charge}>
                        {charge}
                        {!readOnly && (<button title={t("移除纹章")} onClick={() => removeCharge(charge)}>
                            <X size={11}/>
                          </button>)}
                      </span>))}
                    {(strategy.charges || []).length === 0 && (<span className="fleet-tier-empty">{t("未关联纹章")}</span>)}
                  </div>
                  {!readOnly && (<div className="fleet-inline-add">
                      <select value={chargeToAdd} onChange={(event) => setChargeToAdd(event.target.value)}>
                        <option value="">{t("选择纹章…")}</option>
                        {availableChargeOptions.map((charge) => (<option value={charge} key={charge}>
                            {charge}
                          </option>))}
                      </select>
                      <button className="icon-button" title={t("添加纹章")} disabled={!chargeToAdd} onClick={addCharge}>
                        <Plus size={14}/>
                      </button>
                    </div>)}
                </div>
              </section>

              <section className="fleet-setting-section">
                <div className="section-heading compact">
                  <div>
                    <span className="eyebrow">RESEARCH SEQUENCE</span>
                    <h3>{t("科技列表")}</h3>
                  </div>
                  <span className="count-badge">
                    {formatCount((strategy.techs || []).length)}
                  </span>
                </div>
                <p className="fleet-hint">
                  {t("顺序即 AI 的研究顺序；原版“AI 舰队编辑器”会根据舰船需求自动生成，这里可手动增删与排序。")}
                </p>
                {!readOnly && (<div className="fleet-inline-add">
                    <select value={techToAdd} onChange={(event) => setTechToAdd(event.target.value)}>
                      <option value="">{t("选择科技…")}</option>
                      {availableTechOptions.map((tech) => (<option value={tech} key={tech}>
                          {tech}
                        </option>))}
                    </select>
                    <button className="icon-button" title={t("添加科技")} disabled={!techToAdd} onClick={addTech}>
                      <Plus size={14}/>
                    </button>
                  </div>)}
                <div className="fleet-tech-list">
                  {(strategy.techs || []).map((tech, index) => (<div className="fleet-tech-row" key={`${tech}:${index}`}>
                      <span className="fleet-tech-index">{index + 1}</span>
                      <code>{tech}</code>
                      {!readOnly && (<span className="fleet-tech-actions">
                          <button className="icon-button subtle" title={t("上移")} disabled={index === 0} onClick={() => moveTech(index, -1)}>
                            <ChevronUp size={13}/>
                          </button>
                          <button className="icon-button subtle" title={t("下移")} disabled={index === (strategy.techs || []).length - 1} onClick={() => moveTech(index, 1)}>
                            <ChevronDown size={13}/>
                          </button>
                          <button className="icon-button subtle" title={t("移除科技")} onClick={() => removeTech(index)}>
                            <X size={12}/>
                          </button>
                        </span>)}
                    </div>))}
                  {(strategy.techs || []).length === 0 && (<div className="fleet-tier-empty">
                      {t("尚未配置科技。")}
                    </div>)}
                </div>
              </section>
            </div>

            <div className="fleet-settings-footer">
              {readOnly && (<div className="fleet-readonly-note">
                  {t("原版舰队为只读参考，可“复制为新舰队”后在当前 Mod 中编辑。")}
                </div>)}
              <div className="fleet-footer-actions">
                <button className="button button-primary" disabled={readOnly || !isDirty || saving} onClick={() => void saveActiveDraft()}>
                  {saving ? (<LoaderCircle className="spin" size={14}/>) : (<Save size={14}/>)}
                  {t("保存舰队")}
                </button>
                <button className="button" disabled={readOnly || !isDirty} title={t("还原为上次保存的内容；新建舰队会直接丢弃")} onClick={resetActiveDraft}>
                  <RotateCcw size={14}/>
                  {t("还原")}
                </button>
              </div>
              <div className="fleet-footer-actions">
                <button className="button" title={t("复制当前舰队为当前 Mod 中的新舰队")} onClick={duplicateActiveDraft}>
                  <Copy size={14}/>
                  {t("复制为新舰队")}
                </button>
                {activeDraft.source === "mod" && (<button className="button fleet-delete-button" disabled={deleting} onClick={() => void deleteActiveDraft()}>
                    {deleting ? (<LoaderCircle className="spin" size={14}/>) : (<Trash2 size={14}/>)}
                    {activeDraft.isNew ? t("丢弃") : t("删除")}
                  </button>)}
              </div>
            </div>
          </>) : (<div className="inspector-empty">
            <Layers size={24}/>
            <p>
              {t("选择或新建 AI 舰队后，在这里编辑 ID、难度、纹章与科技列表。")}
            </p>
          </div>)}
      </aside>
    </div>);
}
