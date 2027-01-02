# Motion Tuner — How It Works

## What It Does
Tunes how things move on screen. Pick how a movement should feel, shape it while a real-looking card moves with it, compare it with what browsers do by themselves, save the versions you like, and take the code to your own project.

A list of presets gives you a name and a guess. Here you see the movement on something you know, beside another one, before it is in your code.

## Architecture

```
CurveGraph (drag, arrow keys) ─┐
ValueRow (slider, field) ──────┤
FeelPicker, PresetPicker ──────┼─► useTuner ──► steps for Undo
Randomize, Reset, Swap ────────┤       │        (this visit only)
SavedCurves ───────────────────┘       │
      ▲                                ▼
"motion-tuner:saved"
              usePersistentState("motion-tuner:settings")
              { duration, curve }  the only copy of the values
                                       │
      ┌──────────────┬─────────────────┼──────────────┐
      ▼              ▼                 ▼              ▼
 CurveGraph      ValueRow       PreviewPlayer     CssOutput: the easing
 path, handles   numbers        object, dot,      UseIt: code from
                                ExampleRig        snippets.mjs
      ▲                                ▲
      └──── compared curve ────────────┘
      usePersistentState("motion-tuner:compare")
```

## Frontend
- **First visit**: two lines say what easing is. Six feels come first, named for how they move and what they suit: Settle in, Rush off, Glide, Pop, Steady, Default. Each is an ordinary preset, and its usual name follows in brackets once chosen, as in "Settle in (Out quart)". The graph says how to read it, "Steep is fast, flat is slow", and what the handles do: 1 shapes the start, 2 the end. That goes once the curve is no longer a preset, and it is then called "Your curve".
- **Undo**: beside Reset and Randomize, and Ctrl+Z or ⌘Z. It goes back through every change to the curve, the duration and the comparison, up to 50 steps, and brings back a removed saved curve. A drag, or changes less than 0.6 s apart, are one step. Text fields keep the browser's own undo. The steps last until the page is closed or reloaded; there is no redo.
- **Your curves**: Save keeps the curve with its duration, in this browser, as Curve 1, Curve 2 and so on, up to 12. Reset leaves them. A saved curve is one press to bring back, and can be compared with by name.
- **Order of the panel**: feel, duration, your curves, comparison, then the exact numbers and every preset. Below `lg:` the panel is folded away, so the feels are also a row on the stage.
- **Taking it with you**: Copy takes the `cubic-bezier()` value alone. **Use it** opens a sheet that starts with the three values, each with its own Copy: the easing, the duration, and the complete `transition` line. Below them the easing runs on a button, a card, a dialog or a page, with the CSS for it and a rule for reduced motion. The same values are there as JavaScript (`element.animate`) and for Tailwind CSS 4, and both respect reduced motion too.
- **Only what is tested**: the browser checks copy each piece of code, run it on an empty page in Chromium and compare its timing with the tuned one. The Tailwind lines are built with Tailwind 4.3. No other format is offered, because none has been tried.
- **One source of truth**: the graph, the numbers, the preview and the CSS are all drawn from the same `settings`. None keeps its own copy, except a field while you type in it.
- **Graph**: shows the whole editable range, x from 0 to 1 and y from -0.5 to 1.5. The scale never changes, so a handle stays under the pointer. "start" and "end" are written in the left margin, beside their own lines, where no handle can cover them. Time and progress have different scales, so the graph can fill the space. Dragging snaps to 0.01, and the handle shows its x and y while it is dragged or focused.
- **Exact values**: fields keep up to three decimals. The buttons and the arrow keys move a value by 0.01, with Shift by 0.1 and with Alt by 0.001. Duration moves by 10, 100 and 1 ms. A focused handle takes the same keys. A number out of range is put right on leaving the field; text that isn't a number is dropped.
- **Commas**: in a curve value a comma is the decimal, so `0,25` is 0.25. In the duration it only separates thousands, so `1,200` is 1200 (`region.ungroup`, shared). Unclear ones such as `1,20` or `1.200` are dropped, and the duration goes back to what it was before typing. Fields and copied code never have separators, and always use a point.
- **Preview**: `PreviewPlayer` runs the object, the compared object and the dot on the graph as Web Animations with one shared start time. The browser eases the dot with the same easing as the object, so the dot traces the curve.
- **Examples**: a room card, a stock row and a task card, beside the graph. They are stand-ins made in this folder. They share no code, style or data with Stockroom, Nightwire or a booking system, and tuning changes nothing in those apps.
- **Pointing, focus and pressing**: pointing at an example or reaching it with Tab opens it on the tuned curve and duration. Pointing away or leaving with Tab closes it the same way, and turning back halfway continues from where it is. Pressing does its action, and it is ready again once you leave. A finger has no hover, so a tap does both, and a second tap goes back. The press itself shrinks the card for 100 ms whatever is being tuned, so it always answers at once. The box that listens never moves, so nothing slips from under the pointer.
- **One movement everywhere**: each step also runs the object and the dot on the graph. Play, Replay and every changed value play the example too, which closes again after a moment.
- **In plain words**: a sentence under the example says what the curve feels like, worked out from the curve itself (`describeCurve`), and what the duration suits. The duration advice is a rule of thumb.
- **Play, Pause, Replay**: Play continues a paused run, or starts again after the end. Replay always starts from the beginning.
- **When a value changes**: a single change replays. During a drag the running animation bends to the new curve, and the final curve replays once you stop. While paused it stays paused, and the object moves to where the new curve puts it at that moment.
- **All easings**: grouped by job: CSS keywords, Enter, Exit, Move, Overshoot. The marked preset is found by matching the curve, so editing a value simply unmarks it.
- **Compare**: "Compare with the default" sets the curve beside CSS `ease`, which browsers use when no easing is given. In the panel, choose any preset or saved curve, or pin a copy of the current one, which is then called "Pinned curve". The graph says how the two differ, at a quarter, half or three quarters of the time, whichever shows it most. The second curve is dashed on the graph and has its own dashed object. Both use the same duration. The example gets a second copy on that curve, and both answer together. Swap trades the two.
- **Copy**: takes exactly the value shown, says "Copied" for two seconds, and stops saying so if the values change. On a plain-HTTP address, where browsers offer no clipboard API, it uses the older copy command.
- **Randomize never overshoots**: it keeps y1 and y2 within 0 to 1, and leaves the compared curve alone. Reset clears both. Undo brings back what either replaced.
- **Reduced motion**: changes go straight to the end state, and the examples open and close at once. Only Play and Replay animate.
- **Responsive**: the controls are a side panel from `lg:` up. Below that, Motion Tuner uses the shared layout's `mobile="drawer"` mode, an **exception** to the default bottom sheet: a sheet would cover the moving object you are tuning. Below `sm:`, the buttons have their word under the icon, except Copy.
- **Narrow stages**: under 42rem, one row chooses what to look at: Room, Stock, Task or Curve. While the stage is short, the curve takes that row's height too, and "In use" beside Replay goes back. The words, the introduction and the compared copy show only where there is room for them; the feels show from 26rem, so on small phones too, and the compared object always does.
- **Phones**: the graph, when shown, stays the largest thing with the controls open. The panel is short and scrolls by itself, and the four curve values sit two to a row without sliders, since the graph's handles do that job. When the stage is under 30rem tall, the compared object shares the object's lane. Under 22rem, Play and Replay move beside that lane and the CSS is hidden until the controls close.
- **Touch**: a finger on a handle only moves the handle. Anywhere else, the graph and the panel scroll as usual when they have more to show; the page itself never does. Fields are 16px below `lg:`, so Safari doesn't zoom in on them.
- **Headings**: one visually hidden `<h1>` in `prototype.tsx`, so the public page has it too.

## API
None.

## AI Usage
None.

## Key Dependencies
- Web Animations API and CSS container units (built in)
- Shared: `components/control-panel/*`, `components/ui/slider`, `components/ui/button`, `components/ui/sheet`

## Component Tree
```
MotionTunerPage (page.tsx, server: checks access, passes PrototypeHeader)
└─ MotionTunerPrototype (prototype.tsx, page layout + the sr-only h1)
   └─ MotionTuner (client, owns the values through useTuner)
      └─ ControlPanelLayout (shared)
         ├─ stage: MotionStage (owns the PreviewPlayer)
         │  ├─ Intro (what it is, Compare with the default)
         │  ├─ FeelStrip (below lg:)
         │  ├─ CurveGraph
         │  │  └─ CurveHandle × 2
         │  ├─ ExampleStand (which example, the words)
         │  │  └─ RoomCard, StockRow or TaskCard, × 2 when comparing
         │  ├─ PreviewTrack
         │  ├─ Play / Pause, Replay
         │  ├─ CssOutput
         │  └─ UseIt (sheet)
         │     ├─ ValueList
         │     ├─ UseDemo
         │     └─ CodeBlock × 3
         └─ controls: TunerPanel
            ├─ FeelPicker
            ├─ ValueRow × 5 (Duration, X1, Y1, X2, Y2)
            │  └─ NumberField
            ├─ SavedCurves
            ├─ CompareControl
            └─ PresetPicker
```

## Error Handling
- Storage access is wrapped in try/catch. If storage is unavailable, values stay in memory for the session.
- If the browser refuses to store, the saved curves say they last until the page is closed.
- `sanitizeSettings`, `sanitizeCurve` and `sanitizeSaved` clamp every stored number, and fall back when anything is malformed. Settings saved by the first version still load.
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
├─ snippets.mjs          the code to take away (+ .d.mts)
├─ snippets.test.mjs     unit tests
├─ motion-tuner.tsx      puts stage and panel together
├─ use-tuner.ts          state owner: values, saved curves, Undo
├─ saved-curves.tsx      Save, and the curves kept
├─ stacked.ts            a phone button: icon over word
├─ intro.tsx             what it is, in two lines
├─ feel-picker.tsx       the six feels: in the panel, and as a row
├─ tab-button.tsx        one choice in a row
├─ use-it.tsx            the sheet with the code
├─ value-list.tsx        the easing, the duration and the transition, each with Copy
├─ use-demo.tsx          the easing on a button, card, dialog or page
├─ demo.module.css       the same movements as the code
├─ code-block.tsx        code with Copy
├─ motion-stage.tsx      graph, preview, playback buttons, CSS
├─ curve-graph.tsx       the graph and the moving dot
├─ curve-handle.tsx      one draggable handle
├─ preview-player.ts     play, pause, replay; all animations on one clock
├─ preview-track.tsx     the moving objects
├─ example-stand.tsx     the example: pointer, focus, press, touch, words
├─ examples.tsx          the three stand-ins
├─ example-rig.ts        opens and closes them, on the player's clock
├─ example.module.css    the tuned transitions
├─ css-output.tsx        the cubic-bezier() value and Copy
├─ use-copy.ts
├─ tuner-panel.tsx       panel contents
├─ value-row.tsx         slider + field for one value
├─ number-field.tsx
├─ compare-control.tsx
├─ preset-picker.tsx
└─ use-reduced-motion.ts
```

Browser checks: part of `npm run check:ui`. On their own, on an existing production build: `node scripts/lib/motion-tuner-checks.mjs`.
