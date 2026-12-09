<template>

  <div class="grid-container" :class="[viewClass, { immersive }]" :style="sizeVars">

    <div class="grid-item header">
      <h1 title="Fast Log Entry in-Browser">FLEB</h1>



      <div class="toolbar">

        <input type="submit" @click="nollaile" value="🗑 Clear" title="Delete current text without saving." />
        <!--        <input type="submit" @click="esikatsele" value="Preview ADIF" />-->
        <input type="submit" @click="latailetxt" value="⭳ TXT" title="Download text file." />
        <!--        <input type="submit" @click="latailecsv" value="⭳ CSV" title="Export to CSV format." />-->
        <input type="submit" @click="lataileadif" :value="logErrorCount ? `⭳ ADIF (${logErrorCount} ✖)` : '⭳ ADIF'"
               :class="{ 'has-log-errors': logErrorCount > 0 }"
               :title="logErrorCount ? `Export to ADIF format. The log has ${logErrorCount} error(s); see the bar below the editor.` : 'Export to ADIF format.'" />
        <input type="submit" @click="show.menu = !show.menu" value="⚙ Settings" title="Display settings." />
        <input type="submit" @mousedown.prevent @click="show.help = !show.help" value="? Syntax" title="FLE syntax help (Ctrl+/)" />

        <span class="view-toggles" role="group" aria-label="Visible panels">
          <button v-for="(p, i) in panels" :key="p.id" type="button" @mousedown.prevent
                  :aria-pressed="view[p.id]" :class="{ on: view[p.id] }"
                  :disabled="view[p.id] && visibleCount === 1"
                  :title="`Show or hide the ${p.name} (Alt+${i + 1} shows only the ${p.name})`"
                  @click="togglePanel(p.id)">{{ p.icon }} {{ p.label }}</button>
        </span>

      </div>


      <Transition>
        <div  v-if="show.menu">

          <fieldset>
            <legend>Settings</legend>
            <fieldset>
              <legend>Mode</legend>
              <label for="realtime">
                <input type="checkbox" name="realtimemode" value="realtime" v-model="realtimemode">
                Real time mode (add current timestamp on ENTER).
              </label><br>
              <label for="interpolate">
                <input type="checkbox" name="interpolate" value="interpolate" v-model="interpolate">
                Interpolate timestamps.
              </label>
            </fieldset>


            <fieldset>
              <legend>Show columns</legend>

              <table>
                <thead></thead>
                <tbody>
                <tr><td>
                  <label><input type="checkbox" v-model="show.col_station_callsign">Station callsign</label><br>
                  <label><input type="checkbox" disabled="disabled" v-model="show.col_call">Callsign</label><br>
                  <label><input type="checkbox" v-model="show.col_date">Date</label><br>
                  <label><input type="checkbox" v-model="show.col_time">Time</label><br>
                  <label><input type="checkbox" v-model="show.col_band">Band</label><br>
                  <label><input type="checkbox" v-model="show.col_mode">Mode</label><br>
                  <label><input type="checkbox" v-model="show.col_freq">Frequency</label><br>

                  <label><input type="checkbox" v-model="show.col_rst_sent" title="Received RST report.">RSTs</label><br>
                  <label><input type="checkbox" v-model="show.col_stx" title="Sent serial number">STX</label><br>
                  <label><input type="checkbox" v-model="show.col_rst_rcvd">RSTr</label><br>

                </td>
                  <td>

                    <label><input type="checkbox" v-model="show.col_srx" title="Received serial number">SRX</label><br>
                    <label><input type="checkbox" v-model="show.col_gridsquare" title="Grid square">Grid</label><br>
                    <label><input type="checkbox" v-model="show.col_comment">Comment</label><br>
                    <label><input type="checkbox" v-model="show.col_name" title="Operators name">Name</label><br>



                    <label><input type="checkbox" v-model="show.col_qslmsg">QSL message</label><br>
                    <label><input type="checkbox" v-model="show.col_sig">SIG</label><br>
                    <label><input type="checkbox" v-model="show.col_sig_info">SIG INFO</label><br>
                    <label><input type="checkbox" v-model="show.col_sota_ref">SOTA Reference</label><br>
                    <label><input type="checkbox" v-model="show.col_operator">Operator</label><br>
                    <label><input type="checkbox" v-model="show.col_my_gridsquare">My gridsquare</label><br>
                  </td>
                </tr>
                </tbody>
              </table>

            </fieldset>


          </fieldset>
        </div>
      </Transition>

    </div>

    <!-- The editor stays mounted when hidden (v-show): it parses the log that
         feeds every other panel, and the exports read #notes from the DOM. -->
    <div class="grid-item panel panel-log" v-show="view.log">
      <button type="button" class="panel-focus" @mousedown.prevent @click="focusPanel('log')"
              :title="focusTitle('log')" :aria-label="focusTitle('log')">
        <svg viewBox="0 0 24 24" aria-hidden="true"><path :d="isFocused('log') ? ICON_EXIT_FULLSCREEN : ICON_FULLSCREEN"/></svg>
      </button>
      <FlebEditor :realtimemode="realtimemode" :interpolate="interpolate"/>
      <ResizeHandle v-if="resizable" v-model="sizes.logH" label="Resize the log editor"
                    :size="() => heightOf('#notes')" :limits="() => heightLimits(remPx(10))"
                    @reset="sizes.logH = null"/>
      <ResizeHandle v-if="resizable && wide" orientation="col" v-model="sizes.logW" label="Resize the log column"
                    :size="logColumnWidth" :limits="logColumnLimits" @reset="sizes.logW = null"/>
    </div>

    <div class="grid-item panel panel-list" v-if="view.list">
      <button type="button" class="panel-focus" @mousedown.prevent @click="focusPanel('list')"
              :title="focusTitle('list')" :aria-label="focusTitle('list')">
        <svg viewBox="0 0 24 24" aria-hidden="true"><path :d="isFocused('list') ? ICON_EXIT_FULLSCREEN : ICON_FULLSCREEN"/></svg>
      </button>
      <div class="sidebar" ref="sidebar">
        <QsoStatistics :qsoData="kdata" :ref="observeStats"/>
        <QsoTable v-if="!listCompact" :show="show" :qsolist="kdata"/>
        <button v-else type="button" class="list-compact-hint" @mousedown.prevent @click="sizes.listH = null"
                title="Show the QSO list again">QSO list hidden ({{ kdata.length }} QSOs) - drag down to show</button>
      </div>
      <ResizeHandle v-if="resizable" v-model="sizes.listH" label="Resize the QSO list"
                    :size="() => $refs.sidebar.offsetHeight" :limits="() => heightLimits(remPx(5))"
                    @reset="sizes.listH = null"/>
    </div>

    <div class="grid-item panel panel-map" v-if="view.map">
      <button type="button" class="panel-focus" @mousedown.prevent @click="focusPanel('map')"
              :title="focusTitle('map')" :aria-label="focusTitle('map')">
        <svg viewBox="0 0 24 24" aria-hidden="true"><path :d="isFocused('map') ? ICON_EXIT_FULLSCREEN : ICON_FULLSCREEN"/></svg>
      </button>
      <QsoMap :qsoData="kdata" :qthgrid="qthgrid"/>
      <ResizeHandle v-if="resizable" v-model="sizes.mapH" label="Resize the map"
                    :size="() => heightOf('.flebmap')" :limits="mapHeightLimits"
                    @reset="sizes.mapH = null"/>
    </div>

    <SyntaxHelp :open="show.help" @close="show.help = false"/>

    <div class="grid-item footer">
      <a href="https://github.com/mpolla/fleb/">Project on GitHub</a>
    </div>

  </div>

</template>

<script>

import {downloadAdif, downloadTxt, downloadCsv, notesReset, previewAdif} from "./fleb";

import FlebEditor from "./components/FlebEditor.vue";
import QsoTable from "./components/QsoTable.vue";
import {notes} from "./fields";
import QsoStatistics from "./components/QsoStatistics.vue";
import QsoMap from "./components/QsoMap.vue";
import SyntaxHelp from "./components/SyntaxHelp.vue";
import ResizeHandle from "./components/ResizeHandle.vue";

const HELP_KEY = 'fleb.syntaxHelp';
const VIEW_KEY = 'fleb.view';
const SIZES_KEY = 'fleb.sizes';
// The log column sits next to the others only on wide screens (style.css).
const WIDE_QUERY = '(min-width: 901px)';
// Below this, the list panel drops the QSO table and keeps only the summary:
// the table header plus about three rows.
const LIST_TABLE_MIN_REM = 5;
// Phone-size screens: here the full-screen button means real full screen
// (page UI hidden, browser full screen where supported), as on YouTube.
const PHONE_QUERY = '(max-width: 600px)';
const PANEL_IDS = ['log', 'list', 'map'];

// Material Design "fullscreen" / "fullscreen_exit" (Apache-2.0): the corner
// brackets YouTube and most video players use, so maximize/restore reads at a glance.
const ICON_FULLSCREEN = 'M7 14H5v5h5v-2H7v-3zm-2-4h2V7h3V5H5v5zm12 7h-3v2h5v-5h-2v3zM14 5v2h3v3h2V5h-5z';
const ICON_EXIT_FULLSCREEN = 'M5 16h3v3h2v-5H5v2zm3-8H5v2h5V5H8v3zm6 11h2v-3h3v-2h-5v5zm2-11V5h-2v5h5V8h-3z';

// User-set panel sizes in px; null means the CSS default.
function initialSizes() {
  const sizes = { logW: null, logH: null, listH: null, mapH: null };
  try {
    const saved = JSON.parse(localStorage.getItem(SIZES_KEY));
    for (const k of Object.keys(sizes)) {
      if (Number.isFinite(saved?.[k])) sizes[k] = saved[k];
    }
  } catch (e) { /* storage unavailable or corrupt: defaults */ }
  return sizes;
}

function remPx(n) {
  return n * parseFloat(getComputedStyle(document.documentElement).fontSize);
}

// Saved panel visibility, or a default that suits the screen: on a phone the
// map under the editor is mostly wasted space while the keyboard is up.
function initialView() {
  try {
    const saved = JSON.parse(localStorage.getItem(VIEW_KEY));
    if (saved && PANEL_IDS.some(id => saved[id] === true)) {
      return { log: !!saved.log, list: !!saved.list, map: !!saved.map };
    }
  } catch (e) { /* storage unavailable or corrupt: fall through */ }
  const narrow = window.matchMedia && window.matchMedia('(max-width: 900px)').matches;
  return { log: true, list: true, map: !narrow };
}


import { findDxcc  } from "@ham-core/fast-dxcc";

export default {
  components: {QsoStatistics, FlebEditor, QsoTable, QsoMap, SyntaxHelp, ResizeHandle},
  data() {
    return {

      adif_fields: [
        "station_callsign",
        "call",
        "start",
        "band",
        "mode",
        "freq",
        "rst_sent",
        "stx",
        "rst_rcvd",
        "srx",
        "gridsquare",
        "comment",
        "name",
        "qslmsg",
        "sig",
        "sig_info",
        "sota_ref",
        "operator",
        "my_gridsquare"


      ],


      count: 0,
      zoom: 2,
      kdata: [],
      logErrorCount: 0,
      qthgrid: null,


      realtimemode: false,
      interpolate: true,





      panels: [
        { id: 'log', icon: '✎', label: 'Log', name: 'log editor' },
        { id: 'list', icon: '☰', label: 'List', name: 'QSO list' },
        { id: 'map', icon: '◎', label: 'Map', name: 'map' },
      ],
      ICON_FULLSCREEN,
      ICON_EXIT_FULLSCREEN,
      view: initialView(),
      // The combination to go back to when leaving a focused (single) panel.
      viewBeforeFocus: null,
      // Distraction-free phone layout; not persisted, a reload starts normal.
      immersive: false,
      sizes: initialSizes(),
      wide: !!window.matchMedia?.(WIDE_QUERY).matches,
      // Rendered height of the list summary (QsoStatistics), for listCompact.
      statsH: 0,
      show: {
        export: true,
        menu: false,
        help: localStorage.getItem(HELP_KEY) === '1',
        // col_call: false,
        // col_rst: false,
        // col_wwff: false,

        col_station_callsign: false,
        col_call: true,
        col_date: true,
        col_time: true,
        col_band: true,
        col_mode: true,
        col_freq: false,
        col_rst_sent: false,
        col_stx: false,
        col_rst_rcvd: false,
        col_srx: false,
        col_gridsquare: false,
        col_comment: false,
        col_name: false,
        col_qslmsg: false,
        col_sig: false,
        col_sig_info: false,
        col_sota_ref: false,
        col_operator: false,
        col_my_gridsquare: false


      },
    }
  },




  computed: {
    visibleCount() {
      return PANEL_IDS.filter(id => this.view[id]).length;
    },
    viewClass() {
      return 'view-' + PANEL_IDS.filter(id => this.view[id]).join('-');
    },
    // Sizes only apply while panels share the screen; a panel alone (or in
    // the phone's immersive layout) fills it, as before.
    resizable() {
      return this.visibleCount > 1 && !this.immersive;
    },
    // Layout stays in CSS: the sizes are only handed over as variables.
    sizeVars() {
      if (!this.resizable) {
        return {};
      }
      const { logW, logH, listH, mapH } = this.sizes;
      const vars = {};
      // The cap keeps the other column usable if the window narrows later.
      if (logW != null) vars['--log-w'] = `minmax(20rem, min(${logW}px, calc(100% - 300px - .6rem)))`;
      if (logH != null) vars['--log-h'] = `${logH}px`;
      if (listH != null) vars['--list-h'] = `${listH}px`;
      if (mapH != null) vars['--map-h'] = `${mapH}px`;
      return vars;
    },
    // A list squeezed too small for a useful table shows only the summary.
    // The panel height is the user's, not the content's, so hiding the table
    // does not feed back into the measurement.
    listCompact() {
      return this.resizable && this.sizes.listH != null
        && this.sizes.listH < this.statsH + remPx(LIST_TABLE_MIN_REM);
    }
  },
  watch: {
    kdata(uusi, vanha) {},
    // Bringing the log back means the operator wants to type: put the cursor
    // there, since hiding the textarea (v-show) took focus away from it.
    'view.log'(shown, wasShown) {
      if (shown && !wasShown) {
        this.$nextTick(() => document.getElementById('notes')?.focus());
      }
    },
    // Showing a second panel (toolbar is hidden then, but Alt+digit isn't)
    // ends the full-screen layout.
    visibleCount(n) {
      if (n > 1) {
        this.leaveImmersive();
      }
    },
    view: {
      handler(v) {
        try {
          localStorage.setItem(VIEW_KEY, JSON.stringify(v));
        } catch (e) { /* per-viewer convenience only */ }
      },
      deep: true
    },
    sizes: {
      handler(v) {
        try {
          localStorage.setItem(SIZES_KEY, JSON.stringify(v));
        } catch (e) { /* per-viewer convenience only */ }
      },
      deep: true
    },
    'show.help'(open) {
      localStorage.setItem(HELP_KEY, open ? '1' : '0');
    }
  },
  created() {
    window.addEventListener('beforeunload', this.beforeWindowUnload)
    window.addEventListener('keydown', this.helpShortcut)
    document.addEventListener('fullscreenchange', this.onFullscreenChange)
    this.wideQuery = window.matchMedia?.(WIDE_QUERY);
    this.wideQuery?.addEventListener('change', this.onWideChange);
    this.statsObserver = new ResizeObserver(entries => {
      this.statsH = entries[0].target.offsetHeight;
    });
  },
  unmounted() {
    this.wideQuery?.removeEventListener('change', this.onWideChange);
    this.statsObserver.disconnect();
    window.removeEventListener('beforeunload', this.beforeWindowUnload)
    window.removeEventListener('keydown', this.helpShortcut)
    document.removeEventListener('fullscreenchange', this.onFullscreenChange)
  },

  methods: {
    remPx,
    onWideChange(e) {
      this.wide = e.matches;
    },
    // Function ref: the list panel (and the summary in it) mounts and
    // unmounts with its toggle.
    observeStats(comp) {
      this.statsObserver?.disconnect();
      if (comp?.$el instanceof Element) {
        this.statsObserver.observe(comp.$el);
      }
    },
    heightOf(selector) {
      return this.$el.querySelector(selector)?.offsetHeight ?? 0;
    },
    heightLimits(min) {
      return { min, max: Math.max(min, window.innerHeight - remPx(8)) };
    },
    // The map's minimum comes from its CSS (larger on desktop than on phones).
    mapHeightLimits() {
      const map = this.$el.querySelector('.flebmap');
      const min = map ? parseFloat(getComputedStyle(map).minHeight) || 200 : 200;
      return this.heightLimits(min);
    },
    logColumnWidth() {
      return this.$el.querySelector('.panel-log')?.offsetWidth ?? 0;
    },
    logColumnLimits() {
      const cs = getComputedStyle(this.$el);
      const inner = this.$el.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
      return { min: remPx(20), max: inner - 300 - remPx(.6) };
    },
    // Ctrl+/ toggles the syntax help, Esc closes it. Focus is left alone so
    // the operator can keep typing in the log while the panel is open.
    helpShortcut(e) {
      // Alt+1/2/3 focus Log/List/Map (again to restore), Alt+0 shows all.
      // e.code, not e.key: Alt+digit produces other characters on some layouts.
      if (e.altKey && !e.ctrlKey && !e.metaKey && /^Digit[0-3]$/.test(e.code)) {
        e.preventDefault();
        const n = +e.code.slice(5);
        if (n === 0) {
          this.leaveImmersive();
          this.view = { log: true, list: true, map: true };
          this.viewBeforeFocus = null;
        } else {
          this.focusPanel(PANEL_IDS[n - 1]);
        }
        return;
      }
      if (e.ctrlKey && e.key === '/') {
        e.preventDefault();
        this.show.help = !this.show.help;
      } else if (e.key === 'Escape' && this.show.help) {
        this.show.help = false;
      }
    },
    togglePanel(id) {
      if (this.view[id] && this.visibleCount === 1) {
        return; // never leave the screen empty
      }
      this.view[id] = !this.view[id];
      this.viewBeforeFocus = null;
    },
    isFocused(id) {
      return this.view[id] && this.visibleCount === 1;
    },
    focusTitle(id) {
      const i = PANEL_IDS.indexOf(id) + 1;
      if (this.immersive && this.isFocused(id)) {
        return 'Exit full screen';
      }
      return this.isFocused(id)
        ? `Restore the other panels (Alt+${i})`
        : `Show only this panel (Alt+${i})`;
    },
    focusPanel(id) {
      if (this.isFocused(id)) {
        // Back to what was showing before; if focus came from a fresh load,
        // there is nothing to go back to, so show everything.
        this.leaveImmersive();
        this.view = this.viewBeforeFocus ?? { log: true, list: true, map: true };
        this.viewBeforeFocus = null;
      } else {
        this.viewBeforeFocus = { ...this.view };
        this.view = { log: false, list: false, map: false, [id]: true };
        if (window.matchMedia && window.matchMedia(PHONE_QUERY).matches) {
          this.enterImmersive();
        }
      }
    },
    enterImmersive() {
      this.immersive = true;
      // Progressive enhancement: hides the address bar on Android browsers.
      // Must run inside the click/key handler. iPhone Safari has no element
      // full screen; the page-level layout above still applies there.
      try {
        document.documentElement.requestFullscreen?.()?.catch(() => {});
      } catch (e) { /* not allowed or not supported */ }
    },
    leaveImmersive() {
      if (!this.immersive) {
        return;
      }
      this.immersive = false;
      if (document.fullscreenElement) {
        document.exitFullscreen?.()?.catch(() => {});
      }
    },
    // The browser ended full screen itself (Android back gesture, Esc):
    // leave the layout too and bring the previous panels back.
    onFullscreenChange() {
      if (!document.fullscreenElement && this.immersive) {
        this.immersive = false;
        this.view = this.viewBeforeFocus ?? { log: true, list: true, map: true };
        this.viewBeforeFocus = null;
      }
    },
    nollaile() {
      notesReset();
    },
    esikatsele() {
      previewAdif();
    },
    lataileadif() {
      downloadAdif();
    },
    latailecsv() {
      downloadCsv();
    },
    latailetxt() {
      downloadTxt();
    },
    confirmLeave() {
      return window.confirm('Do you really want to leave? you have unsaved changes!')
    },
    confirmStayInDirtyForm() {
      return !this.confirmLeave();
    },
    beforeWindowUnload(e) {
      if (this.confirmStayInDirtyForm()) {
        // Cancel the event
        e.preventDefault()
        // Chrome requires returnValue to be set
        e.returnValue = ''
      }
    },

  },
  name: 'app',
}
</script>

<style>
.toolbar input.has-log-errors {
  color: #c62828;
}

input[type=submit]  {
  height: 1.4rem;
  width: 5rem;
}


label {
  white-space: nowrap;
}

</style>



