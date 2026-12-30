# Post-demo roadmap

**Proposal, not approved work.** Written 29 December 2026 against `main` at `cd75da1`. Nothing here should start before the demonstration on 31 December. The owner decides what moves into [ROADMAP.md](../ROADMAP.md).

**Since then,** the 31 December release has done these, so they are no longer proposals: diagram lines that join, Stockroom's attention card, free times shown at rest, the gallery's first screen, Motion Tuner's description and a crash page. The prototype called Meeting Room below is now shown as Atrium. The rest of this document is as it was written.

## The short version

Trail has proved that good prototypes can be built quickly. It has not yet proved that they help anyone at HAAC decide something. Two things are missing:

1. **Nobody but the owner can open it.** It runs on one computer.
2. **Nothing records what was learned.** Each prototype explains how it works, but not what question it answers, who asked, or what was decided.

So the next phase should be short on new features:

- **First,** fix five small things and cut the cost of testing.
- **Then,** build one prototype that a HAAC colleague asked for, and record the decision it led to. This is the recommended next experiment, ahead of the Component Observatory.
- **In parallel,** get a decision on hosting. It is the largest gain and it waits on approvals, not code.

## 1. Earlier findings, reconsidered

| Finding | Verdict | Why |
|---|---|---|
| "How it works" diagrams don't join up | **Fix first** | On all five pages. The page font has no line-drawing characters, so a wider font fills in: 11.4px against 7.2px for a letter. A font change for diagrams fixed it in a test browser |
| Stockroom's hierarchy | **Fix in part** | "10 need attention" is a button that looks like a plain figure. Make it look pressable. Leave the demo notice where it is: it is short and honest |
| Meeting Room's closed message on a phone | **Low priority** | It says "closed" three ways, but **Book this room** still works and opens the next free day. The screens follow Atrium, so check there before changing the wording |
| Gallery at 1280 × 800 | **Worth fixing** | The first card starts 550px down, and its description is cut off. The gallery's job is to show prototypes |
| Motion Tuner's gallery description | **Fix alongside something else** | It is out of date, but one sentence doesn't justify its own pull request and test run |
| Interactive states and consistency | **Mostly sound** | Focus and selected states match. The different looks of Meeting Room and Nightwire are deliberate. The real gap is in Meeting Room, below |
| Mobile, accessibility, themes | **Good, with gaps in proof** | A one-off measurement of the five prototypes' opening screens and one Stockroom product panel, at two widths and in both themes, found no real contrast failure. Nobody has yet used Trail on a physical phone, in Safari or with a screen reader |

### New: Meeting Room's free times are invisible

On desktop and tablet widths, a free half hour looks like empty space. Its time and plus sign appear only when it is pointed at or focused (`calendar-grid.tsx:309`). On a tablet there is no pointing, so nothing shows that the space can be pressed. Several bookings also lack a pressed state for touch.

This matters more than the closed message: it hides the app's main action, and it breaks Trail's own rule against hover-only interactions. **Book a room** still works, so nobody is stuck.

## 2. What we have overlooked

| Gap | Evidence |
|---|---|
| **No recorded outcome** | No prototype states the question it was built to answer, or what was decided |
| **No recorded HAAC need** | No document in the repository mentions HAAC or a request from one of its teams |
| **Testing costs too much** | The last full run took about 23 minutes. Browser checks were 19 of them, and Stockroom's alone took 14, even though the change was to Motion Tuner |
| **No crash page** | There is no `error.tsx`. If a prototype crashes, the visitor gets the framework's default message, with no way back to the Gallery |
| **Contrast is barely checked** | Automatic text contrast checks cover the Gallery and sign-in, and one label in Stockroom. The rest passes today, but nothing would catch a regression |
| **Demo state is uneven** | Stockroom and Meeting Room can be reset. Nightwire can't bring its sample tasks back |
| **Documents have drifted** | ROADMAP.md says M4.3 and M4.4 are not started; both are merged. PR #24, which corrects that, is still open. HANDOVER.md describes four prototypes |

Performance isn't on this list. Nothing in this review pointed to a problem, and it hasn't been measured on a real network. Measure it once Trail is hosted.

## 3. The next experiment

**The Component Observatory has no written definition in the repository.** For this comparison it is taken to mean a live catalogue of Trail's components, showing their states and where they are used.

| Option | Different from what exists? | Effort | Feasible? | Useful to HAAC |
|---|---|---|---|---|
| **Component Observatory** | Partly. Similar catalogue tools exist | Large | Yes, but there is little to observe: 7 shared interface components, and Meeting Room uses none of them | Low. It serves people building Trail |
| **Integrated design-system playground** | Little. Nightwire Tuner and Motion Tuner already cover much of it | Large, and it changes shared code | Risky: it would tie together looks that are separate on purpose | Low to medium |
| **Interaction and accessibility lab** | Yes, as a teaching tool | Medium | Yes | Medium. Its best part is worth more as automatic checks (item 2.4) |
| **A requested prototype, with its decision recorded** | Yes. It is the one thing Trail hasn't tried | Medium | Yes. It needs a willing colleague, not new technology | **High. It starts from their problem** |

### Recommendation: the requested prototype

The first three options look inward. Trail already has two tools for designers, and a third would show the same skill again. The untested question is the one that decides Trail's future: **can a colleague's problem become something they can try within days, and does trying it change what they do?**

This is already step M4.5 in ROADMAP.md. What's new here is putting it ahead of any other prototype and adding a recorded decision.

**How it would run**
1. **Choose the request.** It should come from one named person, happen at least weekly, be explainable in two sentences, and work on invented data. Turn down anything that needs live systems or personal data.
2. **Write the question first.** For example: "Would seeing X on one screen save the team Y?"
3. **Build it** through the normal process, with one main task and no extras. Record the time from request to first use.
4. **Watch the person use it** for 15 minutes. Give them a task, not a tour.
5. **Record the decision:** take it further, change it, or stop. Stopping is a good result if the reason is clear.

**It succeeds if** the colleague finishes the task without help, a decision is written down, and the time taken is known.

**If no request arrives within two weeks of asking,** don't fill the gap with the Observatory. Ask why: that answer says more about Trail's future than another internal tool.

**Ask on Thursday,** at no risk to the demo: *"What does your team do every week that takes longer than it should?"*

**When to reconsider the Observatory:** when about ten prototypes exist, or when the same shared component has had to be fixed in three places.

## 4. Roadmap

Size: **S** is part of one pull request, **M** is one pull request, **L** is several. "Architecture" says whether the structure of Trail changes.

### Until 31 December: change nothing

Rehearse once on the real computer. In Meeting Room, move the pointer over a free time so that its label appears before you press it.

### Phase 1: immediate fixes (from Sunday 3 January)

Group these into two pull requests, to save test minutes: **1.1 and 1.2 first**, because they make every later change cheaper, then the rest.

| # | Item and problem | User impact | Size | Depends on | Priority | Architecture |
|---|---|---|---|---|---|---|
| 1.1 | **Run Stockroom's long checks only when they matter.** They take 14 minutes on every change | Indirect: faster, cheaper changes | M | Owner's agreement on the rule below | High | No, CI only |
| 1.2 | **Steady the Stockroom check that crashed a run.** It uses a filter before the page has settled (`stockroom-reliability-checks.mjs:672`) | Indirect: fewer wasted runs | S | None | High | No |
| 1.3 | **Fix the diagrams,** and check that a line character is as wide as a letter | High for anyone reading how a prototype works | S | None | High | No, one shared component |
| 1.4 | **Show Meeting Room's free times** at rest, quietly, and add the missing pressed states | High: the main action becomes visible | S | Compare with Atrium first | High | No |
| 1.5 | **Correct the documents:** close or update PR #24, bring ROADMAP and HANDOVER up to date, add the demo guide, correct Motion Tuner's description | Medium: a newcomer can trust them | S | None | Medium | No |

**The rule for 1.1:** run the full Stockroom set when a change touches Stockroom, its API, shared code (`components/`, `lib/`, `proxy.ts`, global styles), dependencies or the checks themselves. Otherwise run its short set. If unsure, run everything. Also run everything before a release. This saves up to 14 of about 23 minutes on an unrelated change. Splitting the work into parallel jobs would finish sooner but wouldn't reduce the minutes billed.

### Phase 2: high-impact experience improvements

| # | Item and problem | User impact | Size | Depends on | Priority | Architecture |
|---|---|---|---|---|---|---|
| 2.1 | **Bring the Gallery's first card into view.** Tighten the introduction and put the tags on one line with the search. Target: first title and description visible at 1280 × 800 | High: everyone starts here | S | None | High | No |
| 2.2 | **A crash page with a way back.** Say what happened, offer Try again and the Gallery | High when it happens, which should be rarely | S | Check how it fits the access rules | High | Small: one new error page |
| 2.3 | **Make Stockroom's figures look pressable** | Medium: leads people to the best feature | S | None | Medium | No |
| 2.4 | **Check contrast on every prototype,** in both themes. The tool must learn to read Nightwire Tuner's layered buttons, which it now misreads | Indirect: protects everyone's readability | M | 1.1, so it doesn't add to a slow run | Medium | No |
| 2.5 | **Restore Nightwire's sample tasks,** so every demo can start clean | Medium for presenters and first-time visitors | S | None | Medium | No |

### Phase 3: the next experiment

| # | Item and problem | User impact | Size | Depends on | Priority | Architecture |
|---|---|---|---|---|---|---|
| 3.1 | **Question and outcome.** Add a short section to each `HOW_IT_WORKS.md`: the question, who asked, what was decided. For today's five, "not asked yet" is an honest answer | High: Trail starts to show results, not only apps | S | Owner agrees the wording | High | No. The page already shows any section |
| 3.2 | **The requested prototype,** as in section 3 | High: the first one built for a real request | M | A colleague's request; 3.1 | **Highest in this phase** | No |
| 3.3 | **One session on real devices:** a phone, Safari and a screen reader, across the main task in each app | High: the largest untested risk | M | A phone on a trusted network, a Mac or iPhone | High | No |

### Phase 4: share it (waits on approvals)

These are M4.1, M4.2 and the trial in ROADMAP.md. The approvals can be requested straight after the demo.

| # | Item and problem | User impact | Size | Depends on | Priority | Architecture |
|---|---|---|---|---|---|---|
| 4.1 | **Prepare for hosting:** container, security headers, limits on Stockroom's data, hosted checks | None until deployed | L | Owner's approval of the pull request | High once hosting is likely | **Yes:** how Trail is run |
| 4.2 | **Host one instance** | Very high: colleagues can open a link | M | Supervisor's agreement, a company account, a rate-limiting decision, credentials | High | **Yes:** from local to hosted |
| 4.3 | **A trial with 2–3 colleagues,** and an independent security review | High: first outside evidence | M | 4.2 for the trial. The review needs only a reviewer | High | No |
| 4.4 | **A preview link for each change** | Medium: review without a developer's computer | L | 4.2 | Medium | **Yes:** adds deployment to CI |

### Order and stopping points

```
Demo ──► Phase 1 ──► Phase 2 ──► Phase 3: requested prototype ──► decide
  │                                        ▲
  ├──► ask for a request ──────────────────┘
  └──► ask for hosting approval ──► Phase 4 (when approved)
```

- **After Phase 1:** has the usual test run become shorter? If not, fix that before adding anything.
- **When a request arrives,** start Phase 3 even if Phase 2 isn't finished. Only 2.1 and 2.2 are worth finishing first.
- **After Phase 3:** did the prototype lead to a decision? If not, change how requests are chosen before building another.

## 5. What not to build yet

| Not yet | Why | What would change that |
|---|---|---|
| Component Observatory or design-system playground | They serve Trail's makers, and there are too few shared components | About ten prototypes, or repeated fixes to the same component |
| A shared message or dialog component | Three apps have their own message, but they behave differently: one offers Undo, one belongs to Atrium's look | A fourth prototype needs the same behaviour |
| One look for every prototype | Trail's identity is its frame. A prototype's own character is allowed on purpose (D-19) | Nothing foreseen |
| Synchronised styles or motion across apps | It would couple prototypes that are independent by design | A real product built from several of them |
| Accounts, a database, in-app creation | Outside the assignment (D-18) and unproven | The supervisor's decision after a trial |
| Comments, ratings or analytics | With two or three users, a conversation tells you more | A trial too large to talk to everyone |
| More features in the five existing apps | They already make their point. New depth adds testing cost, not evidence | A finding from watching someone use one |
| Public pages, preview images and videos | Nothing is public. The video stays mandatory for anything that becomes so (R22) | The owner asks to publish a specific prototype |

One small tidy-up needs no plan: Nightwire and Stockroom hold identical copies of `use-media-query.ts`. Merge them the next time either is changed.

## 6. Proposed backlog: the first three initiatives

These turn phases 1 to 3 into work that can be picked up. Nothing starts before the presentation, and each pull request still needs the owner's approval.

### Decisions by the owner, 29 December 2026

| Decision | Outcome |
|---|---|
| **Selective Stockroom checks** | Approved, with the safeguards in Initiative 1. Not to be built yet |
| **Meeting Room's free times** | Approved. Trail's version may improve on Atrium's, as a deliberate difference |
| **Finding a real HAAC workflow** | Approved. Ask the supervisor for introductions to two or three colleagues |
| **Component Observatory** | Stays deferred |

**The rule for any future experiment:** it needs an identified user, a documented problem and a measurable outcome. Trail won't add a prototype just to have more of them.

| Order | Initiative | Pull requests | Can start |
|---|---|---|---|
| **1** | Affordable, reliable checks | 1 | Sunday 3 January |
| **2** | Show what can be pressed, and draw diagrams properly | 2 | After 1, or before it if the supervisor raises one of these points |
| **3** | One prototype for a real HAAC workflow | 1, plus a decision | When a confirmed problem passes the test below. Ask for introductions on Thursday |

**Why this order.** Initiative 1 is the smallest and makes the other two cheaper and safer. Initiative 2 has the most visible benefit and depends on nothing, so the two can swap. Initiative 3 is the most important, but it needs a person outside the project, so the asking starts first and the building last.

### Initiative 1: affordable, reliable checks

**Problem.** Every change pays for all of Stockroom's checks. In the last successful run its 162 basic checks took about 15 seconds, and its 610 reliability checks took 844. One of the reliability checks also crashed an earlier run of the same code, which stopped everything after it.

**User benefit.** Indirect. Fixes reach people sooner, and limited CI minutes go to changes that need them.

**Affected.** `scripts/check-ui.mjs`, `scripts/lib/stockroom-checks.mjs`, `scripts/lib/stockroom-reliability-checks.mjs`, `.github/workflows/ci.yml`. No application code.

**The policy (approved).** It replaces the shorter rule in phase 1.

| Level | What runs | When |
|---|---|---|
| **Basic** | Stockroom's basic checks, with everything else in `check:ui` | Every pull request that runs browser checks |
| **Deep** | The 610 reliability checks as well | Any change in the list below, and any change that is broad or can't be classified |
| **Full** | Everything, with nothing skipped | Always before a release or a demonstration |

These changes always run the deep checks:

| Kind of change | Where it is today |
|---|---|
| Stockroom | `app/prototypes/stockroom/`, `app/api/stockroom/` |
| Shared components and code | `components/`, `lib/` |
| Global styles and layout | `app/globals.css`, `app/layout.tsx` |
| Navigation | `components/gallery-link.tsx`, `prototype-header.tsx`, `site-header.tsx` |
| Sign-in and access | `proxy.ts`, `lib/access/`, `app/login/`, `app/api/auth/` |
| Dependencies and settings | `package.json`, `package-lock.json`, `next.config.ts`, `tsconfig.json` |
| Browser setup and shared test helpers | `scripts/`, `.github/workflows/`, except the one case below |

The deep checks are skipped only when **every** changed file is confidently unrelated: another prototype's own folder, its thumbnails, its own check file (such as `scripts/lib/motion-tuner-checks.mjs`, which only `check-ui.mjs` uses), or documents. That list names what is safe to skip, not what is risky, so a new or forgotten path runs everything.

**Dependencies.** No new packages. The workflow already fetches the base commit it needs to compare with.

**Complexity: small to medium.** The reliability checks are one call at the end of `stockroomChecks`, so they can be skipped without splitting anything.

| Risk | How to limit it |
|---|---|
| A change breaks Stockroom while its long checks are skipped | Skip only on a clear list of safe paths. Anything unknown runs everything |
| A skipped run looks like a full one | Print what was skipped and why, in the final line |
| A long gap without a full run | Run everything before each release or demo |

**Sequence**
1. Fix the crash. `visit()` can return while the page still holds a hidden second copy of the Category menu. The file's `manage()` helper already avoids this by finding the menu by its role. Do the same at line 672 and wherever else a check uses the menu straight after loading.
2. Add an option to `check:ui` that leaves out the reliability checks. **The default stays everything.**
3. In CI, compare the changed files with the base and use the option only when every file is on the safe list.
4. Add the full run to the steps before a release or demonstration.
5. Record the policy in CLAUDE.md and DECISIONS.md.

**Accepted when**
- `npm run check:ui` with no options still runs every check.
- A change only to Motion Tuner's folder skips the 610 reliability checks, keeps the 162 basic ones, and says so.
- One example from each row of the policy's list runs the deep checks.
- A change that mixes a safe path with any other path runs the deep checks.
- A path on neither list runs the deep checks, and so does a failure to work out what changed.
- The steps before a release or demonstration require a run with nothing skipped.
- With the hidden copy forced to stay on the page, the old line fails and the new one passes.
- Browser checks on an unrelated change take under 7 minutes, against 19 now.
- The "Checks" job keeps its name, since merging depends on it.

### Initiative 2: show what can be pressed, and draw diagrams properly

**Problem.** Three places hide something useful: Meeting Room's free times look like empty space, Stockroom's three figures don't look like buttons, and the diagrams on every "How it works" page don't join up.

**User benefit.** People find the main action without being told, on a tablet as well as with a mouse. Colleagues can read how a prototype is built.

**Affected**

| App | Files | Change |
|---|---|---|
| Meeting Room | `calendar-grid.tsx`; pressed states in `booking-block.tsx`, `my-bookings.tsx`, `mobile-schedule.tsx`, `app-bar.tsx` | Show free times at rest; answer a touch |
| Stockroom | `overview.tsx` | Make the figures look pressable |
| All five "How it works" pages | `components/prototype-doc/markdown-view.tsx` | A font for diagrams whose lines and letters are equally wide |
| Motion Tuner | `metadata.json` | Correct the description |

**Component consistency: agree on behaviour, not on looks.** Every prototype keeps its own style but follows four rules:
1. Something that can be pressed looks pressable before it is pointed at.
2. Every hover change has a matching pressed change.
3. Selected and focused look different from each other.
4. A label never appears only on hover.

This needs no shared component. Meeting Room breaks rules 1, 2 and 4; Stockroom's figures break rule 1.

**Meeting Room: a deliberate improvement (approved).** Trail's version may show free times better than Atrium does. This is an improvement made in the prototype, not an exact copy of Atrium's interface, and it must be described that way in Meeting Room's `HOW_IT_WORKS.md` and in the demo guide.
- **What changes:** how a free time looks before it is touched, and how it answers a press.
- **What doesn't:** the booking logic. Which times are free, the booking rules, the form, cancelling and the stored data stay as they are.
- **Hover may add detail but never carry the message.** Someone using touch must be able to tell which times are free without it. The phone layout, below 640px, already lists free times as buttons and must keep doing so. The gap is the calendar shown on wider touch screens, such as tablets.

**Dependencies.** None. A look at Atrium's own calendar is useful for describing the difference, but its approval isn't needed.

**Complexity: small.**

| Risk | How to limit it |
|---|---|
| Labels in every free half hour make the calendar busy | Try a quiet plus sign first, with the time on hover, focus and press. Judge it on a full day and an empty one |
| Someone takes the prototype for an exact copy of Atrium | Say in its documentation and in the demo that this part is Trail's own improvement |
| A visual change alters booking by accident | Leave `bookings.mjs` and its tests untouched |
| The diagram font differs between computers | Use a list of system fonts, and check the widths rather than the font's name |

**Sequence**
1. **Pull request A, Meeting Room:** choose the resting look from two options, add the pressed states, and record the improvement in its `HOW_IT_WORKS.md`. With Initiative 1 done, this skips Stockroom's long checks.
2. **Pull request B, the rest:** diagrams, Stockroom's figures and Motion Tuner's description. It touches shared code and Stockroom, so it runs everything once.
3. Bring the demo guide up to date: remove the notes about hidden free times and broken diagrams.

**Accepted when**
- On a 768px-wide touch screen, a person who hasn't seen Meeting Room can point to a free time without help.
- At 375px and 768px, with touch and no hover, every free time can be identified and pressed.
- `bookings.mjs` and its tests are unchanged, and the existing booking checks pass.
- `HOW_IT_WORKS.md` says that showing free times this way is Trail's improvement on Atrium.
- A free time's resting cue has at least 3:1 contrast, in both themes. Times that are past or taken show no cue.
- The keyboard still moves between free times, and each keeps its spoken name.
- In Meeting Room and Stockroom, every control with a hover change has a pressed one.
- Stockroom's figures show they can be pressed at 375px and 1280px, without using the signal colour.
- On all five pages, a line-drawing character, an arrow and a letter measure the same width. An automatic check fails if they don't.
- Thumbnails of changed first screens are new and have been looked at.

### Initiative 3: one prototype for a real HAAC workflow

**Problem.** Trail has five good prototypes and no evidence that one has helped a HAAC team decide anything.

**User benefit.** A colleague can try an answer to their own problem before anyone pays to build it. The supervisor gets a real result to judge Trail by.

**Should this be the Component Observatory instead?**

| Question | HAAC workflow | Component Observatory |
|---|---|---|
| Who asked for it? | A named person, or it doesn't start | Nobody outside the project, as far as is recorded |
| What would it teach us? | Whether Trail helps people decide | Whether components can be displayed, which is already known |
| Is there enough material? | Yes, once a request exists | Little: 7 shared components, and Meeting Room uses none |
| How would we know it failed? | The colleague can't use it, or no decision follows | Hard to say |
| Main weakness | Waits on another person | Easy to start, so tempting |

**Decision: the HAAC workflow.** The Observatory stays deferred. Its one advantage is that it can start at any time, and that isn't a reason to build it.

**Who to talk to (approved).** Ask the supervisor to introduce two or three colleagues who regularly deal with repetitive or inefficient work. Possible areas:
- administration
- operations
- facilities
- meeting coordination
- inventory or procurement
- training or programme coordination
- IT

**These are places to ask, not findings.** Nobody has confirmed that HAAC has each of these teams, or that any of them has a problem Trail could help with. Don't name a team or a problem in a plan, a prototype or a presentation until someone there has confirmed it.

**What to ask the supervisor:** *"Could you introduce us to two or three colleagues who regularly deal with repetitive or slow work? We'd like 15 minutes with each, to understand the work before we build anything."*

**Choosing the problem.** It must pass all seven:
1. One identified person has the problem, has confirmed it, and will give two more 15-minute sessions.
2. It happens at least weekly.
3. It fits in two sentences.
4. It works on invented data, with nothing personal or confidential.
5. It has one main task that a person can finish in under two minutes.
6. Someone can act on the answer.
7. The result can be measured, against how the work is done today. For example: minutes taken, steps, or mistakes.

**Questions for the colleagues**
- "Show me the last time you did this. What happened first?"
- "What does your team do every week that takes longer than it should?"
- "Where do you keep a spreadsheet because no tool fits?"
- "Which of the five would your team use, and what would stop them?"

The last one matters: a request may turn out to be a change to Meeting Room or Stockroom. That counts, and may be quicker than a new prototype.

**Affected.** A new folder in `app/prototypes/`, or one existing app. Its entry number and thumbnails. An API under `app/api/<slug>/` only if people need to see each other's changes. No shared component changes.

**Dependencies.** Introductions from the supervisor; a confirmed problem that passes; the owner's approval; a way for the colleague to try it. Until Trail is hosted, that means sitting at the owner's computer.

**Complexity: medium.** The building is familiar. The uncertainty is in finding the right problem.

| Risk | How to limit it |
|---|---|
| No problem is confirmed | Ask for two more introductions. After two weeks, stop and report why. Don't build a substitute |
| The request grows | One main task. Everything else goes on a "not now" list the colleague can see |
| It needs live systems or personal data | Turn it down, or show it on invented data |
| We hear what we hoped to hear | Ask about the last time it happened, not whether an idea sounds good. Write down their words before our own |
| People are polite rather than honest | Give a task and watch. Don't ask whether they like it |

**Sequence**
1. On Thursday, ask the supervisor for the introductions.
2. Talk to each colleague for 15 minutes. Write down the problem in their own words and how they do the work today.
3. Test each problem against the seven points. Choose one, or none.
4. Record the user, the problem, today's measure and what a "yes" and a "no" would look like, before any design. **The owner approves this before building starts.**
5. Sketch the one task and show it to the colleague: their first session.
6. Build it with the normal process, and note the time from request to first use.
7. Watch them do the task and measure it: their second session.
8. Write down the decision in its `HOW_IT_WORKS.md`, and tell the supervisor.

**Accepted when**
- The user's role, the confirmed problem, today's measure and the question were written down before building began. A name is used only if they agree.
- The prototype passes all of Trail's usual checks.
- The colleague finished the main task without help, or it is recorded where they stopped.
- The result was measured the same way as today's work, and both numbers are recorded.
- The time from request to first use is recorded.
- A decision is recorded, with its reason: take it further, change it, or stop.

### Left out of the first three

The Gallery's first card, the crash page, wider contrast checks and Nightwire's sample tasks stay in phase 2. Each is worthwhile, but none blocks these three. Take the crash page first if there is spare time, and before anyone outside the project uses Trail alone.

### Still open

- Which two or three colleagues the supervisor can introduce.
- Which of two resting looks Meeting Room's free times should have. The owner chooses when both can be seen.

## How this was checked

- **Read:** the code, checks and documents on `main`.
- **Measured:** test times from the last successful CI run (52563077562, second attempt), and text contrast once in Chromium.
- **Judged by eye:** 24 screenshots at 1280px and 375px.
- **Not done:** no interviews, no physical devices, and no research with HAAC staff. The ratings of usefulness to HAAC are judgement, and the requested prototype is meant to replace them with evidence.
- **Principles used:** WCAG 2.2 for contrast; visible cues for anything that can be pressed; share code only once a real pattern repeats; test the riskiest assumption first.
