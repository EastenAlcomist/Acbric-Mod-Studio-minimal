import CodeMirror from "@uiw/react-codemirror";
import { monokaiTheme } from "../lib/monokaiTheme";
interface PlainCodeEditorProps {
    value: string;
    onChange: (value: string) => void;
}
export default function PlainCodeEditor({ value, onChange }: PlainCodeEditorProps) {
    return (<CodeMirror value={value} height="100%" onChange={onChange} basicSetup={{
            foldGutter: false,
            highlightActiveLine: true,
            highlightActiveLineGutter: true,
            bracketMatching: false,
            closeBrackets: false,
            autocompletion: false
        }} theme={monokaiTheme} className="json-code-editor plain-code-editor"/>);
}
