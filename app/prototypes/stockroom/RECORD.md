# Stockroom: record

## Purpose
Inventory for a small team: see what is running out, record deliveries, shipments, corrections and stocktakes, and keep the catalogue tidy. It runs on invented demo data behind its own API.

## Problem or question
The question it was built to answer was about Trail, not about stock: does a second prototype, unlike the first in every way (records, an API, validation, every request state), fit the same platform without bending it? (D-20)

As a product question, "would a small team keep its supplies this way?", it has not been asked of anyone.

## Requested by
Not asked yet. No colleague or team asked for it. The owner accepted it on 21 December 2026 as the next major prototype (D-20).

## Success test
For the platform question, the test was set beforehand: build it under the project's rules and record every shared change it needed. It was built and merged on 22 December 2026, and the shared changes it needed are listed under D-20. They were small: a unit-test runner, a wait in thumbnail capture, and a change to the build-test fixtures.

For the product question, none was set. Proposed, not yet agreed by the owner: someone who has not seen it finds what needs reordering and records a delivery without help.

## Stage
**Working prototype**

It runs in Trail on the computer Trail is built on. It is not deployed, and it is not an inventory system: its data lives in the server's memory and is lost on a restart.

## What exists
- A first card that counts what is out or running low, and lists exactly those products, most urgent first.
- A product's level, days left, suggested reorder, 30-day chart and history.
- Recording Received, Shipped, Adjusted and Counted, with the result shown before saving.
- Search, filters and sorting that the page's address remembers.
- Adding and editing products and categories, and a reset of the demo data.
- 60 invented products with 90 days of history, shared by everyone signed in. Prices are illustrative, in Kuwaiti dinars.
- An API behind the sign-in gate. A level is never stored: it is the sum of a product's movements. A retry is counted once, and a stocktake made on an out-of-date level is refused.

Not built, on purpose (D-20): deleting products or categories, names in the history, import and export, durable storage. Products and categories have no upper limit yet.

## Decisions
- **D-20 (owner, 21 December 2026):** Stockroom is the next prototype, on shared in-memory demo data, labelled as temporary.
- **D-19, applied here:** a status is a word and a shape. Only Out is red. The signal colour is never a status.
- **D-21 (owner):** every change must come from Trail's own address. Stockroom was the first prototype with changes to protect.
- **C-23 (proposed):** a request's id belongs to what the person meant to do, so a retry after a lost answer is recorded once.
- **C-30 (proposed):** the first screen leads with what needs attention, with a visible Review.
- **C-34 (owner set the standard):** Kuwait time and Kuwaiti dinars.

## Guided review
Review Mode has a plan of three scenarios and six tasks:

1. See what needs attention.
2. Record a delivery.
3. Find a product.

Stockroom's demo data is shared by everyone signed in. What is recorded during a review is seen by the others until someone resets the demo data or Trail restarts.

Findings reach this record by hand. After a review, copy its summary as Markdown, read it with the owner, and add only what was agreed under Iterations, as a dated entry. A finding is one person's observation until then: it is not a verified defect, and it does not change the stage.

## Iterations
### 2026-12-22 Built
- Nine workflows, the API, and every loading, error, empty and signed-out state.

### 2026-12-23 Plain-HTTP addresses
- An independent audit found that Record did nothing on a phone reaching Trail over the local network. Fixed.
- Learned: every check had run on this computer's own address, where the missing browser feature exists.

### 2026-12-29 Reliability, and a clearer first screen
- Stopped a delivery being recorded twice, input being lost and products being mixed up when answers arrive late or not at all.
- The first screen now leads with what needs attention.

### 2026-12-30 Kuwait
- Kuwait time and dinars; a table that uses a wider page.

### 2026-12-31 Sign-out while saving
- A delivery saved while Sign out is pressed keeps its confirmation if the sign-out fails.
- Still open: after a sign-out that works, Stockroom does not say afterwards what became of a delivery that was still being saved. It is counted once and is in the history.

### 2027-01-01 Record started
- This record was written from the code, the decisions and the commit history. No review by a person outside the project has been recorded yet.

## Next action
No decision has been made about Stockroom's future.

- Owner: agree or replace the product success test above.
- Then: one guided review by someone who has not seen it, and the agreed findings added here.
- Before it is shared more widely: a limit on products and categories (planned with the hosting work, which is not approved).
