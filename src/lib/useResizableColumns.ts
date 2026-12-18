import { useEffect, useRef, useState } from "react";
function clampWidths(widths: number[], minimums: number[], maximums: number[]): number[] {
    return widths.map((width, index) => {
        const minimum = minimums[index] ?? 120;
        const maximum = maximums[index] ?? Number.POSITIVE_INFINITY;
        const numeric = Number.isFinite(width) ? width : minimum;
        return Math.min(maximum, Math.max(minimum, Math.round(numeric)));
    });
}
function loadStoredWidths(storageKey: string, minimums: number[], maximums: number[]): number[] | null {
    try {
        const rawValue = window.localStorage.getItem(storageKey);
        if (!rawValue) {
            return null;
        }
        const parsedValue: unknown = JSON.parse(rawValue);
        if (!Array.isArray(parsedValue) ||
            parsedValue.length !== minimums.length ||
            !parsedValue.every((value) => typeof value === "number" && Number.isFinite(value))) {
            return null;
        }
        return clampWidths(parsedValue, minimums, maximums);
    }
    catch {
        return null;
    }
}
export function useResizableColumns(storageKey: string, initialWidths: number[], minimumWidths: number[], maximumWidths: number[] = []) {
    const [widths, setWidths] = useState<number[]>(() => loadStoredWidths(storageKey, minimumWidths, maximumWidths) ??
        clampWidths(initialWidths, minimumWidths, maximumWidths));
    const configRef = useRef({ minimumWidths, maximumWidths });
    configRef.current = { minimumWidths, maximumWidths };
    useEffect(() => {
        try {
            window.localStorage.setItem(storageKey, JSON.stringify(widths));
        }
        catch {
        }
    }, [storageKey, widths]);
    function resizeBy(index: number, delta: number) {
        setWidths((currentWidths) => {
            const { minimumWidths: currentMinimums, maximumWidths: currentMaximums } = configRef.current;
            const minimum = currentMinimums[index] ?? 120;
            const maximum = currentMaximums[index] ?? Number.POSITIVE_INFINITY;
            const nextWidths = [...currentWidths];
            nextWidths[index] = Math.min(maximum, Math.max(minimum, Math.round((currentWidths[index] ?? minimum) + delta)));
            return nextWidths;
        });
    }
    function resetWidths() {
        const { minimumWidths: currentMinimums, maximumWidths: currentMaximums } = configRef.current;
        setWidths(clampWidths(initialWidths, currentMinimums, currentMaximums));
    }
    return { widths, resizeBy, resetWidths };
}
