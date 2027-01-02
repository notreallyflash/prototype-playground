# Nightwire Tuner: record

## Purpose
A visual workbench for Nightwire's real components: press an element in a live preview, change its shape, text, colours, spacing, border and effects, and see it at once. Theme settings and shared shapes carry into Nightwire; the rest stays in the workbench and can be exported as CSS.

## Problem or question
Not asked yet. No document records the question Nightwire Tuner was built to answer.

What it shows, as a matter of fact: that one prototype's design system can be edited on its real components, without code, and that another prototype follows live (C-20, C-26).

## Requested by
Not asked yet. No colleague or team asked for it. It was added on 24 December 2026; the owner asked for the workbench it became on 29 December (C-26).

## Success test
None was set when it was built.

Proposed, not yet agreed by the owner: someone who has not seen it selects a component, changes it for all of its kind and then for one element only, and can say which of their changes Nightwire will show.

## Stage
**Working prototype**

It runs in Trail on the computer Trail is built on. It is not deployed.

## What exists
- A live preview of Nightwire's components, a Layers list and an element menu, each a way to select.
- A change can apply to every component of a kind, to one variant, or to one element.
- Presets, saved looks, a random look, Undo and Reset.
- Changes counted from the look a design started from (C-35).
- CSS export of what stays in the workbench.
- Everything kept in this browser. Nightwire's tasks are never touched.

Not built: sharing a look with another person or another browser, other than by exporting CSS.

## Decisions
- **C-20 (proposed, awaiting the owner's review):** the tuner writes one saved look; Nightwire only reads it, and works without the tuner.
- **C-26 (proposed):** component styles are a separate saved document layered over the kit, which is unchanged. Shared shapes go to the look, so Nightwire follows those; the panel says the rest stays in the workbench.
- **C-35 (the owner asked for the fix):** a design remembers the look it started from; changes are counted from it and reset to it.

## Guided review
Review Mode has a plan of three scenarios and seven tasks:

1. Select and change a component.
2. Change one element only.
3. Work with whole looks.

A look changed during a review changes how Nightwire looks in this browser, until Reset. Saved designs stay in this browser.

Findings reach this record by hand. After a review, copy its summary as Markdown, read it with the owner, and add only what was agreed under Iterations, as a dated entry. A finding is one person's observation until then: it is not a verified defect, and it does not change the stage.

## Iterations
### 2026-12-24 Built
- Added as an editor for Nightwire's colours, glow and typeface, then extended the same day to each component's shape and size.
- Fixed the same day: looks could be lost.

### 2026-12-29 A visual workbench
- Select an element in the preview and change it for all, for a variant or for that one.

### 2026-12-30 Said what carries over, and remembered where a design started
- The description now says which changes reach Nightwire and which are preview-only.
- With a preset chosen, a component already read as "1 change", and resetting it undid the preset. Fixed (C-35).
- Still open: a design saved before that fix has no starting look stored.

### 2027-01-01 Record started
- This record was written from the code, the decisions and the commit history. No review by a person outside the project has been recorded yet.

## Next action
No decision has been made about Nightwire Tuner's future.

- Owner: say what question Nightwire Tuner should answer. A general design-system playground was considered and deferred (post-demo roadmap, 29 December 2026).
- Then: one guided review by someone who has not seen it, and the agreed findings added here.
