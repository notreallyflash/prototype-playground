# Nightwire Tuner — How It Works

## What It Does
An editor for Nightwire's design system: its colours, glow, grid and typeface, and the shape and size of each component. You see each change on Nightwire's real components, and Nightwire itself takes on the look in the same browser.

## Architecture

```
PresetPicker ───────┐
ComponentControls ──┤
SliderControl ──────┼─► setLook ─► usePersistentState("nightwire:look")
Typeface, Randomize ┘              (localStorage, sanitized on read)
Reset ─► back to DEFAULT_LOOK            │
                                         ▼
                              toVars(look): --nw-* values
                                         │
              ┌──────────────────────────┼──────────────────┐
              ▼                          ▼                  ▼
           Preview                   Nightwire          ExportLook
   (components/nightwire/*)     (page and edit sheet)   (Copy look)
              └────────────┬─────────────┘
                           ▼
        theme.module.css: --nw-* → colours and shapes, light and dark
```

## Frontend
- **State**: one `Look` object under `trail:nightwire:look`. Nightwire reads the same key, so an open Nightwire tab changes live. It applies to this browser only.
- **Shaping a component**: press one in the preview, or choose it in the panel: task rows, buttons, text fields, filters, options, checkboxes or week blocks. Every one of its kind gets a dashed outline and takes the shape, height and corner size you set. Shapes are rectangle, rounded, round, cut corner, bevelled, slanted, arrow and hexagon.
- **Triangle**: only for checkboxes and week blocks. The others hold text, which a triangle has no room for; arrow and hexagon are their pointed shapes.
- **How shapes are drawn**: two layers behind the content, a line and a fill, are clipped to the shape. The component itself is never clipped, so its focus outline stays whole. `toVars` adds side padding so text stays inside slanted and pointed ends.
- **Making a look the default**: Copy look gives the whole look. Put it in place of `DEFAULT_LOOK` in `components/nightwire/look.mjs`.
- **Readability**: lightness is fixed per token, except the accent's, which has a safe range. Measured across the extremes of every colour control, text keeps at least 4.5:1 contrast, and the focus outline, field borders and priority colours at least 3:1.
- **Light and dark**: both come from the same values, so check a look in each with Trail's theme selector. The glow shows only in the dark.
- **Week blocks on a phone**: drawn at half the chosen height (6px at least), here and in Nightwire, to leave room for the list.
- **Touch**: components can't be made shorter than 44px, and a checkbox of any size sits in a 44px button.
- **Preview**: tasks, filters and buttons respond, but nothing there is saved, and Nightwire's own tasks are never touched.
- **Randomize**: keeps overdue a warm red and the accent and medium priority away from it and from each other. Components with text share one family of shapes. It never changes the typeface.
- **Undo**: when a preset, Randomize or Reset replaces the look, a button over the preview brings the previous one back, up to 50 steps, until the page is reloaded. Single slider and shape changes are not steps: undoing also drops the ones made since.
- **Responsive**: controls sit in a side panel from `lg:` up. Below that they use the shared layout's `mobile="drawer"`, an **exception** to the default bottom sheet: a sheet would cover the preview you are tuning.
- **Headings**: one visually hidden `<h1>`, "Nightwire Tuner". The large "Nightwire" in the preview is plain text.
- **Public page**: the Open Nightwire link shows only on the signed-in page.

## API
None.

## AI Usage
None.

## Key Dependencies
- Shared with Nightwire: `components/nightwire/` (theme, look, fonts, components)
- Shared: `components/control-panel/*`, `components/ui/button`

## Component Tree
```
NightwireTunerPage (page.tsx, server: checks access, passes PrototypeHeader)
└─ NightwireTunerPrototype (prototype.tsx: page layout, sr-only h1)
   └─ NightwireTuner (client, owns the look)
      └─ ControlPanelLayout (shared)
         ├─ stage: Preview, LookUndo
         │  └─ WeekStrip, ProjectFilter, TaskRow, Choice (components/nightwire)
         └─ controls: LookControls
            ├─ PresetPicker
            ├─ ComponentControls (component, shape, height, corner size)
            ├─ SliderControl × 9
            ├─ Typeface
            └─ ExportLook
```

## Error Handling
- `sanitizeLook` clamps and snaps every stored number and gives defaults for anything missing or malformed.
- If storage is unavailable, the look lasts for the session in that tab.
- The clipboard is missing on a plain-HTTP network address. Copy look then says so, and one click selects the text.

## File Structure
```
nightwire-tuner/
├─ page.tsx             thin internal page: access check, title, Trail header
├─ prototype.tsx        entry point
├─ metadata.json
├─ HOW_IT_WORKS.md
├─ data.ts              presets, labels, slider groups, preview tasks
├─ random.mjs           Randomize
├─ look.test.mjs        unit tests: look and Randomize
├─ nightwire-tuner.tsx  state owner
├─ preview.tsx, preview.module.css (outline of the chosen component)
├─ look-controls.tsx, component-controls.tsx
├─ preset-picker.tsx, pick-button.tsx, look-undo.tsx
└─ export-look.tsx

components/nightwire/   shared with Nightwire
├─ look.mjs, look.d.mts the adjustable values: defaults, ranges, sanitizing
├─ use-look.ts          the saved look; class and style for a themed element
├─ theme.module.css     --nw-* values → tokens and shapes
├─ part.ts              marks an element as a shaped component
├─ kit-button.tsx, kit-field.tsx
├─ fonts.ts, labels.ts, types.d.mts, dates.mjs, use-today.ts
└─ week-strip.tsx, project-filter.tsx, task-row.tsx, priority-mark.tsx, choice.tsx
```
