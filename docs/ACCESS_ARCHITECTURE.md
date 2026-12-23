# Access architecture: experiment report

**Status:** recommendation accepted by the owner (2026-12-20, D-17 in [DECISIONS.md](DECISIONS.md)). All eight items of the recommended implementation are built: items 3 and 4 in M2.2 (merged in PR #6), the rest in M2.3 (merged in PR #8; C-15). Write protection (D-21, PR #12) was added afterwards. Two things are still open: rate limiting keeps its counts in memory until the host is chosen, and nothing has been tested on a real host. The report below is as written at the time.

## Summary

- **The planned architecture is viable, with two changes.** The gate must also cover Next's static files, and public prototypes need a separate route file each, not one shared dynamic route.
- **The usual Next.js setup is not enough.** With static files left out of the gate, as in the example in the Next.js docs, a signed-out visitor could download every private prototype's browser code.
- **The recommended design leaked nothing** in 1,018 signed-out requests, and public prototypes still worked fully.
- **Two things are still unproven:** behaviour on a real host, and rate limiting, which depends on the host (P-02).

## How it was tested

- A disposable clone of `main` (`dc374da`), outside the repository, with Next.js 16.5.3 production builds run with `next start` on Windows.
- One public and two private test prototypes. Unique markers were planted in each one's code, data, lazy-loaded part, CSS, imported image, title, description and thumbnail. A marker in a signed-out response is a leak.
- Each gate design got the same 1,018 requests: every static file, possible source maps, manifests and server files, pages (including the router's data requests), thumbnails, the image optimizer, path tricks (`..`, encoding, double slashes, case) and forged headers and cookies.
- **Control:** the same requests with a valid session found 129 leaks, so the test can see them.
- The session code was a minimal stand-in, not the production design.

## Experiment A: public routing

| Design | Public works | Private and unknown return 404 | Private code in files the public page loads |
|---|---|---|---|
| One dynamic route that imports by slug | Yes | Yes | **Yes: both private prototypes** (7 of 20 files) |
| Rewrite to the internal page with a signed header | Yes | Yes | None (14 files) |
| **One route file per public prototype** | Yes | Yes | None (14 files) |

- The dynamic route is ruled out. The bundler can't know which slug will be asked for, so it puts every prototype in the public page's files. Behind a strict gate it doesn't leak; instead the public page breaks.
- The rewrite works, but a signed header then opens internal pages, and the public check lives in the proxy. The route-file design has no such header.
- On the dynamic route, 404 responses for private and unknown slugs were identical apart from the slug, so they don't reveal which names exist.
- Setting `public` to `false` on a running server returned 404 at once on the first and third designs. The prototype's own code files stayed available until the next build.

## Experiment B: private code protection

| Signed-out requests | Page checks only | Docs example (static files open) | Deny by default + allowlist |
|---|---|---|---|
| Responses that leaked | 129 | 43 (47 with a warm image cache) | **0** |
| Private code, data, CSS, images | Leaked | **Leaked** | Blocked |
| Thumbnails in `public/` | Leaked | Blocked directly | Blocked |
| Thumbnails through `/_next/image` | Leaked | Leaked only with a warm cache | Blocked |
| Private title and description | Leaked | Blocked | Blocked |
| Manifests and server files | No leak | No leak | Blocked |
| Forged headers, cookies and paths | No new leak | No new leak | No leak |

In the third design, the gate refuses everything unless there is a session or the file is on a list, made at build time, of what the login and public pages load. In a real browser, signed-out login and public pages (including a lazy-loaded part) and signed-in private pages all worked without errors.

### Weaknesses found

1. **Static files are not private by default.** Their names are hard to guess, but anyone who has one can fetch it.
2. **A page check alone leaks titles.** A prototype with a fixed `metadata` export sent its title and description in the 404 response. The check must also run in `generateMetadata`.
3. **A forgotten page check is silent.** Motion Tuner was left without one, and nothing failed. This needs an automated check.
4. **The image optimizer is a side door.** With an empty cache, the docs pattern refused private thumbnails. Once the cache held one (in the test, filled by an ungated server sharing the build folder), it was served without a session, because that gate skips `/_next/image`.
5. **Static files are marked publicly cacheable for a year.** A shared cache could hand private files to others. The gate can replace that header: it returned `private, max-age=3600`.
6. **Source maps contain original source, comments included.** They are off by default (no `.map` files) and must stay off in production.
7. **Missing secrets failed closed, but untidily.** No private content was served, but a request with a session cookie got a 500 instead of a refusal.

### Can private code in the allowlist be caught automatically?

Yes. Using source maps from a separate check build, a script listed which prototype folder each allowed file was built from. It passed the recommended design and reported 12 private sources in the dynamic-route design. One file had no map: Next's browser polyfill.

## Recommended implementation

1. **Gate:** `proxy.ts` with no `matcher`, so it sees every request. Deny by default. Allow a valid session, the login page, `/p/*`, and the build-time allowlist. Give gated files a private cache header.
2. **Independent checks:** one `requireAccess()` used by every page, its `generateMetadata`, every API route and the functions that read prototype data. A CI check fails if a page or route lacks it.
3. **Public prototypes:** one small route file per `"public": true` prototype, written by a script and checked in CI. Each still checks `public` on the server per request.
4. **Prototype shape:** each prototype exports its component from its own file (such as `prototype.tsx`), so the guarded internal page and the public page can share it.
5. **Thumbnails:** stored outside `public/` and served by a route that checks access. `/_next/image` stays closed.
6. **Session:** seven-day signed cookie, `HttpOnly`, `Secure`, `SameSite=Lax`. One function reads it, which is the only part SSO would replace.
7. **Secrets:** a password hash and a signing secret, from environment variables. If either is missing, sign-in is impossible and every protected request is refused cleanly.
8. **CI:** the leak tests above, as a permanent Playwright and HTTP suite, plus the source-map check on the allowlist.

**Needs your approval because it changes earlier decisions:** item 3 adds a generated file per public prototype, and D-09 chose to have no generated registry. Item 4 adds a rule for every prototype, including Motion Tuner and Purple Piano.

## Alternatives

| Option | For | Against |
|---|---|---|
| **One app, strict gate (recommended)** | One deployment; passed every test | Depends on a correct allowlist, so CI must check it on every build |
| **Two builds: public-only and private** | Strongest: private code isn't in the public build at all. Tested: the private prototypes were absent and returned 404 | Two deployments to run; making a prototype public means redeploying |
| **Leave static files open** | Simplest | Private code can be downloaded. Doesn't meet "private by default" |
| **The host's own login** (such as Vercel Deployment Protection) | No code to write | Tied to the host and plan, and public `/p/` links would need an exception. Not tested |

Move to two builds if the allowlist proves fragile, or if prototypes start to hold genuinely sensitive material.

## Infrastructure needed

- **Rate limiting needs shared state.** Counting failed sign-ins in memory only works on a single, long-running server. Options:
  - **Host firewall rule.** Vercel offers [rate limiting on all plans](https://vercel.com/docs/vercel-firewall/vercel-waf/rate-limiting): one rule per project on Hobby and 40 on Pro, counted by IP, with windows up to 10 minutes. Counters are per region, so the real limit can be higher.
  - **A small shared store** (such as Redis), which works on any host but adds a service and a secret.
  - **One long-running server** with in-memory counting. Simple, but resets on restart.

  Recommendation: the host firewall rule if hosting is on Vercel, plus a long generated password in every case.
- **Two secrets** per environment, different for previews and production.
- **A host that runs the gate before its cache.** Vercel [documents this](https://vercel.com/docs/routing-middleware), and says it runs for static files when there is no matcher. Running it on every file adds some latency and usage.

## Not tested

- Any real host or CDN. The leak tests must be repeated on the first protected preview, before anything is shared.
- Rate limiting, the sign-in form, session expiry and SSO.
- og:image, and public pages on phones.
- Linux builds. Bundling can also change with any Next.js upgrade, which is why the checks belong in CI.

## Decisions needed

1. Approve the recommended architecture, or choose two builds.
2. Allow one generated route file per public prototype (amends D-09).
3. Adopt the shared `prototype.tsx` convention.
4. Choose the host (P-02), at least provisionally, so rate limiting can be designed.
