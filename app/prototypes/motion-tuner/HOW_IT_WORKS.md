# Motion Tuner — How It Works

## What It Does
One object slides across a track using a cubic-bezier easing and duration you choose. It replays live whenever a setting changes, so you can feel a curve before you put it in a product.

## Architecture

```
PresetPicker ─────┐
SliderControl ────┼─► setSettings ──┐
Randomize ────────┘                 │
Reset ────────────► reset ──────────┤
                                    ▼
                    usePersistentState("motion-tuner:settings")
                    (localStorage, sanitized on read)
                                    │
                                    ▼
                      MotionSettings { duration, curve }
                                    │
        ┌───────────────────────────┼───────────────────────────┐
        ▼                           ▼                           ▼
CurvePreview (SVG)          MotionStage                 CSS readout
                            element.animate()           cubic-bezier(…)
                                    ▲
                      Replay ─► replayCount
```

## Frontend
- **State**: `MotionSettings` (`duration` in ms, `curve` as `[x1, y1, x2, y2]`) lives in `usePersistentState` under `trail:motion-tuner:settings`. It loads on mount and is sanitized on read, so stale or corrupt values fall back to defaults.
- **Replay**: `MotionStage` restarts a Web Animations API animation when `duration`, the easing string or the replay counter changes. The end point is `translateX(calc(100cqw - 100%))` on a container-query track, so resizing needs no JS.
- **Presets**: choosing one sets the curve. The active preset is derived by matching the current curve, so editing a slider simply deselects it.
- **Ranges**: x is limited to 0–1 (a CSS rule). Manual y sliders go from -0.5 to 1.5, so you can still explore anticipation and overshoot. **Randomize never overshoots**: it keeps y1 and y2 within 0–1, and because a cubic bézier stays inside the hull of its control points, every random curve stays within 0–1. Random durations are 200–1600 ms.
- **Reduced motion**: with `prefers-reduced-motion`, settings changes jump straight to the end state. Only pressing Replay animates.
- **Responsive**: the controls sit in a side panel from `lg:` up. Below that, Motion Tuner opts into the shared layout's `mobile="drawer"` mode. This is an **exception** to the default bottom sheet: a sheet would cover the moving object you are tuning. The stage shrinks instead, and the curve preview gives up height first. Reset and Randomize stay visible as icon buttons. Replay and Controls are icon-only below `sm:` and labelled from `sm:` up, with accessible names at every size. All tap targets are at least 44px. A slider responds to a press or drag anywhere in its 44px row, not only on the 4px track.
- **Headings**: one visually hidden `<h1>` "Motion Tuner", in `prototype.tsx` so the public page has it too (the header shows the title as plain text). "Easing" and "Curve" are `<h2>`.
- **Theme**: the object, curve and track all use tokens (`bg-primary`, `stroke-primary`, `bg-muted`, `stroke-border`), so light and dark come for free.

## API
None.

## AI Usage
None.

## Key Dependencies
- Web Animations API (built in)
- Shared: `components/control-panel/*`, `components/ui/slider`, `components/ui/button`

## Component Tree
```
MotionTunerPage (page.tsx, server: checks access, passes PrototypeHeader)
└─ MotionTunerPrototype (prototype.tsx, page layout + the sr-only h1)
   └─ MotionTuner (client, owns state)
      └─ ControlPanelLayout (shared)
         ├─ stage: MotionStage
         │  ├─ CurvePreview
         │  └─ Replay button
         └─ controls: MotionControls
            ├─ PresetPicker
            ├─ SliderControl (Duration)
            └─ SliderControl × 4 (X1, Y1, X2, Y2) + CSS readout
```

## Error Handling
- Storage access is wrapped in try/catch. If storage is unavailable, values stay in memory for the session.
- `sanitizeSettings` clamps and snaps every stored number, and returns defaults for anything malformed.
- In production, `page.tsx` and its `generateMetadata` both call `requireAccess()`: signed-out visitors are sent to the sign-in page and never see the title (see the access rules in CLAUDE.md).

## File Structure
```
motion-tuner/
├─ page.tsx              thin internal page: access check, <title> + Trail header
├─ prototype.tsx         entry point: page layout around MotionTuner
├─ metadata.json
├─ HOW_IT_WORKS.md
├─ types.ts              Bezier, MotionSettings, EasingPreset, Range
├─ data.ts               presets, defaults, ranges, storage key
├─ easing.ts             pure logic: snap, CSS string, preset match, randomize, sanitize, SVG path
├─ use-reduced-motion.ts
├─ motion-tuner.tsx      state owner
├─ motion-stage.tsx      animated object + replay
├─ curve-preview.tsx     SVG curve
├─ motion-controls.tsx   panel contents
└─ preset-picker.tsx
```
