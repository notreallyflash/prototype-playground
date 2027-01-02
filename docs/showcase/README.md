# A public page about Trail

`index.html` is one static page, with no script, that shows what is in Trail to someone who cannot sign in: a recruiter, for instance. It was made for the owner's portfolio. **It has not been published.** Decision C-43 in `docs/DECISIONS.md` says why it exists and what it must never contain.

## What is on it

- **Six prototypes that run in Trail.** For each: its cover, title and description (from `metadata.json`), its stage (the one line under `## Stage` in its record), what it is built with, what is built, its limits, and a real screenshot, labelled as one.
- **Five other projects.** For each: its cover, stage, what exists and what is not built yet, copied from `components/gallery/more-projects/projects.ts`. Loop has a real screenshot. LaunchPad has a design mock-up, labelled "Mock-up" with a note that it is not a built app.
- What the five stages mean, and four short facts about how Trail is built.

## What is not on it

No review or finding, no record's text, no decision, no roadmap, no entry number, nothing about a session, and no link into the workspace. Its links are "Back to the portfolio" (`../`) and LaunchPad's public repository.

## Who did what: only the owner says

Without a file called `owner.json` in this folder, the page makes **no statement about who did what**. That is how it is generated today.

`owner.example.json` shows the file's shape with drafts marked DRAFT. To use it, the owner copies it to `owner.json`, rewrites every sentence, removes what is not true, and sets `"confirmedByOwner": true`. The script refuses the file until then. It can hold:

- `trail`: a paragraph shown as "My part in it".
- `projects`: one sentence for any project, shown on its card as "My part".
- `links`: a link for a project. None is added until the owner approves it; the page links only to LaunchPad's repository today.

What each repository's history can and cannot support was reported to the owner directly on 2 January 2027.

## Making it again

After something it shows has changed:

```
npm run build
node docs/showcase/make.mjs
```

The script starts a throwaway copy of Trail on this computer (port 3133, or `SHOWCASE_PORT`), copies the covers out of the gallery, writes `index.html` from `template.html`, copies the screenshots into `shots/`, and stops the server. Change wording in `template.html` or in `make.mjs`, never in `index.html`.

## Publishing it, when the owner approves

The portfolio is a static site on GitHub Pages, in the repository `notreallyflash.github.io`, served from its `main` branch. Nothing there has been touched.

1. Copy `index.html` and the `shots` folder into a new folder `trail/` in that repository. "Back to the portfolio" then leads to the portfolio's first page.
2. Paste the first block of `portfolio-entry.html` into the portfolio's `index.html`, after Pebble's `<article>` in the work section. It uses that page's own classes and adds no style or script. Copy `docs/readme/social-preview.png` to the portfolio as `assets/trail.png`, or leave the picture block out.
3. Commit and push that repository. GitHub Pages serves the page at `/trail/` a minute or two later. No setting, domain or host changes.

The Trail page keeps Trail's own look and follows the visitor's light or dark setting; the portfolio is dark only. Its first typeface, Instrument Sans, is one the portfolio already loads: add the portfolio's font `<link>` to this page's `<head>` to match.

The second block of `portfolio-entry.html` is replacement text for the portfolio's LaunchPad entry, taken from LaunchPad's own README, for the owner to use or not.

## Before publishing, for the owner

- Read every sentence on the page.
- Decide which of the eleven may be shown. To leave one out, remove it from `FACTS` or `PROJECTS` in `make.mjs` and filter its slug.
- Compare the page with what the portfolio already says about the same projects, so the two agree.
