import { useEffect, useMemo, useRef, useState } from "react";
import { Pause, Play, RotateCcw, Sparkles } from "lucide-react";
import ModuleArtwork from "./ModuleArtwork";
import { useI18n } from "../lib/i18n";
import { buildModuleDescription, collectModuleBonusNames, resolveBonusedVariant } from "../lib/moduleBonuses";
import type { ModuleCatalogEntry, ModulePreviewDefinition } from "../types";
interface ModulePreviewProps {
    moduleName: string;
    liveEntity?: Record<string, unknown> | null;
    catalogEntry?: ModuleCatalogEntry | null;
}
function asRecord(value: unknown): Record<string, unknown> | null {
    return value && typeof value === "object" && !Array.isArray(value)
        ? (value as Record<string, unknown>)
        : null;
}
function asFiniteNumber(value: unknown): number | null {
    if (typeof value === "number" && Number.isFinite(value)) {
        return value;
    }
    const numeric = Number(value);
    return typeof value === "string" && value.trim() !== "" && Number.isFinite(numeric)
        ? numeric
        : null;
}
function emptyDefinition(moduleName: string): ModulePreviewDefinition {
    return {
        name: moduleName,
        width: 1,
        height: 1,
        appearance: null,
        spriteUrl: "",
        isWeapon: false,
        weaponAppearance: null
    };
}
function collectDefinitionSources(definition: ModulePreviewDefinition | null): string[] {
    if (!definition) {
        return [];
    }
    const sources = new Set<string>();
    const add = (value: unknown) => {
        if (typeof value === "string" && value !== "") {
            sources.add(value);
        }
    };
    add(definition.appearance?.src);
    for (const frame of (definition.appearance?.frames || []) as Array<{
        src?: string;
    }>) {
        add(frame.src);
    }
    const weapon = definition.weaponAppearance;
    add(weapon?.barrel?.src);
    for (const frame of (weapon?.barrelAnimation?.frames || []) as Array<{
        src?: string;
    }>) {
        add(frame.src);
    }
    add(weapon?.shot?.src);
    add(weapon?.back?.src);
    return [...sources];
}
export default function ModulePreview({ moduleName, liveEntity = null, catalogEntry = null }: ModulePreviewProps) {
    const { language, t } = useI18n();
    const [baseDefinition, setBaseDefinition] = useState<ModulePreviewDefinition | null>(catalogEntry);
    const [rawDefinition, setRawDefinition] = useState<Record<string, unknown> | null>(null);
    const [bonusNamesList, setBonusNamesList] = useState<string[]>([]);
    const [labelSets, setLabelSets] = useState<Record<string, Record<string, string>>>({});
    const labels = useMemo<Record<string, string>>(() => language === "en"
        ? { ...(labelSets.chi || {}), ...(labelSets.en || {}) }
        : { ...(labelSets.en || {}), ...(labelSets.chi || {}) }, [labelSets, language]);
    const [selectedBonuses, setSelectedBonuses] = useState<string[]>([]);
    const [resolvedAssetUrls, setResolvedAssetUrls] = useState<Record<string, string>>({});
    const [playing, setPlaying] = useState(true);
    const [animationTime, setAnimationTime] = useState(0);
    const [renderMode, setRenderMode] = useState<"sprite" | "bump">("sprite");
    const requestedAssetsRef = useRef(new Set<string>());
    useEffect(() => {
        if (catalogEntry) {
            setBaseDefinition(catalogEntry);
            return;
        }
        let isCancelled = false;
        window.acbricStudio
            .getPreviewResources()
            .then((resources) => {
            if (!isCancelled) {
                setBaseDefinition(resources.modules[moduleName] || null);
            }
        })
            .catch(() => {
            if (!isCancelled) {
                setBaseDefinition(null);
            }
        });
        return () => {
            isCancelled = true;
        };
    }, [catalogEntry, moduleName]);
    useEffect(() => {
        let isCancelled = false;
        setRawDefinition(null);
        setSelectedBonuses([]);
        window.acbricStudio
            .getModuleRawDefinition(moduleName)
            .then((definition) => {
            if (!isCancelled) {
                setRawDefinition(definition);
            }
        })
            .catch(() => {
            if (!isCancelled) {
                setRawDefinition(null);
            }
        });
        return () => {
            isCancelled = true;
        };
    }, [moduleName]);
    useEffect(() => {
        let isCancelled = false;
        window.acbricStudio
            .getBonusNames()
            .then((names) => {
            if (!isCancelled) {
                setBonusNamesList(names);
            }
        })
            .catch(() => undefined);
        return () => {
            isCancelled = true;
        };
    }, []);
    useEffect(() => {
        let isCancelled = false;
        window.acbricStudio
            .getLanguageLabels(["chi", "en"])
            .then((result) => {
            if (isCancelled) {
                return;
            }
            setLabelSets(result);
        })
            .catch(() => undefined);
        return () => {
            isCancelled = true;
        };
    }, []);
    useEffect(() => {
        if (!playing) {
            return;
        }
        const timeoutId = window.setInterval(() => {
            setAnimationTime((currentTime) => currentTime + 50);
        }, 50);
        return () => window.clearInterval(timeoutId);
    }, [playing]);
    const bonusNameSet = useMemo(() => new Set(bonusNamesList), [bonusNamesList]);
    const selectedBonusSet = useMemo(() => new Set(selectedBonuses), [selectedBonuses]);
    const effectiveRaw = useMemo(() => {
        if (!rawDefinition && !liveEntity) {
            return null;
        }
        return {
            ...(rawDefinition || {}),
            ...(liveEntity || {})
        } as Record<string, unknown>;
    }, [liveEntity, rawDefinition]);
    const moduleBonusNames = useMemo(() => collectModuleBonusNames(effectiveRaw, bonusNameSet), [bonusNameSet, effectiveRaw]);
    const appearanceResolution = useMemo(() => resolveBonusedVariant<ModulePreviewDefinition["appearance"]>(effectiveRaw?.appearance, selectedBonusSet, bonusNameSet), [bonusNameSet, effectiveRaw, selectedBonusSet]);
    const weaponResolution = useMemo(() => resolveBonusedVariant<ModulePreviewDefinition["weaponAppearance"]>(effectiveRaw?.weaponAppearance, selectedBonusSet, bonusNameSet), [bonusNameSet, effectiveRaw, selectedBonusSet]);
    const definition = useMemo<ModulePreviewDefinition>(() => {
        const base = baseDefinition || emptyDefinition(moduleName);
        const baseAssetUrls = base.assetUrls || {};
        const liveWidth = asFiniteNumber(liveEntity?.w) ?? asFiniteNumber(effectiveRaw?.w);
        const liveHeight = asFiniteNumber(liveEntity?.h) ?? asFiniteNumber(effectiveRaw?.h);
        const resolvedAppearance = appearanceResolution.value ?? base.appearance ?? null;
        const resolvedWeapon = weaponResolution.value ?? base.weaponAppearance ?? null;
        const liveIsWeapon = liveEntity?.isWeapon;
        const appearanceSource = resolvedAppearance?.src || "";
        return {
            ...base,
            name: moduleName,
            width: Number(liveWidth || base.width || 1),
            height: Number(liveHeight || base.height || 1),
            appearance: resolvedAppearance,
            weaponAppearance: resolvedWeapon,
            isWeapon: liveIsWeapon === true ||
                (liveIsWeapon === undefined &&
                    (base.isWeapon === true || effectiveRaw?.isWeapon === true)),
            assetUrls: { ...baseAssetUrls, ...resolvedAssetUrls },
            spriteUrl: (appearanceSource && baseAssetUrls[appearanceSource]) ||
                (appearanceSource && resolvedAssetUrls[appearanceSource]) ||
                "",
            bumpUrl: (appearanceSource && base.bumpUrls?.[appearanceSource]) || ""
        };
    }, [
        appearanceResolution.value,
        baseDefinition,
        effectiveRaw,
        liveEntity,
        moduleName,
        resolvedAssetUrls,
        weaponResolution.value
    ]);
    useEffect(() => {
        const knownUrls = {
            ...(baseDefinition?.assetUrls || {}),
            ...resolvedAssetUrls
        };
        const missingSources = collectDefinitionSources(definition).filter((source) => !knownUrls[source] && !requestedAssetsRef.current.has(source));
        if (missingSources.length === 0) {
            return;
        }
        for (const source of missingSources) {
            requestedAssetsRef.current.add(source);
        }
        let isCancelled = false;
        Promise.all(missingSources.map(async (source) => {
            const url = await window.acbricStudio
                .resolveAsset(source)
                .catch(() => "");
            return [source, url] as const;
        })).then((pairs) => {
            if (isCancelled) {
                return;
            }
            const usablePairs = pairs.filter(([, url]) => url !== "");
            if (usablePairs.length === 0) {
                return;
            }
            setResolvedAssetUrls((current) => {
                const next = { ...current };
                let changed = false;
                for (const [source, url] of usablePairs) {
                    if (!next[source]) {
                        next[source] = url;
                        changed = true;
                    }
                }
                return changed ? next : current;
            });
        });
        return () => {
            isCancelled = true;
        };
    }, [baseDefinition?.assetUrls, definition, resolvedAssetUrls]);
    const descriptionPreview = useMemo(() => effectiveRaw
        ? buildModuleDescription(effectiveRaw, labels, selectedBonusSet, bonusNameSet, moduleName)
        : null, [bonusNameSet, effectiveRaw, labels, language, moduleName, selectedBonusSet]);
    const bonusLabel = (bonusName: string) => labels[`bonus_${bonusName}`] || bonusName;
    function toggleBonus(bonusName: string) {
        setSelectedBonuses((current) => current.includes(bonusName)
            ? current.filter((item) => item !== bonusName)
            : [...current, bonusName]);
    }
    const variantBonusNames = Array.from(new Set([
        ...appearanceResolution.matchedBonuses,
        ...weaponResolution.matchedBonuses
    ]));
    const frameCount = Math.max(1, definition?.animationFrameCount ||
        definition?.appearance?.frames?.length ||
        1, definition?.weaponFrameCount ||
        definition?.weaponAppearance?.barrelAnimation?.frames
            ?.length ||
        1);
    const hasBarrel = Boolean(definition?.hasBarrel ||
        definition?.weaponAppearance?.barrel ||
        definition?.weaponAppearance?.barrelAnimation);
    const hasBump = Boolean(definition?.hasBump ||
        definition?.bumpUrl ||
        Object.keys(definition?.bumpUrls || {}).length > 0 ||
        (definition?.appearance?.src &&
            definition?.bumpUrls?.[definition.appearance.src]));
    return (<div className="module-preview-panel">
      <div className="module-preview-heading">
        <div>
          <span className="eyebrow">MODULE PREVIEW</span>
          <h3>{t("模块外观预览")}</h3>
          <p>
            {t("{w} × {h} 格", {
            w: definition?.width || 0,
            h: definition?.height || 0
        })}
            {" · "}
            {t("{count} 帧", { count: frameCount })}
            {definition?.flipped ? ` · ${t("翻转模块")}` : ""}
            {hasBarrel ? ` · ${t("武器炮管")}` : ""}
            {variantBonusNames.length > 0 &&
            ` · ${t("外观变体：{names}", {
                names: variantBonusNames.map(bonusLabel).join(" + ")
            })}`}
          </p>
        </div>
        <div className="module-preview-actions">
          <div className="segmented-control">
            <button className={renderMode === "sprite" ? "active" : ""} onClick={() => setRenderMode("sprite")}>
              {t("普通")}
            </button>
            <button className={renderMode === "bump" ? "active" : ""} disabled={!hasBump} onClick={() => setRenderMode("bump")}>
              {t("Bump 光影")}
            </button>
          </div>
          <button className="button button-compact" onClick={() => {
            setAnimationTime(0);
            setPlaying(true);
        }}>
            <RotateCcw size={14}/>
            {t("重置")}
          </button>
          <button className="button button-compact" onClick={() => setPlaying((currentValue) => !currentValue)}>
            {playing ? <Pause size={14}/> : <Play size={14}/>}
            {playing ? t("暂停") : t("播放")}
          </button>
        </div>
      </div>

      <div className="module-bonus-panel">
        <div className="module-bonus-head">
          <span className="module-bonus-title">
            <Sparkles size={12}/>
            {t("Bonus 加成")}
          </span>
          {selectedBonuses.length > 0 && (<button className="text-button" onClick={() => setSelectedBonuses([])}>
              {t("清除勾选")}
            </button>)}
        </div>
        {moduleBonusNames.length > 0 ? (<div className="module-bonus-list">
            {moduleBonusNames.map((bonusName) => (<label className={`module-bonus-toggle ${selectedBonusSet.has(bonusName) ? "is-checked" : ""}`} key={bonusName} title={labels[`bonus_${bonusName}_desc`] ||
                    labels[`bonus_${bonusName}`] ||
                    bonusName}>
                <input type="checkbox" checked={selectedBonusSet.has(bonusName)} onChange={() => toggleBonus(bonusName)}/>
                <span>{bonusLabel(bonusName)}</span>
              </label>))}
          </div>) : (<span className="module-bonus-empty">
            {t("该模块的外观与属性没有受 Bonus 影响的变体")}
          </span>)}
      </div>

      <div className="module-preview-canvas-shell">
        <ModuleArtwork definition={definition} animationTime={animationTime} renderMode={renderMode} showGrid/>
        <div className="module-preview-source">
          {definition?.appearance?.src || t("无图集")}
        </div>
      </div>

      <div className="module-preview-details">
        <span>
          <small>{t("外观尺寸")}</small>
          <strong>
            {t("{w} × {h} 格", {
            w: definition?.appearance?.w || definition?.width || 0,
            h: definition?.appearance?.h || definition?.height || 0
        })}
          </strong>
        </span>
        <span>
          <small>{t("动画")}</small>
          <strong>
            {frameCount > 1
            ? t("{count} 帧", { count: frameCount })
            : t("静态")}
          </strong>
        </span>
        <span>
          <small>{t("武器炮管")}</small>
          <strong>{hasBarrel ? t("已载入") : t("无")}</strong>
        </span>
        <span>
          <small>{t("Bump 光影")}</small>
          <strong>{hasBump ? t("可用") : t("无")}</strong>
        </span>
      </div>

      {descriptionPreview && (<div className="module-description-preview">
          <div className="module-description-head">
            <div>
              <span className="eyebrow">MODULE PROFILE</span>
              <h4>{descriptionPreview.title}</h4>
            </div>
            {descriptionPreview.requirement && (<span className="module-description-requirement">
                {descriptionPreview.requirement}
              </span>)}
          </div>
          {descriptionPreview.description && (<p className="module-description-text">
              {descriptionPreview.description}
            </p>)}
          {descriptionPreview.activeBonusNotes.length > 0 && (<div className="module-description-bonuses">
              <span className="module-description-bonuses-title">
                {t("生效加成")}
              </span>
              <ul>
                {descriptionPreview.activeBonusNotes.map((note) => (<li key={note.name}>
                    <strong>{note.label}</strong>
                    {note.description && <span>{note.description}</span>}
                  </li>))}
              </ul>
            </div>)}
          {descriptionPreview.bonusNotices.length > 0 && (<ul className="module-description-notices">
              {descriptionPreview.bonusNotices.map((notice) => (<li key={notice}>{notice}</li>))}
            </ul>)}
          {descriptionPreview.statLines.length > 0 && (<div className="module-description-stats">
              {descriptionPreview.statLines.map((line, index) => (<div key={`${index}:${line}`}>{line}</div>))}
            </div>)}
        </div>)}

      <p className="module-preview-note">
        {t("Bump 视图根据游戏图集与 bump 贴图生成近似光照；完整场景光源、粒子和着色器效果仍以游戏内为准。")}
      </p>
    </div>);
}
