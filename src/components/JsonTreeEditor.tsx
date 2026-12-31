import { useEffect, useState } from "react";
import { ChevronDown, Image as ImageIcon, Info, Plus, Trash2 } from "lucide-react";
import { addObjectField, appendArrayItem, makeEmptyValueLike, readValueAtPath, removeValueAtPath, updateValueAtPath } from "../lib/jsonPaths";
import { describeFieldValue } from "../lib/format";
import { useI18n } from "../lib/i18n";
import { docLabel, docSummary } from "../lib/entityPropertyDocs";
import { resolveFormNodeSchema, type ImagePickerRequest } from "../lib/formSchema";
interface JsonTreeEditorProps {
    value: unknown;
    onChange: (value: unknown) => void;
    showPropertyHints?: boolean;
    entityDirectory?: string;
    onPickImage?: (request: ImagePickerRequest) => void;
}
interface JsonNodeProps {
    value: unknown;
    path: Array<string | number>;
    rootValue: unknown;
    depth: number;
    onChange: (value: unknown) => void;
    onDelete?: () => void;
    propertyName?: string | number;
    showPropertyHints?: boolean;
    entityDirectory?: string;
    onPickImage?: (request: ImagePickerRequest) => void;
}
function valueTypeName(value: unknown): string {
    if (value === null) {
        return "null";
    }
    if (Array.isArray(value)) {
        return "array";
    }
    return typeof value;
}
function PrimitiveEditor({ value, onChange }: {
    value: string | number | boolean | null;
    onChange: (value: string | number | boolean | null) => void;
}) {
    const { t } = useI18n();
    const [textValue, setTextValue] = useState(value === null ? "" : String(value));
    useEffect(() => {
        setTextValue(value === null ? "" : String(value));
    }, [value]);
    if (typeof value === "boolean") {
        return (<label className="switch-control">
        <input type="checkbox" checked={value} onChange={(event) => onChange(event.target.checked)}/>
        <span className="switch-track">
          <span />
        </span>
        <em>{value ? t("启用") : t("禁用")}</em>
      </label>);
    }
    if (value === null) {
        return <span className="null-value">null</span>;
    }
    if (typeof value === "number") {
        function commitNumber() {
            const nextNumber = Number(textValue);
            if (textValue.trim() !== "" && Number.isFinite(nextNumber)) {
                onChange(nextNumber);
            }
            else {
                setTextValue(String(value));
            }
        }
        return (<input className="field-input number-input" type="number" value={textValue} onChange={(event) => setTextValue(event.target.value)} onBlur={commitNumber} onKeyDown={(event) => {
                if (event.key === "Enter") {
                    commitNumber();
                    event.currentTarget.blur();
                }
            }}/>);
    }
    if (value.length > 90 || value.includes("\n")) {
        return (<textarea className="field-textarea" value={value} rows={Math.min(8, Math.max(3, value.split("\n").length))} onChange={(event) => onChange(event.target.value)}/>);
    }
    return (<input className="field-input" value={value} onChange={(event) => onChange(event.target.value)}/>);
}
function NewFieldRow({ object, onAdd, showFrameFieldPreset = false, onAddFrameFields }: {
    object: Record<string, unknown>;
    onAdd: (fieldName: string) => void;
    showFrameFieldPreset?: boolean;
    onAddFrameFields?: () => void;
}) {
    const { t } = useI18n();
    const [fieldName, setFieldName] = useState("");
    const [isDuplicate, setIsDuplicate] = useState(false);
    function addField() {
        const normalizedName = fieldName.trim();
        if (normalizedName === "") {
            return;
        }
        if (Object.prototype.hasOwnProperty.call(object, normalizedName)) {
            setIsDuplicate(true);
            return;
        }
        onAdd(normalizedName);
        setFieldName("");
        setIsDuplicate(false);
    }
    return (<div className="new-field-row">
      <input className="field-input" value={fieldName} placeholder={t("新字段名")} onChange={(event) => {
            setFieldName(event.target.value);
            setIsDuplicate(false);
        }} onKeyDown={(event) => {
            if (event.key === "Enter") {
                addField();
            }
        }}/>
      <button className="mini-button" onClick={addField}>
        <Plus size={14}/>
        {t("添加字段")}
      </button>
      {showFrameFieldPreset && onAddFrameFields && (<button className="mini-button" title={t("一次添加缺失的 x、y、w、h 字段，随后可直接从图集框选图像")} onClick={onAddFrameFields}>
          <ImageIcon size={14}/>
          {t("添加 x/y/w/h")}
        </button>)}
      {isDuplicate && <span className="inline-error">{t("字段已存在")}</span>}
    </div>);
}
function ArrayPrimitiveEditor({ values, path, rootValue, onChange }: {
    values: Array<string | number | boolean | null>;
    path: Array<string | number>;
    rootValue: unknown;
    onChange: (value: unknown) => void;
}) {
    const { t } = useI18n();
    return (<div className="primitive-list">
      {values.map((item, index) => (<div className="primitive-list-row" key={index}>
          <span className="array-index">{index + 1}</span>
          <PrimitiveEditor value={item} onChange={(nextValue) => onChange(updateValueAtPath(rootValue, [...path, index], nextValue))}/>
          <button className="icon-button subtle" title={t("删除此项")} onClick={() => onChange(removeValueAtPath(rootValue, [...path, index]))}>
            <Trash2 size={14}/>
          </button>
        </div>))}
      <button className="mini-button add-row-button" onClick={() => onChange(appendArrayItem(rootValue, path, makeEmptyValueLike(values.at(-1))))}>
        <Plus size={14}/>
        {t("添加一项")}
      </button>
    </div>);
}
function JsonNode({ value, path, rootValue, depth, onChange, onDelete, propertyName, showPropertyHints = false, entityDirectory, onPickImage }: JsonNodeProps) {
    const { language, t } = useI18n();
    const nodeSchema = resolveFormNodeSchema({
        entityType: entityDirectory,
        path,
        value,
        rootValue
    });
    const propertyLabel = propertyName === undefined ? "" : nodeSchema.label;
    const rawPropertyName = nodeSchema.rawKey;
    const typeName = valueTypeName(value);
    const propertyDoc = showPropertyHints && typeof propertyName === "string"
        ? nodeSchema.doc
        : undefined;
    const hintTitle = propertyDoc
        ? `${docLabel(propertyDoc, language)}: ${docSummary(propertyDoc, language)}`
        : undefined;
    const imageControl = nodeSchema.control;
    if (value === null || typeof value !== "object") {
        const canPickImageString = typeof value === "string" &&
            imageControl?.kind === "image-string" &&
            Boolean(onPickImage);
        function pickImageString() {
            if (!onPickImage ||
                !imageControl ||
                imageControl.kind !== "image-string" ||
                typeof value !== "string") {
                return;
            }
            const control = imageControl;
            onPickImage({
                control,
                current: { src: value },
                onApply: (result) => onChange(updateValueAtPath(rootValue, path, result.src))
            });
        }
        return (<div className="tree-field-row">
        <div className="tree-field-label">
          <span>{propertyLabel}</span>
          {rawPropertyName && <code>{rawPropertyName}</code>}
          {propertyDoc && (<span className="tree-hint-icon" title={hintTitle}>
              <Info size={12}/>
            </span>)}
          <small>{typeName}</small>
          {propertyDoc && (<p className="tree-field-hint">
              {docSummary(propertyDoc, language)}
              {propertyDoc.bonusable && (<span className="tree-hint-badge">
                  {t("可受 Bonus 影响")}
                </span>)}
            </p>)}
        </div>
        <div className="tree-field-value">
          <PrimitiveEditor value={value as string | number | boolean | null} onChange={(nextValue) => onChange(updateValueAtPath(rootValue, path, nextValue))}/>
        </div>
        {(canPickImageString || onDelete) && (<div className="tree-field-actions">
            {canPickImageString && (<button className="icon-button subtle tree-image-pick-button" title={t("从图片资源中选择")} aria-label={t("从图片资源中选择")} onClick={pickImageString}>
                <ImageIcon size={14}/>
              </button>)}
            {onDelete && (<button className="icon-button subtle" title={t("删除字段")} onClick={onDelete}>
                <Trash2 size={14}/>
              </button>)}
          </div>)}
      </div>);
    }
    if (Array.isArray(value)) {
        const isFramesArray = typeof propertyName === "string" &&
            propertyName.toLowerCase() === "frames";
        const onlyPrimitiveValues = !isFramesArray &&
            value.every((item) => item === null || typeof item !== "object");
        const lastArrayItem = value.at(-1);
        function makeNewArrayItem(): unknown {
            if (isFramesArray) {
                return { x: 0, y: 0, w: 1, h: 1 };
            }
            return makeEmptyValueLike(lastArrayItem);
        }
        return (<details className="tree-group" open={depth === 0 || onlyPrimitiveValues}>
        <summary className="tree-group-summary">
          <span className="tree-chevron">
            <ChevronDown size={14}/>
          </span>
          <span className="tree-group-title">
            {propertyLabel}
            {propertyDoc && (<span className="tree-hint-icon" title={hintTitle}>
                <Info size={11}/>
              </span>)}
          </span>
          {rawPropertyName && <code>{rawPropertyName}</code>}
          <small>{describeFieldValue(value)}</small>
          {onDelete && (<span className="tree-group-actions">
              <button className="icon-button subtle summary-action" title={t("删除字段")} onClick={(event) => {
                    event.preventDefault();
                    onDelete();
                }}>
                <Trash2 size={14}/>
              </button>
            </span>)}
        </summary>
        <div className="tree-group-body">
          {propertyDoc && (<p className="tree-field-hint tree-group-hint">
              {docSummary(propertyDoc, language)}
              {propertyDoc.bonusable && (<span className="tree-hint-badge">
                  {t("可受 Bonus 影响")}
                </span>)}
            </p>)}
          {onlyPrimitiveValues ? (<ArrayPrimitiveEditor values={value as Array<string | number | boolean | null>} path={path} rootValue={rootValue} onChange={onChange}/>) : (<>
              {value.map((item, index) => (<JsonNode key={index} value={item} path={[...path, index]} rootValue={rootValue} depth={depth + 1} propertyName={index} onChange={onChange} showPropertyHints={showPropertyHints} entityDirectory={entityDirectory} onPickImage={onPickImage} onDelete={() => onChange(removeValueAtPath(rootValue, [...path, index]))}/>))}
              <button className="mini-button add-row-button" onClick={() => onChange(appendArrayItem(rootValue, path, makeNewArrayItem()))}>
                <Plus size={14}/>
                {t("添加一项")}
              </button>
            </>)}
        </div>
      </details>);
    }
    const objectValue = value as Record<string, unknown>;
    const canPickImageRect = imageControl?.kind === "image-rect" && Boolean(onPickImage);
    const isFrameArrayItem = typeof path[path.length - 1] === "number" &&
        typeof path[path.length - 2] === "string" &&
        (path[path.length - 2] as string).toLowerCase() === "frames";
    const missingFrameFields = ["x", "y", "w", "h"].filter((field) => !(field in objectValue));
    function addFramePresetFields() {
        if (missingFrameFields.length === 0) {
            return;
        }
        const defaults: Record<string, number> = { x: 0, y: 0, w: 1, h: 1 };
        const nextValue: Record<string, unknown> = { ...objectValue };
        for (const field of missingFrameFields) {
            nextValue[field] = defaults[field];
        }
        onChange(updateValueAtPath(rootValue, path, nextValue));
    }
    function pickImageRect() {
        if (!onPickImage || !imageControl || imageControl.kind !== "image-rect") {
            return;
        }
        const control = imageControl;
        const record = value as Record<string, unknown>;
        const inherited = control.sourceMode === "inherited";
        const sourceRecord = inherited
            ? readValueAtPath(rootValue, control.sourcePath)
            : record;
        const currentSource = sourceRecord &&
            typeof sourceRecord === "object" &&
            !Array.isArray(sourceRecord) &&
            typeof (sourceRecord as Record<string, unknown>).src === "string"
            ? String((sourceRecord as Record<string, unknown>).src)
            : typeof record.src === "string"
                ? record.src
                : "";
        onPickImage({
            control,
            current: {
                src: currentSource,
                x: typeof record.x === "number" ? record.x : undefined,
                y: typeof record.y === "number" ? record.y : undefined,
                w: typeof record.w === "number" ? record.w : undefined,
                h: typeof record.h === "number" ? record.h : undefined
            },
            onApply: (result) => {
                let nextRoot = rootValue;
                if (inherited) {
                    const latestParent = readValueAtPath(nextRoot, control.sourcePath);
                    if (latestParent &&
                        typeof latestParent === "object" &&
                        !Array.isArray(latestParent)) {
                        const parentRecord = latestParent as Record<string, unknown>;
                        if (typeof result.src === "string" &&
                            result.src !== "" &&
                            result.src !== parentRecord.src) {
                            nextRoot = updateValueAtPath(nextRoot, control.sourcePath, {
                                ...parentRecord,
                                src: result.src
                            });
                        }
                    }
                }
                const latest = readValueAtPath(nextRoot, path);
                const base = latest && typeof latest === "object" && !Array.isArray(latest)
                    ? (latest as Record<string, unknown>)
                    : record;
                const nextRecord: Record<string, unknown> = inherited
                    ? { ...base }
                    : { ...base, src: result.src };
                for (const field of control.fields) {
                    const nextNumber = result[field];
                    if (typeof nextNumber === "number" && Number.isFinite(nextNumber)) {
                        nextRecord[field] = nextNumber;
                    }
                }
                nextRoot = updateValueAtPath(nextRoot, path, nextRecord);
                onChange(nextRoot);
            }
        });
    }
    return (<details className="tree-group" open={depth === 0}>
      <summary className="tree-group-summary">
        <span className="tree-chevron">
          <ChevronDown size={14}/>
        </span>
        <span className="tree-group-title">
          {propertyLabel}
          {propertyDoc && (<span className="tree-hint-icon" title={hintTitle}>
              <Info size={11}/>
            </span>)}
        </span>
        {rawPropertyName && <code>{rawPropertyName}</code>}
        <small>{describeFieldValue(value)}</small>
        {(canPickImageRect || onDelete) && (<span className="tree-group-actions">
            {canPickImageRect && (<button className="icon-button subtle summary-action tree-image-pick-button" title={imageControl?.sourceMode === "inherited"
                    ? t("从图集选择并框选帧")
                    : t("选择图像并框选区域")} aria-label={imageControl?.sourceMode === "inherited"
                    ? t("从图集选择并框选帧")
                    : t("选择图像并框选区域")} onClick={(event) => {
                    event.preventDefault();
                    event.stopPropagation();
                    pickImageRect();
                }}>
                <ImageIcon size={14}/>
              </button>)}
            {onDelete && (<button className="icon-button subtle summary-action" title={t("删除字段")} onClick={(event) => {
                    event.preventDefault();
                    onDelete();
                }}>
                <Trash2 size={14}/>
              </button>)}
          </span>)}
      </summary>
      <div className="tree-group-body">
        {propertyDoc && (<p className="tree-field-hint tree-group-hint">
            {docSummary(propertyDoc, language)}
            {propertyDoc.bonusable && (<span className="tree-hint-badge">
                {t("可受 Bonus 影响")}
              </span>)}
          </p>)}
        {Object.entries(objectValue).map(([fieldName, fieldValue]) => (<JsonNode key={fieldName} value={fieldValue} path={[...path, fieldName]} rootValue={rootValue} depth={depth + 1} propertyName={fieldName} onChange={onChange} showPropertyHints={showPropertyHints} entityDirectory={entityDirectory} onPickImage={onPickImage} onDelete={() => onChange(removeValueAtPath(rootValue, [...path, fieldName]))}/>))}
        <NewFieldRow object={objectValue} onAdd={(fieldName) => onChange(addObjectField(rootValue, path, fieldName))} showFrameFieldPreset={isFrameArrayItem && missingFrameFields.length > 0} onAddFrameFields={addFramePresetFields}/>
      </div>
    </details>);
}
export default function JsonTreeEditor({ value, onChange, showPropertyHints = false, entityDirectory, onPickImage }: JsonTreeEditorProps) {
    const { t } = useI18n();
    if (!value || typeof value !== "object" || Array.isArray(value)) {
        return (<div className="empty-editor-state">
        {t("当前条目不是对象。请切换到原始 JSON 编辑。")}
      </div>);
    }
    const objectValue = value as Record<string, unknown>;
    return (<div className="json-tree-editor">
      {Object.entries(objectValue).map(([fieldName, fieldValue]) => (<JsonNode key={fieldName} value={fieldValue} path={[fieldName]} rootValue={value} depth={0} propertyName={fieldName} onChange={onChange} showPropertyHints={showPropertyHints} entityDirectory={entityDirectory} onPickImage={onPickImage} onDelete={() => {
                const nextValue = removeValueAtPath(value, [fieldName]);
                onChange(nextValue);
            }}/>))}
      <NewFieldRow object={objectValue} onAdd={(fieldName) => onChange(addObjectField(value, [], fieldName))}/>
    </div>);
}
