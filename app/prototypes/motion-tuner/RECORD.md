# Motion Tuner: record

## Purpose
A tool for choosing how something on screen should move: pick a feel, shape the easing curve while a card moves with it, compare two curves, save the ones worth keeping and copy the code.

It is also Trail's example prototype: the one that follows every rule in the brief (D-01).

## Problem or question
Can a designer choose an easing by watching it on something familiar, instead of picking a named preset and guessing?

This question was written in January 2027, from what the prototype does. It was not written down before the prototype was built, and nobody outside the project has confirmed it is a problem they have.

## Requested by
Not asked yet. No colleague or team asked for it. The owner chose it on 17 December 2026 as the first prototype (D-01), because the brief needed one example that follows every rule.

## Success test
None was set when it was built.

Proposed, not yet agreed by the owner: a designer who has not seen it picks a feel, changes the curve, and leaves with code they would use, without help. Nobody has been observed doing this.

## Stage
**Working prototype**

It runs in Trail on the computer Trail is built on. It is not deployed: nothing in Trail is hosted.

## What exists
- A curve editor: drag the two handles or use the arrow keys, or type the four values and the duration.
- Presets named by how a movement feels, and a card that moves with the curve on real interface examples.
- Two curves side by side, to compare one with what browsers do by default.
- Undo for this visit, and saved curves kept in this browser.
- The code for the curve, with its own Copy.
- Reset and Randomize. Randomize never overshoots; the manual controls allow it.
- Client-only: no server, no account. Settings are kept in the browser.

Not built: spring controls.

## Decisions
- **D-01 (owner, 17 December 2026):** Motion Tuner is the first prototype. One object and easing controls; springs later.
- **D-11:** its controls are an in-flow drawer on phones, not the bottom sheet every other prototype would get, because the thing being tuned must stay in view.
- **D-12:** Randomize never overshoots or bounces; manual curves may go from -0.5 to 1.5.
- **C-31 (proposed, awaiting the owner's review):** one Undo for every change, saved curves that Reset leaves alone, and words under the icons on its phone buttons.

## Guided review
Review Mode has a plan of three scenarios and six tasks:

1. Pick how a movement should feel.
2. Compare and keep a curve.
3. Take the code.

Curves saved during a review stay in Motion Tuner in this browser. Its example cards are stand-ins: tuning changes nothing in the other prototypes.

Findings reach this record by hand. After a review, copy its summary as Markdown, read it with the owner, and add only what was agreed under Iterations, as a dated entry. A finding is one person's observation until then: it is not a verified defect, and it does not change the stage.

## Iterations
### 2026-12-17 Foundation
- Built as Trail's first prototype, on the day it was chosen (D-01): one object, presets, duration and curve controls, replay, Reset and Randomize.
- First committed on 19 December 2026, with the rest of Trail's foundation, and merged that day (pull request #1).

### 2026-12-22 Fixes from the emulated phone check
- Given a page heading for screen readers, and a slider that answers a press anywhere in its 44px row.
- Learned: a wrapper can be 44px tall while the control inside it is 4px. The check now presses off-centre.

### 2026-12-29 An easing workbench
- The curve became something to shape by hand, shown on real interface examples, with a comparison, a first-visit explanation and Copy for the values.

### 2026-12-30 Undo and saved curves
- Undo, saved curves, words on the phone buttons, and a duration field that reads a thousands comma.

### 2027-01-01 Record started
- This record was written from the code, the decisions and the commit history. No review by a person outside the project has been recorded yet.

## Next action
No decision has been made about Motion Tuner's future.

- Owner: agree or replace the success test above.
- Then: one guided review by someone who has not seen it, and the agreed findings added here.
