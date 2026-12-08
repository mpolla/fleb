// Bridge between FlebEditor (which computes which diagnostics are visible) and
// the textarea highlighter attached in index.ts (which paints them). Kept as a
// tiny module-level holder because the highlighter lives outside Vue.

import type { Diagnostic } from "./validate";
import type { HighlighterHandle, Range } from "./highlighter";

let visible: Diagnostic[] = [];
let handle: HighlighterHandle | null = null;

export function registerHighlighter(h: HighlighterHandle): void {
    handle = h;
}

export function setVisibleDiagnostics(d: Diagnostic[]): void {
    visible = d;
    handle?.update();
}

/** One range per diagnosed line, spanning the line's text (errors win over warnings). */
export function diagnosticRanges(text: string): Range[] {
    if (visible.length === 0) {
        return [];
    }
    const severity = new Map<number, string>();
    for (const d of visible) {
        if (severity.get(d.line) !== 'error') {
            severity.set(d.line, d.severity);
        }
    }
    const ranges: Range[] = [];
    let start = 0;
    text.split("\n").forEach((line, i) => {
        const sev = severity.get(i);
        if (sev && line.trim() !== '') {
            ranges.push({ start, stop: start + line.length, className: 'fleb-diag-' + sev });
        }
        start += line.length + 1;
    });
    return ranges;
}
