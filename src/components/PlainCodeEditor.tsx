import CodeMirror from "@uiw/react-codemirror";
import { useCodeEditorTheme } from "../lib/useCodeEditorTheme";
interface PlainCodeEditorProps {
    value: string;
    onChange: (value: string) => void;
}
export default function PlainCodeEditor({ value, onChange }: PlainCodeEditorProps) {
    const codeEditorTheme = useCodeEditorTheme();
    return (<CodeMirror value={value} height="100%" onChange={onChange} basicSetup={{
            foldGutter: false,
            highlightActiveLine: true,
            highlightActiveLineGutter: true,
            bracketMatching: false,
            closeBrackets: false,
            autocompletion: false
        }} theme={codeEditorTheme} className="json-code-editor plain-code-editor"/>);
}
