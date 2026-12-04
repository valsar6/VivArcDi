# 089 Website appearance and night wave artwork: tasks

| | |
|---|---|
| Status | Approved |
| Spec | [spec.md](spec.md) |
| Design | [design.md](design.md) |

Branch `features/website-appearance`, with a minor version bump in `package.json`,
`package-lock.json` and `installer/vivarcdi/__init__.py` (0.80.5 at design time; read the version on
`main` right before bumping). Every code task writes its failing tests first and ends green on
`make check`. T1, T2 and T3 touch disjoint files and can run in any order.

- [x] **T0. Live scenarios for AC-4 and AC-6.** Written in the docs branch, because an approved spec
  with a `live:` check and no scenario fails `tests/live/LiveChecks.test.ts`. Red until T2.
  Done when that test is green and the files typecheck and lint.
- [ ] **T1. Artwork and favicon.** Copy `art/` over `src/settings/icons/`, add the favicon link.
  Satisfies AC-1, AC-2. Done when both tests pass.
- [ ] **T2. Website appearance section.** The constants, the section, its registration after Themes,
  the allow-list entry and the card styles. Satisfies AC-3, AC-4, AC-6, AC-7. Done when the two tests
  pass and, with Tore's agreement for the lab, `npm run live -- --only 089` is green.
- [ ] **T3. Dark colors from the theme.** `.theme-dark` instead of the two media queries. Satisfies
  AC-9. Done when the test passes.
- [ ] **T4. Manual and version.** `docs/manual/settings.md` (the new section) and
  `docs/manual/little-arc.md` (colors follow the theme); the version bump and the branch check.
- [ ] **T5. Italian manual check** (AC-5, AC-8, AC-10, and 005 AC-23), on macOS and Debian:
  1. La scheda di VivArcDi Settings ha l'icona del progetto; le due carte della sezione Icon mostrano
     l'icona chiara e l'onda di notte.
  2. «Website appearance» sta dopo i temi, con Light, Dark e Auto come nel mockup.
  3. Con Auto, cambia l'aspetto del sistema: un sito che ha il tema scuro lo segue.
  4. Con un tema chiaro scegli Dark: i siti diventano scuri, la barra di Little Arc e la barra comandi
     restano chiare.
  5. Con un tema scuro: le due barre sono scure e il testo si legge.
