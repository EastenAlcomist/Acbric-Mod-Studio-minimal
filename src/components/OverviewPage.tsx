import { AlertTriangle, ArrowRight, Boxes, FileJson2, FolderOpen, Image, Languages, Ship, Sparkles } from "lucide-react";
import type { AppPage, ProjectSummary } from "../types";
import { formatCount } from "../lib/format";
import { useI18n } from "../lib/i18n";
interface OverviewPageProps {
    project: ProjectSummary;
    onNavigate: (page: AppPage) => void;
    onOpenFolder: () => void;
}
const LANGUAGE_LABELS: Record<string, string> = {
    en: "English",
    eng: "English",
    chi: "中文",
    zho: "中文"
};
export default function OverviewPage({ project, onNavigate, onOpenFolder }: OverviewPageProps) {
    const { language, t } = useI18n();
    const shipFileCount = project.files.filter((file) => file.isShipFolder).length;
    const techItemCount = project.files
        .filter((file) => file.directory.toLowerCase() === "tech")
        .reduce((total, file) => total + file.itemCount, 0);
    const preferredLanguage = language === "en"
        ? project.localizedNames.en
            ? "en"
            : project.localizedNames.eng
                ? "eng"
                : project.localizedNames.chi
                    ? "chi"
                    : Object.keys(project.localizedNames)[0]
        : project.localizedNames.chi
            ? "chi"
            : Object.keys(project.localizedNames)[0];
    const description = project.localizedDescriptions[preferredLanguage] ||
        (language === "en"
            ? project.localizedDescriptions.en || project.localizedDescriptions.eng || ""
            : "");
    return (<div className="overview-page page-scroll">
      <section className="project-hero">
        <div className="hero-image" style={project.logoUrl
            ? { backgroundImage: `url("${project.logoUrl}")` }
            : undefined}/>
        <div className="hero-shade"/>
        <div className="hero-content">
          <span className="hero-kicker">MOD WORKSPACE</span>
          <h2>{project.displayName}</h2>
          <p className="hero-id">{project.modId}</p>
          <p className="hero-description">
            {description || t("这个 Mod 暂未提供当前语言的描述。")}
          </p>
          <div className="hero-tags">
            {Object.entries(project.localizedNames).map(([language, name]) => (<span className="language-tag" key={language}>
                {LANGUAGE_LABELS[language]
                ? t(LANGUAGE_LABELS[language])
                : language.toUpperCase()}{" "}
                · {name}
              </span>))}
          </div>
        </div>
        <button className="hero-folder-button" onClick={onOpenFolder}>
          <FolderOpen size={15}/>
          {t("打开目录")}
        </button>
      </section>

      <section className="metric-grid">
        <button className="metric-card" onClick={() => onNavigate("content")}>
          <span className="metric-icon sand">
            <FileJson2 size={20}/>
          </span>
          <span>
            <strong>{formatCount(project.counts.entityRecords)}</strong>
            <small>{t("个内容条目")}</small>
          </span>
          <span className="metric-meta">
            {t("{count} 个 JSON 文件", { count: project.counts.jsonFiles })}
          </span>
        </button>
        <button className="metric-card" onClick={() => onNavigate("ships")}>
          <span className="metric-icon blue">
            <Ship size={20}/>
          </span>
          <span>
            <strong>{formatCount(shipFileCount)}</strong>
            <small>{t("艘舰船与建筑")}</small>
          </span>
          <span className="metric-meta">{t("舰船、陆舰、怪物")}</span>
        </button>
        <button className="metric-card" onClick={() => onNavigate("tech")}>
          <span className="metric-icon green">
            <Sparkles size={20}/>
          </span>
          <span>
            <strong>{formatCount(techItemCount)}</strong>
            <small>{t("项科技")}</small>
          </span>
          <span className="metric-meta">{t("按层级与依赖浏览")}</span>
        </button>
        <button className="metric-card" onClick={() => onNavigate("assets")}>
          <span className="metric-icon rose">
            <Image size={20}/>
          </span>
          <span>
            <strong>{formatCount(project.counts.imageFiles)}</strong>
            <small>{t("张图片")}</small>
          </span>
          <span className="metric-meta">{t("PNG、JPG 与图集")}</span>
        </button>
      </section>

      <div className="overview-columns">
        <section className="panel overview-section">
          <div className="section-heading">
            <div>
              <span className="eyebrow">STRUCTURE</span>
              <h3>{t("内容分布")}</h3>
            </div>
            <button className="text-button" onClick={() => onNavigate("content")}>
              {t("查看全部")} <ArrowRight size={14}/>
            </button>
          </div>
          <div className="folder-list">
            {project.folders
            .slice()
            .sort((left, right) => right.fileCount - left.fileCount)
            .slice(0, 8)
            .map((folder) => {
            const percentage = Math.max(4, Math.round((folder.fileCount /
                Math.max(1, project.counts.jsonFiles + project.counts.textFiles)) *
                100));
            return (<div className="folder-row" key={folder.name}>
                    <span className="folder-name">{folder.name}</span>
                    <span className="folder-bar">
                      <span style={{ width: `${percentage}%` }}/>
                    </span>
                    <span className="folder-count">{folder.fileCount}</span>
                  </div>);
        })}
          </div>
        </section>

        <section className="panel overview-section">
          <div className="section-heading">
            <div>
              <span className="eyebrow">PROJECT HEALTH</span>
              <h3>{t("工程状态")}</h3>
            </div>
            <button className="text-button" onClick={() => onNavigate("validation")}>
              {t("校验详情")} <ArrowRight size={14}/>
            </button>
          </div>
          <div className="health-summary">
            <div className={`health-score ${project.counts.errors > 0
            ? "has-errors"
            : project.counts.warnings > 0
                ? "has-warnings"
                : "is-clean"}`}>
              <span>{project.counts.errors}</span>
              <small>{t("错误")}</small>
            </div>
            <div className="health-copy">
              <strong>
                {project.counts.errors > 0
            ? t("存在会阻止部分内容加载的问题")
            : project.counts.warnings > 0
                ? t("未发现致命错误，有项目需要留意")
                : t("JSON 结构检查通过")}
              </strong>
              <p>
                {t("已检查 JSON 语法、实体数组结构、舰船必填字段和本地化重复键。")}
              </p>
            </div>
          </div>
          <div className="health-facts">
            <span>
              <AlertTriangle size={14}/>
              {t("{count} 个提醒", { count: project.counts.warnings })}
            </span>
            <span>
              <Boxes size={14}/>
              {t("{count} 个尾随逗号兼容文件", {
            count: project.counts.compatibleFiles
        })}
            </span>
            <span>
              <Languages size={14}/>
              {t("{count} 个文本文件", { count: project.counts.textFiles })}
            </span>
          </div>
        </section>
      </div>

      <section className="root-path-strip">
        <span>{t("工程目录")}</span>
        <code>{project.rootPath}</code>
      </section>
    </div>);
}
