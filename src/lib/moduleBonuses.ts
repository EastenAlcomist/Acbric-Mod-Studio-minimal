import { translate as tr } from "./i18n";
export type LabelRecord = Record<string, string>;
export interface BonusedVariant<T = unknown> {
    value: T | undefined;
    base: T | undefined;
    matchedBonuses: string[];
    description: string;
}
export interface BonusedNumber {
    value: number;
    base: number;
    deltaNotes: Array<{
        bonus: string;
        delta: number;
    }>;
    multNotes: Array<{
        bonus: string;
        kind: "mult" | "div";
        factor: number;
    }>;
    variantBonuses: string[];
    descriptions: string[];
}
export interface BonusedBoolean {
    value: boolean;
    base: boolean;
    variantBonuses: string[];
}
export interface ActiveBonusNote {
    name: string;
    label: string;
    description: string;
}
export interface ModuleDescriptionPreview {
    title: string;
    technicalName: string;
    requirement: string;
    description: string;
    bonusNotices: string[];
    activeBonusNotes: ActiveBonusNote[];
    statLines: string[];
    hasContent: boolean;
}
const BONUS_NAME_PATTERN = /^[A-Z][A-Z0-9_]*$/u;
const PX_TO_M = 7;
const SGS = 16;
function asRecord(value: unknown): Record<string, unknown> | null {
    return value && typeof value === "object" && !Array.isArray(value)
        ? (value as Record<string, unknown>)
        : null;
}
function asFiniteNumber(value: unknown): number | null {
    if (typeof value === "number" && Number.isFinite(value)) {
        return value;
    }
    return null;
}
function isBonusLikeKey(key: string, bonusNames: ReadonlySet<string>): boolean {
    if (bonusNames.has(key)) {
        return true;
    }
    if (bonusNames.size > 0) {
        return false;
    }
    return BONUS_NAME_PATTERN.test(key);
}
function clampNumber(value: number, options?: {
    integer?: boolean;
    min?: number;
    max?: number;
}): number {
    let nextValue = value;
    if (options?.integer) {
        nextValue = Math.trunc(nextValue);
    }
    if (typeof options?.min === "number") {
        nextValue = Math.max(options.min, nextValue);
    }
    if (typeof options?.max === "number") {
        nextValue = Math.min(options.max, nextValue);
    }
    return nextValue;
}
export function collectModuleBonusNames(definition: Record<string, unknown> | null, bonusNames: ReadonlySet<string>): string[] {
    if (!definition) {
        return [];
    }
    const found: string[] = [];
    const add = (name: unknown) => {
        if (typeof name === "string" && name !== "" && !found.includes(name)) {
            found.push(name);
        }
    };
    for (const value of Object.values(definition)) {
        const record = asRecord(value);
        if (!record) {
            continue;
        }
        if (Array.isArray(record.cases)) {
            for (const caze of record.cases) {
                const caseRecord = asRecord(caze);
                if (caseRecord && Array.isArray(caseRecord.bonuses)) {
                    for (const bonus of caseRecord.bonuses) {
                        add(bonus);
                    }
                }
            }
            continue;
        }
        if ("base" in record) {
            for (const key of Object.keys(record)) {
                if (key === "base") {
                    continue;
                }
                if (key === "deltas" || key === "multipliers" || key === "dividers") {
                    const subRecord = asRecord(record[key]);
                    if (subRecord) {
                        for (const subKey of Object.keys(subRecord)) {
                            const baseKey = subKey.replace(/_desc$/u, "");
                            if (isBonusLikeKey(baseKey, bonusNames)) {
                                add(baseKey);
                            }
                        }
                    }
                    continue;
                }
                if (isBonusLikeKey(key, bonusNames)) {
                    add(key);
                }
            }
        }
    }
    return found;
}
export function resolveBonusedVariant<T = unknown>(raw: unknown, selected: ReadonlySet<string>, bonusNames: ReadonlySet<string>): BonusedVariant<T> {
    if (raw === undefined || raw === null) {
        return { value: undefined, base: undefined, matchedBonuses: [], description: "" };
    }
    const record = asRecord(raw);
    if (!record || !("base" in record)) {
        return {
            value: raw as T,
            base: raw as T,
            matchedBonuses: [],
            description: ""
        };
    }
    const base = record.base as T;
    if (Array.isArray(record.cases)) {
        for (const caze of record.cases) {
            const caseRecord = asRecord(caze);
            if (!caseRecord) {
                continue;
            }
            const caseBonuses = Array.isArray(caseRecord.bonuses)
                ? caseRecord.bonuses.filter((bonus): bonus is string => typeof bonus === "string")
                : [];
            if (caseBonuses.every((bonus) => selected.has(bonus))) {
                return {
                    value: caseRecord.value as T,
                    base,
                    matchedBonuses: caseBonuses,
                    description: typeof caseRecord.description === "string"
                        ? caseRecord.description
                        : ""
                };
            }
        }
        return { value: base, base, matchedBonuses: [], description: "" };
    }
    for (const key of Object.keys(record)) {
        if (key === "base" || !isBonusLikeKey(key, bonusNames)) {
            continue;
        }
        if (selected.has(key)) {
            const description = record[`${key}_desc`];
            return {
                value: record[key] as T,
                base,
                matchedBonuses: [key],
                description: typeof description === "string" ? description : ""
            };
        }
    }
    return { value: base, base, matchedBonuses: [], description: "" };
}
export function resolveBonusedNumber(raw: unknown, fallback: number, selected: ReadonlySet<string>, bonusNames: ReadonlySet<string>, options?: {
    integer?: boolean;
    min?: number;
    max?: number;
}): BonusedNumber {
    const emptyResult = (value: number): BonusedNumber => ({
        value: clampNumber(value, options),
        base: value,
        deltaNotes: [],
        multNotes: [],
        variantBonuses: [],
        descriptions: []
    });
    const plainNumber = asFiniteNumber(raw);
    if (plainNumber !== null) {
        return emptyResult(plainNumber);
    }
    const record = asRecord(raw);
    if (!record) {
        return emptyResult(fallback);
    }
    const rawBase = asFiniteNumber(record.base);
    const baseValue = rawBase ?? fallback;
    if (record.deltas !== undefined ||
        record.multipliers !== undefined ||
        record.dividers !== undefined) {
        const deltas = asRecord(record.deltas);
        const multipliers = asRecord(record.multipliers);
        const dividers = asRecord(record.dividers);
        const bonusOrder: string[] = [];
        const addBonus = (key: string) => {
            const baseKey = key.replace(/_desc$/u, "");
            if (isBonusLikeKey(baseKey, bonusNames) &&
                !bonusOrder.includes(baseKey)) {
                bonusOrder.push(baseKey);
            }
        };
        for (const source of [deltas, multipliers, dividers]) {
            if (source) {
                for (const key of Object.keys(source)) {
                    addBonus(key);
                }
            }
        }
        let value = baseValue;
        const deltaNotes: BonusedNumber["deltaNotes"] = [];
        const multNotes: BonusedNumber["multNotes"] = [];
        const descriptions: string[] = [];
        for (const bonus of bonusOrder) {
            if (!selected.has(bonus)) {
                continue;
            }
            const delta = asFiniteNumber(deltas?.[bonus]) ?? 0;
            if (delta !== 0) {
                value += delta;
                deltaNotes.push({ bonus, delta });
            }
        }
        for (const bonus of bonusOrder) {
            if (!selected.has(bonus)) {
                continue;
            }
            const multiplier = asFiniteNumber(multipliers?.[bonus]) ?? 1;
            const divider = asFiniteNumber(dividers?.[bonus]) ?? 1;
            if (multiplier !== 1) {
                value *= multiplier;
                multNotes.push({ bonus, kind: "mult", factor: multiplier });
            }
            if (divider !== 1) {
                value *= 1 / divider;
                multNotes.push({ bonus, kind: "div", factor: divider });
            }
        }
        for (const bonus of bonusOrder) {
            if (selected.has(bonus)) {
                const desc = deltas?.[`${bonus}_desc`];
                if (typeof desc === "string" && desc.trim() !== "") {
                    descriptions.push(desc);
                }
            }
        }
        return {
            value: clampNumber(value, options),
            base: baseValue,
            deltaNotes,
            multNotes,
            variantBonuses: [],
            descriptions
        };
    }
    if (Array.isArray(record.cases)) {
        for (const caze of record.cases) {
            const caseRecord = asRecord(caze);
            if (!caseRecord) {
                continue;
            }
            const caseBonuses = Array.isArray(caseRecord.bonuses)
                ? caseRecord.bonuses.filter((bonus): bonus is string => typeof bonus === "string")
                : [];
            if (!caseBonuses.every((bonus) => selected.has(bonus))) {
                continue;
            }
            const caseValue = asFiniteNumber(caseRecord.value);
            if (caseValue === null) {
                continue;
            }
            return {
                value: clampNumber(caseValue, options),
                base: clampNumber(baseValue, options),
                deltaNotes: [],
                multNotes: [],
                variantBonuses: caseBonuses,
                descriptions: typeof caseRecord.description === "string" &&
                    caseRecord.description.trim() !== ""
                    ? [caseRecord.description]
                    : []
            };
        }
        return {
            value: clampNumber(baseValue, options),
            base: clampNumber(baseValue, options),
            deltaNotes: [],
            multNotes: [],
            variantBonuses: [],
            descriptions: []
        };
    }
    for (const key of Object.keys(record)) {
        if (key === "base" || !isBonusLikeKey(key, bonusNames)) {
            continue;
        }
        const variantValue = asFiniteNumber(record[key]);
        if (variantValue === null) {
            continue;
        }
        const description = record[`${key}_desc`];
        if (selected.has(key)) {
            return {
                value: clampNumber(variantValue, options),
                base: clampNumber(baseValue, options),
                deltaNotes: [],
                multNotes: [],
                variantBonuses: [key],
                descriptions: typeof description === "string" && description.trim() !== ""
                    ? [description]
                    : []
            };
        }
        return {
            value: clampNumber(baseValue, options),
            base: clampNumber(baseValue, options),
            deltaNotes: [],
            multNotes: [],
            variantBonuses: [],
            descriptions: []
        };
    }
    return {
        value: clampNumber(baseValue, options),
        base: clampNumber(baseValue, options),
        deltaNotes: [],
        multNotes: [],
        variantBonuses: [],
        descriptions: []
    };
}
export function resolveBonusedBoolean(raw: unknown, fallback: boolean, selected: ReadonlySet<string>, bonusNames: ReadonlySet<string>): BonusedBoolean {
    if (typeof raw === "boolean") {
        return { value: raw, base: raw, variantBonuses: [] };
    }
    const record = asRecord(raw);
    if (!record) {
        return { value: fallback, base: fallback, variantBonuses: [] };
    }
    const baseValue = typeof record.base === "boolean" ? record.base : fallback;
    if (Array.isArray(record.cases)) {
        for (const caze of record.cases) {
            const caseRecord = asRecord(caze);
            if (!caseRecord) {
                continue;
            }
            const caseBonuses = Array.isArray(caseRecord.bonuses)
                ? caseRecord.bonuses.filter((bonus): bonus is string => typeof bonus === "string")
                : [];
            if (caseBonuses.every((bonus) => selected.has(bonus)) &&
                typeof caseRecord.value === "boolean") {
                return { value: caseRecord.value, base: baseValue, variantBonuses: caseBonuses };
            }
        }
        return { value: baseValue, base: baseValue, variantBonuses: [] };
    }
    for (const key of Object.keys(record)) {
        if (key === "base" || !isBonusLikeKey(key, bonusNames)) {
            continue;
        }
        if (typeof record[key] !== "boolean") {
            continue;
        }
        return selected.has(key)
            ? { value: record[key] as boolean, base: baseValue, variantBonuses: [key] }
            : { value: baseValue, base: baseValue, variantBonuses: [] };
    }
    return { value: baseValue, base: baseValue, variantBonuses: [] };
}
function translate(labels: LabelRecord, key: string, fallback: string): string {
    const value = labels[key];
    return typeof value === "string" && value.trim() !== "" ? value : tr(fallback);
}
function fillTemplate(template: string, ...args: Array<string | number>): string {
    return template.replace(/\{(\d+)\}/gu, (match, indexText) => {
        const index = Number(indexText);
        return index < args.length ? String(args[index]) : match;
    });
}
function twoDigitsAccuracy(value: number): number {
    let nextValue = Math.trunc(value);
    let multiplier = 1;
    while (nextValue >= 100) {
        nextValue = Math.trunc(nextValue / 10);
        multiplier *= 10;
    }
    return nextValue * multiplier;
}
function formatInteger(value: number): string {
    return String(Math.round(value));
}
function formatDecimal(value: number): string {
    return String(Math.round(value * 100) / 100);
}
export interface NumberExplainOptions {
    transform?: (value: number) => number;
    formatDelta?: (delta: number) => string;
}
export function explainBonusedNumber(result: BonusedNumber, format: (value: number) => string, labels: LabelRecord, options?: NumberExplainOptions): string {
    const transform = options?.transform ?? ((value: number) => value);
    const formatDelta = options?.formatDelta ?? format;
    const fromBonus = (bonusName: string) => fillTemplate(translate(labels, "from_bonus_x", "来自{0}"), translate(labels, `bonus_${bonusName}`, bonusName));
    let text = format(transform(result.value));
    const extras: string[] = [];
    for (const note of result.deltaNotes) {
        const delta = transform(result.base + note.delta) - transform(result.base);
        if (delta === 0) {
            continue;
        }
        extras.push(`${delta > 0 ? "+" : "-"}${formatDelta(Math.abs(delta))} ${fromBonus(note.bonus)}`);
    }
    for (const note of result.multNotes) {
        const sign = note.kind === "mult" ? "x" : "÷";
        extras.push(`${sign}${formatDecimal(note.factor)} ${fromBonus(note.bonus)}`);
    }
    for (const bonusName of result.variantBonuses) {
        const delta = transform(result.value) - transform(result.base);
        if (delta !== 0) {
            extras.push(`${delta > 0 ? "+" : "-"}${formatDelta(Math.abs(delta))} ${fromBonus(bonusName)}`);
        }
        else {
            extras.push(fromBonus(bonusName));
        }
    }
    if (extras.length > 0) {
        text += ` (${extras.join(" ")})`;
    }
    return text;
}
function collectBonusNotices(definition: Record<string, unknown>, selected: ReadonlySet<string>, bonusNames: ReadonlySet<string>, labels: LabelRecord): string[] {
    const notices: string[] = [];
    const add = (value: unknown) => {
        if (typeof value !== "string" || value.trim() === "") {
            return;
        }
        const trimmed = value.trim();
        const localized = labels[trimmed] || trimmed;
        if (!notices.includes(localized)) {
            notices.push(localized);
        }
    };
    for (const value of Object.values(definition)) {
        const record = asRecord(value);
        if (!record) {
            continue;
        }
        if (Array.isArray(record.cases)) {
            for (const caze of record.cases) {
                const caseRecord = asRecord(caze);
                if (!caseRecord) {
                    continue;
                }
                const caseBonuses = Array.isArray(caseRecord.bonuses)
                    ? caseRecord.bonuses.filter((bonus): bonus is string => typeof bonus === "string")
                    : [];
                if (caseBonuses.every((bonus) => selected.has(bonus))) {
                    add(caseRecord.description);
                    break;
                }
            }
            continue;
        }
        if (record.deltas !== undefined ||
            record.multipliers !== undefined ||
            record.dividers !== undefined) {
            const deltas = asRecord(record.deltas);
            if (deltas) {
                for (const [key, desc] of Object.entries(deltas)) {
                    if (key.endsWith("_desc")) {
                        const bonusName = key.slice(0, -"_desc".length);
                        if (selected.has(bonusName)) {
                            add(desc);
                        }
                    }
                }
            }
            continue;
        }
        if ("base" in record) {
            for (const key of Object.keys(record)) {
                if (key === "base" || !isBonusLikeKey(key, bonusNames)) {
                    continue;
                }
                if (selected.has(key)) {
                    add(record[`${key}_desc`]);
                    break;
                }
            }
        }
    }
    return notices;
}
export function buildModuleDescription(rawDefinition: Record<string, unknown> | null, labels: LabelRecord, selected: ReadonlySet<string>, bonusNames: ReadonlySet<string>, fallbackName = ""): ModuleDescriptionPreview {
    const definition = rawDefinition || {};
    const technicalName = typeof definition.name === "string" && definition.name !== ""
        ? definition.name
        : fallbackName;
    const localizedTitle = labels[`mod_${technicalName}`] ||
        labels[`mod_${technicalName.toUpperCase()}`] ||
        technicalName;
    const title = localizedTitle ? localizedTitle.toUpperCase() : technicalName;
    const description = labels[`mod_desc_${technicalName}`] ||
        labels[`mod_desc_${technicalName.toUpperCase()}`] ||
        "";
    let requirement = "";
    const required = definition.required;
    if (typeof required === "string" && required !== "" && required !== "NO_BONUS") {
        requirement = fillTemplate(translate(labels, "Requires_bonus_x", "加成需求：{0}"), translate(labels, `bonus_${required}`, required));
    }
    const bonusNotices = collectBonusNotices(definition, selected, bonusNames, labels);
    const activeBonusNotes: ActiveBonusNote[] = collectModuleBonusNames(definition, bonusNames)
        .filter((bonusName) => selected.has(bonusName))
        .map((bonusName) => {
        const label = translate(labels, `bonus_${bonusName}`, bonusName);
        const rawDescription = labels[`bonus_${bonusName}_desc`];
        const description = typeof rawDescription === "string" &&
            rawDescription.trim() !== "" &&
            rawDescription.trim() !== label
            ? rawDescription.trim()
            : "";
        return { name: bonusName, label, description };
    });
    const statLines: string[] = [];
    const pushLine = (key: string, fallbackTemplate: string, ...args: string[]) => {
        const line = fillTemplate(translate(labels, key, fallbackTemplate), ...args);
        if (line.trim() !== "") {
            statLines.push(line);
        }
    };
    const formatMetres = (value: number) => fillTemplate(translate(labels, "x_metres", "{0}米"), twoDigitsAccuracy(Math.trunc(value / PX_TO_M)));
    const formatSecondsValue = (seconds: number) => fillTemplate(translate(labels, "x_seconds", "{0}秒"), formatDecimal(seconds));
    const formatRoundsPerSecond = (value: number) => fillTemplate(translate(labels, "x_rounds_per_second", "{0}发/秒"), Math.trunc(value));
    const maintenance = resolveBonusedNumber(definition.maintenanceCost, Number.NaN, selected, bonusNames, { integer: false });
    if (Number.isFinite(maintenance.value)) {
        if (maintenance.value > 0) {
            pushLine("Maintenance_cost_x", "维护费用：{0}", explainBonusedNumber(maintenance, (value) => `$${Math.ceil(value)}`, labels));
        }
        else if (maintenance.value < 0) {
            pushLine("Income_x", "收入：{0}", explainBonusedNumber(maintenance, (value) => formatInteger(-value), labels, { formatDelta: formatInteger }));
        }
    }
    const isWeapon = definition.isWeapon === true;
    if (isWeapon) {
        const numShots = resolveBonusedNumber(definition.numShots, 1, selected, bonusNames, { integer: true, min: 1 });
        const shotsPrefix = numShots.value > 1
            ? `${explainBonusedNumber(numShots, formatInteger, labels)}x`
            : "";
        const blastDmg = resolveBonusedNumber(definition.blastDmg, 0, selected, bonusNames, { integer: true, min: 0 });
        if (blastDmg.value > 0) {
            pushLine("Blast_damage_x", "爆炸伤害：{0}", `${shotsPrefix}${explainBonusedNumber(blastDmg, formatInteger, labels)}`);
        }
        const blastSplash = resolveBonusedNumber(definition.blastSplashRadius, Number.NaN, selected, bonusNames, { integer: false });
        const blastSplashValue = Number.isFinite(blastSplash.value)
            ? blastSplash.value
            : blastDmg.value > 9
                ? Math.floor(13 + Math.sqrt(blastDmg.value * 5))
                : 0;
        if (blastSplashValue > 0) {
            pushLine("Splash_distance_x", "溅射距离：{0}", Number.isFinite(blastSplash.value)
                ? explainBonusedNumber(blastSplash, formatMetres, labels)
                : formatMetres(blastSplashValue));
        }
        const penDmg = resolveBonusedNumber(definition.penDmg, 0, selected, bonusNames, { integer: true, min: 0 });
        if (penDmg.value > 0) {
            pushLine("Penetration_damage_x", "穿透伤害：{0}", `${shotsPrefix}${explainBonusedNumber(penDmg, formatInteger, labels)}`);
        }
        const directDmg = resolveBonusedNumber(definition.directDmg, 0, selected, bonusNames, { integer: true, min: 0 });
        if (directDmg.value > 0) {
            pushLine("Direct_damage_x", "直接伤害：{0}", `${shotsPrefix}${explainBonusedNumber(directDmg, formatInteger, labels)}`);
        }
        const clip = resolveBonusedNumber(definition.clip, 1, selected, bonusNames, { integer: true, min: 1 });
        const canResupply = resolveBonusedBoolean(definition.canResupplyInCombat, true, selected, bonusNames);
        const reload = resolveBonusedNumber(definition.reload, 1000, selected, bonusNames, { integer: true, min: 1 });
        if (clip.value > 1 || canResupply.value) {
            if (reload.value < 1000) {
                pushLine("Rate_of_fire_x_per_second", "射速：{0}", explainBonusedNumber(reload, formatRoundsPerSecond, labels, {
                    transform: (value) => Math.trunc(1000 / Math.max(1, value)),
                    formatDelta: formatRoundsPerSecond
                }));
            }
            else {
                pushLine("Reload_time_x_seconds", "装弹时间：{0}", explainBonusedNumber(reload, formatSecondsValue, labels, {
                    transform: (value) => Math.trunc(value / 100) / 10
                }));
            }
        }
        if (clip.value > 1) {
            pushLine("Clip_size_x_rounds", "弹夹容量：{0}", explainBonusedNumber(clip, (value) => fillTemplate(translate(labels, "x_rounds", "{0}发"), formatInteger(value)), labels));
        }
        const minXRange = resolveBonusedNumber(definition.minXRange, 0, selected, bonusNames, { integer: true });
        if (minXRange.value !== 0) {
            pushLine("Minimum_range_x_metres", "最小射程：{0}", explainBonusedNumber(minXRange, formatMetres, labels));
        }
        const maxRange = resolveBonusedNumber(definition.maxRange, 0, selected, bonusNames, { integer: true });
        const maxXRange = resolveBonusedNumber(definition.maxXRange, 0, selected, bonusNames, { integer: true });
        if (maxRange.value !== 0) {
            pushLine("Maximum_range_x_metres", "最大射程：{0}", explainBonusedNumber(maxRange, formatMetres, labels));
        }
        else if (maxXRange.value !== 0) {
            pushLine("Maximum_range_x_metres", "最大射程：{0}", explainBonusedNumber(maxXRange, formatMetres, labels));
        }
        else {
            const inaccuracy = resolveBonusedNumber(definition.inaccuracy, 0, selected, bonusNames, { integer: false });
            const accurateRangeTransform = (value: number) => twoDigitsAccuracy(Math.trunc((SGS + SGS / 1.7 / (value + 0.000001)) / PX_TO_M));
            pushLine("Maximum_accurate_range_x_metres", "最大准确射程：{0}", explainBonusedNumber(inaccuracy, (value) => fillTemplate(translate(labels, "x_metres", "{0}米"), value), labels, {
                transform: accurateRangeTransform,
                formatDelta: (delta) => fillTemplate(translate(labels, "x_metres", "{0}米"), delta)
            }));
        }
    }
    const weight = resolveBonusedNumber(definition.weight, 100, selected, bonusNames, { integer: true });
    pushLine("Weight_x", "重量：{0}", explainBonusedNumber(weight, formatInteger, labels));
    const hp = resolveBonusedNumber(definition.hp, 100, selected, bonusNames, {
        integer: true,
        min: 0
    });
    pushLine("HP_x", "HP：{0}", explainBonusedNumber(hp, formatInteger, labels));
    const resourceLine = (field: string, templateKey: string, fallbackTemplate: string) => {
        const result = resolveBonusedNumber(definition[field], 0, selected, bonusNames, {
            integer: true,
            min: 0
        });
        if (result.value > 0) {
            pushLine(templateKey, fallbackTemplate, explainBonusedNumber(result, formatInteger, labels));
        }
    };
    resourceLine("coal", "Coal_capacity_x", "煤炭容量：{0}");
    resourceLine("water", "Water_capacity_x", "水容量：{0}");
    resourceLine("repair", "Repair_supplies_x", "维修补给：{0}");
    resourceLine("ammo", "Ammo_storage_x", "弹药容量：{0}");
    resourceLine("command", "Provides_x_command", "提供{0}指令");
    const supplyProvided = resolveBonusedNumber(definition.supplyProvided, 0, selected, bonusNames, { integer: true, min: 0 });
    if (supplyProvided.value > 0) {
        pushLine("Provides_x_supply", "提供{0}补给", formatInteger(supplyProvided.value));
    }
    const supplyRequired = resolveBonusedNumber(definition.supplyRequired, -1, selected, bonusNames, { integer: true });
    if (supplyRequired.value > 0) {
        pushLine("Requires_x_supply", "需要{0}补给", formatInteger(supplyRequired.value));
    }
    const quarters = resolveBonusedNumber(definition.quarters, 0, selected, bonusNames, { integer: true, min: 0 });
    if (quarters.value > 0) {
        const quartersType = typeof definition.quartersType === "string"
            ? definition.quartersType
            : "";
        const typeLabel = quartersType
            ? labels[`crew_${quartersType}`] || quartersType
            : translate(labels, "crew_SAILOR", "船员");
        const typePlural = quartersType
            ? labels[`crew_${quartersType}_plural`] || typeLabel
            : typeLabel;
        pushLine("Provides_quarters_for_x_y", "为{0}{1}提供宿舍", formatInteger(quarters.value), quarters.value === 1 ? typeLabel : typePlural);
    }
    const sickbay = resolveBonusedNumber(definition.sickbay, 0, selected, bonusNames, { integer: true, min: 0 });
    if (sickbay.value > 0) {
        pushLine("Provides_healing_for_up_to_x_crew", "最多给{0}船员提供治疗", fillTemplate(translate(labels, "x_crew", "{0}船员"), formatInteger(sickbay.value)));
    }
    const lift = resolveBonusedNumber(definition.lift, 0, selected, bonusNames, {
        integer: true,
        min: 0
    });
    if (lift.value > 0) {
        pushLine("Generates_x_lift", "产生{0}", explainBonusedNumber(lift, (value) => fillTemplate(translate(labels, "x_lift", "{0}浮力"), formatInteger(value)), labels));
    }
    const propulsion = resolveBonusedNumber(definition.propulsion, 0, selected, bonusNames, { integer: false, min: 0 });
    if (propulsion.value > 0) {
        pushLine("Generates_x_propulsion", "产生{0}", explainBonusedNumber(propulsion, (value) => fillTemplate(translate(labels, "x_propulsion", "{0}推力"), formatInteger(Math.ceil(1000 * value))), labels));
    }
    const shipHpBonus = resolveBonusedNumber(definition.shipHPBonus, 0, selected, bonusNames, { integer: true, min: 0 });
    if (shipHpBonus.value > 0) {
        pushLine("Increases_ship_hit_points_by_x", "飞艇总HP增加{0}", explainBonusedNumber(shipHpBonus, formatInteger, labels));
    }
    const crew = resolveBonusedNumber(definition.crew, 0, selected, bonusNames, {
        integer: true,
        min: 0
    });
    if (crew.value === 1) {
        pushLine("Operators_one_crew_member", "操作员：1人");
    }
    else if (crew.value > 1) {
        pushLine("Operators_x_crew_members", "操作员：{0}人", formatInteger(crew.value));
    }
    const recommendedCrew = resolveBonusedNumber(definition.recommendedCrew, 0, selected, bonusNames, { integer: true, min: 0 });
    if (recommendedCrew.value > 0) {
        pushLine("Recommended_crew_x", "建议船员：{0}人", formatInteger(recommendedCrew.value));
    }
    const fixedGuards = resolveBonusedNumber(definition.fixedGuards, 0, selected, bonusNames, { integer: true, min: 0 });
    if (fixedGuards.value > 0) {
        pushLine("Guards_stationed_x", "卫兵驻扎：{0}人", formatInteger(fixedGuards.value));
    }
    const fireHp = resolveBonusedNumber(definition.fireHP, 0, selected, bonusNames, {
        integer: true,
        min: 0
    });
    if (fireHp.value > 0) {
        if (fireHp.value >= hp.value) {
            pushLine("very_flammable", "非常易燃");
        }
        else if (fireHp.value >= hp.value / 2) {
            pushLine("flammable", "易燃");
        }
        else {
            pushLine("slightly_flammable", "轻微易燃");
        }
    }
    const explodeHp = resolveBonusedNumber(definition.explodeHP, -1, selected, bonusNames, { integer: true });
    if (explodeHp.value > 0) {
        if (explodeHp.value >= hp.value / 3) {
            pushLine("explodes_easily", "易爆炸");
        }
        else {
            pushLine("may_explode", "可能爆炸");
        }
    }
    if (resolveBonusedBoolean(definition.canGivePlaneCommands, false, selected, bonusNames).value) {
        pushLine("canGivePlaneCommands", "可以指挥飞机");
    }
    return {
        title,
        technicalName,
        requirement,
        description,
        bonusNotices,
        activeBonusNotes,
        statLines,
        hasContent: Boolean(description ||
            statLines.length > 0 ||
            requirement ||
            activeBonusNotes.length > 0 ||
            bonusNotices.length > 0)
    };
}
