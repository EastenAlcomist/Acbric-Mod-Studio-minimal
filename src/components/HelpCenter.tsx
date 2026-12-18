import { useMemo, useState } from "react";
import { AlertTriangle, BookOpen, ChevronRight, ExternalLink, Info, Lightbulb, Search, X } from "lucide-react";
import { useI18n } from "../lib/i18n";
import { HELP_CHAPTERS, OFFICIAL_MODDING_GUIDE_URL, pickLocalized } from "../lib/moddingHelp";
import type { HelpBlock, HelpChapter, HelpLanguage, LocalizedText } from "../lib/moddingHelp";
import { ENTITY_DOC_SETS, getEntityDocSetById, getEntityDocSetForDirectory } from "../lib/entityPropertyDocs";
import type { EntityDocSet } from "../lib/entityPropertyDocs";
import type { ModulePropertyDoc } from "../lib/moddingHelp";
interface HelpCenterProps {
    initialChapterId?: string;
    initialEntityType?: string;
    onClose: () => void;
    onOpenExternal: (url: string) => void;
}
function allEntityDocsSearchText(): string {
    const parts: string[] = [];
    for (const set of ENTITY_DOC_SETS) {
        parts.push(set.title.zh, set.title.en, set.description.zh, set.description.en);
        for (const doc of set.docs) {
            parts.push(doc.key, doc.label.zh, doc.label.en, doc.summary.zh, doc.summary.en);
        }
    }
    return parts.join(" ").toLocaleLowerCase();
}
const ALL_ENTITY_DOCS_SEARCH_TEXT = allEntityDocsSearchText();
function chapterSearchText(chapter: HelpChapter): string {
    const parts: string[] = [chapter.title.zh, chapter.title.en, chapter.summary.zh, chapter.summary.en];
    const pushText = (text?: LocalizedText) => {
        if (text) {
            parts.push(text.zh, text.en);
        }
    };
    const collectBlock = (block: HelpBlock) => {
        switch (block.type) {
            case "p":
            case "heading":
                pushText(block.text);
                break;
            case "list":
                block.items.forEach(pushText);
                break;
            case "code":
                pushText(block.title);
                parts.push(block.code);
                break;
            case "note":
                pushText(block.title);
                pushText(block.text);
                break;
            case "table":
                block.headers.forEach(pushText);
                block.rows.forEach((row) => row.forEach(pushText));
                break;
            case "links":
                block.items.forEach((item) => {
                    pushText(item.label);
                    pushText(item.description);
                });
                break;
            case "propertyDocs":
                parts.push(ALL_ENTITY_DOCS_SEARCH_TEXT);
                break;
            default:
                break;
        }
    };
    chapter.blocks.forEach(collectBlock);
    return parts.join(" ").toLocaleLowerCase();
}
function docSearchText(doc: ModulePropertyDoc): string {
    return [
        doc.key,
        doc.label.zh,
        doc.label.en,
        doc.summary.zh,
        doc.summary.en
    ]
        .join(" ")
        .toLocaleLowerCase();
}
export default function HelpCenter({ initialChapterId, initialEntityType, onClose, onOpenExternal }: HelpCenterProps) {
    const { language, t } = useI18n();
    const activeLanguage: HelpLanguage = language === "en" ? "en" : "zh";
    const pick = (text: LocalizedText) => pickLocalized(text, activeLanguage);
    const [activeChapterId, setActiveChapterId] = useState(() => {
        if (initialChapterId && HELP_CHAPTERS.some((item) => item.id === initialChapterId)) {
            return initialChapterId;
        }
        return HELP_CHAPTERS[0].id;
    });
    const [activeDocSetId, setActiveDocSetId] = useState(() => {
        const matched = getEntityDocSetForDirectory(initialEntityType) ||
            getEntityDocSetById(initialEntityType);
        return (matched || ENTITY_DOC_SETS[0]).id;
    });
    const [query, setQuery] = useState("");
    const [propertyFilter, setPropertyFilter] = useState("");
    const activeChapter = HELP_CHAPTERS.find((chapter) => chapter.id === activeChapterId) ||
        HELP_CHAPTERS[0];
    const activeDocSet = getEntityDocSetById(activeDocSetId) || ENTITY_DOC_SETS[0];
    const normalizedQuery = query.trim().toLocaleLowerCase();
    const searchActive = normalizedQuery !== "";
    const chapterTextMap = useMemo(() => {
        const map = new Map<string, string>();
        for (const chapter of HELP_CHAPTERS) {
            map.set(chapter.id, chapterSearchText(chapter));
        }
        return map;
    }, []);
    const matchedChapters = useMemo(() => searchActive
        ? HELP_CHAPTERS.filter((chapter) => (chapterTextMap.get(chapter.id) || "").includes(normalizedQuery))
        : [], [chapterTextMap, normalizedQuery, searchActive]);
    const matchedDocs = useMemo(() => {
        if (!searchActive) {
            return [] as Array<{
                set: EntityDocSet;
                doc: ModulePropertyDoc;
            }>;
        }
        const results: Array<{
            set: EntityDocSet;
            doc: ModulePropertyDoc;
        }> = [];
        for (const set of ENTITY_DOC_SETS) {
            for (const doc of set.docs) {
                if (docSearchText(doc).includes(normalizedQuery)) {
                    results.push({ set, doc });
                }
            }
        }
        return results;
    }, [normalizedQuery, searchActive]);
    function selectChapter(chapterId: string, propertyKeyFilter = "") {
        setActiveChapterId(chapterId);
        setPropertyFilter(propertyKeyFilter);
        setQuery("");
    }
    function openPropertyDoc(setId: string, propertyKey: string) {
        setActiveDocSetId(setId);
        setActiveChapterId("entity-properties");
        setPropertyFilter(propertyKey);
        setQuery("");
    }
    const normalizedPropertyFilter = propertyFilter
        .trim()
        .toLocaleLowerCase();
    const filteredDocs = activeDocSet.docs.filter((doc) => {
        if (normalizedPropertyFilter === "") {
            return true;
        }
        return docSearchText(doc).includes(normalizedPropertyFilter);
    });
    function renderBlock(block: HelpBlock, index: number) {
        switch (block.type) {
            case "p":
                return (<p className="help-paragraph" key={index}>
            {pick(block.text)}
          </p>);
            case "heading":
                return (<h3 className="help-heading" key={index}>
            {pick(block.text)}
          </h3>);
            case "list": {
                const ListTag = block.ordered ? "ol" : "ul";
                return (<ListTag className="help-list" key={index}>
            {block.items.map((item, itemIndex) => (<li key={itemIndex}>{pick(item)}</li>))}
          </ListTag>);
            }
            case "code":
                return (<figure className="help-code-block" key={index}>
            {block.title && (<figcaption>{pick(block.title)}</figcaption>)}
            <pre>
              <code>{block.code}</code>
            </pre>
          </figure>);
            case "note":
                return (<aside className={`help-note help-note-${block.tone}`} key={index}>
            {block.tone === "warning" ? (<AlertTriangle size={16}/>) : (<Lightbulb size={16}/>)}
            <div>
              {block.title && <strong>{pick(block.title)}</strong>}
              <p>{pick(block.text)}</p>
            </div>
          </aside>);
            case "table":
                return (<div className="help-table-wrap" key={index}>
            <table className="help-table">
              <thead>
                <tr>
                  {block.headers.map((header, headerIndex) => (<th key={headerIndex}>{pick(header)}</th>))}
                </tr>
              </thead>
              <tbody>
                {block.rows.map((row, rowIndex) => (<tr key={rowIndex}>
                    {row.map((cell, cellIndex) => (<td key={cellIndex}>{pick(cell)}</td>))}
                  </tr>))}
              </tbody>
            </table>
          </div>);
            case "propertyDocs":
                return (<div className="help-property-docs" key={index}>
            <div className="help-entity-tabs" role="tablist" aria-label={t("实体类型")}>
              {ENTITY_DOC_SETS.map((set) => (<button type="button" key={set.id} role="tab" aria-selected={set.id === activeDocSet.id} className={`help-entity-tab ${set.id === activeDocSet.id ? "active" : ""}`} onClick={() => {
                            setActiveDocSetId(set.id);
                            setPropertyFilter("");
                        }}>
                  <span>{pick(set.title)}</span>
                  <em>{set.docs.length}</em>
                </button>))}
            </div>
            <p className="help-entity-description">
              {pick(activeDocSet.description)}
            </p>
            <div className="help-property-toolbar">
              <div className="help-property-filter">
                <Search size={14}/>
                <input value={propertyFilter} placeholder={t("筛选属性…")} onChange={(event) => setPropertyFilter(event.target.value)}/>
                {propertyFilter && (<button type="button" className="icon-button subtle" onClick={() => setPropertyFilter("")} aria-label={t("清除筛选")} title={t("清除筛选")}>
                    <X size={13}/>
                  </button>)}
              </div>
              <span className="help-property-count">
                {t("{count} 个属性", { count: filteredDocs.length })}
              </span>
            </div>
            {activeDocSet.groups.map((groupItem) => {
                        const groupDocs = filteredDocs.filter((doc) => doc.group === groupItem.id);
                        if (groupDocs.length === 0) {
                            return null;
                        }
                        return (<section className="help-property-group" key={groupItem.id}>
                  <header>
                    <h4>{pick(groupItem.title)}</h4>
                    <p>{pick(groupItem.description)}</p>
                  </header>
                  <div className="help-property-list">
                    {groupDocs.map((doc) => (<article className="help-property-row" key={doc.key}>
                        <div className="help-property-head">
                          <code>{doc.key}</code>
                          <strong>{pick(doc.label)}</strong>
                          {doc.bonusable && (<span className="help-badge help-badge-bonus">
                              {t("可受 Bonus 影响")}
                            </span>)}
                          {doc.nonBonusable && (<span className="help-badge help-badge-structural">
                              {t("不可加成")}
                            </span>)}
                        </div>
                        <p>{pick(doc.summary)}</p>
                      </article>))}
                  </div>
                </section>);
                    })}
            {filteredDocs.length === 0 && (<p className="help-empty">{t("没有匹配的属性。")}</p>)}
          </div>);
            case "links":
                return (<div className="help-links" key={index}>
            {block.items.map((item, linkIndex) => (<button type="button" className="help-link-card" key={linkIndex} onClick={() => onOpenExternal(item.url)} title={t("在浏览器中打开链接")}>
                <div>
                  <strong>{pick(item.label)}</strong>
                  {item.description && <p>{pick(item.description)}</p>}
                  <code>{item.url}</code>
                </div>
                <ExternalLink size={15}/>
              </button>))}
          </div>);
            default:
                return null;
        }
    }
    return (<div className="help-center-backdrop" onMouseDown={onClose}>
      <section className="help-center" role="dialog" aria-modal="true" aria-label={t("帮助与模组制作指南")} onMouseDown={(event) => event.stopPropagation()}>
        <header className="help-center-header">
          <div className="help-center-title">
            <BookOpen size={18}/>
            <div>
              <span className="eyebrow">MODDING GUIDE</span>
              <h2>{t("模组制作指南")}</h2>
            </div>
          </div>
          <div className="help-center-search">
            <Search size={14}/>
            <input value={query} placeholder={t("搜索帮助内容或模块属性")} onChange={(event) => setQuery(event.target.value)}/>
            {query && (<button type="button" className="icon-button subtle" onClick={() => setQuery("")} aria-label={t("清除筛选")} title={t("清除筛选")}>
                <X size={13}/>
              </button>)}
          </div>
          <button type="button" className="button button-compact" title={t("在浏览器中打开官方 Modding Guide")} onClick={() => onOpenExternal(OFFICIAL_MODDING_GUIDE_URL)}>
            <ExternalLink size={13}/>
            {t("官方指南")}
          </button>
          <button type="button" className="icon-button" title={t("关闭帮助")} aria-label={t("关闭帮助")} onClick={onClose}>
            <X size={17}/>
          </button>
        </header>

        <div className="help-center-body">
          <nav className="help-center-nav" aria-label={t("帮助章节")}>
            <span className="help-nav-caption">{t("帮助章节")}</span>
            {HELP_CHAPTERS.map((chapter) => (<button type="button" key={chapter.id} className={`help-chapter-button ${!searchActive && chapter.id === activeChapter.id
                ? "active"
                : ""}`} onClick={() => selectChapter(chapter.id)}>
                <span>
                  <strong>{pick(chapter.title)}</strong>
                  <small>{pick(chapter.summary)}</small>
                </span>
                <ChevronRight size={13}/>
              </button>))}
          </nav>

          <div className="help-center-content">
            {searchActive ? (<div className="help-search-results">
                <h2>
                  {t("搜索结果")}: “{query.trim()}”
                </h2>
                {matchedChapters.length === 0 && matchedDocs.length === 0 && (<p className="help-empty">
                    {t("没有匹配的帮助内容。")}
                  </p>)}
                {matchedChapters.length > 0 && (<section className="help-search-section">
                    <h3>{t("匹配的章节")}</h3>
                    <div className="help-search-chapter-list">
                      {matchedChapters.map((chapter) => (<button type="button" key={chapter.id} className="help-search-chapter" onClick={() => selectChapter(chapter.id)}>
                          <strong>{pick(chapter.title)}</strong>
                          <small>{pick(chapter.summary)}</small>
                        </button>))}
                    </div>
                  </section>)}
                {matchedDocs.length > 0 && (<section className="help-search-section">
                    <h3>
                      {t("匹配的属性")} ({matchedDocs.length})
                    </h3>
                    <div className="help-property-list">
                      {matchedDocs.map(({ set, doc }) => (<button type="button" className="help-property-row help-property-button" key={`${set.id}:${doc.key}`} onClick={() => openPropertyDoc(set.id, doc.key)}>
                          <div className="help-property-head">
                            <span className="help-badge help-badge-set">
                              {pick(set.title)}
                            </span>
                            <code>{doc.key}</code>
                            <strong>{pick(doc.label)}</strong>
                            {doc.bonusable && (<span className="help-badge help-badge-bonus">
                                {t("可受 Bonus 影响")}
                              </span>)}
                          </div>
                          <p>{pick(doc.summary)}</p>
                        </button>))}
                    </div>
                  </section>)}
              </div>) : (<article className="help-chapter">
                <header className="help-chapter-header">
                  <span className="eyebrow">HELP CHAPTER</span>
                  <h2>{pick(activeChapter.title)}</h2>
                  <p>{pick(activeChapter.summary)}</p>
                </header>
                {activeChapter.blocks.map((block, index) => renderBlock(block, index))}
              </article>)}
          </div>
        </div>

        <footer className="help-center-footer">
          <Info size={13}/>
          <span>
            {t("帮助内容参考官方 Modding Guide，并补充本编辑器功能。")}
          </span>
          <code>{OFFICIAL_MODDING_GUIDE_URL}</code>
        </footer>
      </section>
    </div>);
}
