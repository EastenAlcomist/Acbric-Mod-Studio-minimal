import { useEffect, useState } from "react";
import { ChevronDown, Info, Plus, Trash2 } from "lucide-react";
import { addObjectField, appendArrayItem, makeEmptyValueLike, readValueAtPath, removeValueAtPath, updateValueAtPath } from "../lib/jsonPaths";
import { describeFieldValue, FIELD_LABELS, fieldLabel } from "../lib/format";
import { useI18n } from "../lib/i18n";
import { docLabel, docSummary, getEntityPropertyDoc } from "../lib/entityPropertyDocs";
interface JsonTreeEditorProps {
    value: unknown;
    onChange: (value: unknown) => void;
    showPropertyHints?: boolean;
    entityDirectory?: string;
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
}
function displayPropertyName(propertyName: string | number): string {
    if (typeof propertyName === "number") {
        return `#${propertyName + 1}`;
    }
    return fieldLabel(propertyName);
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
function NewFieldRow({ object, onAdd }: {
    object: Record<string, unknown>;
    onAdd: (fieldName: string) => void;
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
function JsonNode({ value, path, rootValue, depth, onChange, onDelete, propertyName, showPropertyHints = false, entityDirectory }: JsonNodeProps) {
    const { language, t } = useI18n();
    const propertyLabel = propertyName === undefined ? "" : displayPropertyName(propertyName);
    const rawPropertyName = typeof propertyName === "string" && FIELD_LABELS[propertyName]
        ? propertyName
        : "";
    const typeName = valueTypeName(value);
    const propertyDoc = showPropertyHints && typeof propertyName === "string"
        ? getEntityPropertyDoc(entityDirectory, path)
        : undefined;
    const hintTitle = propertyDoc
        ? `${docLabel(propertyDoc, language)}: ${docSummary(propertyDoc, language)}`
        : undefined;
    if (value === null || typeof value !== "object") {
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
        {onDelete && (<button className="icon-button subtle" title={t("删除字段")} onClick={onDelete}>
            <Trash2 size={14}/>
          </button>)}
      </div>);
    }
    if (Array.isArray(value)) {
        const onlyPrimitiveValues = value.every((item) => item === null || typeof item !== "object");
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
          {onDelete && (<button className="icon-button subtle summary-action" title={t("删除字段")} onClick={(event) => {
                    event.preventDefault();
                    onDelete();
                }}>
              <Trash2 size={14}/>
            </button>)}
        </summary>
        <div className="tree-group-body">
          {propertyDoc && (<p className="tree-field-hint tree-group-hint">
              {docSummary(propertyDoc, language)}
              {propertyDoc.bonusable && (<span className="tree-hint-badge">
                  {t("可受 Bonus 影响")}
                </span>)}
            </p>)}
          {onlyPrimitiveValues ? (<ArrayPrimitiveEditor values={value as Array<string | number | boolean | null>} path={path} rootValue={rootValue} onChange={onChange}/>) : (<>
              {value.map((item, index) => (<JsonNode key={index} value={item} path={[...path, index]} rootValue={rootValue} depth={depth + 1} propertyName={index} onChange={onChange} showPropertyHints={showPropertyHints} entityDirectory={entityDirectory} onDelete={() => onChange(removeValueAtPath(rootValue, [...path, index]))}/>))}
              <button className="mini-button add-row-button" onClick={() => onChange(appendArrayItem(rootValue, path, makeEmptyValueLike(value.at(-1))))}>
                <Plus size={14}/>
                {t("添加一项")}
              </button>
            </>)}
        </div>
      </details>);
    }
    const objectValue = value as Record<string, unknown>;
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
        {onDelete && (<button className="icon-button subtle summary-action" title={t("删除字段")} onClick={(event) => {
                event.preventDefault();
                onDelete();
            }}>
            <Trash2 size={14}/>
          </button>)}
      </summary>
      <div className="tree-group-body">
        {propertyDoc && (<p className="tree-field-hint tree-group-hint">
            {docSummary(propertyDoc, language)}
            {propertyDoc.bonusable && (<span className="tree-hint-badge">
                {t("可受 Bonus 影响")}
              </span>)}
          </p>)}
        {Object.entries(objectValue).map(([fieldName, fieldValue]) => (<JsonNode key={fieldName} value={fieldValue} path={[...path, fieldName]} rootValue={rootValue} depth={depth + 1} propertyName={fieldName} onChange={onChange} showPropertyHints={showPropertyHints} entityDirectory={entityDirectory} onDelete={() => onChange(removeValueAtPath(rootValue, [...path, fieldName]))}/>))}
        <NewFieldRow object={objectValue} onAdd={(fieldName) => onChange(addObjectField(rootValue, path, fieldName))}/>
      </div>
    </details>);
}
export default function JsonTreeEditor({ value, onChange, showPropertyHints = false, entityDirectory }: JsonTreeEditorProps) {
    const { t } = useI18n();
    if (!value || typeof value !== "object" || Array.isArray(value)) {
        return (<div className="empty-editor-state">
        {t("当前条目不是对象。请切换到原始 JSON 编辑。")}
      </div>);
    }
    const objectValue = value as Record<string, unknown>;
    return (<div className="json-tree-editor">
      {Object.entries(objectValue).map(([fieldName, fieldValue]) => (<JsonNode key={fieldName} value={fieldValue} path={[fieldName]} rootValue={value} depth={0} propertyName={fieldName} onChange={onChange} showPropertyHints={showPropertyHints} entityDirectory={entityDirectory} onDelete={() => {
                const nextValue = removeValueAtPath(value, [fieldName]);
                onChange(nextValue);
            }}/>))}
      <NewFieldRow object={objectValue} onAdd={(fieldName) => onChange(addObjectField(value, [], fieldName))}/>
    </div>);
}
