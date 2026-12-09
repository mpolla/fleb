<template>
  <!-- Splitter bar, as in VS Code or a mail client: drag to resize, double
       click to reset, arrow keys when focused. mousedown.prevent keeps the
       cursor in the log while the operator drags. -->
  <div class="resize-handle" :class="['resize-' + orientation, { dragging }]"
       role="separator" tabindex="0"
       :aria-orientation="orientation === 'row' ? 'horizontal' : 'vertical'"
       :aria-label="label" :title="`${label}. Double click to reset.`"
       :aria-valuenow="modelValue ?? undefined"
       @mousedown.prevent
       @pointerdown="start" @dblclick="$emit('reset')" @keydown="key">
    <span class="grip" aria-hidden="true"></span>
  </div>
</template>

<script>
// Sizes are pixels. `size` reports the current rendered size (the value may be
// null = CSS default), `limits` the allowed range at the moment the drag or
// key press starts, since both depend on the window and on the content.
export default {
  name: 'ResizeHandle',
  props: {
    modelValue: { type: Number, default: null },
    orientation: { type: String, default: 'row' },   // 'row' = drag up/down
    size: { type: Function, required: true },
    limits: { type: Function, required: true },
    label: { type: String, default: 'Resize' },
  },
  emits: ['update:modelValue', 'reset'],
  data() {
    return { dragging: false };
  },
  methods: {
    clamp(v) {
      const { min, max } = this.limits();
      return Math.round(Math.max(min, Math.min(Math.max(min, max), v)));
    },
    pos(e) {
      return this.orientation === 'row' ? e.clientY : e.clientX;
    },
    start(e) {
      if (e.button !== 0) {
        return;
      }
      const el = e.currentTarget;
      const from = this.pos(e);
      const startSize = this.size();
      el.setPointerCapture(e.pointerId);
      this.dragging = true;
      document.body.classList.add('resizing-' + this.orientation);
      const move = ev => this.$emit('update:modelValue', this.clamp(startSize + this.pos(ev) - from));
      const end = () => {
        this.dragging = false;
        document.body.classList.remove('resizing-' + this.orientation);
        el.removeEventListener('pointermove', move);
        el.removeEventListener('pointerup', end);
        el.removeEventListener('pointercancel', end);
      };
      el.addEventListener('pointermove', move);
      el.addEventListener('pointerup', end);
      el.addEventListener('pointercancel', end);
    },
    key(e) {
      const step = e.shiftKey ? 64 : 16;
      const grow = this.orientation === 'row' ? 'ArrowDown' : 'ArrowRight';
      const shrink = this.orientation === 'row' ? 'ArrowUp' : 'ArrowLeft';
      let v = null;
      if (e.key === grow) v = this.size() + step;
      else if (e.key === shrink) v = this.size() - step;
      else if (e.key === 'Home') v = this.limits().min;
      else if (e.key === 'End') v = this.limits().max;
      else if (e.key === 'Enter') { e.preventDefault(); this.$emit('reset'); return; }
      if (v !== null) {
        e.preventDefault();
        this.$emit('update:modelValue', this.clamp(v));
      }
    },
  },
};
</script>

<style>
.resize-handle {
  position: relative;
  display: flex;
  align-items: center;
  justify-content: center;
  touch-action: none;                 /* dragging must not scroll the page */
  user-select: none;
  outline: none;
  z-index: 450;                       /* above Leaflet panes, below panel-focus */
}
.resize-row {
  height: 8px;
  cursor: row-resize;
}
.resize-col {
  position: absolute;
  top: 0;
  bottom: 0;
  right: -.6rem;                      /* sits in the grid column gap */
  width: .6rem;
  cursor: col-resize;
}
.resize-handle .grip {
  border-radius: 2px;
  background: #ccc;
  transition: background .15s;
}
.resize-row .grip { width: 2.4rem; height: 3px; }
.resize-col .grip { width: 3px; height: 2.4rem; }
.resize-handle:hover .grip,
.resize-handle:focus-visible .grip,
.resize-handle.dragging .grip { background: #6a8f64; }
.resize-row:hover, .resize-row.dragging,
.resize-col:hover, .resize-col.dragging { background: rgba(106, 143, 100, .12); }

/* While dragging, keep the cursor and stop text selection everywhere. */
body.resizing-row, body.resizing-row * { cursor: row-resize !important; user-select: none !important; }
body.resizing-col, body.resizing-col * { cursor: col-resize !important; user-select: none !important; }

@media (pointer: coarse) {
  .resize-row { height: 14px; }       /* finger-sized */
  .resize-row .grip { width: 3rem; height: 4px; }
}
</style>
