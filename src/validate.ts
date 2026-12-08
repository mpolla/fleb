// Log diagnostics: missing required data (errors) and probable mistakes
// (warnings), each tied to a source line so the editor can point at it.
// Pure TypeScript, no Vue/DOM, so it can be unit tested next to the parser.

import { detectband, ParsedLog } from "./fleb";

export type Severity = 'error' | 'warning';

export interface Diagnostic {
    line: number;        // 0-based source line index
    severity: Severity;
    code: string;
    message: string;
}

export interface ValidateOptions {
    today?: Date;        // injectable for tests; defaults to now
}

type Rule = (log: ParsedLog, opts: Required<ValidateOptions>) => Diagnostic[];

const more = (n: number) => n > 0 ? ` (+${n} more QSO${n > 1 ? 's' : ''})` : '';

const hhmm = (d: Date) =>
    d.getUTCHours().toString().padStart(2, '0') + ':' + d.getUTCMinutes().toString().padStart(2, '0');

const isoDay = (d: Date) => d.toISOString().substring(0, 10);

/**
 * A missing header value usually affects a whole run of QSOs. Report it once,
 * on the first affected QSO, instead of underlining every line.
 */
function firstOf(log: ParsedLog, pred: (qso: any, i: number) => boolean,
                 severity: Severity, code: string, message: string): Diagnostic[] {
    const hits = log.qsos.map((q, i) => pred(q, i) ? i : -1).filter(i => i >= 0);
    if (hits.length === 0) {
        return [];
    }
    return [{ line: log.meta[hits[0]].line, severity, code, message: message + more(hits.length - 1) }];
}

const noMycall: Rule = log => firstOf(log, q => !q.station_callsign, 'error', 'no-mycall',
    'No own callsign. Add a line like "mycall OH2ABC" above this QSO.');

const noDate: Rule = (log, { today }) => firstOf(log, (_q, i) => !log.meta[i].date, 'error', 'no-date',
    `No date. Add a line like "date ${isoDay(today)}" (F1) above this QSO.`);

const noBand: Rule = log => firstOf(log, q => !q.band, 'error', 'no-band',
    'No band. Add a band like "20m" or a frequency like "14.044" above this QSO.');

const noMode: Rule = log => firstOf(log, q => !q.mode, 'error', 'no-mode',
    'No mode. Add a mode like "cw" or "ssb" above this QSO.');

const badDate: Rule = log => log.dateLines.filter(d => !d.valid).map(d => ({
    line: d.line, severity: 'error' as Severity, code: 'bad-date',
    message: `"${d.value}" is not a valid date. Use the form "date yyyy-mm-dd".`,
}));

const ignoredWwff: Rule = log => (log.ignoredWwff || []).map(w => ({
    line: w.line, severity: 'error' as Severity, code: 'ignored-wwff',
    message: `${w.ref} is not used here. For your own park write "mywwff ${w.ref}"; ` +
        `for the other station's, put it on the QSO line.`,
}));

const noTime: Rule = log => firstOf(log, (_q, i) => !log.meta[i].timeSeen, 'warning', 'no-time',
    'No time given yet, so this QSO is logged at 00:00 UTC. Start the line with "hhmm".');

const timeBackwards: Rule = log => {
    const out: Diagnostic[] = [];
    let prev: Date | null = null;
    log.qsos.forEach((q, i) => {
        if (!q.qsotimeknown || !(q.start instanceof Date) || isNaN(q.start.getTime())) {
            return;
        }
        if (prev && q.start.getTime() < prev.getTime()) {
            out.push({
                line: log.meta[i].line, severity: 'warning', code: 'time-backwards',
                message: `Time goes backwards (${hhmm(prev)} → ${hhmm(q.start)}). Missing "day +"?`,
            });
        }
        prev = q.start;
    });
    return out;
};

const dupe: Rule = log => {
    const out: Diagnostic[] = [];
    const seen = new Map<string, number>();
    log.qsos.forEach((q, i) => {
        if (!q.call) {
            return;
        }
        const key = [q.call, q.band, q.mode, log.meta[i].date].join('|');
        const first = seen.get(key);
        if (first !== undefined) {
            out.push({
                line: log.meta[i].line, severity: 'warning', code: 'dupe',
                message: `Possible dupe: ${q.call} already worked on ${q.band} ${q.mode} (line ${first + 1}).`,
            });
        } else {
            seen.set(key, log.meta[i].line);
        }
    });
    return out;
};

const freqBand: Rule = log => {
    const out: Diagnostic[] = [];
    let lastReported = '';
    log.qsos.forEach((q, i) => {
        if (!q.freq || !q.band) {
            return;
        }
        const fb = detectband(q.freq);
        const key = q.freq + '|' + q.band;
        if (fb && fb.toLowerCase() !== String(q.band).toLowerCase() && key !== lastReported) {
            out.push({
                line: log.meta[i].line, severity: 'warning', code: 'freq-band',
                message: `Frequency ${q.freq} is on ${fb}, but the band is set to ${q.band}.`,
            });
            lastReported = key;
        }
    });
    return out;
};

const ownCall: Rule = log => log.qsos
    .map((q, i) => ({ q, i }))
    .filter(({ q }) => q.call && q.station_callsign && q.call === String(q.station_callsign).toUpperCase())
    .map(({ i }) => ({
        line: log.meta[i].line, severity: 'warning' as Severity, code: 'own-call',
        message: 'The worked callsign is your own callsign.',
    }));

const futureDate: Rule = (log, { today }) => {
    const out: Diagnostic[] = [];
    const todayStr = isoDay(today);
    const reported = new Set<string>();
    log.meta.forEach(m => {
        if (m.date && m.date > todayStr && !reported.has(m.date)) {
            out.push({
                line: m.line, severity: 'warning', code: 'future-date',
                message: `The date ${m.date} is in the future.`,
            });
            reported.add(m.date);
        }
    });
    return out;
};

const RULES: Rule[] = [
    badDate, ignoredWwff, noMycall, noDate, noBand, noMode,
    noTime, timeBackwards, dupe, freqBand, ownCall, futureDate,
];

/** Returns diagnostics sorted by line, errors before warnings on the same line. */
export function validateLog(log: ParsedLog, opts: ValidateOptions = {}): Diagnostic[] {
    if (log.qsos.length === 0) {
        return [];
    }
    const o = { today: opts.today ?? new Date() };
    return RULES.flatMap(r => r(log, o)).sort((a, b) =>
        a.line - b.line || (a.severity === b.severity ? 0 : a.severity === 'error' ? -1 : 1));
}
