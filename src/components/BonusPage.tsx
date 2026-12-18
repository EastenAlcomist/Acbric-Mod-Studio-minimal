import { useEffect, useMemo, useRef, useState } from "react";
import { ChevronRight, FileJson, Gift, Languages, LoaderCircle, Search } from "lucide-react";
import { LANGUAGE_NAMES, loadMergedLanguageLabels } from "../lib/localization";
import type { BonusReference, ProjectSummary, TechBonusCatalog, TechBonusDefinition, TechBonusEntry } from "../types";
import { useResizableColumns } from "../lib/useResizableColumns";
import { useI18n } from "../lib/i18n";
import ColumnResizer from "./ColumnResizer";
interface BonusPageProps {
    project: ProjectSummary;
    focusBonusName: string;
    onOpenReference: (reference: BonusReference) => Promise<void>;
}
interface BonusUsageGroup {
    key: string;
    source: "game" | "mod";
    projectName: string;
    projectId: string;
    usages: BonusReference[];
}
interface BonusDirectoryGroup {
    letter: string;
    bonuses: TechBonusEntry[];
}
const DEFINITION_KIND_LABELS: Record<TechBonusDefinition["kind"], string> = {
    definition: "定义",
    patch: "补丁",
    derive: "派生",
    flip: "翻转"
};
const REFERENCE_KIND_LABELS: Record<BonusReference["kind"], string> = {
    "tech-bonus": "科技奖励",
    "tech-choice": "科技选项奖励",
    property: "属性引用",
    array: "列表引用",
    "map-key": "奖励键引用",
    path: "目录引用"
};
function uniqueLanguageOptions(languageLabels: Record<string, Map<string, string>>): string[] {
    return Object.keys(languageLabels).sort((left, right) => {
        const preferredOrder = ["chi", "zho", "en", "eng"];
        const leftIndex = preferredOrder.indexOf(left);
        const rightIndex = preferredOrder.indexOf(right);
        if (leftIndex !== -1 || rightIndex !== -1) {
            return ((leftIndex === -1 ? 99 : leftIndex) -
                (rightIndex === -1 ? 99 : rightIndex));
        }
        return left.localeCompare(right);
    });
}
function bonusSearchText(bonus: TechBonusEntry, localizedName: string): string {
    const definitionValues = (bonus.definitions || []).flatMap((definition) => [
        definition.projectName,
        definition.projectId,
        definition.filePath,
        DEFINITION_KIND_LABELS[definition.kind]
    ]);
    const usageValues = bonus.usedBy.flatMap((usage) => [
        usage.projectName,
        usage.projectId,
        usage.recordName,
        usage.choiceName,
        usage.propertyPath,
        REFERENCE_KIND_LABELS[usage.kind],
        usage.filePath,
        usage.source === "game" ? "原版" : "Mod"
    ]);
    return [
        bonus.name,
        localizedName,
        bonus.source === "game" ? "原版" : "Mod",
        ...definitionValues,
        ...usageValues
    ]
        .join(" ")
        .toLocaleLowerCase("zh-CN");
}
export default function BonusPage({ project, focusBonusName, onOpenReference }: BonusPageProps) {
    const { language, t } = useI18n();
    const [catalog, setCatalog] = useState<TechBonusCatalog | null>(null);
    const [selectedBonusName, setSelectedBonusName] = useState(focusBonusName);
    const [searchText, setSearchText] = useState("");
    const [displayLanguage, setDisplayLanguage] = useState("technical");
    const [languageLabels, setLanguageLabels] = useState<Record<string, Map<string, string>>>({});
    const [loading, setLoading] = useState(true);
    const [loadError, setLoadError] = useState("");
    const [openingReferenceKey, setOpeningReferenceKey] = useState("");
    const bonusColumns = useResizableColumns("acbric-layout:bonus", [345], [250], [520]);
    const directoryListRef = useRef<HTMLDivElement>(null);
    const directoryGroupRefs = useRef(new Map<string, HTMLElement>());
    const rewardRowRefs = useRef(new Map<string, HTMLButtonElement>());
    useEffect(() => {
        let isCancelled = false;
        setLoading(true);
        setLoadError("");
        window.acbricStudio
            .getTechBonusCatalog()
            .then((nextCatalog) => {
            if (isCancelled) {
                return;
            }
            setCatalog(nextCatalog);
            setSelectedBonusName((currentName) => {
                if (focusBonusName) {
                    return focusBonusName;
                }
                if (nextCatalog.bonuses.some((bonus) => bonus.name === currentName)) {
                    return currentName;
                }
                return nextCatalog.bonuses[0]?.name || "";
            });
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
    }, [focusBonusName, language, project.gameDataPath, project.rootPath]);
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
                if (currentLanguage === "technical" ||
                    availableLanguages.includes(currentLanguage)) {
                    return currentLanguage;
                }
                const preferred = language === "en"
                    ? ["en", "eng", "chi", "zho"]
                    : ["chi", "zho", "en", "eng"];
                return (preferred.find((code) => availableLanguages.includes(code)) ||
                    "technical");
            });
        })
            .catch(() => {
            if (!isCancelled) {
                setLanguageLabels({});
            }
        });
        return () => {
            isCancelled = true;
        };
    }, [language, project.gameDataPath, project.textFiles]);
    useEffect(() => {
        if (focusBonusName &&
            catalog?.bonuses.some((bonus) => bonus.name === focusBonusName)) {
            setSelectedBonusName(focusBonusName);
        }
    }, [catalog, focusBonusName]);
    const languageOptions = useMemo(() => uniqueLanguageOptions(languageLabels), [languageLabels]);
    function localizedBonusName(bonus: TechBonusEntry): string {
        if (displayLanguage === "technical") {
            return bonus.name;
        }
        return (languageLabels[displayLanguage]?.get(`bonus_${bonus.name}`) ||
            bonus.name);
    }
    function localizedBonusDescription(bonus: TechBonusEntry): string {
        if (displayLanguage === "technical") {
            return "";
        }
        return (languageLabels[displayLanguage]?.get(`bonus_${bonus.name}_desc`) || "");
    }
    const filteredBonuses = useMemo(() => {
        const normalizedSearch = searchText.trim().toLocaleLowerCase("zh-CN");
        const bonuses = catalog?.bonuses || [];
        if (normalizedSearch === "") {
            return bonuses;
        }
        return bonuses.filter((bonus) => bonusSearchText(bonus, localizedBonusName(bonus)).includes(normalizedSearch));
    }, [catalog?.bonuses, displayLanguage, languageLabels, searchText]);
    useEffect(() => {
        if (filteredBonuses.length > 0 &&
            !filteredBonuses.some((bonus) => bonus.name === selectedBonusName)) {
            setSelectedBonusName(filteredBonuses[0].name);
        }
    }, [filteredBonuses, selectedBonusName]);
    const selectedBonus = filteredBonuses.find((bonus) => bonus.name === selectedBonusName) ||
        filteredBonuses[0] ||
        catalog?.bonuses.find((bonus) => bonus.name === selectedBonusName) ||
        null;
    const directoryGroups = useMemo(() => {
        const groups = new Map<string, TechBonusEntry[]>();
        for (const bonus of filteredBonuses) {
            const firstCharacter = bonus.name.charAt(0).toUpperCase();
            const letter = /^[A-Z]$/u.test(firstCharacter)
                ? firstCharacter
                : "#";
            const entries = groups.get(letter) || [];
            entries.push(bonus);
            groups.set(letter, entries);
        }
        return [...groups.entries()]
            .map(([letter, bonuses]) => ({
            letter,
            bonuses: bonuses.sort((left, right) => localizedBonusName(left).localeCompare(localizedBonusName(right), "zh-CN"))
        }))
            .sort((left, right) => {
            if (left.letter === "#") {
                return 1;
            }
            if (right.letter === "#") {
                return -1;
            }
            return left.letter.localeCompare(right.letter, "en");
        });
    }, [displayLanguage, filteredBonuses, languageLabels]);
    useEffect(() => {
        if (!selectedBonus) {
            return;
        }
        const directoryList = directoryListRef.current;
        const selectedRow = rewardRowRefs.current.get(selectedBonus.name);
        if (!directoryList || !selectedRow) {
            return;
        }
        const listBounds = directoryList.getBoundingClientRect();
        const rowBounds = selectedRow.getBoundingClientRect();
        if (rowBounds.top < listBounds.top) {
            directoryList.scrollBy({
                top: rowBounds.top - listBounds.top - 8,
                behavior: "smooth"
            });
        }
        else if (rowBounds.bottom > listBounds.bottom) {
            directoryList.scrollBy({
                top: rowBounds.bottom - listBounds.bottom + 8,
                behavior: "smooth"
            });
        }
    }, [directoryGroups, selectedBonus?.name]);
    function scrollToDirectoryGroup(letter: string) {
        const directoryList = directoryListRef.current;
        const group = directoryGroupRefs.current.get(letter);
        if (!directoryList || !group) {
            return;
        }
        const listBounds = directoryList.getBoundingClientRect();
        const groupBounds = group.getBoundingClientRect();
        directoryList.scrollBy({
            top: groupBounds.top - listBounds.top,
            behavior: "smooth"
        });
    }
    async function openReference(reference: BonusReference) {
        const referenceKey = [
            reference.projectRoot,
            reference.filePath,
            reference.itemIndex,
            reference.propertyPath
        ].join("::");
        setOpeningReferenceKey(referenceKey);
        try {
            await onOpenReference(reference);
        }
        finally {
            setOpeningReferenceKey("");
        }
    }
    const usageGroups = useMemo(() => {
        const groups = new Map<string, BonusUsageGroup>();
        for (const usage of selectedBonus?.usedBy || []) {
            const groupKey = `${usage.source}::${usage.projectRoot}`;
            const group = groups.get(groupKey) || {
                key: groupKey,
                source: usage.source,
                projectName: usage.projectName,
                projectId: usage.projectId,
                usages: []
            };
            group.usages.push(usage);
            groups.set(groupKey, group);
        }
        return [...groups.values()].sort((left, right) => left.projectName.localeCompare(right.projectName, "zh-CN"));
    }, [selectedBonus]);
    const referencedProjectCount = new Set((selectedBonus?.usedBy || []).map((usage) => usage.projectRoot)).size;
    const directReferenceCount = selectedBonus?.usedBy.filter((usage) => usage.kind === "tech-bonus").length || 0;
    const choiceReferenceCount = selectedBonus?.usedBy.filter((usage) => usage.kind === "tech-choice").length || 0;
    const otherReferenceCount = (selectedBonus?.usedBy.length || 0) -
        directReferenceCount -
        choiceReferenceCount;
    return (<div className="bonus-page page-scroll">
      <div className="bonus-page-heading">
        <div>
          <span className="eyebrow">REWARD REFERENCE INDEX</span>
          <h2>{t("奖励引用中心")}</h2>
          <p>
            {t("汇总当前工作区所有 Mod 中与奖励相关的属性、列表、科技和奖励键引用。")}
          </p>
        </div>
        <div className="bonus-toolbar">
          <label className="tech-language-select" title={t("奖励名称显示语言")}>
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
            <input value={searchText} placeholder={t("搜索奖励、Mod、科技、选项或文件")} onChange={(event) => setSearchText(event.target.value)}/>
          </div>
          <span className="tech-count">
            {filteredBonuses.length} / {catalog?.bonuses.length || 0}
          </span>
        </div>
      </div>

      <div className="bonus-scope-strip">
        <span>
          <Gift size={14}/>
          {t("{count} 项奖励", { count: catalog?.bonuses.length || 0 })}
        </span>
        <span>
          <FileJson size={14}/>
          {t("{count} 个 Mod 已扫描", {
            count: catalog?.scannedProjects.length || 0
        })}
        </span>
        <small>{t("搜索范围包含定义位置和全部 JSON 引用。")}</small>
      </div>

      {loading ? (<div className="center-state panel">
          <LoaderCircle className="spin" size={28}/>
          <p>{t("正在扫描工作区与游戏数据中的全部奖励引用…")}</p>
        </div>) : loadError ? (<div className="empty-editor-state">{loadError}</div>) : (<div className="tech-bonus-browser bonus-reference-browser" style={{
                gridTemplateColumns: `${bonusColumns.widths[0]}px 6px minmax(0, 1fr)`,
                columnGap: 0
            }}>
          <aside className="tech-bonus-list-panel">
            <div className="tech-bonus-list-heading">
              <div>
                <span className="eyebrow">ALL REWARDS</span>
                <strong>{t("奖励目录")}</strong>
              </div>
              <span>{filteredBonuses.length}</span>
            </div>
            <div className="bonus-directory-index">
              {directoryGroups.map((group) => (<button key={group.letter} title={t("跳转到 {letter} 分组", { letter: group.letter })} onClick={() => scrollToDirectoryGroup(group.letter)}>
                  {group.letter}
                </button>))}
            </div>
            <div className="bonus-directory-list" ref={directoryListRef}>
              {directoryGroups.length > 0 ? (directoryGroups.map((group) => (<section className="bonus-directory-group" key={group.letter} ref={(element) => {
                    if (element) {
                        directoryGroupRefs.current.set(group.letter, element);
                    }
                    else {
                        directoryGroupRefs.current.delete(group.letter);
                    }
                }}>
                    <header>
                      <strong>{group.letter}</strong>
                      <span>{t("{count} 项", { count: group.bonuses.length })}</span>
                    </header>
                    {group.bonuses.map((bonus) => (<button className={`tech-bonus-row ${bonus.name === selectedBonus?.name ? "active" : ""}`} key={bonus.name} ref={(element) => {
                        if (element) {
                            rewardRowRefs.current.set(bonus.name, element);
                        }
                        else {
                            rewardRowRefs.current.delete(bonus.name);
                        }
                    }} onClick={() => setSelectedBonusName(bonus.name)}>
                        <span className="tech-bonus-icon">
                          <Gift size={16}/>
                        </span>
                        <span>
                          <strong>{localizedBonusName(bonus)}</strong>
                          <small>
                            {localizedBonusName(bonus) === bonus.name
                        ? ""
                        : `${bonus.name} · `}
                            {bonus.source === "game" ? t("原版") : "Mod"}
                          </small>
                        </span>
                        <em>{bonus.usedBy.length}</em>
                      </button>))}
                  </section>))) : (<div className="tech-bonus-unused">
                  {t("没有匹配的奖励或引用位置。")}
                </div>)}
            </div>
          </aside>

          <ColumnResizer label={t("调整奖励目录栏宽度")} onResize={(delta) => bonusColumns.resizeBy(0, delta)} onReset={bonusColumns.resetWidths}/>

          <section className="tech-bonus-detail">
            {selectedBonus ? (<>
                <div className="tech-bonus-detail-heading">
                  <div>
                    <span className="eyebrow">REWARD DETAILS</span>
                    <h3>{localizedBonusName(selectedBonus)}</h3>
                    <code>{selectedBonus.name}</code>
                  </div>
                  <span className="tech-bonus-source">
                    {selectedBonus.source === "game"
                    ? t("原版奖励")
                    : t("Mod 奖励")}
                  </span>
                </div>

                <p className="tech-bonus-description">
                  {localizedBonusDescription(selectedBonus) ||
                    t("该奖励没有当前显示语言对应的说明文本。")}
                </p>

                <div className="tech-bonus-stats bonus-reference-stats">
                  <span>
                    <small>{t("引用总数")}</small>
                    <strong>{selectedBonus.usedBy.length}</strong>
                  </span>
                  <span>
                    <small>{t("涉及 Mod")}</small>
                    <strong>{referencedProjectCount}</strong>
                  </span>
                  <span>
                    <small>{t("科技引用")}</small>
                    <strong>
                      {directReferenceCount + choiceReferenceCount}
                    </strong>
                  </span>
                  <span>
                    <small>{t("其他位置")}</small>
                    <strong>{otherReferenceCount}</strong>
                  </span>
                </div>

                <section className="bonus-subsection">
                  <div className="tech-bonus-list-heading">
                    <div>
                      <span className="eyebrow">DEFINITIONS</span>
                      <strong>{t("定义位置")}</strong>
                    </div>
                    <span>{selectedBonus.definitions.length}</span>
                  </div>
                  <div className="bonus-definition-list">
                    {selectedBonus.definitions.map((definition) => (<div className="bonus-definition-row" key={`${definition.projectRoot}:${definition.filePath}:${definition.itemIndex}`}>
                        <span className="bonus-source-badge">
                          {definition.source === "game" ? t("原版") : "Mod"}
                        </span>
                        <span>
                          <strong>{t(definition.projectName)}</strong>
                          <small>
                            {t("{path} · 第 {index} 项", {
                        path: definition.filePath,
                        index: definition.itemIndex + 1
                    })}
                          </small>
                        </span>
                        <em>
                          {t(DEFINITION_KIND_LABELS[definition.kind])}
                        </em>
                      </div>))}
                    {selectedBonus.definitions.length === 0 && (<div className="tech-bonus-unused">
                        {t("此奖励只出现在引用中，没有找到定义文件。")}
                      </div>)}
                  </div>
                </section>

                <section className="bonus-subsection">
                  <div className="tech-bonus-list-heading">
                    <div>
                      <span className="eyebrow">ALL MOD REFERENCES</span>
                      <strong>{t("全部引用位置")}</strong>
                    </div>
                    <span>{selectedBonus.usedBy.length}</span>
                  </div>
                  {usageGroups.length === 0 ? (<div className="tech-bonus-unused">
                      {t("当前工作区和游戏数据中没有使用此奖励。")}
                    </div>) : (<div className="bonus-usage-groups">
                      {usageGroups.map((group) => (<section className="bonus-usage-group" key={group.key}>
                          <header>
                            <span className="bonus-source-badge">
                              {group.source === "game" ? t("原版游戏") : "Mod"}
                            </span>
                            <span>
                              <strong>{t(group.projectName)}</strong>
                              <code>{group.projectId}</code>
                            </span>
                            <em>
                              {t("{count} 处引用", { count: group.usages.length })}
                            </em>
                          </header>
                          <div>
                            {group.usages.map((usage) => (<button className="bonus-usage-row" key={`${usage.filePath}:${usage.itemIndex}:${usage.propertyPath}:${usage.kind}:${usage.choiceName}`} title={t("跳转到引用位置")} disabled={openingReferenceKey ===
                                [
                                    usage.projectRoot,
                                    usage.filePath,
                                    usage.itemIndex,
                                    usage.propertyPath
                                ].join("::")} onClick={() => void openReference(usage)}>
                                <span className="bonus-usage-icon">
                                  <FileJson size={14}/>
                                </span>
                                <span>
                                  <strong>{usage.recordName}</strong>
                                  <small>
                                    {t(REFERENCE_KIND_LABELS[usage.kind])}
                                    {usage.choiceName
                                ? ` · ${usage.choiceName}`
                                : ""}{" "}
                                    · {usage.propertyPath}
                                  </small>
                                  <small>
                                    {t("{path} · 第 {index} 项", {
                                path: usage.filePath,
                                index: usage.itemIndex + 1
                            })}
                                  </small>
                                </span>
                                <ChevronRight size={15}/>
                              </button>))}
                          </div>
                        </section>))}
                    </div>)}
                </section>
              </>) : (<div className="center-state">
                <Gift size={30}/>
                <p>{t("选择一个奖励查看跨 Mod 引用。")}</p>
              </div>)}
          </section>
        </div>)}
    </div>);
}
