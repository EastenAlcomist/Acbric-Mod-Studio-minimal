import { useEffect, useState } from "react";
import { getCodeEditorTheme } from "./monokaiTheme";
export function useCodeEditorTheme() {
    const [variant, setVariant] = useState(() => document.documentElement.dataset.monokaiTheme || "");
    useEffect(() => {
        const root = document.documentElement;
        const sync = () => setVariant(root.dataset.monokaiTheme || "");
        sync();
        const observer = new MutationObserver(sync);
        observer.observe(root, {
            attributes: true,
            attributeFilter: ["data-monokai-theme"]
        });
        return () => observer.disconnect();
    }, []);
    return getCodeEditorTheme(variant);
}
