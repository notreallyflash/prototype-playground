# Nightwire Tuner — How It Works

## What It Does
An editor for Nightwire's design system: its colours, corners, spacing, glow, grid and typeface. You see each change on Nightwire's real components, and Nightwire itself takes on the look in the same browser.

## Architecture

```
PresetPicker ─┐
SliderControl ┼─► setLook ─► usePersistentState("nightwire:look")
Choice (font) ┤              (localStorage, sanitized on read)
Randomize ────┘                          │
Reset ─► back to DEFAULT_LOOK            │
                                         ▼
                              toVars(look): --nw-* values
                                         │
              ┌──────────────────────────┼──────────────────┐
              ▼                          ▼                  ▼
           Preview                   Nightwire          ExportCss
   (components/nightwire/*)     (page and edit sheet)   (Copy CSS)
              └────────────┬─────────────┘
                           ▼
        theme.module.css: --nw-* → colour tokens, light and dark
```

## Frontend
- **State**: one `Look` object under `trail:nightwire:look`. Nightwire reads the same key, so an open Nightwire tab changes live. It applies to this browser only.
- **Making a look the default**: Copy CSS gives the `--nw-*` values. Paste them over the ones in `components/nightwire/theme.module.css` and put the same values in `DEFAULT_LOOK` (`look.mjs`). A unit test fails if the two differ.
- **Readability**: the sliders set hue, strength and shape. Lightness is fixed per token, and the accent's has a safe range. Measured across the extremes of every colour control, text keeps at least 4.5:1 contrast, and the focus outline, field borders and priority colours at least 3:1.
- **Light and dark**: both come from the same values, so check a look in each with Trail's theme selector. The glow shows only in the dark.
- **Preview**: tasks, filters and buttons respond, but nothing there is saved, and Nightwire's own tasks are never touched.
- **Randomize**: keeps overdue a warm red and the accent and medium priority away from it and from each other. It never changes the typeface.
- **Responsive**: controls sit in a side panel from `lg:` up. Below that they use the shared layout's `mobile="drawer"`, an **exception** to the default bottom sheet: a sheet would cover the preview you are tuning.
- **Headings**: one visually hidden `<h1>`, "Nightwire Tuner". The large "Nightwire" in the preview is plain text.
- **Public page**: the Open Nightwire link shows only on the signed-in page.

## API
None.

## AI Usage
None.

## Key Dependencies
- Shared with Nightwire: `components/nightwire/` (theme, look, fonts, components)
- Shared: `components/control-panel/*`, `components/ui/` button and input

## Component Tree
```
NightwireTunerPage (page.tsx, server: checks access, passes PrototypeHeader)
└─ NightwireTunerPrototype (prototype.tsx: page layout, sr-only h1)
   └─ NightwireTuner (client, owns the look)
      └─ ControlPanelLayout (shared)
         ├─ stage: Preview
         │  └─ WeekStrip, ProjectFilter, TaskRow, Choice (components/nightwire)
         └─ controls: LookControls
            ├─ PresetPicker
            ├─ SliderControl × 12
            ├─ Choice (typeface)
            └─ ExportCss
```

## Error Handling
- `sanitizeLook` clamps and snaps every stored number and gives defaults for anything missing or malformed.
- If storage is unavailable, the look lasts for the session in that tab.
- The clipboard is missing on a plain-HTTP network address. Copy CSS then says so, and one click selects the text.

## File Structure
```
nightwire-tuner/
├─ page.tsx             thin internal page: access check, title, Trail header
├─ prototype.tsx        entry point
├─ metadata.json
├─ HOW_IT_WORKS.md
├─ data.ts              presets, control groups, preview tasks
├─ random.mjs           Randomize
├─ look.test.mjs        unit tests: look and Randomize
├─ nightwire-tuner.tsx  state owner
├─ preview.tsx
├─ look-controls.tsx, preset-picker.tsx
└─ export-css.tsx

components/nightwire/   shared with Nightwire
├─ look.mjs, look.d.mts the adjustable values: defaults, ranges, sanitizing
├─ use-look.ts          the saved look; class and style for a themed element
├─ theme.module.css     --nw-* values → tokens
├─ fonts.ts, labels.ts, types.d.mts, dates.mjs, use-today.ts
└─ week-strip.tsx, project-filter.tsx, task-row.tsx, priority-mark.tsx, choice.tsx
```
