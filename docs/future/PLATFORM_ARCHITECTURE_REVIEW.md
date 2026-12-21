# Trail platform: product and architecture review

> **Future direction: outside the current assignment.** On 2026-12-21 the owner decided that Trail follows the supervisor's brief (D-18 in [DECISIONS.md](../DECISIONS.md)). Nothing in this document is a requirement, an accepted decision or planned work. It is kept as research for a possible later phase, which would need the supervisor's approval. Current scope: [SCOPE.md](../SCOPE.md).

**Status: future direction, not approved, not planned.** Written 2026-12-20 against `main` at `e253e77` and PR #6 at `3fe6064`. This document changes no decision in [DECISIONS.md](../DECISIONS.md) and no item in the roadmap.

**Revised 2026-12-21:** corrections R1 to R6 from the review in [PLATFORM_IMPLEMENTATION_PLAN.md](PLATFORM_IMPLEMENTATION_PLAN.md) have been applied here. Where the two documents differ, the plan is newer.

How to read the claims:

- **[Verified]**: checked in this repository, on GitHub, or in official documentation (linked).
- **[Tested]**: measured locally in this project. Local results don't prove production security.
- **[Assumption]**: an estimate or judgement that still needs checking.

Anything unmarked is a recommendation.

## Contents

1. [Executive summary](#1-executive-summary)
2. [Current state](#2-current-state)
3. [Target architecture](#3-target-architecture)
4. [Build-time, runtime and hybrid compared](#4-build-time-runtime-and-hybrid-compared)
5. [Recommended architecture and why](#5-recommended-architecture-and-why)
6. [The employee's journey](#6-the-employees-journey)
7. [Creation and lifecycle](#7-creation-and-lifecycle)
8. [Backend and AI execution](#8-backend-and-ai-execution)
9. [Workspace isolation and security](#9-workspace-isolation-and-security)
10. [Storage, registry, versions and previews](#10-storage-registry-versions-and-previews)
11. [UX and what makes Trail different](#11-ux-and-what-makes-trail-different)
12. [PR #6 and the existing components](#12-pr-6-and-the-existing-components)
13. [Compatibility with the supervisor's brief](#13-compatibility-with-the-supervisors-brief)
14. [Hosting, costs, risks and open decisions](#14-hosting-costs-risks-and-open-decisions)
15. [Phased roadmap](#15-phased-roadmap)
16. [Sources and experiment](#16-sources-and-experiment)

## 1. Executive summary

**The central question:** how can an employee with no programming knowledge create, test, modify, compare and manage a working prototype entirely inside Trail, while generated code stays contained and the platform stays maintainable?

**The answer:** the employee describes a problem in Trail and approves a short plan. Trail's backend starts a job, and an AI agent writes the code in a disposable sandbox. A separate, clean sandbox builds and tests the result. Trail stores it as a numbered version that never changes, and shows it in a locked-down frame served from a different domain. Every later change makes a new version, which can be tried, compared, restored or shared. The employee never needs code, Git or a terminal, and Trail itself is never rebuilt.

**Recommendations**

1. **Use a runtime platform for everything employees create.** Keep the build-time gallery only for a few prototypes maintained by developers. This is narrower than the proposed hybrid, which implies two equal systems: here there is one product path, plus a small built-in collection that shares its gallery and code contract.
2. **Start with browser-only prototypes.** The MVP produces static files with realistic mock data and no server code. This removes most of the security and hosting work, and both existing prototypes already fit it.
3. **Never run generated code on Trail's own domain.** This matters more than any other security choice here.
4. **Put the AI provider behind a small interface.** Claude Managed Agents is the suggested first provider, subject to a short trial and approval of its data terms.
5. **Require individual sign-in before anyone can create in the app.** A shared password can't support ownership, permissions, spending limits or an audit trail.
6. **Compete on learning, not code generation.** Trail should record the question, compare alternatives side by side and keep the decision.

**What has to happen first**

- **The supervisor must approve a change of scope.** The brief says: "New prototypes are always created by a coding agent, never from inside the app. Don't build a 'new prototype' button or a create API."
- **Finish the current assignment as it stands.** Handover is planned for Wednesday 23 December 2026 **[Verified]**, and the gate, the hosted preview, og:image and og:video aren't done. Propose the platform at handover; don't squeeze it in before.

Existing work survives. PR #6 is still worth merging: it completes a requirement of the current brief, and `prototype.tsx` becomes the contract the new platform builds on.

## 2. Current state

Trail today is one Next.js application. Prototypes are folders in the repository, compiled together.

```mermaid
flowchart LR
  Dev["Owner + coding agent"] -->|"edit folder, branch, PR"| Repo["GitHub repository<br/>app/prototypes/slug"]
  Repo --> CI["CI: metadata, lint, types,<br/>build, browser checks"]
  CI -->|"owner merges"| Main["main"]
  Main --> Build["next build<br/>compiles every prototype"]
  Build --> App["One Trail app, one origin"]
  App --> Gallery["Gallery<br/>fixed at build time"]
  App --> Protos["/prototypes/slug"]
  App -.->|"PR #6, not merged"| Public["/p/slug generated routes"]
```

| Area | State **[Verified]** |
|---|---|
| Foundation: Next.js 16, React 19, strict TypeScript, Tailwind tokens | Working (PRs #1 and #2) |
| Gallery with search, tags and theme-aware thumbnails | Working; contents fixed at build time (C-04) |
| Motion Tuner | Complete, about 450 lines |
| Purple Piano | Working, about 660 lines, uncommitted in its own worktree |
| Shared control panel, sliders, saved settings | Working |
| Metadata (seven fields), discovery, thumbnails | Working; invalid metadata fails the build |
| CI on every pull request | Working (PR #3); merging only when green is a manual rule (D-15) |
| `prototype.tsx` and generated public routes | Open in PR #6; checks pass; not merged |
| Password gate (D-06, D-16) | Designed, not built |
| Hosting (P-02) | Not chosen; nothing is deployed |
| Accounts, ownership, versions, jobs, database, AI calls | None |

### What it does well

- Prototypes are cleanly separated in code. The two existing ones import only a small set of shared pieces: the control panel, sliders, saved settings, button, header and small helpers. A prototype needs a small kit, not the whole application. **[Verified]**
- The quality rules (phone width, 44px targets, console errors) are checked automatically in a browser.
- Decisions are written down, so a change of direction can be reasoned about.

### What limits the new vision

- **Every prototype needs a commit, a review and a full rebuild.** That is right for developers and impossible for other employees.
- **All prototypes share one origin.** D-09 already says folders are "not a security sandbox". Code in one prototype can read Trail's browser storage and send requests as the signed-in user. That is acceptable for reviewed code, not for unreviewed AI output.
- **One broken prototype stops the whole build**, by design.
- **There is no notion of a person.** Owner, editor, version and approval have nowhere to live.

## 3. Target architecture

```mermaid
flowchart TB
  U["Employee's browser"]

  subgraph Trail["Trail app, trusted"]
    UI["Interface: brief, progress,<br/>preview, compare, decide"]
    API["API: sign-in, permissions,<br/>quotas, audit"]
    Orc["Orchestrator: job states,<br/>retry, cancel, timeouts"]
  end

  subgraph Data["Private data"]
    DB[("Postgres: registry, versions,<br/>jobs, permissions, audit")]
    OBJ[("Object storage: source,<br/>artifacts, thumbnails, logs")]
  end

  subgraph Untrusted["Untrusted zone: disposable, no Trail secrets"]
    Agent["Agent sandbox:<br/>AI writes code"]
    Builder["Clean build sandbox:<br/>build, test, capture. No network"]
  end

  Model["AI provider behind<br/>the AgentProvider interface"]
  Preview["Preview service on a separate domain<br/>(trail-previews.example)"]

  U --> UI --> API
  API --> DB
  API --> Orc
  Orc --> DB
  Orc -->|"start, steer, cancel"| Model
  Model --- Agent
  Orc -->|"store collected source"| OBJ
  Orc -->|"source + pinned kit"| Builder
  Builder -->|"files + report"| Orc
  Orc -->|"store checked files"| OBJ
  OBJ --> Preview
  API -->|"short-lived preview link"| UI
  UI -->|"locked-down frame"| Preview
```

**How the parts communicate**

| From → to | How | Rule |
|---|---|---|
| Browser → Trail | HTTPS with a session cookie | Every request checks identity and permission where data is read |
| Trail → orchestrator | A row in the jobs table | The request returns at once; no web request waits for an agent |
| Orchestrator → AI provider | Provider API | Keys stay on the server |
| Provider → orchestrator | Signed webhook, plus a scheduled sweep for missed ones | Repeated events must be harmless |
| Orchestrator → browser | Progress read from the database (polling first, streaming later) | Closing the tab loses nothing |
| Sandbox → storage | The orchestrator collects the output; sandboxes hold no storage credentials | Output is checked for size, type and paths |
| Trail page ↔ preview | `postMessage` with a small fixed message list | Messages from the frame are treated as untrusted input |

The orchestrator can start as a module inside the Trail app. It doesn't need to be a separate service, as long as it is the only code that talks to providers and sandboxes.

## 4. Build-time, runtime and hybrid compared

- **A, build-time:** today's design. Prototypes live in the repository and ship with Trail. In-app creation would mean a bot that commits code and triggers deployments.
- **B, runtime:** prototypes are data. Each is built separately, stored as files and listed from a database.
- **C, hybrid:** both, with curated prototypes in the repository and employee prototypes at runtime.

| Criterion | A: build-time | B: runtime | C: hybrid, as equal systems |
|---|---|---|---|
| Employee creates without Git | Only through a commit bot and redeploys | Yes | Yes |
| From finished code to preview | Full build, checks and deployment | One small build | Mixed |
| Effect of a broken prototype | Blocks everyone's build | Only that version fails | Mixed |
| Security: isolation of generated code | Weak: shared origin and server | Strong: separate origin and sandboxes | Strong only on the runtime side |
| Scalability | Build time and repository grow with every prototype | Grows with storage | Runtime side scales |
| Maintainability | Best now: one system | Good, with more parts to operate | Worst: two galleries, two previews, two security models |
| Development complexity | Lowest | High | Highest |
| Running cost | Lowest | Database, storage, sandboxes, AI | Same as B, plus rebuilds |
| Developer experience | Excellent | Needs an export path | Excellent for curated work |
| Suits non-technical employees | Poorly | Best | Well, if the split is hidden |
| Fit with the current brief | Full | Conflicts (section 13) | Partly conflicts |

**Could A be stretched instead?** An agent could open a pull request for each prototype and a bot could merge it. This is the cheapest demonstration, and it fails on the essentials: unreviewed code runs on Trail's own origin, each edit waits for a deployment, one failure blocks everybody, and versions become Git history that employees can't use. GitHub also recommends storing generated files outside Git and at most 6 pushes a minute per repository **[Verified]** ([limits](https://docs.github.com/en/repositories/creating-and-managing-repositories/repository-limits)).

**Is C right?** Only in a narrow form. Its appeal is that nothing is thrown away. Its danger is permanent duplication: every feature (versions, comparison, permissions, thumbnails) would be built twice or work for only half the gallery.

**Is pure B right?** It is the right destination for employees' work. Moving everything now would discard a working, tested developer path and add infrastructure before anyone has confirmed the need.

## 5. Recommended architecture and why

**Runtime first, with a small built-in collection.** Not a hybrid of two equal systems.

- **One product path.** Anything an employee creates, edits, compares or shares is a runtime prototype. New features are built only for this path.
- **Built-in prototypes** (Motion Tuner, later perhaps Purple Piano) keep their source in `app/prototypes/` as maintained examples, templates and test cases. CI publishes them as versions in the same registry and artifact pipeline, so they appear in the same gallery with a "Built-in" label, read-only, and can be previewed and compared like any other prototype. "Remix" copies one into the employee path. (Revised: the first draft kept them as Next.js pages, which would have made two products.)
- **One contract.** Both kinds export the same `prototype.tsx` and use the same kit, so a built-in prototype can move over without a rewrite.
- **A rule to prevent drift.** If the built-in path ever needs its own version of a platform feature, move those prototypes to runtime instead of building the feature twice.

### Four choices that keep this affordable

1. **Static prototypes only in the MVP.** No API routes, server code or per-prototype database. Mock data and browser-side state should cover most questions about interface and flow. **[Assumption]** Check this against ten real requests from employees before building.
2. **Build a plain React bundle, not a Next.js app.** In the experiment, both existing prototypes worked as static Next.js exports (about 1 MB each, 8 seconds to build on this computer). However, Next's page-loading code caused a cross-origin error for Purple Piano in the strict frame **[Tested]**. A single-page React bundle (made with Vite, for example) should be smaller and simpler **[Assumption]**.
3. **A fixed kit instead of free choice of packages.** React, the design tokens, the shared controls and a short approved library list are supplied ready-made. Adding a package means a new kit version, not `npm install` during a run.
4. **Let a provider run the agent loop at first.** Trail owns jobs, versions and permissions, which are its product. It rents the agent loop and sandboxes, which aren't.

### What would change this recommendation

- If the supervisor keeps the rule against in-app creation, stay with A. It is the right design for that brief.
- If most real requests need live data or server code, the MVP needs a server runtime per prototype, and costs and risks must be estimated again.
- If the company already licenses a prototyping tool that covers most of this, adding Trail's evaluation layer on top may be better value than building generation.

## 6. The employee's journey

The most valuable first experience is: **a vague idea becomes two working alternatives, and the person can say which is better and why.**

| Step | What the employee sees | What happens behind it |
|---|---|---|
| 1. Sign in | Company sign-in, then the gallery | Identity and role |
| 2. Start | "What do you want to find out?" plus examples to remix | Draft saved; nothing generated yet |
| 3. Shape | Two to four short questions: who is it for, what should they do, how will you know it works? | A small model call writes a one-page plan |
| 4. Approve the plan | Plain-language plan: screens, behaviour, what is mocked. "Build it" | Spending and rate limits checked; job created |
| 5. Wait | Plain stages: Planning, Building, Checking, Ready. Can leave and return | Agent sandbox, then a clean build and automated checks |
| 6. Test | Working prototype at phone and desktop sizes, light and dark | Locked-down frame from the preview domain |
| 7. Modify | Sliders and choices for instant changes; a text box for bigger ones | Settings change instantly at no cost; text starts a new version |
| 8. Compare | Two versions side by side, same settings, differences in words | Two frames, one set of controls |
| 9. Ask others | A link for colleagues: try it, answer the question you set | Permission grant; answers attached to the version |
| 10. Decide | "Keep, change or drop, and why" | Decision recorded and searchable |
| 11. Manage | Rename, share, restore, archive, delete, hand over to a developer | Registry operations; export as a code project |

Choices that matter for non-technical people:

- **Never show a stack trace.** Say what Trail was trying to do, what it will try next and what the person can do. Details sit behind "Show technical details".
- **A failed edit never damages the working version.** The last good version stays on screen.
- **Say what is fake.** Label mock data, so nobody mistakes a prototype for a connected system.
- **Show the effect of an action before it is taken**, such as "This starts a new build and usually takes a few minutes", with the figure taken from real measurements.

## 7. Creation and lifecycle

### Job states

```mermaid
stateDiagram-v2
  [*] --> Queued
  Queued --> Planning
  Planning --> AwaitingApproval
  AwaitingApproval --> Generating: approved
  Generating --> Building: source collected
  Generating --> Failed: time or budget limit
  Building --> Checking
  Building --> Repairing: failed
  Checking --> Ready: all required checks pass
  Checking --> Repairing: failed
  Repairing --> Building: at most 2 attempts
  Repairing --> Failed
  Ready --> [*]
  Failed --> [*]
```

The person can cancel in any state before Ready or Failed. A small change skips plan approval. A version is created only at **Ready**. Failed and cancelled jobs keep their logs but never replace anything.

### Prototype lifecycle

Draft → Active → Shared (named people or the company) → Public (one explicit version) → Decided → Archived → Deleted.

- Versions are numbered, never change and record their parent, so a remix or alternative is a branch in a simple tree.
- If version 5 is the latest, "Restore version 3" creates version 6 with the content of version 3. History is never rewritten.
- Deleting is reversible for 30 days. After that, source, artifacts, agent sessions and thumbnails are removed; the audit entry stays. **[Assumption]** Retention periods need a company decision.

### Required checks before Ready

Builds without errors; types are correct; opens without console errors; no horizontal overflow at 375px; 44px targets; works in light and dark; basic accessibility scan; size limit; no disallowed imports. The overflow, target and console checks already exist in `check-ui.mjs` and can be adapted.

Passing means "works and follows the rules", not "solves the problem". The interface must not imply otherwise.

## 8. Backend and AI execution

### Backend responsibilities

| Responsibility | Design |
|---|---|
| API | Route handlers in Trail. Each checks identity, permission and input before touching data |
| Job queue | A Postgres table. `SKIP LOCKED` lets several workers take jobs without blocking each other; PostgreSQL describes it as useful for "multiple consumers accessing a queue-like table" **[Verified]** ([docs](https://www.postgresql.org/docs/current/sql-select.html)) |
| Progress | Job events stored as rows; the page reads them |
| Retry | Infrastructure errors: automatic, with increasing delay. Code errors: at most two repair attempts |
| Cancel | Marks the job, stops the agent, destroys the sandbox |
| Stuck jobs | Each job has a lease and a deadline; a scheduled sweep recovers or fails expired ones |
| Duplicates | Each submit carries a unique key, so a double click starts one job |
| Audit | Append-only record of who did what to which version |

**Why not run the agent inside a web request?** Vercel Functions run for at most 300 seconds on Hobby and 800 seconds on Pro (1,800 in beta) **[Verified]** ([plan limits](https://vercel.com/docs/plans/hobby)). A generation can outlast that, and closing a tab must not end it.

**Why not a dedicated queue product?** At pilot size the database already provides one, and it keeps the job and its result in a single transaction. Revisit if volume makes polling or locking a measured problem.

### The provider interface

Everything that calls this interface belongs to Trail. Everything behind it can be replaced.

```ts
// Illustration only. Not implemented.
interface AgentProvider {
  start(task: AgentTask): Promise<{ runId: string }>;
  send(runId: string, message: string): Promise<void>;      // follow-up change
  events(runId: string, after?: string): AsyncIterable<AgentEvent>;
  collect(runId: string): Promise<SourceBundle>;            // files only
  cancel(runId: string): Promise<void>;
  dispose(runId: string): Promise<void>;                    // delete remote data
}

interface SandboxProvider {
  run(job: BuildJob): Promise<BuildResult>;                 // no network, fixed limits
}
```

Four rules keep it honest:

- Trail stores the brief, plan, source and history itself, so switching provider never loses work.
- Provider names, model names and session ids never reach the browser.
- Instructions, the kit and the checks live in Trail's repository with version numbers.
- A fixed evaluation set of about 20 briefs is run before changing a model, prompt or provider. Without it, "provider-independent" is only a claim.

The interface should stay this small until a second provider exists. A general framework designed around one provider would be guesswork.

### Options for the first provider

| | Claude Managed Agents | Claude Agent SDK in our sandbox | Our own loop over a model API |
|---|---|---|---|
| Who runs the loop | Anthropic | Trail | Trail |
| Who runs the sandbox | Anthropic, or ours | Trail, through a sandbox vendor | Trail, through a sandbox vendor |
| Built-in file and shell tools | Yes | Yes | Mostly ours to build |
| Spending cap per run | Yes, per session | Ours to enforce | Ours to enforce |
| Work before the first result | Least | Medium | Most |
| Ties to one provider | High, contained by the interface | High, contained by the interface | Lowest |
| Maturity | Beta | Patch releases can include breaking changes | Depends on us |
| Data terms | Session history kept until deleted; not eligible for zero data retention, except for self-hosted Managed Agents under Legacy ZDR | Depends on API terms | Depends on API terms |

Sources **[Verified]**: [Managed Agents overview](https://platform.claude.com/docs/en/managed-agents/overview), [cloud environments](https://platform.claude.com/docs/en/managed-agents/environments), [Agent SDK hosting](https://code.claude.com/docs/en/agent-sdk/hosting). The per-session spending cap comes from Anthropic's Claude API reference for developers, and should be confirmed in the trial. The amount of work is a judgement.

**Recommendation: trial Managed Agents first.** It removes the most work that isn't Trail's product. If its beta status or data terms are refused, use the Agent SDK in a sandbox, behind the same interface.

**A simpler option, added in revision:** for small single-page prototypes, Trail could ask a model API directly for the files and repair build errors itself, using only its clean build sandbox. That removes a vendor and a sandbox, possibly at some cost in quality. The plan's first milestone compares it with Managed Agents.

Points to design for **[Verified]**:

- Its cloud sandboxes are described as isolated Linux **containers**, one per session, with up to 8 GB of memory and 10 GB of disk, Node 22, Playwright and Chromium ([reference](https://platform.claude.com/docs/en/managed-agents/cloud-sandboxes-reference)).
- **Network access is unrestricted if the setting is omitted through the API.** It must be set to `limited`.
- Allowing package managers also opens GitHub and other code hosts, which the docs warn could be used to copy files out. So supply the kit as files and leave package managers off.
- An API key is required. Anthropic doesn't allow products to offer claude.ai sign-in or plan limits unless previously approved ([quickstart](https://code.claude.com/docs/en/agent-sdk/quickstart)). Trail can't be designed around employees' personal Claude subscriptions.

### Context for changes

Each change starts from the stored source of the chosen version, the approved plan, a short history of decisions and the request. It doesn't depend on the earlier agent session still existing. Reusing a live session is an optimisation, not a requirement.

## 9. Workspace isolation and security

**Starting point: treat generated code as hostile**, even when a colleague asked for it. The employee may paste text containing hidden instructions, a package may be malicious, or the model may make a mistake. Anthropic's own guidance names instructions embedded in processed content as a risk and recommends layered controls ([secure deployment](https://code.claude.com/docs/en/agent-sdk/secure-deployment)) **[Verified]**.

### Three separate boundaries

**1. Where the AI works (agent sandbox)**

- One disposable sandbox per job, with no Trail credentials, no database access and no other prototype's files.
- No network access, or only a named list of hosts.
- Limits on time, money, memory and disk. Destroyed at the end.

**2. Where the code is built (clean build sandbox)**

- A fresh sandbox receives only the source files and the pinned kit. It has **no network and no secrets**.
- It exists because the thing being judged shouldn't run its own judge. The agent can alter its own environment, so its claim that tests passed isn't evidence.
- Prefer a virtual machine boundary. Vercel Sandbox documents Firecracker microVMs, each with its own kernel, and a `deny-all` network policy that also blocks DNS **[Verified]** ([overview](https://vercel.com/docs/sandbox), [firewall](https://vercel.com/docs/sandbox/concepts/firewall)). Its default is full internet access, so the policy must be set at creation.
- Suggested first limits **[Assumption]**: 2 CPUs, 4 GB memory, 5 minutes, 25 MB of output.

**3. Where the code runs (the viewer's browser)**

- Served from a **separate registered domain**, not a subdomain of Trail. Subdomains of one domain can share cookies; the [Public Suffix List](https://publicsuffix.org/learn/) exists to mark where that stops.
- Shown in an `<iframe sandbox="allow-scripts">` without `allow-same-origin`. MDN warns that sandboxing is useless if the content can be opened outside the frame, and says such content should also be served from a separate origin **[Verified]** ([MDN](https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/iframe)).
- The preview service sends its own `Content-Security-Policy` with `sandbox allow-scripts`, so restrictions still apply when someone opens the link directly ([MDN](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Content-Security-Policy/sandbox)), and with `connect-src 'self'` to block calls to other servers.

### What the local experiment showed **[Tested]**

Copies of both prototypes were built as static files, served from a second address and framed by a stand-in Trail page that held a secret cookie. Code inside the frame then tried to escape.

| Attempt from inside the prototype | Strict frame (`allow-scripts`) | Looser frame (`+ allow-same-origin`) |
|---|---|---|
| Prototype displays and responds to a click | Yes, both | Yes, both |
| Read Trail's page | Blocked | Blocked |
| Read the preview's own cookies (Trail's are on another origin in both cases) | Blocked | None present |
| Send the whole tab to another site | Blocked | Blocked |
| Send data out by `fetch` or an image | Blocked | Blocked |
| Navigate the frame itself to another site | Nothing arrived | Nothing arrived |
| Save settings in browser storage | Blocked | Works |

The protection came from three things together: the separate address, the frame's restrictions and the content policies on both pages. The frame sandbox alone does **not** block network requests: the preview's content policy (`connect-src` and `img-src 'self'`) blocked `fetch` and images, and the stand-in Trail page's `frame-src` rule stopped the frame navigating elsewhere. A prototype opened directly in a tab could still send data out by navigating. So a preview can't be made fully leak-proof, and **prototypes must never handle real company data**.

The test server also sent `Access-Control-Allow-Origin: null`, which a strict frame may need for fonts and module scripts; behaviour without it wasn't tested.

The experiment used one browser (Chromium) and two local addresses. It did **not** cover Safari or Firefox, opening the preview directly, the CSP `sandbox` header, WebRTC, audio inside the frame, or a real CDN.

The storage row is the trade-off to solve: in the strict frame, Trail must save settings through a small message bridge. Trail needs that bridge anyway, to compare versions with the same settings.

### The earlier access decisions, reassessed

| Direction (D-16, D-17 and the review request) | For the current brief | For the platform |
|---|---|---|
| Shared password for v1 | Keep | **Replace before in-app creation.** It can't say who owns, changed or approved something |
| Path to company sign-in | Keep | Required: OpenID Connect with the company's identity provider |
| Seven-day signed HttpOnly sessions | Keep | Store sessions on the server so access can be revoked at once; consider a shorter life |
| Real rate limiting in shared storage | Keep | Add limits per person and for the company. Vercel's firewall limits count per region and mainly by IP address, which colleagues often share ([docs](https://vercel.com/docs/vercel-firewall/vercel-waf/rate-limiting)) |
| Fail closed when secrets are missing | Keep | Keep, and extend to provider and webhook secrets |
| Check permission at the request and at the data | Keep | Keep. Every query is limited to what the person may see |
| Private assets denied by default | Keep | Simpler: private files never live in the app's public folder |
| Public only when explicitly authorised | Keep | Applies to one version, not to "whatever is newest" |
| Protect private thumbnails and caches | Keep | Same rule as artifacts; `private, no-store` unless public |
| Generated apps isolated | Not covered (D-09) | The three boundaries above |

If the platform is approved before the password gate is built, ask whether to go directly to company sign-in. Building both could be wasted effort, but the brief currently asks for the password.

### Roles

| Action | Viewer | Creator | Owner of the prototype | Admin |
|---|---|---|---|---|
| See company-shared prototypes | Yes | Yes | Yes | Yes |
| Create and remix | No | Yes | Yes | Yes |
| Change, archive, delete | No | No | Yes | Yes |
| Share inside the company | No | No | Yes | Yes |
| Make a version public | No | No | Request | Approve |
| See spending and audit; set limits | No | No | Own spending only | All |

A collaborator role can come later. Admin access to private prototypes should itself be audited.

### Abuse and operations

- Spending limits per job, person and company, with a switch that stops all new jobs.
- One running job per person at first, and a limit on total running jobs.
- Public pages carry a "Prototype" label and a report link. Password fields and payment forms are flagged, since a convincing fake sign-in page is the obvious misuse.
- Warn against pasting customer data, and state where text is sent.
- Show text from the agent (plans, summaries, errors) as plain text, never as HTML, so it can't attack Trail's own page.
- When someone leaves the company, revoke their sessions and let an admin transfer their prototypes.
- Alerts for failure rate, spending, stuck jobs and webhook failures, and a written procedure for disabling a prototype, the provider or the whole service.
- **Previous local leak tests don't establish production security.** Caches, redirects and signed links must be tested again on a hosted preview.

### Local exposure

`next dev` and `next start` listen on every network interface by default, so Trail may be reachable by others on the same network **[Tested]**. Recommended: make localhost the default and add a separate, clearly named command for testing on a trusted phone. This is a small change for its own pull request; it isn't made here.

## 10. Storage, registry, versions and previews

### Where things live

| Thing | Store | Why |
|---|---|---|
| Registry, permissions, jobs, feedback, audit | Postgres | Needs transactions, search and relations |
| Source of each version | Object storage, as one archive named by its hash | Git would add branches, push limits and credentials that no employee needs |
| Built files, thumbnails | Object storage, never overwritten | Serving them from the app would require rebuilding it |
| Agent workspace | Temporary | Nothing valuable should exist only there |
| Kit, templates, checks, instructions | Trail's Git repository | Developers maintain and review these |

Git remains the right tool for Trail itself, and for **handing over**: "Export" produces a normal project that a developer can put in a repository.

### Core records

| Record | Main fields |
|---|---|
| `users` | identity-provider id, name, role |
| `prototypes` | id, slug, title, description, owner, state, visibility, current version, deleted at |
| `versions` | id, prototype, number, parent, source hash, artifact hash, kit version, request text, checks, created by |
| `briefs` | problem, audience, hypothesis, success signal, approved plan |
| `jobs`, `job_events` | type, state, lease, attempts, deadline, budget, spent; timeline |
| `variants` | version, name, saved settings |
| `grants`, `public_releases` | who may see it; which exact version is public and who approved it |
| `feedback`, `decisions` | version, person, answer; outcome and reason |
| `audit_log` | who, what, target, when |

### Delivering a preview without rebuilding Trail

1. The build produces static files with hashed names under `artifacts/<artifact-hash>/`.
2. When an authorised person opens a version, Trail checks permission and issues a short-lived link for that version.
3. The preview service verifies the link and streams the files. It has read-only storage access and no other access to Trail.
4. Publishing is a database change that lets one version be served without a link. No build, no deployment.

**A trap to avoid:** the preview can't rely on Trail's sign-in cookie, because it is on another site and a strict frame has no normal origin **[Assumption, to be proven in the trial]**. Permission should therefore travel in the address: a short-lived, signed path that relative file links inherit. Signed addresses must be kept out of logs and referrer headers.

**Caching:** private artifacts use `private, no-store` at first. Vercel's own guidance is to check permission in the handler beside the code that reads the file, and to avoid CDN caching of private files **[Verified]** ([private storage](https://vercel.com/docs/vercel-blob/private-storage)). Public versions can be cached for a long time because their content never changes, but unpublishing must also clear the cache. Browsers may still hold a copy they already downloaded.

**One address per prototype** (`<id>.trail-previews.example`) is worth having, so one preview can't affect another if a rule is ever loosened.

### Later: prototypes that need a server

If approved later, first offer a few **Trail-owned services** (sample data, saved state, an AI call with a limit) through the message bridge. Running generated server code would need its own runtime. Cloudflare's Workers for Platforms, described as a way to run untrusted code in isolated sandboxes, is one candidate ([docs](https://developers.cloudflare.com/cloudflare-for-platforms/workers-for-platforms/)).

## 11. UX and what makes Trail different

Tools such as Lovable, v0, Bolt and Figma Make already turn a prompt into an interface. A light search found mostly vendor blogs, so this review makes no detailed claims about their features; a hands-on comparison is needed before the product case is final. Trail shouldn't compete on generation quality, because it would rent models that others can rent too.

**Trail's opportunity is what happens around the code:**

| Capability | Why it matters | When |
|---|---|---|
| Start from a question, not a screen | Prevents polished answers to the wrong problem | MVP |
| Two alternatives from one brief | A choice between two is easier to judge than one option alone | MVP |
| Instant settings (colour, spacing, speed, content) | Small changes need no AI, no wait and no cost | MVP |
| Side-by-side comparison with shared settings | Turns "I prefer this" into a fairer test | MVP |
| Decision and reason recorded | The main reusable asset | MVP |
| Ask colleagues one question | Simple evidence from real use | Next |
| Search past questions and decisions | Stops teams repeating work | Next |
| Guided test tasks with completion and timing | Stronger evidence; needs a privacy review | Later |
| Company themes and patterns | Consistency across teams | Later |
| Live data or integrations | Real use cases, at much higher risk | Later, by approval |

**Settings connect all of this.** If each prototype declares its adjustable values (name, type, range, default), Trail can draw the panel, save variants, apply the same values to two versions and describe a difference in words. The brief suggests considering such a schema, and D-02 chose not to build one. This vision gives a concrete reason to revisit that, starting with five types: number, choice, colour, text and on/off.

| Who | Main need | What Trail should offer |
|---|---|---|
| Non-technical employee | Confidence, plain language, no way to break it | Guided brief, safe undo, clear limits |
| Designer | Control and visual quality | Settings, tokens, comparison, phone sizes |
| Product manager | Evidence and alignment | Hypothesis, feedback, decision history |
| Developer | A useful handover | Readable exported source, plan, decisions and check results |

**UX research before building:** interview five to eight employees in different roles; collect ten real ideas; run the brief-to-decision flow by hand with a developer acting as the agent. If people value only the generated screen and ignore comparison and decisions, the differentiation is wrong, and it is far cheaper to learn that first.

**Measures for a pilot:** share of people who reach a working version unaided; time to first usable version; share of prototypes ending in a recorded decision; share of changes made through settings; cost per decided prototype.

## 12. PR #6 and the existing components

### Seven questions

1. **Should `prototype.tsx` be the standard entry?** **Retain.** It separates a prototype from the page around it, which is exactly what a separately built artifact needs. Adapt later: the optional `header` property stays a Trail concern, and the component must not import from Next.js. Purple Piano currently imports `next/link` **[Verified]**, which is one thing to change if it is migrated.
2. **Keep `app/prototypes/`?** **Retain**, with a narrower role: built-in examples, templates and test cases. Employee prototypes never go there.
3. **Keep generated public routes?** **Retain for now.** They meet the current brief's `/p/<slug>` requirement and their 404 behaviour is tested. Don't extend them to employee prototypes, and retire them once built-ins are published as artifacts.
4. **Should public prototypes come from dedicated artifacts instead?** **Yes for runtime prototypes.** Trail can keep `/p/<slug>` as the address and frame the published version from the preview domain. Slugs must be unique across both kinds.
5. **Is metadata the source of truth?** **Adapt.** For built-in prototypes, yes. For runtime ones the registry is the source of truth, because owner, permissions and visibility must never be controlled by a file the AI can write. The export still includes a seven-field `metadata.json`.
6. **Should the gallery use a registry?** **Yes, when runtime creation arrives.** The gallery then reads one list that merges the registry with built-in prototypes. Until then, the filesystem is right and D-09 stands.
7. **Which parts of the design system are mandatory?**

| Mandatory | Flexible |
|---|---|
| Colour tokens, light and dark | Layout and composition |
| Phone width, 44px targets, focus, reduced motion | Visual style within the tokens |
| Accessible names and contrast | Which shared components are used |
| Declared settings, with Reset | Randomize, where it makes no sense |
| Mock data labelled | Illustration, sound, 3D from approved libraries |

Rules about minimal layouts suit a personal playground. Enforced on every employee they would block legitimate experiments, so they should become defaults.

### Component by component

| Component | Verdict | Reason |
|---|---|---|
| Next.js and TypeScript foundation | Retain | Suits the Trail interface and API |
| PR #6 | **Retain; merge when you approve** | Completes a current requirement; its contract carries forward; adds no dependencies |
| Generated-route script | Retain, don't extend | Retire once built-ins are published as artifacts |
| Gallery interface | Adapt | Same design, different data source |
| Control panel, sliders, saved settings | Adapt | Become the kit; saving goes through the bridge in previews |
| Motion Tuner | Retain | Best reference for settings and comparison |
| Purple Piano | Retain untouched; postpone migration | Good future test for touch and audio in a strict frame |
| Metadata and discovery | Retain for built-ins | Tested and simple |
| Thumbnail script | Adapt | Runs in the build sandbox per version |
| `check-ui` | Adapt | Becomes the acceptance check for generated prototypes |
| CI | Retain | Protects Trail itself; generated prototypes don't pass through it |
| D-16 and D-17 | Retain for this brief | Reassessed in section 9 |
| Access report | Retain | Its leak-testing method is reused on the hosted preview |
| Filesystem-only discovery | Replace for employee prototypes | Can't hold people or versions |
| Shared password | Replace before in-app creation | Can't identify anyone |
| Server-backed prototypes, real-time co-editing | Postpone | No need shown yet |

## 13. Compatibility with the supervisor's brief

The brief describes a **personal** playground: one app of small, self-contained prototypes, made by asking a coding agent, often from a phone. The new vision keeps its goal of shortening the path from idea to live link, and changes who does it and how.

| Requirement in the brief | In the new vision | Supervisor approval? |
|---|---|---|
| "New prototypes are always created by a coding agent" | Still true: an agent writes each one | No |
| "never from inside the app. Don't build a 'new prototype' button or a create API" | **Direct conflict** | **Yes, before any work** |
| One web app holding small, self-contained prototypes | Employee prototypes are separate artifacts listed by one app | **Yes** |
| Same component at `/p/<slug>`; 404 for unknown or private | Kept for built-ins; a published artifact otherwise | Confirm |
| Gallery cards use still thumbnails, never live frames | Kept. Frames appear only on a prototype's own page and in comparison | No |
| Password gate in production | Replaced by company sign-in for multi-user access | **Yes** |
| Private by default; public only when the owner asks | Kept and strengthened | No |
| Exactly seven metadata fields | Kept for built-ins and exports; other data lives in the registry | Confirm |
| No databases (stated as the author's personal preference) | A database is needed | **Yes** |
| Hosting with automatic previews | Kept for Trail; extra services needed | **Yes**, for cost and accounts |
| AI calls only on the server | Kept | No |
| Branch, pull request, preview for changes | Kept for Trail's own code; not for employee prototypes | **Yes** |
| `HOW_IT_WORKS.md` for each prototype | Generated with each version and included in the export | No |
| og:image and og:video for public prototypes | Still mandatory; capture moves to the build sandbox | No |
| Phone-first, design tokens, light and dark | Kept as automatic checks | No |

**Fits the existing assignment:** merging PR #6, the gate, protected thumbnails, og:image and og:video, the hosted preview, a second prototype and handover.

**Doesn't fit without approval:** a create button or API, database, accounts, agent execution, sandboxes, artifact hosting and AI spending.

**Do the foundations survive either way?** Yes. If the answer is no, Trail continues as a playground under the original brief. If yes, its contract, kit, checks and interface carry over.

**Suggested question for the supervisor:** "The brief rules out creating prototypes from inside the app. We'd like to propose a second project phase in which employees do exactly that, with sandboxing and company sign-in. May we run a limited trial after handover, and should the current brief be finished unchanged first?"

## 14. Hosting, costs, risks and open decisions

### Hosting

Vercel remains provisional (P-02). These parts are separable, so the choice for one doesn't force the others.

| Need | Candidate | Alternatives | Note |
|---|---|---|---|
| Trail app | Vercel Pro | Any Node host or container platform | Good fit for Next.js. Hobby is limited to "personal or non-commercial use" **[Verified]** ([terms, section 4](https://vercel.com/legal/terms)), so company use needs a paid company account |
| Agent loop | Claude Managed Agents | Agent SDK in a sandbox | Trial first |
| Build sandbox | Vercel Sandbox | E2B, Cloudflare, Fly.io, own containers with gVisor | Needs no network, hard limits, deletion |
| Database and queue | Managed Postgres in an approved region | Company-run Postgres | No vendor compared yet; needs a data-location answer |
| Files | Vercel Blob (private store) | S3 or R2 | Must support private access |
| Previews | Small service on a separate domain | Second Vercel project, or Cloudflare Workers with R2 | Needs a new domain |
| Sign-in | Company identity provider through OpenID Connect | None compared | Which provider is unknown |
| Login and abuse limits | Counters in Postgres, plus the host's firewall | A key-value store | Firewall limits alone aren't enough |

### Cost

**Published prices [Verified]**

| Item | Price |
|---|---|
| Vercel Pro | $20 per developer seat a month, including $20 of usage credit; viewer seats free ([pricing](https://vercel.com/pricing)) |
| Vercel Sandbox | $0.128 per active CPU-hour and $0.0212 per GB-hour in the default region; their example of a 5-minute validation costs about $0.01 ([pricing](https://vercel.com/docs/sandbox/pricing)) |
| E2B Pro | $150 a month plus usage ([pricing](https://e2b.dev/pricing)) |
| Managed Agents | $0.08 per running session-hour, plus tokens ([pricing](https://platform.claude.com/docs/en/about-claude/pricing)) |
| Claude Opus 5.5, per million tokens | $4 input, $5 cache write (5 minutes), $0.20 cache read, $20 output |
| Claude Sonnet 5.5, per million tokens | $2 input, $2.50 cache write (5 minutes), $0.10 cache read, $10 output |

**Illustration, not a forecast [Assumption].** Token counts are guesses until a trial measures them.

| Action | Assumed usage | Opus 5.5 | Sonnet 5.5 |
|---|---|---|---|
| First version | 200K cache write, 3M cache read, 60K output, 20 minutes | about $2.83 | about $1.43 |
| One change | 60K cache write, 1M cache read, 15K output | about $0.80 | about $0.40 |
| 20 people, each making 5 prototypes a month with 5 changes each | 100 first versions, 500 changes | about $683 a month | about $343 a month |

Failed runs, repairs, planning calls, database, storage and domain costs aren't included. Nor is the second alternative that section 6 proposes, which would add roughly half again to the first-version share. The plan restates these as a range. One conclusion holds even if the figures are wrong several times over: **AI tokens, not servers, are likely to be the main cost**, so settings that avoid an AI call are also the best cost control. Anthropic likewise says token cost typically exceeds container cost by an order of magnitude or more ([hosting guide](https://code.claude.com/docs/en/agent-sdk/hosting)).

### Scalability

The limits should arrive in this order **[Assumption]**: AI rate limits and spending, then simultaneous sandboxes, then the job sweep, and only much later storage or gallery queries. Queueing and quotas control the first two.

### Main risks

| Risk | Effect | Response |
|---|---|---|
| Scope changes before handover | Assignment unfinished and vision half-built | Finish the brief first; approval before any platform work |
| Generated code reaches Trail or company data | Severe | Three boundaries; hosted escape tests as a release condition |
| Output isn't good enough for non-technical people | Product fails | Trial on real briefs before building the interface |
| Costs run away | Budget | Hard limits per job, person and company; stop switch |
| Beta provider changes, or data terms refused | Rework | Small interface; fallback named; evaluation set |
| Too many moving parts for a small team | Slow and fragile | One database, one queue table, rented sandboxes, static output |
| Existing tools already solve it | Wasted effort | Hands-on comparison in phase 1 |
| Confidential text sent to a provider | Legal | Company data decision before the pilot; clear notice in the interface |
| Two systems drift apart | Maintenance | Built-ins published through the same pipeline (section 5) |

### Trade-offs accepted

- Static-only prototypes can't test real integrations.
- A fixed library list means some ideas need a developer.
- A second, clean build adds some time to every version, in return for checks that can be trusted.
- A separate domain adds setup, and settings must pass through a bridge.

### Decisions needed

| Decision | Who |
|---|---|
| Allow in-app creation, changing the brief's rule | **Supervisor** |
| Multi-user accounts and a database | **Supervisor** |
| Budget, company accounts and commercial hosting | **Supervisor** |
| What company data may go to an AI provider, where, and for how long | **Supervisor**, with whoever handles legal and security |
| Which sign-in system the company uses | **Supervisor** or IT |
| Build the password gate first, or go directly to company sign-in | **Supervisor** and project owner |
| Runtime-first direction, if scope is approved | Project owner, then supervisor |
| Merge PR #6 | Project owner |
| Localhost by default | Project owner |

### Unresolved questions

1. Does output quality satisfy non-technical people on real briefs?
2. How many real ideas can static prototypes with mock data answer?
3. Do signed addresses, the strict frame, audio and touch work in Safari and on phones?
4. What are real token counts and waiting times?
5. How many employees would use it, and how often?
6. Who supports the platform after the assignment ends?

## 15. Phased roadmap

Phases have exit conditions rather than dates, because team size, budget and approval are unknown. Each starts only after the previous exit condition is met and approved.

| Phase | Priority | Depends on | Work | Exit condition |
|---|---|---|---|---|
| **0. Finish the brief** | P0 | Owner approvals; a host for anything hosted | Merge PR #6, gate, thumbnail protection, og:image and og:video, hosted leak test, second prototype, handover | The brief's Definition of Done, or a written list of what remains |
| **1. Decide and learn** | P0 | Supervisor's agreement to explore | Scope decision; interviews; ten real ideas; hands-on tool comparison; hand-run journey | Written approval, and evidence that people want comparison and decisions |
| **2. Technical trial** | P0 | Phase 1; a small budget; a company AI account | Throwaway: run 20 briefs through one provider, build in a clean sandbox, show in a strict frame on a second domain. Measure quality, time, cost and escapes | At least 70% of briefs usable after at most two changes **[Assumption]**; no escapes; known cost |
| **3. Platform foundation** | P0 | Phase 2; company sign-in; host and database approved | Sign-in, roles, registry, audit, preview service, versions. Developers upload builds; **no AI yet** | A version can be published, compared, restored and deleted; permission tests pass when hosted |
| **4. MVP creation** | P0 | Phase 3 | Guided brief, jobs, agent interface, clean build, checks, plain-language progress, changes, settings, two alternatives, compare, decide, limits | Five non-technical employees complete the journey unaided |
| **5. Pilot** | P1 | Phase 4; security review; data decision | One team, limited budget, support contact | The pilot measures in section 11, then go or stop |
| **6. Extend** | P2 | Pilot results | Feedback links, searchable decisions, company themes, export, second provider | Chosen from evidence |
| **Later** | P3 | Separate approval | Server-backed prototypes, integrations, guided tests, real-time editing | Set when approved |

**Why the foundation comes before the AI:** storage, versions, permissions and previews are needed whichever model is used. Building them first proves the security boundary with trusted code before untrusted code arrives.

**The smallest useful MVP** is one person, one brief, two static alternatives, settings, comparison, restore and a recorded decision. Public sharing, team editing and feedback links aren't needed to prove the idea.

**If approval is refused,** phase 0 still delivers the brief. A worthwhile addition that stays within it would be comparing variants inside existing prototypes, such as Motion Tuner.

### Final recommendation

Finish and hand over the current brief, including PR #6. Present this as a proposed next phase. If it is approved, trial it cheaply, then build a **runtime-first platform with static artifacts on a separate domain**, keeping today's build-time prototypes as a small built-in collection.

## 16. Sources and experiment

**Official documentation** (read 2026-12-20)

- Anthropic: [Managed Agents overview](https://platform.claude.com/docs/en/managed-agents/overview), [cloud environments and networking](https://platform.claude.com/docs/en/managed-agents/environments), [sandbox reference](https://platform.claude.com/docs/en/managed-agents/cloud-sandboxes-reference), [self-hosted sandboxes](https://platform.claude.com/docs/en/managed-agents/self-hosted-sandboxes), [pricing](https://platform.claude.com/docs/en/about-claude/pricing), [Agent SDK hosting](https://code.claude.com/docs/en/agent-sdk/hosting), [Agent SDK security](https://code.claude.com/docs/en/agent-sdk/secure-deployment), [Agent SDK quickstart](https://code.claude.com/docs/en/agent-sdk/quickstart)
- Vercel: [Sandbox](https://vercel.com/docs/sandbox), [Sandbox firewall](https://vercel.com/docs/sandbox/concepts/firewall), [Sandbox pricing](https://vercel.com/docs/sandbox/pricing), [Hobby plan](https://vercel.com/docs/plans/hobby), [terms](https://vercel.com/legal/terms), [pricing](https://vercel.com/pricing), [private storage](https://vercel.com/docs/vercel-blob/private-storage), [firewall rate limiting](https://vercel.com/docs/vercel-firewall/vercel-waf/rate-limiting)
- Others: [MDN iframe](https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/iframe), [MDN CSP sandbox](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Content-Security-Policy/sandbox), [Public Suffix List](https://publicsuffix.org/learn/), [PostgreSQL SELECT](https://www.postgresql.org/docs/current/sql-select.html), [GitHub repository limits](https://docs.github.com/en/repositories/creating-and-managing-repositories/repository-limits), [Cloudflare Workers for Platforms](https://developers.cloudflare.com/cloudflare-for-platforms/workers-for-platforms/), [E2B pricing](https://e2b.dev/pricing)

**In this project:** the supervisor's brief (PDF, read in full), [ROADMAP.md](../../ROADMAP.md), [DECISIONS.md](../DECISIONS.md), [ACCESS_ARCHITECTURE.md](../ACCESS_ARCHITECTURE.md), and PRs #1 to #6. D-17 and C-14 exist only on PR #6's branch until it is merged.

**Experiment:** disposable copies outside the repository, existing dependencies, Next.js static export, Playwright with Chromium, and local servers. Nothing was deployed and no project files changed. Results and limits are in section 9.

**Not done:** no AI provider, sandbox vendor or host was used, no generation quality or waiting time was measured, and no competing product was tried.
