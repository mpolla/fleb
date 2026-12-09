<template>

  <textarea ref="noutti" id="notes" class="string-example hwt-input hwt-content" v-model="nootit" spellcheck="false"
            @keydown.enter="processEnterRealtime" @keydown="kbdShortcut"
            @input="onTyping" @keyup="trackCursor" @click="trackCursor" @focus="trackCursor" @blur="cursorLine = -1">
  </textarea>

  <!-- Always rendered with a fixed height so the layout never jumps while typing. -->
  <div class="diag-strip" :class="stripClass" @mousedown.prevent>
    <button type="button" class="diag-summary" :disabled="visibleDiagnostics.length === 0"
            :aria-expanded="expanded" @click="expanded = !expanded">
      <span class="diag-counts">{{ summary }}</span>
      <span v-if="visibleDiagnostics.length" class="diag-first">{{ visibleDiagnostics[0].message }}</span>
    </button>
    <ul v-if="expanded && visibleDiagnostics.length" class="diag-list">
      <li v-for="(d, i) in visibleDiagnostics" :key="i" :class="'diag-' + d.severity" @click="gotoLine(d.line)">
        <span class="diag-icon">{{ d.severity === 'error' ? '✖' : '⚠' }}</span>
        <span class="diag-line">line {{ d.line + 1 }}</span>
        {{ d.message }}
      </li>
    </ul>
  </div>

</template>

<script>

import { parseLog, callRegex } from "../fleb";
import { validateLog } from "../validate";
import { setVisibleDiagnostics } from "../diagnostics";

// Diagnostics on the line being typed stay hidden until the cursor leaves the
// line or the operator pauses this long.
const IDLE_MS = 2000;

export default {
  props: ['realtimemode', 'interpolate'],
  data() {
    return {
      //nootit: 'mycall oh2cme\noperator oh2cme\nmygrid KP20lf\n\ndate 2023-05-28\n20m cw\n14.044\n\n1533\n34 ik1xr @Paolo < message > { comment } #JN53er\n10m ssb\nla/oh1xy/p laff-0123\n58 oz4ek 577\n80m ssb\ns53cq\nfa4psq\non3ed #IO91wm',
      nootit: '# Header\nmycall \nmygrid \noperator \n\n# Log\ndate ' + (new Date()).toISOString().substring(0, 10) + '\n',
      //nootit: '',
      noottijson: '',
      myValue: '',
      diagnostics: [],
      cursorLine: -1,
      typingIdle: true,
      expanded: false
    }
  },
  computed: {
    visibleDiagnostics() {
      if (this.typingIdle) {
        return this.diagnostics;
      }
      return this.diagnostics.filter(d => d.line !== this.cursorLine);
    },
    summary() {
      const errors = this.visibleDiagnostics.filter(d => d.severity === 'error').length;
      const warnings = this.visibleDiagnostics.length - errors;
      if (errors === 0 && warnings === 0) {
        const n = this.myValue.length;
        return n === 0 ? 'No QSOs yet' : `${n} QSO${n === 1 ? '' : 's'} · no problems`;
      }
      const parts = [];
      if (errors) parts.push(`✖ ${errors} error${errors === 1 ? '' : 's'}`);
      if (warnings) parts.push(`⚠ ${warnings} warning${warnings === 1 ? '' : 's'}`);
      return parts.join(' · ');
    },
    stripClass() {
      if (this.visibleDiagnostics.some(d => d.severity === 'error')) return 'has-errors';
      if (this.visibleDiagnostics.length) return 'has-warnings';
      return 'is-clean';
    }
  },
  watch: {
    nootit: {
      handler(newNootit, oldNootit) {
        this.$parent.qthgrid = this.parseqthgrid(newNootit);
        const parsed = parseLog(newNootit, this.$props.interpolate);
        this.myValue = parsed.qsos;
        this.diagnostics = validateLog(parsed);
        this.$parent.kdata = this.myValue;
        this.$parent.logErrorCount = this.diagnostics.filter(d => d.severity === 'error').length;
      },
      immediate: true
    },
    visibleDiagnostics: {
      handler(v) {
        setVisibleDiagnostics(v);
        if (v.length === 0) {
          this.expanded = false;
        }
      },
      immediate: true
    }
  },
  beforeUnmount() {
    clearTimeout(this.idleTimer);
  },

  methods: {

    parseqthgrid (notes) {
      let matches = notes.match(new RegExp("(?<=mygrid )[a-z]{2}[0-9]{2}[a-z0-9]*", "i"));
      if (matches !== null && matches.length > 0) {
        return matches[0];
      }
      return null;
    },


    onTyping() {
      this.typingIdle = false;
      this.trackCursor();
      clearTimeout(this.idleTimer);
      this.idleTimer = setTimeout(() => { this.typingIdle = true; }, IDLE_MS);
    },

    trackCursor() {
      const el = this.$refs.noutti;
      const before = el.value.substring(0, el.selectionStart);
      this.cursorLine = before.split("\n").length - 1;
    },

    gotoLine(line) {
      const el = this.$refs.noutti;
      const lines = el.value.split("\n");
      let pos = 0;
      for (let i = 0; i < line && i < lines.length; i++) {
        pos += lines[i].length + 1;
      }
      const end = pos + (lines[line] || '').length;
      this.expanded = false;
      el.focus();
      el.setSelectionRange(end, end);
      const cs = getComputedStyle(el);
      const lh = parseFloat(cs.lineHeight) || parseFloat(cs.fontSize) * 1.2;
      el.scrollTop = Math.max(0, line * lh - el.clientHeight / 2);
      this.trackCursor();
    },

    processEnterRealtime() {

      if (this.$props.realtimemode === false) {
        return;
      }

      let notes = this.$refs.noutti;
      let cursorPos = notes.selectionStart;
      let newlinePos = cursorPos;
      let v = notes.value;

      // Empty line, no timestamp needed
      if (/\n/.test(v[cursorPos]) === true && /\n/.test(v[cursorPos-1]) === true) {
        return;
      }
      // Find beginning of current line
      for (let ind=cursorPos-1; ind>=0; ind--) {
        if (/\n/.test(v[ind]) === true && /[0-9]/.test(v[ind+1]) === false) {
          newlinePos = ind;
          break;
        }
      }
      // Abort if a callsign is not found on the current line
      let currentLine = v.substring(newlinePos, cursorPos);
      if (callRegex.test(currentLine) === false) {
        return;
      }
      // Append hhmm UTC timestamp to the beginning of the current line
      let textBefore = v.substring(0,  newlinePos);
      let textAfter  = v.substring(newlinePos+1, v.length);
      let now = new Date();
      let timeString = now.getUTCHours().toString().padStart(2, '0') + "" + now.getUTCMinutes().toString().padStart(2, '0') +  " ";
      notes.value = textBefore + "\n" + timeString + textAfter;
      notes.selectionStart = cursorPos+timeString.length;
      notes.selectionEnd = cursorPos+timeString.length;
    },

    getUTCDate() {
      let now = new Date();
      return now.getUTCFullYear() + "-" + now.getUTCMonth().toString().padStart(2, '0') + "-" + now.getUTCDate().toString().padStart(2, '0');
    },

    getUTCTime() {
      let now = new Date();
      return now.getUTCHours().toString().padStart(2, '0') + "" + now.getUTCMinutes().toString().padStart(2, '0');
    },


    kbdShortcut(e) {
      // F1: insert "date yyyy-mm-dd"
      if (e.keyCode === 112) {
        let notes = this.$refs.noutti;
        let cursorPos = notes.selectionStart;
        let v = notes.value;
        notes.value = v.substring(0,  cursorPos) + "date " + this.getUTCDate() + " " + v.substring(cursorPos, v.length);
      }
      // F2: insert "hhmm"
      if (e.keyCode === 113) {
        let notes = this.$refs.noutti;
        let cursorPos = notes.selectionStart;
        let v = notes.value;
        notes.value = v.substring(0,  cursorPos) +  this.getUTCTime() + " " + v.substring(cursorPos, v.length);
      }
    }
  }
}
</script>


<style>

.diag-strip {
  position: relative;
  box-sizing: border-box;
  width: 100%;
  height: 1.8rem;
  font-family: sans-serif;
  font-size: 80%;
  border: 1px solid #ccc;
  border-top: none;
  background: #f7f7f7;
  color: #666;
}
.diag-strip.has-errors { background: #fdecec; color: #8a1c1c; }
.diag-strip.has-warnings { background: #fff6dc; color: #7a5600; }

.diag-summary {
  all: unset;
  box-sizing: border-box;
  display: flex;
  gap: 0.6em;
  align-items: center;
  width: 100%;
  height: 100%;
  padding: 0 0.5em;
  cursor: pointer;
  white-space: nowrap;
  overflow: hidden;
}
.diag-summary:disabled { cursor: default; }
.diag-counts { font-weight: bold; flex: none; }
.diag-first { overflow: hidden; text-overflow: ellipsis; }

/* Opens upward over the textarea so nothing below it moves. */
.diag-list {
  position: absolute;
  bottom: 100%;
  left: 0;
  right: 0;
  max-height: 12rem;
  overflow-y: auto;
  margin: 0;
  padding: 0;
  list-style: none;
  background: white;
  border: 1px solid #ccc;
  box-shadow: 0 -2px 6px rgba(0, 0, 0, 0.15);
  z-index: 10;
}
.diag-list li {
  padding: 0.3em 0.5em;
  cursor: pointer;
  color: #333;
}
.diag-list li:hover { background: #eef3ff; }
.diag-list .diag-icon { display: inline-block; width: 1.2em; }
.diag-list .diag-error .diag-icon { color: #c62828; }
.diag-list .diag-warning .diag-icon { color: #b57d00; }
.diag-line { color: #888; margin-right: 0.4em; }

#notes {
  box-sizing: border-box;
  width: 100%;
  min-width: 20rem;
  height: var(--log-h, 31rem);
  resize: none;                 /* sized by the panel's resize handle (App.vue) */
  color: rgba(0, 0, 0, 0.3);
  font-family: monospace;
  margin: 0;
  padding: 0;
  caret-color: #222222;
}

@media only screen and (max-width: 600px) {
  #notes {
    /*width: 24rem;*/
    /*width: 520px;*/
    /*width: 92vw;*/
    width: 20rem;
    max-width: 100%;
    min-width: 100%;
  }
  .diag-strip {
    width: 100%;
  }

}

</style>