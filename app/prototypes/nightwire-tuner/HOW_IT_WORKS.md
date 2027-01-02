# Nightwire Tuner — How It Works

## What It Does
A visual workbench for Nightwire's components. Press an element in the live preview, change its shape, text, colours, spacing, border and effects, and see it at once. A change can apply to every component of that kind, to one variant, or to that element only.

## Architecture

```
 press in Preview ─┐
 Layers list ──────┼─► selected element + scope (all / variant / this one)
 Element menu ─────┘                 │
                                     ▼
 Inspector ─► write(doc, target, scope, change) ─► change(next, label, key)
 SystemPanel, Reset, Randomize ────────────────────────┤
                                                       ▼
                             useDesign: history (undo, redo) + two saved values
                              │                                  │
              "nightwire:look"                       "nightwire-tuner:design"
        tokens, component shapes                 styles on top: all, variant, one
              │            │                                  │
              ▼            ▼                                  ▼
         Nightwire    toVars(look)                     toCss(doc): <style>
                           └───────────► Preview ◄────────────┘
                              (the real components/nightwire/*)
```

## Frontend
- **Select and Try**: in Select, a press picks an element and does nothing else, by mouse, touch or keyboard. In Try, the components respond as usual. Nothing pressed there is saved, and Nightwire's own tasks are never touched.
- **Choosing without aiming**: a list of elements stands beside the preview from `xl:` up; below that it is a menu in the panel. "own" in the list marks an element with overrides.
- **Who a change reaches**: "All buttons" is the shared style, the middle choice is the element's variant (Solid, Danger, Selected, …), and "This one" is an override. The nearest level wins. The preview outlines the selected element solid and the others a change will reach dashed. Where a nearer level hides a change, the property says so.
- **Colours and border width**: they say what role or state a component is in, so for "all" they go to the variant only. Otherwise one press would turn Delete into Save. The section's title names the variant.
- **What Nightwire takes on**: the look (tokens, typeface, and each component's shape, corner and height), live in the same browser. The kit has no place for the other properties, so they stay in the workbench. "Component styles" under Design system gives them as CSS, written for the end of `components/nightwire/theme.module.css`. Overrides are left out: those elements exist only here.
- **Only what works**: a property is offered only where it changes something. A gap is offered where there is an icon, a tick's colour where there is a tick, a corner size for shapes that have one. A browser check changes each one and compares what is drawn.
- **Colours**: ten of the design system's own, which follow the look and the theme, or a fixed one. Contrast is measured from the page, against the fill, and named when it is under 4.5:1. Fixed colours and overrides can go below it; the tokens alone can't.
- **Undo**: every change is a step, up to 100, until the page is reloaded; a drag is one. Undo and Redo name the step, also on Ctrl+Z and Ctrl+Shift+Z (or Ctrl+Y). A property, a level or the whole design can each be reset, and those can be undone too.
- **Original**: shows Nightwire as shipped, without changing anything. Editing turns it off.
- **Reset a component**: "Reset 1 change" takes a component back to the look you started from: the preset, saved look or random look chosen last, or Nightwire's own. So with Ice chosen its buttons go back to round. The Reset at the bottom puts everything back to Nightwire as shipped.
- **Looks**: a preset replaces the whole design. Up to 12 designs can be saved under a name in this browser. Saving and deleting them are not undo steps, so deleting asks first.
- **Randomize**: new tokens and shapes, with overdue kept a warm red and the accent away from it. Component styles, overrides and the typeface stay.
- **Shapes**: two layers behind the content, a line and a fill, are clipped; the component never is, so its focus outline stays whole. A triangle is only for checkboxes and week blocks, which hold no text.
- **Week blocks**: a block stands for a kind of task, so it has variants and no override. On a phone they are drawn at half height, as in Nightwire.
- **Touch**: shared heights can't go under 44px, and a checkbox of any size sits in a 44px button.
- **Preview tasks**: examples dated from today in Kuwait. They move on with the day if the page is open at midnight, and are never saved.
- **Light and dark**: check a design in each with Trail's theme selector. The preview follows the window's width, so check a phone's layout on a narrow window.
- **Responsive**: controls sit in a side panel from `lg:` up. Below that they use the shared layout's `mobile="drawer"`, an **exception** to the default bottom sheet: a sheet would cover the preview you are editing. On a phone, Controls, Reset and Randomize have their word under the icon, as in Motion Tuner.
- **Headings**: one visually hidden `<h1>`, "Nightwire Tuner". The large "Nightwire" in the preview is plain text.
- **Public page**: the Open Nightwire link shows only on the signed-in page.

## API
None.

## AI Usage
None.

## Key Dependencies
- Shared with Nightwire: `components/nightwire/` (theme, look, fonts, components), used unchanged
- Shared: `components/control-panel/*`, `components/ui/button`, `components/ui/slider`, `components/ui/native-select`

## Component Tree
```
NightwireTunerPage (page.tsx, server: checks access, passes PrototypeHeader)
└─ NightwireTunerPrototype (prototype.tsx: page layout, sr-only h1)
   └─ NightwireTuner (client: selection, scope, mode, shortcuts)
      └─ ControlPanelLayout (shared)
         ├─ stage: Toolbar, Layers, Preview
         │  └─ WeekStrip, ProjectFilter, TaskRow, Choice (components/nightwire)
         └─ controls: Element or Design system
            ├─ Inspector: ScopePicker, ShapeGrid, NumberRow, ChoiceRow, ColourRow
            └─ SystemPanel: LookList, SliderControl × 9, Typeface, CodeBlock
```

## Error Handling
- `sanitizeLook`, `sanitizeDesign` and `sanitizeSaved` clamp every number and drop anything unknown, so a stale or corrupt value never reaches the page. Colours are token names or `#rrggbb` only, which is what makes the generated style sheet safe.
- If storage is unavailable, the design lasts for the session in that tab.
- The clipboard is missing on a plain-HTTP network address. Copy then says so, and one click selects the text.

## File Structure
```
nightwire-tuner/
├─ page.tsx, prototype.tsx, metadata.json, HOW_IT_WORKS.md
├─ nightwire-tuner.tsx   selection and layout
├─ types.ts              Style, Scope, Design, Doc
├─ data.ts               presets, labels, token sliders, preview tasks
├─ elements.mjs          elements, variants, their selectors and shipped values
├─ design.mjs            reading, writing, sharing and checking styles
├─ css.mjs               design → CSS; the selection's outlines
├─ history.mjs           undo and redo
├─ random.mjs            Randomize
├─ use-design.ts         the saved document and its history
├─ use-inspected.ts      the element's variant, size and contrast, read from the page
├─ toolbar.tsx, layers.tsx, preview.tsx, preview.module.css
├─ inspector.tsx, scope-picker.tsx, shape-grid.tsx, property-rows.tsx
├─ system-panel.tsx, look-list.tsx, code-block.tsx, pick-button.tsx
└─ look.test.mjs, workbench.test.mjs
```
