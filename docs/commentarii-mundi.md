# Commentarii Mundi

Historia Arcana customisation of the Ghost Source theme.

Commentarii Mundi is a publication area *inside* Historia Arcana, not a separate
site. This document describes what was added, why, and how to operate it.

> **Master switch.** Commentarii Mundi is on exactly while a **published** Ghost
> page with slug `commentarii-mundi` exists. Unpublish or delete that page and the
> whole publication switches off — no theme upload, no routes change. See §2a.

---

## 1. What was added, and what was touched

Everything Commentarii Mundi needs is in new files. The few upstream
Source files that were modified are listed below, each with its reason.

### New files

```
page-commentarii-mundi.hbs          landing page   /commentarii-mundi/
cm-conflict.hbs                     conflict page  /commentarii-mundi/ukraine/
cm-region.hbs                       region page    /commentarii-mundi/ukraine/mykolaiv/
cm-reports.hbs                      full archive   /commentarii-mundi/berichte/
                                    single report  /commentarii-mundi/ukraine/{slug}/
                                    is post.hbs -> partials/commentarii-mundi/report.hbs

The three cm-*.hbs templates are thin routers behind the master switch (§2a); their
layouts live in partials/commentarii-mundi/page-{conflict,region,reports}.hbs.

partials/commentarii-mundi/
  Level 1, the hub
    hero.hbs, stats.hbs        masthead and its figures
    world.hbs                  world map with a plate per conflict (see §6)
    filters.hbs, sort.hbs      conflict pills, sort order
    panel-situation.hbs        "Aktuelle Lage"
    panel-top-conflicts.hbs    "Konflikte nach Berichten"
    panel-sources.hbs          "Unsere Quellen"
    section-conflicts.hbs      "Konfliktübersichten", made of conflict-card.hbs
  Level 2, a conflict
    page-conflict.hbs          body of cm-conflict.hbs
    hero-conflict.hbs          masthead with the situation map
    type-filters.hbs           Alle / Updates / Analysen
    panel-timeline.hbs         "Chronologie"
    panel-places.hbs           "Betroffene Orte"
    section-other-conflicts.hbs "Weitere Konflikte"
  Level 3, a report
    report.hbs                 the article layout
    panel-facts.hbs            "Auf einen Blick"
    panel-map.hbs              link to the conflict's map
    report-tile.hbs            "Weitere Berichte"
  Shared
    report-card.hbs, report-image.hbs, report-type.hbs, report-sources.hbs
    conflict-image.hbs, locator.hbs, conflict-label.hbs, conflict-url.hbs
    conflict-severity.hbs, severity-kicker.hbs, status.hbs, short-name.hbs
    stat-updated.hbs, breadcrumb.hbs, sidebar.hbs, more.hbs
    panel-signup.hbs, methodology-link.hbs, access-badge.hbs, icons/
  Other pages
    page-region.hbs, page-reports.hbs   bodies of cm-region / cm-reports
    archive-fallback.hbs       what CM routes render while switched off (= tag.hbs)
    source-article.hbs         upstream Source article, moved out of post.hbs

assets/images/cm-world.svg          the world map, built by scripts/cm-world.py
assets/css/commentarii-mundi.css    all .cm-* styles
assets/js/commentarii-mundi.js      progressive enhancement
routes.yaml                         Ghost routing (uploaded separately, see §3)
docs/commentarii-mundi.md           this file
```

`assets/js/commentarii-mundi.js` needed **no** build change: `gulpfile.js` already
globs `assets/js/*.js`.

### Modified upstream files

| File | Change | Why it could not be additive |
|---|---|---|
| `post.hbs` | becomes a router: tag `#commentarii-mundi` **and** master switch on → CM layout, otherwise → the upstream article | Ghost cannot select a template by tag. The alternative — a `custom-*.hbs` template — must be picked per post in the editor, which does not fit an Admin-API-driven backend. The upstream article is needed from two branches, so it moved verbatim to `partials/commentarii-mundi/source-article.hbs` (Ghost's async `{{#get}}` does not resolve `{{#*inline}}` partials — tested, they render empty). Its related-posts filter reads `{{id}}` rather than `{{post.id}}` because it is called with the post as context. |
| `package.json` | 1 entry in `config.custom`; `name` is `commentarii-mundi-source` | See §2. Ghost refuses an upload named `source.zip` ("not allowed to override the default theme"), and the zip name comes from `name`. |
| `partials/components/post-list.hbs`, `partials/components/featured.hbs`, `author.hbs` | `tag:-hash-commentarii-mundi` on every `{{#get "posts"}}`; `hideCommentarii=true` on author pages | Historia Arcana and Commentarii Mundi do not mix. Source's homepage, featured block and author archives query posts without a collection, so CM reports would leak in. Tag pages are left alone on purpose: CM region links point at `/tag/{region}/`. The "Read more" block in `source-article.hbs` carries the same filter. |
| `gulpfile.js` | the CSS task joins `commentarii-mundi.css` and `screen.css`; `encoding: false` and no `scripts/` in the `zipper` task | Upstream dropped `postcss-easy-import`, so an `@import` would no longer be inlined. gulp 5 reads files as UTF-8 by default and corrupted every font and image in the zip (upstream bug). |

Everything else in the repository is untouched upstream Source.

---

## 2. Why there is only one theme setting

Ghost caps `config.custom` at **20 settings**. Upstream Source already defines 19.
Exactly one slot was available, and it went to the conflict roster, which has to be
server-rendered because it drives primary navigation.

```json
"commentarii_roster": "ukraine,sudan,myanmar"
```

That is the default, so nothing has to be set by hand. It is a comma-separated list of
Ghost tag slugs (**Ghost Admin → Design → Site-wide**); a conflict without reports stays
invisible. It was called `commentarii_conflicts` before; the new name makes Ghost use
the new default instead of an old saved value.

Everything else that is genuinely configuration lives on `window.COMMENTARII`, set in
**Ghost Admin → Settings → Code injection → Site header** (or written there by the
OSINT backend):

```html
<script>
  window.COMMENTARII = {
    aboutUrl:       '/commentarii-mundi/ueber/',
    methodologyUrl: '/commentarii-mundi/methodik/',
    stats: { sources: '1.348' }
  };
</script>
```

All of it is optional. Without `aboutUrl` the button "Über Commentarii Mundi" leads to the
Ghost page's own text and is missing while that text is empty. Without `methodologyUrl`
"Quellen & Methodik" leads to a published page with slug `methodik`, if there is one.
Without `stats.sources` the figure counts the sources of the reports on the page.

---

## 2a. The master switch

Commentarii Mundi is active exactly while a **published** page with slug
`commentarii-mundi` exists. Each entry point checks it with one cached query:

```handlebars
{{#get "pages" filter="slug:commentarii-mundi" fields="id" limit="1" as |cmHome|}}
```

| URL | Switch on | Switch off |
|---|---|---|
| `/commentarii-mundi/` | CM landing page | 404 (the page is the landing page) |
| `/commentarii-mundi/ukraine/` etc. | CM conflict / region / archive layout | Source's ordinary tag archive (`archive-fallback.hbs`) |
| report tagged `#commentarii-mundi` | CM report layout | upstream Source article |
| everything else | unchanged | unchanged |

Draft, scheduled and deleted all count as "off"; a members-only page counts as
"on". The switch is read on every request, so it takes effect immediately.

What the switch does **not** do: `routes.yaml` keeps owning the
`/commentarii-mundi/…` URLs. Report permalinks therefore stay nested while switched
off — they just render as normal articles. To move reports back to `/{slug}/`,
upload routes without the conflict collections.

If the slug ever changes, update the filter in `post.hbs`, `cm-conflict.hbs`,
`cm-region.hbs` and `cm-reports.hbs`.

---

## 3. URLs and routes.yaml

Three levels, plus the reports underneath:

| URL | Template | Layout |
|---|---|---|
| `/commentarii-mundi/` | `page-commentarii-mundi.hbs` | mockup 1, global |
| `/commentarii-mundi/ukraine/` | `cm-conflict.hbs` | mockup 1, scoped to Ukraine |
| `/commentarii-mundi/ukraine/{slug}/` | `post.hbs` → `report.hbs` | mockup 2, single report |
| `/commentarii-mundi/ukraine/mykolaiv/` | `cm-region.hbs` | region level (opt-in) |
| `/commentarii-mundi/berichte/` | `cm-reports.hbs` | all reports, cross-conflict |

Ordinary Historia Arcana posts stay at `/{slug}/` on the upstream Source layout.

The landing page needs **no** routing config — it is a Ghost page whose slug is
`commentarii-mundi`, and Ghost resolves `page-commentarii-mundi.hbs` automatically.
Everything below it needs `routes.yaml`, uploaded in **Ghost Admin → Settings → Labs
→ Routes**. A maintained copy lives in the repository root.

### Collections for conflicts, channels for regions

A **collection** owns the permalinks of the posts it matches. That is exactly what
the conflict level needs: reports must live at `/commentarii-mundi/ukraine/{slug}/`.
The usual cost of a collection — moving posts off their existing URLs — is zero
here, because Commentarii Mundi is new content with no published URLs to break.
Historia Arcana's posts stay in the root collection, untouched.

A post can belong to only **one** collection, which has three consequences:

- conflict collections must be listed **before** the root `/` collection, since the
  first match wins
- a report tagged with two conflicts lands in whichever collection is listed first
- regions cannot be collections — they would steal posts from their parent conflict

So regions are **channels**, which own no permalinks and therefore never compete for
posts. Because a channel route is explicit, it resolves ahead of the conflict
collection's `{slug}` permalink pattern — which means a region slug must not collide
with a report slug.

`/commentarii-mundi/berichte/` is a channel for the same reason: those posts already
belong to a conflict collection.

```yaml
collections:
  /commentarii-mundi/ukraine/:
    permalink: /commentarii-mundi/ukraine/{slug}/
    template: cm-conflict
    data: tag.ukraine
    filter: tag:hash-commentarii-mundi+tag:ukraine
  /:                        # must stay last
    permalink: /{slug}/
    template: index
    filter: tag:-hash-commentarii-mundi   # keeps CM out of the blog index and /rss/
```

Ghost replaces its *entire* routing config with the uploaded file, so `routes.yaml`
also restates the root collection and the taxonomies. Removing those blocks would
break the rest of the site.

**Without routes.yaml** only the landing page works; conflict URLs 404 and reports
stay at `/{slug}/`. The single-report layout still applies, because it is driven by
the tag in `post.hbs` rather than by the route.

---

## 4. Tags

Tags are editorial classification. They are **not** access control — Ghost's own
visibility system does that (§5).

| Tag | Role |
|---|---|
| `#commentarii-mundi` | publication identifier (**internal**, slug `hash-commentarii-mundi`); every CM report carries it |
| `ukraine`, `sudan`, … | the conflict |
| `mykolaiv`, `donetsk`, … | the region |
| `update`, `analyse`, `hintergrund` | report type |
| `#schwerwiegend`, `#ernst`, `#beobachtung` | internal severity marker |
| `#Ort: Kyjiw` | internal; a place the report is about |

### Why the publication tag is internal

`#commentarii-mundi` is an internal tag (slug `hash-commentarii-mundi`). Three
consequences the theme relies on:

- **`primary_tag` is always the conflict.** Ghost's `primary_tag` is the first
  *public* tag, so the internal tag can never occupy that slot. Tag order needs no
  special handling and `conflict-label.hbs` has no fallback branch.
- **`{{#foreach tags}}` never leaks it.** Foreach defaults to public visibility, so
  the publication tag and the severity markers stay out of derived region lists.
- **There is no public archive.** Ghost does not route internal tags, so
  `/tag/hash-commentarii-mundi/` does not exist. `routes.yaml` is therefore
  **required** for the full report list at `/commentarii-mundi/berichte/` — there is
  no tag-archive fallback for it.

In NQL filters use the slug (`tag:hash-commentarii-mundi`); with the `has` helper use
the display form (`{{#has tag="#commentarii-mundi"}}`).

### Severity

Severity is per-conflict and derived from the internal severity tag on that conflict's
**most recent report**. Internal tags (`#`-prefixed) are invisible to readers. The
OSINT app sends them on publishing, from the rating ("Einstufung") set on its conflict page. A conflict with no severity tag on its latest report shows
**no** status and is not counted in "Aktuelle Lage" — the theme never assumes one.

This costs one query per conflict listed in the Top Konflikte panel.

### Places

"Betroffene Orte" counts the `#Ort: …` tags of a conflict's reports. The OSINT app sends
them on publishing; a report without one is simply not counted.

---

## 5. Free / members / premium

The theme reads Ghost's real post visibility and presents it. It implements no
authentication, no payment logic and no gating of its own — Ghost already does all
of that.

| Ghost visibility | Presentation |
|---|---|
| `public` | no badge; a calm, unmarked card |
| `members` | "Mitglieder" badge with a lock |
| `paid` / `tiers` | "Premium" badge, amber |

Readers who already have access see the badge dimmed rather than hidden, so the tier
stays legible as editorial information without becoming an upsell.

`access-badge.hbs` extends the pattern already in Source's `post-card.hbs` rather than
introducing a second mechanism.

### Newsletter

"Updates erhalten" subscribes to the Ghost newsletter named exactly `Commentarii Mundi`
and sets a member label of the same name; "Abonnieren" in the masthead leads to that form.
The newsletter must exist and be active, and its "Subscribe new members on signup" must be
off, or sign-ups at Historia Arcana get it too. Someone who is already a member only
receives a sign-in link and switches the newsletter on in their account.

---

## 6. Where the pictures and figures come from

- **World map (hub).** `cm-world.svg`, coloured by the JavaScript from each conflict's
  rating. Rebuild it with `python3 scripts/cm-world.py welt.json laender.json`; both files
  are in the OSINT app under `apps/web/public/karten`. A conflict whose address is a German
  country name (`sudan`) is found by itself; any other (`naher-osten`) needs an entry in
  `AREAS` at the top of `commentarii-mundi.js`.
- **Situation map (conflict).** The feature image of the conflict's tag. The OSINT app
  draws it and sends it there. Without one, `locator.hbs` shows the country on the world map.
- **Report picture.** The feature image, otherwise the same locator.
- **Source counts.** Counted by the JavaScript from the source list at the end of the
  report, which `report-sources.hbs` puts on the page as an inert `<template>`.
- **"Aktuelle Lage".** Counted from the severity markers on the page.
- **Report counts.** Ghost's `count.posts`.

Nothing is invented: a figure without data is left out.

---

## 7. Known limits

1. The situation map is a still picture; its places are not clickable.
2. The Chronologie shows report titles and dates, not separate events.
3. Comments are Ghost's own box, so their look can only follow Ghost's settings.
4. Ghost has no bookmarks, so there is no "Speichern". "Teilen" uses Ghost's `#/share`.
5. "Älteste zuerst" and the type filters work on the reports loaded so far; "Weitere
   Berichte laden" adds the rest.

---

## 8. Language

Commentarii Mundi strings are German literals rather than `{{t}}` keys. Adding keys
would mean editing `locales/de.json` and every other upstream locale file, creating
merge conflicts across 16 files for a publication that is German-only. If Commentarii
Mundi is ever translated, that trade-off should be revisited.

---

## 9. Merging upstream Source

```bash
git remote add upstream https://github.com/TryGhost/Source.git
git fetch upstream
git merge upstream/main
```

Expect conflicts only in the files listed in §1:

- `post.hbs` — keep our router. Upstream changes to the article markup do **not**
  merge by themselves: re-apply them in `partials/commentarii-mundi/source-article.hbs`
  (`git diff <old>..upstream/main -- post.hbs` shows what to carry over)
- `package.json` — keep `commentarii_roster` and `"name": "commentarii-mundi-source"` (must never equal the live theme `historia-arcana` in ../historia-arcana-ghost, or an upload would overwrite it); watch
  the 20-setting cap if upstream adds settings of its own
- `gulpfile.js` — keep the joined CSS, `encoding: false` and the `scripts/` exclusion
- `post-list.hbs`, `featured.hbs`, `author.hbs` — keep the `tag:-hash-commentarii-mundi`
  filters and `hideCommentarii`; check any `{{#get "posts"}}` upstream adds

Nothing else under `partials/commentarii-mundi/`, `assets/css/commentarii-mundi.css`,
`assets/js/commentarii-mundi.js` or the `cm-*.hbs` templates can conflict with upstream.

Then rebuild and revalidate:

```bash
pnpm install --frozen-lockfile
pnpm test:ci
```

---

## 10. Building and installing

### Build

```bash
pnpm install --frozen-lockfile
pnpm test:ci     # gulp zip + gscan --fatal --verbose
```

The uploadable theme is written to:

```
dist/commentarii-mundi-source.zip
```

`dist/` is gitignored — the zip is a build artefact, rebuild it rather than commit it.
`pnpm zip` alone builds it without running gscan; `pnpm test:ci` does both and is the
one to use before an upload.

If `pnpm` does not start, `npx -y pnpm@12.30.1 install --frozen-lockfile` works.

### Install order

**Theme first, routes last.** `routes.yaml` references templates (`cm-conflict`,
`cm-reports`, `cm-region`) and tags (`data: tag.ukraine`). If either is missing when
the routes are uploaded, Ghost silently falls back to `index.hbs` or renders the route
with empty data — which looks like a theme bug and is not one.

1. **Back up the current routes.** Ghost Admin → Settings → Labs → download the
   existing `routes.yaml`.

   Not optional: Ghost replaces the **entire** routing configuration on upload. The
   file in this repository assumes Ghost's defaults. If Historia Arcana already routes
   anything itself — a `/blog/` collection, for instance — uploading over it deletes
   that and breaks those URLs. Merge your existing configuration into this file rather
   than replacing it.
2. **Upload and activate the theme:** `dist/commentarii-mundi-source.zip` → Ghost Admin → Design →
   Change theme → Upload.
3. **Create the tags.** The internal `#commentarii-mundi`, plus the public conflict
   tags. Give each conflict tag a **description** and a **feature image** — the theme
   uses both on the conflict cards.
4. **Create the landing page** with slug `commentarii-mundi` — this is the master
   switch (§2a); keep it as a draft until everything else is in place. Its
   text, if any, appears at the bottom of the hub; the masthead is fixed. Do not pick a template; Ghost resolves
   `page-commentarii-mundi.hbs` from the slug.
5. **Check `commentarii_roster`** in Ghost Admin → Design → Site-wide.
6. **Adjust and upload `routes.yaml`.** The conflict slugs in it are examples and must
   match your real tags.
7. **Optional:** the `window.COMMENTARII` snippet from §2 in Code injection.

`/commentarii-mundi/` is live once the page is published — the landing page needs no routing. The
conflict and report levels appear after step 6.

### What to check on first load

gscan is a static checker: it validates Handlebars syntax and helper names but runs no
queries. These only show up against real content:

- **`order="count.posts desc"`** in `panel-top-conflicts.hbs` — the one query option
  whose support varies. If Ghost rejects it, drop the `order` argument.
- **`{{#has tag="#commentarii-mundi"}}`** — if a CM report renders as a normal Source
  article, the guard in `post.hbs` is not matching.
- **Severity dots** — if every conflict shows amber (Beobachtung) despite
  `#schwerwiegend` being set, internal tags are not coming through
  `{{#get … include="tags"}}`.
---

## 11. Adding a conflict

1. Create the Ghost tag (`ukraine`). Give it a **description** and a **feature image** —
   the theme uses both on the conflict cards.
2. Append its slug to `commentarii_roster` in Ghost Admin → Design.
3. Add a **collection** block to `routes.yaml` (before the root `/` collection)
   and re-upload it.
4. Publish a report tagged `ukraine`, `#commentarii-mundi`, and a severity tag.

The conflict now appears in the filter pills, the Konfliktübersichten grid, the
ranking and the Aktuelle Lage bars, with its own page at
`/commentarii-mundi/ukraine/`.
