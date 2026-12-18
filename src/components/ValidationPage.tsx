import { useMemo, useState } from "react";
import { AlertTriangle, CheckCircle2, ChevronRight, CircleAlert, FileWarning, ShieldCheck } from "lucide-react";
import type { ProjectSummary, ValidationIssue } from "../types";
import { useResizableColumns } from "../lib/useResizableColumns";
import ColumnResizer from "./ColumnResizer";
import { translate as tr, useI18n } from "../lib/i18n";
interface ValidationPageProps {
    project: ProjectSummary;
    onOpenFile: (filePath: string) => void;
}
type IssueFilter = "all" | "error" | "warning";
const CHECK_DESCRIPTIONS = [
    "JSON 严格语法与兼容尾随逗号解析",
    "实体文件最外层数组与 name 字段",
    "舰船设计对象的游戏必需字段",
    "info.json 与 Mod 图标",
    "本地化文本重复键"
];
function issueScope(issue: ValidationIssue): string {
    if (issue.filePath) {
        return issue.filePath;
    }
    return tr("Mod 工程");
}
export default function ValidationPage({ project, onOpenFile }: ValidationPageProps) {
    const { t } = useI18n();
    const [filter, setFilter] = useState<IssueFilter>("all");
    const validationColumns = useResizableColumns("acbric-layout:validation", [460], [300], [760]);
    const issues = useMemo(() => project.issues.filter((issue) => filter === "all" || issue.level === filter), [filter, project.issues]);
    return (<div className="validation-page page-scroll">
      <div className="validation-heading">
        <div>
          <span className="eyebrow">PROJECT VALIDATION</span>
          <h2>{t("工程校验")}</h2>
          <p>{t("检查只针对能从工程结构和游戏加载源码明确确认的规则。")}</p>
        </div>
        <div className={`validation-emblem ${project.counts.errors > 0
            ? "error"
            : project.counts.warnings > 0
                ? "warning"
                : "clean"}`}>
          {project.counts.errors === 0 && project.counts.warnings === 0 ? (<CheckCircle2 size={28}/>) : (<AlertTriangle size={28}/>)}
          <span>
            <strong>{project.counts.errors}</strong>
            {t("错误")}
          </span>
          <span>
            <strong>{project.counts.warnings}</strong>
            {t("提醒")}
          </span>
        </div>
      </div>

      <div className="validation-layout" style={{
            gridTemplateColumns: `${validationColumns.widths[0]}px 6px minmax(0, 1fr)`,
            columnGap: 0
        }}>
        <section className="panel validation-checks">
          <div className="section-heading">
            <div>
              <span className="eyebrow">ACTIVE CHECKS</span>
              <h3>{t("当前检查项")}</h3>
            </div>
            <ShieldCheck size={20}/>
          </div>
          <div className="check-list">
            {CHECK_DESCRIPTIONS.map((description) => (<div className="check-row" key={description}>
                <CheckCircle2 size={16}/>
                <span>{t(description)}</span>
              </div>))}
          </div>
          <div className="validation-note">
            <CircleAlert size={15}/>
            <p>
              {t("横跨原版内容的引用只有在关联游戏数据后才会用于预览；当前校验不会把原版资源误报为缺失。")}
            </p>
          </div>
        </section>

        <ColumnResizer label={t("调整检查项栏宽度")} onResize={(delta) => validationColumns.resizeBy(0, delta)} onReset={validationColumns.resetWidths}/>

        <section className="panel issue-panel">
          <div className="issue-panel-header">
            <div>
              <span className="eyebrow">FINDINGS</span>
              <h3>{t("检查结果")}</h3>
            </div>
            <div className="segmented-control">
              <button className={filter === "all" ? "active" : ""} onClick={() => setFilter("all")}>
                {t("全部")}
              </button>
              <button className={filter === "error" ? "active" : ""} onClick={() => setFilter("error")}>
                {t("错误")}
              </button>
              <button className={filter === "warning" ? "active" : ""} onClick={() => setFilter("warning")}>
                {t("提醒")}
              </button>
            </div>
          </div>

          <div className="issue-list">
            {issues.map((issue) => (<button className={`issue-row issue-${issue.level}`} key={issue.id} disabled={!issue.filePath} onClick={() => onOpenFile(issue.filePath)}>
                <span className="issue-icon">
                  {issue.level === "error" ? (<FileWarning size={18}/>) : (<AlertTriangle size={18}/>)}
                </span>
                <span className="issue-copy">
                  <strong>
                    {issue.level === "error" ? t("加载风险") : t("需要留意")}
                  </strong>
                  <span>{issue.message}</span>
                  <small>{issueScope(issue)}</small>
                </span>
                {issue.filePath && <ChevronRight size={16}/>}
              </button>))}
            {issues.length === 0 && (<div className="clean-state">
                <CheckCircle2 size={30}/>
                <h3>{t("没有符合筛选条件的问题")}</h3>
                <p>{t("当前工程通过了这一组可确认的结构检查。")}</p>
              </div>)}
          </div>
        </section>
      </div>
    </div>);
}
