import { HighlightStyle, syntaxHighlighting } from "@codemirror/language";
import { EditorView } from "@codemirror/view";
import { tags } from "@lezer/highlight";
const editorBaseSpec = {
    "&": {
        color: "var(--monokai-text, #fcfcfa)",
        backgroundColor: "var(--monokai-background, #2d2a2e)"
    },
    ".cm-content": {
        caretColor: "var(--editor-caret, var(--monokai-yellow, #ffd866))",
        fontFamily: '"Cascadia Code", "JetBrains Mono", Consolas, monospace'
    },
    ".cm-cursor, .cm-dropCursor": {
        borderLeftColor: "var(--editor-caret, var(--monokai-yellow, #ffd866))"
    },
    "&.cm-focused .cm-selectionBackground, .cm-selectionBackground, .cm-content ::selection": {
        backgroundColor: "var(--editor-selection, var(--monokai-selection, #5b595c))"
    },
    ".cm-gutters": {
        color: "var(--editor-gutter, var(--monokai-comment, #727072))",
        backgroundColor: "var(--monokai-background-deep, #221f22)",
        borderRight: "1px solid var(--monokai-border-soft, #403e41)"
    },
    ".cm-activeLine": {
        backgroundColor: "var(--monokai-active-line, #3a383d66)"
    },
    ".cm-activeLineGutter": {
        color: "var(--monokai-text, #fcfcfa)",
        backgroundColor: "var(--monokai-surface-raised, #3a383d)"
    },
    ".cm-lineNumbers .cm-gutterElement": {
        padding: "0 8px 0 6px"
    },
    ".cm-foldPlaceholder": {
        color: "var(--monokai-yellow, #ffd866)",
        backgroundColor: "var(--monokai-border-soft, #403e41)",
        border: "1px solid var(--monokai-border, #5b595c)"
    },
    ".cm-tooltip": {
        color: "var(--monokai-text, #fcfcfa)",
        backgroundColor: "var(--monokai-surface, #343136)",
        border: "1px solid var(--monokai-border, #5b595c)"
    },
    ".cm-tooltip-autocomplete > ul > li[aria-selected]": {
        color: "var(--monokai-background-dark, #19181a)",
        backgroundColor: "var(--monokai-yellow, #ffd866)"
    }
};
const darkEditorTheme = EditorView.theme(editorBaseSpec, { dark: true });
const lightEditorTheme = EditorView.theme(editorBaseSpec, { dark: false });
const syntaxTheme = HighlightStyle.define([
    {
        tag: tags.comment,
        color: "var(--editor-comment, var(--monokai-comment, #727072))",
        fontStyle: "italic"
    },
    {
        tag: tags.keyword,
        color: "var(--editor-keyword, var(--monokai-pink, #ff6188))"
    },
    {
        tag: tags.operator,
        color: "var(--editor-keyword, var(--monokai-pink, #ff6188))"
    },
    {
        tag: tags.string,
        color: "var(--editor-string, var(--monokai-yellow, #ffd866))"
    },
    {
        tag: tags.number,
        color: "var(--editor-number, var(--monokai-purple, #ab9df2))"
    },
    {
        tag: tags.bool,
        color: "var(--editor-bool, var(--editor-number, var(--monokai-purple, #ab9df2)))"
    },
    {
        tag: tags.null,
        color: "var(--editor-bool, var(--editor-number, var(--monokai-purple, #ab9df2)))"
    },
    {
        tag: tags.propertyName,
        color: "var(--editor-property, var(--monokai-cyan, #78dce8))"
    },
    {
        tag: tags.variableName,
        color: "var(--editor-variable, var(--monokai-text, #fcfcfa))"
    },
    {
        tag: tags.typeName,
        color: "var(--editor-type, var(--monokai-green, #a9dc76))"
    },
    {
        tag: tags.className,
        color: "var(--editor-type, var(--monokai-green, #a9dc76))"
    },
    {
        tag: tags.punctuation,
        color: "var(--editor-punctuation, var(--monokai-muted, #c1c0c0))"
    },
    {
        tag: tags.bracket,
        color: "var(--editor-bracket, var(--editor-variable, var(--monokai-text, #fcfcfa)))"
    },
    {
        tag: tags.link,
        color: "var(--editor-property, var(--monokai-cyan, #78dce8))",
        textDecoration: "underline"
    },
    {
        tag: tags.invalid,
        color: "var(--editor-invalid, var(--monokai-pink, #ff6188))",
        textDecoration: "underline"
    }
]);
export const monokaiTheme = [
    darkEditorTheme,
    syntaxHighlighting(syntaxTheme)
];
export const lightMonokaiTheme = [
    lightEditorTheme,
    syntaxHighlighting(syntaxTheme)
];
export function getCodeEditorTheme(variant: string | undefined) {
    return variant === "light" ? lightMonokaiTheme : monokaiTheme;
}
