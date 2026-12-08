<template>
  <Transition name="syntaxhelp">
    <aside v-if="open" class="syntax-help" role="complementary" aria-label="FLE syntax help">
      <header>
        <strong>FLE syntax</strong>
        <span class="hint">Ctrl+/ toggles &middot; Esc closes</span>
        <button type="button" class="close" title="Close (Esc)" @mousedown.prevent @click="$emit('close')">✕</button>
      </header>

      <nav>
        <a v-for="s in sections" :key="s.id" href="#" @mousedown.prevent @click.prevent="jump(s.id)">{{ s.title }}</a>
      </nav>

      <div class="body" ref="body">

        <section data-id="header">
          <h3>Header <small>(applies to all QSOs below)</small></h3>
          <dl>
            <dt><mark class="fleb-reserved-word">mycall OH2CME/P</mark></dt><dd>Your station callsign</dd>
            <dt><mark class="fleb-reserved-word">operator OH2CME</mark></dt><dd>Operator, if different from station</dd>
            <dt><mark class="fleb-grid">mygrid KP20lf</mark></dt><dd>Your locator (also centres the map)</dd>
            <dt><mark class="fleb-wwff">mywwff OHFF-1234</mark></dt><dd>Your WWFF reference</dd>
            <dt><mark class="fleb-sota">mysota OH/UO-001</mark></dt><dd>Your SOTA summit</dd>
            <dt><mark class="fleb-pota">mypota OH-1234</mark></dt><dd>Your POTA park</dd>
            <dt><mark class="fleb-nick">nickname Home QTH</mark></dt><dd>eQSL QTH nickname</dd>
            <dt><mark class="fleb-globalqslmsg">qslmsg TNX QSO 73</mark></dt><dd>Default QSL message for every QSO</dd>
          </dl>
        </section>

        <section data-id="time">
          <h3>Date &amp; time <small>(UTC)</small></h3>
          <dl>
            <dt><mark class="fleb-date">date 2024-05-28</mark></dt><dd>Sets the date</dd>
            <dt><mark class="fleb-reserved-word">day +</mark></dt><dd>Next day; <code>day ++</code> = two days, etc.</dd>
            <dt><mark class="fleb-time">1326</mark></dt><dd>hhmm</dd>
            <dt><mark class="fleb-time">32</mark> / <mark class="fleb-time">5</mark></dt><dd>mm or m: minutes only, hour carried over</dd>
            <dt>No time</dt><dd>Interpolated between neighbours (setting)</dd>
            <dt><kbd>F1</kbd> / <kbd>F2</kbd></dt><dd>Insert today's <code>date</code> / current hhmm</dd>
            <dt>Real-time mode</dt><dd>Enter stamps hhmm on lines with a call</dd>
          </dl>
        </section>

        <section data-id="band">
          <h3>Band, mode, frequency</h3>
          <dl>
            <dt><mark class="fleb-reserved-word">20m</mark> <mark class="fleb-reserved-word">70cm</mark></dt><dd>Band</dd>
            <dt><mark class="fleb-reserved-word">cw</mark> <mark class="fleb-reserved-word">ssb</mark> <mark class="fleb-reserved-word">ft8</mark></dt><dd>Mode</dd>
            <dt><mark class="fleb-freq">14.044</mark></dt><dd>Frequency in MHz, band set automatically</dd>
            <dt><code>20m cw 14.044</code></dt><dd>Can share one line. A new mode clears the frequency unless given on the same line</dd>
          </dl>
        </section>

        <section data-id="qso">
          <h3>QSO line</h3>
          <dl>
            <dt><mark class="fleb-time">1326</mark> <mark class="fleb-theircall">sm1abc</mark></dt><dd>Time + call; RST defaults 59 / 599</dd>
            <dt><mark class="fleb-theircall">sm1abc</mark> <mark class="fleb-rst">559 579</mark></dt><dd>RST sent, then received</dd>
            <dt><mark class="fleb-theircall">sm1abc</mark> <mark class="fleb-rst">7 8</mark></dt><dd>One digit = S only: 579 / 589</dd>
            <dt><mark class="fleb-theircall">sm1abc</mark> <mark class="fleb-rst">-12 -08</mark></dt><dd>Digital modes (FT8 etc.), default -10</dd>
          </dl>
        </section>

        <section data-id="extras">
          <h3>QSO extras <small>(anywhere on the line)</small></h3>
          <dl>
            <dt><mark class="fleb-name">@Paolo</mark></dt><dd>Name</dd>
            <dt><mark class="fleb-grid">#JO76</mark></dt><dd>Their locator</dd>
            <dt><mark class="fleb-qsocomment">&lt;nice signal&gt;</mark></dt><dd>QSO comment</dd>
            <dt><mark class="fleb-qslmsg">{TNX FB QSO}</mark></dt><dd>QSL message for this QSO (overrides <code>qslmsg</code>)</dd>
            <dt><mark class="fleb-wwff">laff-0123</mark></dt><dd>Their WWFF reference. Your own needs <code>mywwff</code>; a reference alone on a line is ignored</dd>
            <dt><mark class="fleb-sota">sota SM/NB-011</mark></dt><dd>Their SOTA summit</dd>
            <dt><mark class="fleb-pota">pota K-1234</mark></dt><dd>Their POTA park (park-to-park: logged only when <code>mypota</code> is set)</dd>
          </dl>
        </section>

        <section data-id="contest">
          <h3>Contest serials</h3>
          <dl>
            <dt><mark class="fleb-serial">,337</mark></dt><dd>Serial sent (STX); later QSOs count up from it</dd>
            <dt><mark class="fleb-serial">.781</mark></dt><dd>Serial received (SRX)</dd>
            <dt><code>ku1t 579 ,337 589 .781</code></dt><dd>Full contest line</dd>
          </dl>
        </section>

        <section data-id="comments">
          <h3>Comments</h3>
          <dl>
            <dt><mark class="fleb-commentline"># any text</mark></dt><dd>Line ignored by the parser</dd>
          </dl>
        </section>

        <section data-id="example">
          <details>
            <summary><h3>Full example</h3></summary>
<pre># Header
mycall oh2cme/p
mygrid kp20lg
mywwff ohff-1395

# Log
date 2023-07-07
20m cw 14.044
1826 sm1abc #JO76
27 la1zyz @Ola 7 5
30 dl1xyz &lt;QRM&gt; {TNX FB}
40m ssb
1902 oh1ab sota OH/UO-002
day +
0715 g4abc 57 55</pre>
          </details>
        </section>

      </div>
    </aside>
  </Transition>
</template>

<script>
export default {
  name: 'SyntaxHelp',
  props: ['open'],
  emits: ['close'],
  data() {
    return {
      sections: [
        { id: 'header', title: 'Header' },
        { id: 'time', title: 'Time' },
        { id: 'band', title: 'Band' },
        { id: 'qso', title: 'QSO' },
        { id: 'extras', title: 'Extras' },
        { id: 'contest', title: 'Contest' },
        { id: 'comments', title: 'Comments' },
        { id: 'example', title: 'Example' },
      ],
    };
  },
  methods: {
    // Scroll inside the panel only; never touch focus or the page scroll.
    jump(id) {
      const body = this.$refs.body;
      const el = body && body.querySelector(`[data-id="${id}"]`);
      if (el) body.scrollTop = el.offsetTop - body.offsetTop;
    },
  },
};
</script>

<style scoped>
.syntax-help {
  position: fixed;
  top: 0;
  right: 0;
  width: 24rem;
  max-width: 100vw;
  height: 100vh;
  display: flex;
  flex-direction: column;
  background: #fff;
  border-left: 1px solid #ccc;
  box-shadow: -2px 0 8px rgba(0, 0, 0, 0.15);
  font-family: sans-serif;
  font-size: 85%;
  z-index: 1000;
}

header {
  display: flex;
  align-items: center;
  gap: .5rem;
  padding: .4rem .6rem;
  border-bottom: 1px solid #ddd;
  background: #f4f7f3;
}
header .hint {
  color: #888;
  font-size: 85%;
  flex: 1;
}
.close {
  border: none;
  background: none;
  cursor: pointer;
  font-size: 1rem;
}

nav {
  display: flex;
  flex-wrap: wrap;
  gap: .2rem .6rem;
  padding: .3rem .6rem;
  border-bottom: 1px solid #eee;
}
nav a {
  color: #557;
  text-decoration: none;
}
nav a:hover {
  text-decoration: underline;
}

.body {
  position: relative;
  overflow-y: auto;
  padding: 0 .6rem .6rem;
}

h3 {
  margin: .8rem 0 .3rem;
  font-size: 95%;
  color: #6a7f66;
  display: inline;
}
section > h3 {
  display: block;
}
h3 small {
  font-weight: normal;
  color: #999;
}

dl {
  display: grid;
  grid-template-columns: max-content 1fr;
  gap: .2rem .6rem;
  margin: 0;
}
dt {
  font-family: monospace;
  white-space: nowrap;
}
dd {
  margin: 0;
  color: #444;
}

summary {
  cursor: pointer;
  margin-top: .8rem;
}
pre {
  background: #f8f8f8;
  border: 1px solid #eee;
  padding: .4rem;
  font-size: 95%;
}
kbd {
  border: 1px solid #ccc;
  border-radius: 3px;
  padding: 0 .2rem;
  font-size: 90%;
}

.syntaxhelp-enter-active,
.syntaxhelp-leave-active {
  transition: transform .15s ease;
}
.syntaxhelp-enter-from,
.syntaxhelp-leave-to {
  transform: translateX(100%);
}

@media only screen and (max-width: 600px) {
  .syntax-help {
    top: auto;
    bottom: 0;
    width: 100vw;
    height: 45vh;
    border-left: none;
    border-top: 1px solid #ccc;
    box-shadow: 0 -2px 8px rgba(0, 0, 0, 0.15);
  }
  .syntaxhelp-enter-from,
  .syntaxhelp-leave-to {
    transform: translateY(100%);
  }
}
</style>
