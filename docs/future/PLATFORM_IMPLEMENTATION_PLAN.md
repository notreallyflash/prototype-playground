# Trail platform: architecture and implementation plan

> **Future direction: outside the current assignment.** On 2026-12-21 the owner decided that Trail follows the supervisor's brief (D-18 in [DECISIONS.md](../DECISIONS.md)). Nothing in this document is a requirement, an accepted decision or planned work. It is kept as research for a possible later phase, which would need the supervisor's approval. Current scope: [SCOPE.md](../SCOPE.md).

**Status: future direction, not approved, not planned.** Written 2026-12-21. It builds on [PLATFORM_ARCHITECTURE_REVIEW.md](PLATFORM_ARCHITECTURE_REVIEW.md) (the review) and corrects it where noted in section 0. It changes no accepted decision, roadmap item or application code.

Labels:

- **[Verified]**: checked in this repository, on GitHub or in official documentation.
- **[Tested]**: measured locally in this project. Not proof of production behaviour.
- **[Assumption]**: an estimate or judgement still to be checked.
- **[Recommendation]**: what this plan proposes.

## Contents

0. [Review of the architecture report](#0-review-of-the-architecture-report)
1. [Executive recommendation](#1-executive-recommendation)
2. [Proposed architecture](#2-proposed-architecture)
3. [Employee journey](#3-employee-journey)
4. [Component responsibilities](#4-component-responsibilities)
5. [Data model and lifecycle](#5-data-model-and-lifecycle)
6. [First MVP: scope and acceptance criteria](#6-first-mvp-scope-and-acceptance-criteria)
7. [Security and isolation requirements](#7-security-and-isolation-requirements)
8. [Hosting and cost](#8-hosting-and-cost)
9. [Migration from the current implementation](#9-migration-from-the-current-implementation)
10. [Phased roadmap](#10-phased-roadmap)
11. [Decisions required from the owner](#11-decisions-required-from-the-owner)
12. [Supervisor approval brief](#12-supervisor-approval-brief)

## 0. Review of the architecture report

The review was reread in full and checked against the repository, GitHub, the brief, the decision log, the experiment's raw output and the official documentation. Its 23 links all responded, its three diagrams render, and its cost arithmetic is correct. **[Verified]** Its direction holds. The points below needed correcting or adding; the review itself has been amended to match.

### Corrections

| # | What the review said | What is accurate | Effect |
|---|---|---|---|
| R1 | The fully self-hosted Managed Agents version is the exception to zero data retention | The documented exception is "self-hosted Managed Agents under Legacy ZDR" ([overview](https://platform.claude.com/docs/en/managed-agents/overview)) **[Verified]** | Don't plan on a zero-retention route; treat retention as a legal question |
| R2 | The experiment showed the frame blocks sending data out | The **content policy** blocked `fetch` and images; the frame sandbox alone doesn't block network requests. The frame's self-navigation was stopped by the stand-in Trail page's `frame-src` rule. A prototype opened directly in a tab can still navigate away with data in the address **[Tested + Verified]** | A preview can't be made fully leak-proof. **Prototypes must never handle real company data.** This becomes a rule, not a hope |
| R3 | "Read Trail's cookie: Blocked" | The probe read the preview's own cookies, not Trail's. Trail's cookie was out of reach in both frames because it belongs to another origin **[Tested]** | Row relabelled; conclusion unchanged |
| R4 | The 20-person estimate | It assumed one generation per prototype, while the review's own MVP makes two alternatives. It also left out planning calls and repairs | Estimates restated as a range in section 8 |
| R5 | Built-in prototypes stay as Next.js pages beside runtime prototypes | Then built-ins could never be compared, versioned or shared like the rest: two products after all | **Changed:** built-ins are published through the same artifact pipeline (section 9) |
| R6 | `metadata.json` is the only source for public pages (D-17) and there is "no Add Prototype button" (D-17) | Both are accepted decisions in PR #6 that this direction would supersede **[Verified]** | Superseding D-17 needs an explicit owner decision and the supervisor's approval |

### Missing considerations, now added

- **Agent text shown in Trail is untrusted.** Plans, summaries and error text from the agent must be shown as plain text, never as HTML, or the agent could attack Trail's own page.
- **Opaque-origin previews need cross-origin headers.** A strict frame has a `null` origin, so module scripts and fonts load as cross-origin requests. The experiment's server sent `Access-Control-Allow-Origin: null`; behaviour without it wasn't tested **[Tested]**. The preview service must set this deliberately.
- **A simpler alternative to an agent sandbox.** For small single-page prototypes, Trail could call a model API directly to produce files and run its own build-and-repair loop in one sandbox. This removes a vendor and a sandbox, at a possible cost in quality. The review only compared agent products. See section 1.
- **Account removal.** Company sign-in also means acting on leavers: session revocation, and transferring ownership of their prototypes.
- **The kit is a supply chain.** It needs a lockfile, a version number and CI, since every prototype runs its code.

### What still holds

The comparison of build-time, runtime and hybrid; the separate preview domain; the clean build; individual sign-in before creation; Postgres as registry and queue; immutable versions; the provider interface; and the need for supervisor approval. The local experiment remains Chromium-only and local.

## 1. Executive recommendation

**Adopt the runtime-managed direction, with one change and one test.**

- **The change:** built-in prototypes such as Motion Tuner don't form a second product. Their source stays in Git, but CI publishes them as versions in the **same registry and artifact pipeline** that employee prototypes use. The gallery, preview, comparison and permissions work identically. Only the origin of a version differs: a developer's merged pull request or an employee's AI job.
- **The test:** the first milestone compares two ways of producing code before we commit to one:
  1. a hosted agent (Claude Managed Agents), and
  2. a direct loop in which Trail asks a model for files and repairs build errors itself.

  Both sit behind the same `CodeGenerator` interface, so the loser costs little.

### Where the preferred direction was challenged

| Element of the preferred direction | Challenge | Verdict |
|---|---|---|
| Trail as the employee-facing app | None found | **Keep** |
| A backend orchestration layer | A separate service adds deployment and monitoring | **Keep, as a module inside Trail** until load or isolation needs prove otherwise |
| A replaceable agent execution layer | For single-page prototypes, an agent product may be more than needed; a direct model loop is simpler and provider-neutral | **Keep the interface; decide the implementation by trial** |
| Disposable, isolated build environments | Building inside the agent's sandbox would save a vendor | **Keep a separate clean build.** It makes checks trustworthy and lets the generator be swapped. If the direct loop wins, it becomes the *only* sandbox |
| Automated build and test | None | **Keep**; reuse `check-ui` logic |
| Immutable versioned artifacts | None | **Keep** |
| A registry | None, once there are users | **Keep**; also used for built-ins (change R5) |
| Independent preview delivery | Adds a domain and a service | **Keep.** It is the most important security control |

### Alternatives, briefly

- **Build-time (today):** right for the original brief and for curated developer work. Wrong for employees: every prototype needs Git, a rebuild and a deployment, and unreviewed code would run on Trail's origin. GitHub itself advises keeping generated files out of Git ([limits](https://docs.github.com/en/repositories/creating-and-managing-repositories/repository-limits)) **[Verified]**.
- **Hybrid with two equal paths:** keeps everything, but duplicates every feature and splits the gallery. Rejected.
- **Buying a tool instead:** commercial prompt-to-app tools exist. They weren't evaluated hands-on, so this remains open **[Assumption]**. Trail's case rests on company control of data and on the evaluation workflow, which phase 1 must confirm with real users.

**Superseded 2026-12-21:** the owner decided not to pursue this phase now (D-18). The approval brief in section 12 has not been sent.

## 2. Proposed architecture

```mermaid
flowchart TB
  subgraph Browser["Employee's browser"]
    UI["Trail pages"]
    Frame["Strict preview frame"]
  end

  subgraph Trail["Trail app: trail.company (trusted)"]
    Web["Pages and API<br/>sign-in, permissions, quotas, audit"]
    Orc["Orchestrator module<br/>jobs, leases, retries, cleanup"]
    Gen["CodeGenerator adapter"]
    Bld["Builder adapter"]
  end

  IdP["Company identity provider<br/>(OpenID Connect)"]
  DB[("Postgres<br/>registry, versions, jobs, audit")]
  OBJ[("Private object storage<br/>sources, artifacts, logs")]
  AI["AI provider<br/>(Claude first)"]
  SB["Build sandbox<br/>no network, no secrets"]
  PV["Preview service<br/>trail-previews.example (separate domain)"]
  CI["GitHub CI<br/>publishes built-in prototypes"]

  UI <--> Web
  Web <--> IdP
  Web <--> DB
  Orc <--> DB
  Orc --> Gen --> AI
  Orc --> Bld --> SB
  Orc <--> OBJ
  CI -->|"signed publish request"| Web
  PV -->|"read-only"| OBJ
  UI -. "signed, expiring link" .-> Frame
  Frame --> PV
  Frame <-. "postMessage: fixed list" .-> UI
```

Three trust zones:

| Zone | Contains | May reach |
|---|---|---|
| **Trusted** | Trail app, orchestrator, database, storage credentials, provider keys | Everything it needs |
| **Untrusted code** | The AI's work area and the build sandbox | Nothing, except what the adapter hands in and collects |
| **Untrusted content** | Running previews | Only the preview service, under a strict content policy |

## 3. Employee journey

### MVP journey

| Step | Employee sees | System does |
|---|---|---|
| 1 | Signs in with the company account | OpenID Connect; session stored server-side |
| 2 | "New prototype": a text box, three examples and a notice about allowed data | Nothing sent to AI yet |
| 3 | Submits the idea | Checks quota and budget; creates prototype, job, and audit entry; returns at once |
| 4 | Progress page: Queued, Writing, Building, Checking, Ready; can leave and return | Worker takes the job, generates source, builds and checks it |
| 5 | Preview at phone and desktop width, with the prototype's own controls | Signed link to the preview domain, shown in the strict frame |
| 6 | "Ask for a change": types a request | New job from version 1's source and the request |
| 7 | Version 2 opens; "Version 1" is one click away | Version 1 is untouched; both remain viewable |
| 8 | On failure: plain explanation, "Try again", last good version stays | Logs kept for support; no partial version |

### After the MVP

Shaping questions and plan approval; two alternatives at once; side-by-side comparison with shared settings; decisions and reasons; sharing; feedback from colleagues; remix of built-ins; export for developers.

## 4. Component responsibilities

| Component | Responsible for | Not responsible for |
|---|---|---|
| **Trail pages** | Gallery, create form, progress, preview frame, version list, plain-language errors | Running generated code |
| **Trail API** | Sign-in, permission checks at the data, input validation, quotas, audit, issuing signed preview links | Long-running work |
| **Orchestrator** (module in Trail; runs from a scheduled worker and on demand) | Claiming jobs (`FOR UPDATE SKIP LOCKED`), state changes, leases, retries, cancellation, timeouts, cleanup, cost recording | Generating code |
| **CodeGenerator adapter** | Turning (kit version, instructions, previous source, request) into a source bundle; reporting tokens and cost; deleting provider-side data | Building, storing or deciding success |
| **Builder adapter** | Running a fixed build-and-check script on a source bundle in a fresh sandbox with no network; returning files, report and screenshots | Deciding which version is current |
| **Registry** (Postgres) | Users, prototypes, versions, jobs, events, permissions, audit | File contents |
| **Object storage** | Source archives, artifacts and logs, addressed by hash | Permission decisions |
| **Preview service** | Verifying signed links, serving artifact files with strict headers | Any knowledge of users or Trail sessions |
| **Prototype kit** (versioned package from Trail's repository) | React, tokens, controls, settings bridge, approved libraries | Network access, storage, Trail APIs |
| **CI** | Checking Trail's own code; publishing built-in prototypes as versions | Employee prototypes |

### Interfaces (illustration, not implemented)

```ts
interface CodeGenerator {
  generate(input: {
    jobId: string;
    kitVersion: string;
    instructionsVersion: string;
    request: string;                 // employee's text, treated as untrusted
    baseSource?: SourceBundle;       // previous version, for changes
    limits: { maxCostUsd: number; maxMinutes: number };
  }): Promise<{ source: SourceBundle; summary: string; usage: Usage }>;
  cancel(jobId: string): Promise<void>;
  purge(jobId: string): Promise<void>;   // delete provider-side sessions and files
}

interface Builder {
  build(input: { source: SourceBundle; kitVersion: string }): Promise<{
    ok: boolean;
    artifact?: FileSet;              // static files only
    checks: CheckResult[];
    errors: string[];                // fed back for a repair attempt
  }>;
}
```

The direct-loop generator calls `Builder` for its repair attempts. The hosted-agent generator does its own work and returns source, which is then rebuilt cleanly regardless.

### Communication rules

- Browser requests never wait for AI; they create a job and return.
- The MVP shows progress by polling every few seconds. Streaming can come later.
- Provider webhooks, if used, are verified and safe to receive twice. The scheduled sweep remains the safety net.
- Nothing from a sandbox is trusted: archives are checked for size, file count, file types and paths before storage.

## 5. Data model and lifecycle

### MVP tables

| Table | Key fields | Notes |
|---|---|---|
| `users` | `id`, `idp_subject` (unique), `email`, `name`, `role` (`creator`, `admin`), `disabled_at` | Created at first sign-in |
| `sessions` | `id` (random), `user_id`, `expires_at`, `revoked_at` | Server-side, so revocation is immediate |
| `prototypes` | `id`, `slug` (unique), `title`, `owner_id`, `origin` (`employee`, `builtin`), `visibility` (`private` for MVP), `current_version_id`, `archived_at`, `deleted_at` | Registry entry |
| `versions` | `id`, `prototype_id`, `number`, `parent_version_id`, `source_sha256`, `artifact_sha256`, `kit_version`, `request_text`, `checks` (JSON), `created_by`, `created_at` | Never updated after insert |
| `jobs` | `id`, `prototype_id`, `base_version_id`, `kind` (`create`, `change`), `state`, `attempt`, `lease_until`, `deadline`, `max_cost_usd`, `cost_usd`, `idempotency_key` (unique), `error_code`, `created_by` | One running job per prototype |
| `job_events` | `id`, `job_id`, `at`, `state`, `message` | The progress shown to the employee |
| `audit_log` | `id`, `at`, `actor_id`, `action`, `target_type`, `target_id`, `details` | Append-only |
| `usage_ledger` | `id`, `job_id`, `user_id`, `provider`, `model`, `input_tokens`, `output_tokens`, `cost_usd` | Basis for quotas and reports |

Added after the MVP: `grants`, `public_releases`, `briefs`, `variants`, `feedback`, `decisions`.

### Object storage layout

```text
sources/<sha256>.tar.gz          source of a version
artifacts/<sha256>/index.html    built files, served by the preview service
artifacts/<sha256>/assets/...
logs/<job-id>.json.gz            build and check output (support only)
```

Content-addressed paths never change, so files can be cached safely and two identical versions share storage.

### Job lifecycle (MVP)

```mermaid
stateDiagram-v2
  [*] --> Queued
  Queued --> Generating: claimed
  Generating --> Building
  Building --> Checking
  Checking --> Ready: checks pass
  Building --> Generating: repair, at most 2
  Checking --> Generating: repair, at most 2
  Generating --> Failed: limit or error
  Building --> Failed: repairs used up
  Checking --> Failed: repairs used up
  Queued --> Cancelled
  Generating --> Cancelled
  Ready --> [*]
  Failed --> [*]
  Cancelled --> [*]
```

- A version row is written, and `current_version_id` moved, in **one transaction** at Ready.
- A job whose lease expires is retried once for infrastructure errors, then failed.
- Every terminal state triggers cleanup: sandbox destroyed, provider data purged.

### Prototype lifecycle

| State | Meaning | MVP? |
|---|---|---|
| Active | Has at least one version | Yes |
| Archived | Hidden from the gallery; still viewable by owner | Yes |
| Deleted | Hidden; removed for good after 30 days **[Assumption: needs a company retention rule]** | Yes |
| Shared, Public | Later, with grants and public releases | No |

### Retention and cleanup **[Recommendation; periods need company approval]**

| Data | Kept | Removed by |
|---|---|---|
| Versions and artifacts of active prototypes | While the prototype exists | Prototype deletion |
| Deleted prototypes | 30 days, then purged | Daily cleanup |
| Failed job sources and logs | 30 days | Daily cleanup |
| Provider sessions and files | Until the job ends | `purge` at job end; daily check for leftovers |
| Sandboxes | Until the job ends | Builder; daily check for leftovers |
| Audit log | At least 1 year | Not deleted by users |
| Unreferenced storage objects | 7 days after last reference | Weekly cleanup |

## 6. First MVP: scope and acceptance criteria

**The slice:** an employee opens Trail, describes an idea, sees progress, gets a working prototype, opens its preview and asks for a change that creates version 2.

### In scope

- Company sign-in and server-side sessions for an allowlisted pilot group
- Create form, progress page, preview page, version list with version 1 and version 2
- API routes:

| Route | Purpose |
|---|---|
| `POST /api/prototypes` | Create a prototype and its first job |
| `GET /api/prototypes` | List the person's prototypes |
| `GET /api/prototypes/:id` | Prototype, versions and current job |
| `POST /api/prototypes/:id/changes` | Request a change; creates a job |
| `GET /api/jobs/:id` | State and events, for polling |
| `POST /api/jobs/:id/cancel` | Cancel a job |
| `POST /api/versions/:id/preview-link` | Issue a signed preview link |
| `POST /api/prototypes/:id/archive` and `DELETE /api/prototypes/:id` | Archive and delete |

- Orchestrator, one generator (chosen by M1), clean builder, object storage, preview service on a separate domain
- Kit v1: React, tokens, Button, the control panel, sliders and settings saved through the bridge; no other libraries
- Per-job, per-person and global spending limits, and a global stop switch
- Audit for sign-in, create, change, preview, archive, delete and admin actions

### Postponed

| Capability | Why it can wait |
|---|---|
| Plan approval and shaping questions | Valuable, but not needed to prove the pipeline |
| Two alternatives and side-by-side comparison | Next milestone; the data model already allows it |
| Sharing, public pages, og:image and og:video for runtime prototypes | Need grants and a publishing review |
| Feedback, decisions, search | Product layer after the pipeline works |
| Remix of built-ins; built-ins in the registry | Migration step 4 |
| Export to a code project | Needed for handover to developers, not for the pilot |
| Uploads (images, data files) | Data-governance risk |
| Server-backed prototypes | Separate approval |
| Streaming progress | Polling is enough |
| A second AI provider | The interface allows it; add when needed |

### Acceptance criteria

| # | Criterion | How it is checked |
|---|---|---|
| A1 | A pilot user creates a prototype and sees version 1 **without any developer help** | Observed sessions with 5 non-technical employees |
| A2 | A change creates version 2; version 1 still opens unchanged | Automated end-to-end test |
| A3 | At least 70% of a fixed set of 20 representative ideas reach Ready on the first job **[Assumption: target to confirm in M1]** | Evaluation run |
| A4 | Median time from submit to preview within a limit agreed after M1 (initial target 5 minutes) **[Assumption]** | Measured |
| A5 | No job exceeds its cost limit; the global stop switch blocks new jobs within one minute | Automated test |
| A6 | Generated code can't read Trail's cookies, storage or pages; can't call other hosts by `fetch`; can't open its preview without a valid link | Automated escape tests on the **hosted** preview, in Chromium, Firefox and WebKit |
| A7 | A user can't see, preview or change another user's prototype by guessing ids | Automated permission tests |
| A8 | After a job ends, no sandbox or provider session remains | Cleanup report |
| A9 | Every create, change, preview and delete appears in the audit log with the person's identity | Automated test |
| A10 | Every error the employee sees is plain language, with no stack traces | Review of error screens |
| A11 | Trail's existing CI, gallery and built-in prototypes still pass their checks | CI |

## 7. Security and isolation requirements

Each requirement is a release condition for the MVP pilot unless marked.

### Generated code and company information

- **S1** Generated code never runs on Trail's origin or the Trail server.
- **S2** Agent and build environments hold no Trail credentials, user data or other prototypes. The build sandbox has no network at all.
- **S3** Provider keys and storage credentials exist only in Trail's server environment.
- **S4** Agent and build output is parsed as data: limited size, file count and types; paths checked; never executed by Trail.
- **S5** Text from the agent is shown as plain text in Trail.
- **S6** **Allowed data rule:** the MVP accepts only non-confidential descriptions. No customer data, personal data, credentials or uploads. The create form says so, and where text is sent.

### Browser and preview isolation

- **S7** Previews are served from a separate registered domain with its own hostname per prototype.
- **S8** Every preview response sends `Content-Security-Policy: sandbox allow-scripts; default-src 'self'; connect-src 'self'; frame-ancestors https://trail.company` (exact policy to be tested), plus `X-Content-Type-Options: nosniff` and `Referrer-Policy: no-referrer`.
- **S9** Trail frames previews with `sandbox="allow-scripts"` only, and its own `frame-src` allows only the preview domain.
- **S10** The settings bridge accepts a fixed list of messages, checks their source and shape, and treats them as untrusted.
- **S11** Because the CSP can't stop every leak (R2), the allowed-data rule (S6) is the real control for what a preview could leak.

### Identity, ownership and audit

- **S12** Company sign-in through OpenID Connect; only allowlisted users in the pilot.
- **S13** Sessions are server-side, HttpOnly, Secure and SameSite=Lax, revocable at once, and expire after a period the company sets.
- **S14** Every query is limited to rows the person may access; ids are random.
- **S15** Disabled users lose access at their next request; their prototypes can be transferred by an admin.
- **S16** Audit entries are append-only and include admin access to others' prototypes.

### Preview access

- **S17** Preview links are signed, expire within minutes and are bound to one version.
- **S18** The preview service checks the link on every file and keeps signed paths out of logs.
- **S19** Private previews are sent with `Cache-Control: private, no-store`; no CDN caching until tested.

### Limits, abuse and cost

- **S20** Limits on cost and time for each job, on spending per person per day and month, and on total spending per month. There is also one running job per person and a global concurrency cap.
- **S21** A global stop switch blocks new jobs and cancels running ones.
- **S22** Rate limits per user in Postgres, in addition to any host firewall.
- **S23** Failed sign-ins and unusual spending raise alerts.

### Operations

- **S24** Fail closed: missing secrets or configuration stop the service rather than open it.
- **S25** Database backups with point-in-time recovery; restore tested once before the pilot.
- **S26** A runbook to disable one prototype, one user, the generator or the whole service.
- **S27** A security review of the hosted pilot before employees outside the build team use it.

## 8. Hosting and cost

### Required infrastructure

| Need | Candidate | Approval |
|---|---|---|
| Trail app and API | Vercel Pro (company team) or a company container host | Company account; Hobby is for "personal or non-commercial use" only ([terms](https://vercel.com/legal/terms)) **[Verified]** |
| Scheduled worker | Host's scheduled jobs, or one small always-on worker | With the host |
| Postgres | Managed Postgres in an approved region | Vendor, region, backups |
| Object storage | Private store (Vercel Blob private, S3 or R2) | Vendor, region |
| Build sandbox | Vercel Sandbox, E2B or similar microVM service | Vendor and data terms |
| AI | Claude API on a company account (Managed Agents or direct) | Data terms, budget |
| Preview domain | A new registered domain | Purchase and DNS ownership |
| Sign-in | Company identity provider | IT registration |
| Monitoring | Host logs plus error alerts | Owner of alerts |

### Published prices **[Verified, 2026-12-20]**

Vercel Pro is $20 per developer seat a month with $20 of usage credit ([pricing](https://vercel.com/pricing)). Vercel Sandbox charges $0.128 per active CPU-hour and $0.0212 per GB-hour ([pricing](https://vercel.com/docs/sandbox/pricing)). Managed Agents adds $0.08 per running session-hour to token costs ([pricing](https://platform.claude.com/docs/en/about-claude/pricing)). Claude Opus 5.5 costs $4 per million input tokens and $20 per million output tokens; Sonnet 5.5 costs $2 and $10. Database, storage, domain and identity-provider costs weren't priced.

### AI cost: estimates, not operating costs

The review's per-job figures are guesses about token use, not measurements. Treat them as a range until M1 measures real jobs.

| Assumption | Low | Middle (review's figures) | High |
|---|---|---|---|
| Cost of a first version | $0.70 | $1.40 (Sonnet) to $2.83 (Opus) | $8 (long agent runs, repairs) |
| Cost of a change | $0.20 | $0.40 to $0.80 | $3 |
| Jobs that fail and are paid for anyway | 10% | 20% | 40% |

For a 20-person pilot, each making 5 prototypes with 5 changes a month: **roughly $150 to $2,500 a month**, with about $400 to $1,000 most likely **[Assumption]**. Two alternatives per idea would add about half again to the first-version share. Infrastructure is likely small beside this.

What controls the cost more than the model choice:

- hard per-job and per-person limits;
- settings that change a prototype without AI;
- a small, well-documented kit, so the AI reads less;
- measuring cost per *successful* version, not per job.

**Proposed budgets for approval:**

- **M1 spike:** up to about $200 of AI and sandbox usage for 2 approaches × 20 briefs, plus repeats.
- **Pilot:** a monthly cap set after M1.

## 9. Migration from the current implementation

The aim is one product throughout: existing work keeps working at every step.

| Step | Change | Keeps working |
|---|---|---|
| 0 | Merge PR #6 when approved. Commit Purple Piano when the owner decides. Nothing else changes | Everything |
| 1 | M1 spike runs **outside** the Trail app, in a separate folder or repository, with synthetic briefs | Everything; Trail untouched |
| 2 | Kit extracted into a versioned package from `components/control-panel`, the button, tokens and the settings hook. Existing prototypes import it unchanged | Motion Tuner, Purple Piano, CI |
| 3 | Platform foundation added to Trail: sign-in, Postgres, registry, preview service. Shared password gate not built if company sign-in is approved (decision O3) | Gallery still reads folders |
| 4 | **Built-ins join the registry.** CI builds each built-in's `prototype.tsx` with the kit and publishes it as a version owned by a system account. The gallery reads the registry, so built-ins and employee prototypes appear in one list | Built-in pages still served by Next.js during the change |
| 5 | Built-in pages switch to the strict preview frame; generated `/p/<slug>` routes are retired once runtime publishing exists | One preview path for all |
| 6 | Employee creation (MVP) enabled for the pilot group | All of the above |

### How built-ins and employee prototypes coexist

| | Built-in (Motion Tuner, Purple Piano) | Employee prototype |
|---|---|---|
| Where source lives | Trail's Git repository | Object storage |
| Who makes a version | A developer's reviewed pull request, published by CI | An AI job requested in Trail |
| Registry, versions, gallery, preview, permissions | **Same** | **Same** |
| Can be changed in Trail by employees | No; "Remix" makes an employee copy | Yes, by its owner |
| Entry point | `prototype.tsx` | `prototype.tsx` |

**What this means for existing work:**

- **Motion Tuner:** first built-in published through the pipeline, and the reference for settings and comparison.
- **Purple Piano:** stays untouched in its worktree. It joins later after small changes: a `prototype.tsx`, and replacing `next/link` **[Verified: it imports `next/link`]**. It is the best test of touch and audio inside a strict frame.
- **CI:** stays the gate for Trail's own code and gains the publishing step.
- **`metadata.json`:** stays the source for built-ins and seeds their registry entries.
- **D-02:** revisited when the settings bridge is designed.
- **D-09 and C-04:** superseded at step 4.
- **D-17:** superseded at step 6.

## 10. Phased roadmap

| Milestone | Depends on | Delivers | Exit condition |
|---|---|---|---|
| **M0 Approval** | This plan | Supervisor decision (section 12); owner decisions (section 11); decision on the 23 December handover | Written approvals |
| **M1 Spike** | M0; AI and sandbox accounts; ~$200 budget | Throwaway pipeline outside Trail: generate → clean build → artifact → strict frame on a second domain → change → version 2, for both generator approaches, on 20 synthetic briefs | Chosen generator; measured success rate, time and cost per version; escape tests pass in three browsers |
| **M2 Foundation** | M1; host, database, domain and sign-in approved | Company sign-in, sessions, registry, audit, storage, preview service, kit package; developers can upload a version; **no AI** | Permission and escape tests pass on the hosted preview; restore drill done |
| **M3 Built-ins in the registry** | M2 | CI publishes Motion Tuner; gallery reads the registry | One gallery; existing checks green |
| **M4 MVP creation** | M2 (M3 can run in parallel) | Section 6 scope | Acceptance criteria A1–A11 |
| **M5 Pilot** | M4; security review (S27); data rules approved | One team, capped budget, named support | Pilot measures reviewed; go, change or stop |
| **M6 Compare and decide** | M5 | Alternatives, comparison, decisions, sharing, remix | Chosen from pilot evidence |
| **Later** | Separate approval | Public publishing of runtime prototypes, feedback, export, uploads, server-backed prototypes, second provider | Case by case |

The critical path is M0 → M1 → M2 → M4 → M5. M3 can run alongside M4.

## 11. Decisions required from the owner

| # | Decision | Recommendation |
|---|---|---|
| O1 | Adopt the runtime-managed direction with built-ins published through the same pipeline | Yes |
| O2 | Supersede D-17's "no Add Prototype button" and "metadata is the only source", subject to supervisor approval | Yes, recorded when approved |
| O3 | Skip the shared password gate and go directly to company sign-in, if the supervisor agrees | Yes |
| O4 | What happens to the 23 December handover: deliver the remaining brief items, or hand over this plan instead | Hand over the current state and this plan; don't rush the gate |
| O5 | Merge PR #6 | Yes. Its contract is used in step 4; its routes retire in step 5 |
| O6 | Merge PR #7 as a proposal record, after review | Yes, once corrections are accepted; mark both documents "Proposed" |
| O7 | Run M1 with both generator approaches | Yes |
| O8 | Static prototypes only, with the allowed-data rule | Yes |
| O9 | Localhost by default for local development | Yes, as its own small pull request |
| O10 | Who will operate and support the platform after the assignment | Name a person before M5 |

## 12. Supervisor approval brief

**Subject: Proposal to evolve Trail into a company prototyping platform**

**What was asked:** a personal prototype playground. Prototypes are added by a coding agent in the repository, never from inside the app, behind a shared password, with no database.

**What we propose:** a company platform in which employees describe an idea in Trail and get a working, versioned prototype they can try, change and keep. An AI agent writes the code in an isolated environment; Trail never runs that code itself. Employees don't need a terminal, code or GitHub.

**What stays from the original assignment:**

- the gallery
- prototype rules for phone, light and dark, and tokens
- `HOW_IT_WORKS.md`
- private by default
- the `prototype.tsx` entry point
- Motion Tuner and Purple Piano
- CI and the checks
- AI calls only on the server

**What changes:**

- prototypes can be created inside the app
- individual company sign-in replaces the shared password
- a database and private storage are added
- previews are served from a separate domain

**What we ask you to approve:**

1. **In-app creation** by employees, replacing the brief's "no new-prototype button or create API" rule.
2. **Individual accounts and a database**, replacing "no databases" and the shared password.
3. **Use of an AI provider** (Claude first) and a **data rule**: in the pilot, only non-confidential descriptions, no customer or personal data, no uploads. This also needs agreement from whoever handles legal and security.
4. **Budget:** about $200 for a two-week technical spike; then a capped monthly pilot budget, proposed after measuring real costs. Current estimates for 20 people range widely, from about $150 to $2,500 a month, mostly AI usage.
5. **Company accounts and ownership:** hosting under a company account (not a personal free plan), a preview domain owned by the company, registration with the company sign-in system, and a named owner for support after the assignment.

**What happens next if approved:** a technical spike that uses only made-up example ideas and touches no company data or the Trail app. It measures quality, speed, cost and isolation, and ends in a go or no-go recommendation.

**If not approved:** Trail continues as specified in the original brief, and nothing built so far is lost.
