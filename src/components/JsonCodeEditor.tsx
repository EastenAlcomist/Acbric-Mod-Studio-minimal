import CodeMirror from "@uiw/react-codemirror";
import { json } from "@codemirror/lang-json";
import { useCodeEditorTheme } from "../lib/useCodeEditorTheme";
import { useI18n } from "../lib/i18n";
interface JsonCodeEditorProps {
    value: string;
    onChange: (value: string) => void;
    error?: string;
}
export default function JsonCodeEditor({ value, onChange, error = "" }: JsonCodeEditorProps) {
    const { t } = useI18n();
    const codeEditorTheme = useCodeEditorTheme();
    return (<div className={`code-editor-shell ${error ? "has-error" : ""}`}>
      <CodeMirror value={value} height="100%" extensions={[json()]} onChange={onChange} basicSetup={{
            foldGutter: true,
            highlightActiveLine: true,
            highlightActiveLineGutter: true,
            bracketMatching: true,
            closeBrackets: true,
            autocompletion: true
        }} theme={codeEditorTheme} className="json-code-editor"/>
      {error && (<div className="code-error-bar">
          <strong>{t("JSON 语法错误")}</strong>
          <span>{error}</span>
        </div>)}
    </div>);
}
