import type { EntityItemSummary, JsonFileSummary } from "../types";
import { getActiveLanguage, translate as tr } from "./i18n";
export function fieldLabel(fieldName: string): string {
    const label = FIELD_LABELS[fieldName];
    return label ? tr(label) : fieldName;
}
export const FIELD_LABELS: Record<string, string> = {
    name: "名称 / ID",
    id: "Mod ID",
    description: "描述",
    sort: "排序",
    tier: "科技层级",
    dependencies: "前置科技",
    bonuses: "奖励",
    choices: "选项",
    aliases: "别名",
    img: "图标",
    icon: "图标",
    categories: "分类",
    appearance: "外观",
    variants: "变体",
    flippedFrom: "翻转来源",
    patch: "覆盖补丁",
    deriveFrom: "派生来源",
    remove: "移除原版项",
    requiresBonus: "解锁所需奖励",
    w: "宽",
    h: "高",
    x: "X",
    y: "Y",
    src: "图集",
    hp: "生命值",
    fireHP: "起火阈值",
    explodeHP: "爆炸阈值",
    explodeDmg: "爆炸伤害",
    cost: "成本",
    weight: "重量",
    crew: "船员需求",
    recommendedCrew: "建议船员",
    recommendedGuards: "建议守卫",
    isWeapon: "武器",
    modules: "模块",
    tiles: "装甲格",
    decals: "贴花",
    type: "类型",
    designName: "设计名称",
    usedMods: "使用的 MOD",
    version: "数据版本",
    en: "English",
    chi: "中文"
};
export function formatBytes(byteCount: number): string {
    if (byteCount < 1024) {
        return `${byteCount} B`;
    }
    if (byteCount < 1024 * 1024) {
        return `${(byteCount / 1024).toFixed(1)} KB`;
    }
    if (byteCount < 1024 * 1024 * 1024) {
        return `${(byteCount / 1024 / 1024).toFixed(1)} MB`;
    }
    return `${(byteCount / 1024 / 1024 / 1024).toFixed(2)} GB`;
}
export function formatDate(isoDate: string): string {
    return new Intl.DateTimeFormat(getActiveLanguage() === "en" ? "en-US" : "zh-CN", {
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
        hour: "2-digit",
        minute: "2-digit",
        hour12: false
    }).format(new Date(isoDate));
}
export function formatCount(value: number): string {
    return new Intl.NumberFormat(getActiveLanguage() === "en" ? "en-US" : "zh-CN").format(value);
}
export function flattenEntityItems(files: JsonFileSummary[]): Array<{
    file: JsonFileSummary;
    item: EntityItemSummary;
}> {
    return files.flatMap((file) => file.items.map((item) => ({
        file,
        item
    })));
}
export function itemStatusLabel(item: EntityItemSummary): string {
    if (item.flags.remove) {
        return "移除";
    }
    if (item.flags.patch) {
        return "补丁";
    }
    if (item.flags.deriveFrom) {
        return "派生";
    }
    if (item.flags.flippedFrom) {
        return "翻转";
    }
    return "定义";
}
export function getObjectField(value: unknown, fieldName: string): unknown {
    if (!value || typeof value !== "object" || Array.isArray(value)) {
        return undefined;
    }
    return (value as Record<string, unknown>)[fieldName];
}
export function describeFieldValue(value: unknown): string {
    if (Array.isArray(value)) {
        return tr("数组 · {count} 项", { count: value.length });
    }
    if (value && typeof value === "object") {
        return tr("对象 · {count} 字段", { count: Object.keys(value).length });
    }
    if (value === null) {
        return "null";
    }
    if (typeof value === "string") {
        return value.length > 54 ? `${value.slice(0, 54)}…` : value;
    }
    return String(value);
}
export function clamp(value: number, minimum: number, maximum: number): number {
    return Math.min(maximum, Math.max(minimum, value));
}
