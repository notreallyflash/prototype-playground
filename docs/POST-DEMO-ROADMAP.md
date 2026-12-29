# Post-demo roadmap

**Proposal, not approved work.** Written 29 December 2026 against `main` at `cd75da1`. Nothing here should start before the demonstration on 31 December. The owner decides what moves into [ROADMAP.md](../ROADMAP.md).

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

## How this was checked

- **Read:** the code, checks and documents on `main`.
- **Measured:** test times from the last successful CI run (52563077562, second attempt), and text contrast once in Chromium.
- **Judged by eye:** 24 screenshots at 1280px and 375px.
- **Not done:** no interviews, no physical devices, and no research with HAAC staff. The ratings of usefulness to HAAC are judgement, and the requested prototype is meant to replace them with evidence.
- **Principles used:** WCAG 2.2 for contrast; visible cues for anything that can be pressed; share code only once a real pattern repeats; test the riskiest assumption first.
