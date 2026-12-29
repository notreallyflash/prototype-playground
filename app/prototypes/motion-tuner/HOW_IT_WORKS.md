# Motion Tuner — How It Works

## What It Does
A workbench for how things move on screen. Change how a movement speeds up and slows down and how long it takes, try it on a booking card, a stock row or a task card, compare two versions, and copy the CSS.

## Architecture

```
CurveGraph (drag, arrow keys) ─┐
ValueRow (slider, field) ──────┤
PresetPicker ──────────────────┼─► setSettings
Randomize, Reset, Swap ────────┘       │
                                       ▼
              usePersistentState("motion-tuner:settings")
              { duration, curve }  the only copy of the values
                                       │
      ┌──────────────┬─────────────────┼──────────────┐
      ▼              ▼                 ▼              ▼
 CurveGraph      ValueRow       PreviewPlayer     CssOutput
 path, handles   numbers        object, dot,      text + Copy
                                ExampleRig
      ▲                                ▲
      └──── compared curve ────────────┘
      usePersistentState("motion-tuner:compare")
```

## Frontend
- **One source of truth**: the graph, the numbers, the preview and the CSS are all drawn from the same `settings`. None keeps its own copy, except a field while you type in it.
- **Graph**: shows the whole editable range, x from 0 to 1 and y from -0.5 to 1.5. The scale never changes, so a handle stays under the pointer. Time and progress have different scales, so the graph can fill the space. Dragging snaps to 0.01.
- **Exact values**: fields keep up to three decimals. The buttons and the arrow keys move a value by 0.01, with Shift by 0.1 and with Alt by 0.001. Duration moves by 10, 100 and 1 ms. A focused handle takes the same keys. A number out of range is put right on leaving the field; text that isn't a number is dropped.
- **Preview**: `PreviewPlayer` runs the object, the compared object and the dot on the graph as Web Animations with one shared start time. The browser eases the dot with the same easing as the object, so the dot traces the curve.
- **Examples**: a room card, a stock row and a task card, beside the graph. They are stand-ins made in this folder. They share no code, style or data with Stockroom, Nightwire or a booking system, and tuning changes nothing in those apps.
- **Pointing, focus and pressing**: pointing at an example or reaching it with Tab opens it on the tuned curve and duration. Pointing away or leaving with Tab closes it the same way, and turning back halfway continues from where it is. Pressing does its action, and it is ready again once you leave. A finger has no hover, so a tap does both, and a second tap goes back. The press itself shrinks the card for 100 ms whatever is being tuned, so it always answers at once. The box that listens never moves, so nothing slips from under the pointer.
- **One movement everywhere**: each step also runs the object and the dot on the graph. Play, Replay and every changed value play the example too, which closes again after a moment.
- **In plain words**: a sentence under the example says what the curve feels like, worked out from the curve itself (`describeCurve`), and what the duration suits. The duration advice is a rule of thumb.
- **Play, Pause, Replay**: Play continues a paused run, or starts again after the end. Replay always starts from the beginning.
- **When a value changes**: a single change replays. During a drag the running animation bends to the new curve, and the final curve replays once you stop. While paused it stays paused, and the object moves to where the new curve puts it at that moment.
- **Presets**: grouped by job: CSS keywords, Enter, Exit, Move, Overshoot. The marked preset is found by matching the curve, so editing a value simply unmarks it.
- **Compare**: choose a preset or pin the current curve. The second curve is dashed on the graph and has its own dashed object. Both use the same duration. The example gets a second copy on that curve, and both answer together. Swap trades the two.
- **CSS**: Copy takes exactly the declaration shown, says "Copied" for two seconds, and stops saying so if the values change. On a plain-HTTP address, where browsers offer no clipboard API, it uses the older copy command.
- **Randomize never overshoots**: it keeps y1 and y2 within 0 to 1, and leaves the compared curve alone. Reset clears both.
- **Reduced motion**: changes go straight to the end state, and the examples open and close at once. Only Play and Replay animate.
- **Responsive**: the controls are a side panel from `lg:` up. Below that, Motion Tuner uses the shared layout's `mobile="drawer"` mode, an **exception** to the default bottom sheet: a sheet would cover the moving object you are tuning. Play, Replay, Copy and Controls are icon-only below `sm:`.
- **Narrow stages**: under 42rem, "In use" and "Curve" switch between the example and the graph. While the stage is short the switch is one button beside Replay. The words, and the example's compared copy, show only where there is room for them; the compared object always does.
- **Phones**: the graph, when shown, stays the largest thing with the controls open. The panel is short and scrolls by itself, and the four curve values sit two to a row without sliders, since the graph's handles do that job. When the stage is under 30rem tall, the compared object shares the object's lane. Under 22rem, Play and Replay move beside that lane and the CSS is hidden until the controls close.
- **Touch**: a finger on a handle only moves the handle. Anywhere else, the graph and the panel scroll as usual when they have more to show; the page itself never does. Fields are 16px below `lg:`, so Safari doesn't zoom in on them.
- **Headings**: one visually hidden `<h1>` in `prototype.tsx`, so the public page has it too.

## API
None.

## AI Usage
None.

## Key Dependencies
- Web Animations API and CSS container units (built in)
- Shared: `components/control-panel/*`, `components/ui/slider`, `components/ui/button`

## Component Tree
```
MotionTunerPage (page.tsx, server: checks access, passes PrototypeHeader)
└─ MotionTunerPrototype (prototype.tsx, page layout + the sr-only h1)
   └─ MotionTuner (client, owns the values)
      └─ ControlPanelLayout (shared)
         ├─ stage: MotionStage (owns the PreviewPlayer)
         │  ├─ CurveGraph
         │  │  └─ CurveHandle × 2
         │  ├─ ExampleStand (which example, the words)
         │  │  └─ RoomCard, StockRow or TaskCard, × 2 when comparing
         │  ├─ PreviewTrack
         │  ├─ Play / Pause, Replay
         │  └─ CssOutput
         └─ controls: TunerPanel
            ├─ ValueRow × 5 (X1, Y1, X2, Y2, Duration)
            │  └─ NumberField
            ├─ CompareControl
            └─ PresetPicker
```

## Error Handling
- Storage access is wrapped in try/catch. If storage is unavailable, values stay in memory for the session.
- `sanitizeSettings` and `sanitizeCurve` clamp every stored number, and fall back when anything is malformed. Settings saved by the first version still load.
- If the browser refuses to copy, a message says to select the text instead.
- `page.tsx` and its `generateMetadata` both call `requireAccess()`.

## File Structure
```
motion-tuner/
├─ page.tsx              thin internal page: access check, title, header
├─ prototype.tsx         entry point: page layout around MotionTuner
├─ metadata.json
├─ HOW_IT_WORKS.md
├─ types.ts
├─ data.mjs              presets, defaults, ranges, storage keys (+ .d.mts)
├─ easing.mjs            pure logic: rounding, parsing, CSS, presets (+ .d.mts)
├─ easing.test.mjs       unit tests, npm run test:units
├─ motion-tuner.tsx      state owner
├─ motion-stage.tsx      graph, preview, playback buttons, CSS
├─ curve-graph.tsx       the graph and the moving dot
├─ curve-handle.tsx      one draggable handle
├─ preview-player.ts     play, pause, replay; all animations on one clock
├─ preview-track.tsx     the moving objects
├─ example-stand.tsx     the example: pointer, focus, press, touch, words
├─ examples.tsx          the three stand-ins
├─ example-rig.ts        opens and closes them, on the player's clock
├─ example.module.css    the tuned transitions
├─ css-output.tsx        the CSS and Copy
├─ use-copy.ts
├─ tuner-panel.tsx       panel contents
├─ value-row.tsx         slider + field for one value
├─ number-field.tsx
├─ compare-control.tsx
├─ preset-picker.tsx
└─ use-reduced-motion.ts
```

Browser checks: part of `npm run check:ui`. On their own, on an existing production build: `node scripts/lib/motion-tuner-checks.mjs`.
