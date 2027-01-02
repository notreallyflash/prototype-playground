# A public page about Trail

`index.html` is one static page, with no script, that shows what is in Trail to someone who cannot sign in: a recruiter, for instance. It was made for the owner's portfolio. **It has not been published.** Decision C-43 in `docs/DECISIONS.md` says why it exists and what it must never contain.

## What is on it

- The prototypes that run in Trail: each one's cover, title and description (from its `metadata.json`), its stage (from its record), what it is built with, and a real screenshot, labelled as one.
- The five other projects: each one's cover, stage, what exists and what is not built yet, copied from `components/gallery/more-projects/projects.ts`.
- What the five stages mean, and four short facts about how Trail is built.

## What is not on it

No review or finding, no record's text, no decision, no roadmap, no entry number, nothing about a session, and no link into the workspace. Its two links are "Back to the portfolio" (`../`) and LaunchPad's public repository.

It makes **no statement about who did what**. How the owner's own contribution is described is for the owner to write.

## Making it again

After something it shows has changed:

```
npm run build
node docs/showcase/make.mjs
```

The script starts a throwaway copy of Trail on this computer (port 3133, or `SHOWCASE_PORT`), copies the covers out of the gallery, writes `index.html` from `template.html`, copies the dark screenshots from `thumbnails/` into `shots/`, and stops the server. Change the wording in `template.html`, never in `index.html`.

## Publishing it, when the owner approves

The portfolio is a static site on GitHub Pages, in the repository `notreallyflash.github.io`. Nothing there has been touched.

1. Copy `index.html` and the `shots` folder into a new folder in that repository, for example `trail/`.
2. In the portfolio's own `index.html`, add a project in the work section that links to `trail/`.
3. Commit and push that repository. GitHub Pages serves it at `/trail/` a minute or two later.

The page uses the fonts a visitor's device has unless the portfolio's own are loaded: add its font link to the `<head>` to match.

Before publishing, the owner should decide which projects may be shown (EcoDrop's and Veridian's own repositories are private), and read every sentence on the page.
