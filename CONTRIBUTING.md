# Contributing

## Spec-driven workflow

VivArcDi is built spec first: a versioned specification in [`specs/`](specs/README.md) says what a
feature does, and code follows it. No code is written for a behavior that no approved spec describes.

| Step | Output | Gate |
|---|---|---|
| 1. Specify | `specs/NNN-name/spec.md`, from [the template](specs/_template/spec.md): user stories, expected behavior, requirements, acceptance criteria, out of scope | Tore approves the spec |
| 2. Design | `design.md` and `tasks.md` in the same folder | Tore approves the design |
| 3. Implement | Code and tests, one task at a time | Review of the pull request |
| 4. Verify | The live lab for the `live` criteria, on GitHub (`live-lab.yml`) or with `npm run live`. A criterion stays `manual` only when nothing can be measured, and the spec says why | The scenarios of the spec pass |

- **Approval is explicit.** A spec or design becomes `Approved` only when Tore says so on its pull
  request; the author then sets the status and the date in its header. Steps 1 and 2 may share a pull
  request for small features, but the spec is approved before the design is written.
- **Open questions block approval.** A spec with unchecked open questions stays `Draft`.
- **Implementation pull requests** link the spec, tick the tasks they complete, and set the spec to
  `Implemented` when the last task is merged.
- **Behavior changes start in the spec.** A bug that the spec did not foresee gets an acceptance
  criterion first, then the fix. A change of intent updates the spec and goes through approval again.
- **Each acceptance criterion has a check**: an automated test with the same name, a live scenario
  with the same name or, when nothing can be measured, a manual step with its reason.

## Working in parallel

Several sessions, or several people, may work on different specs at the same time. These rules keep
them from overwriting one another and keep the review queue short.

- **One worktree per session.** Work in `git worktree add <dir> -b <branch> origin/main`, never in
  a checkout another session uses: a branch switched under you lands your commits on the wrong
  branch. Run `git branch --show-current` before every commit. Remove the worktree and delete the
  branch once the pull request is merged.
- **A spec number is claimed by its Draft pull request.** Right before creating the folder, list
  `specs/` on `origin/main` and the open pull requests, take the next free number and open the Draft
  pull request at once. If two drafts collide, the later one renumbers before it is approved.
- **Own files only.** Do not commit, edit or reformat what another session changed, and do not touch
  its pull requests. If its files break a check, run the checks on yours and say so.
- **Versions are read late.** Read the version on `main` right before bumping it. Pull requests that
  bump the version merge one at a time; after a merge, the next one merges `origin/main`, bumps again
  and pushes. The index in `specs/README.md` is the usual conflict: keep every row.
- **Never rebase or force-push** a shared branch. Align with `git merge origin/main`.
- **Subtasks of one design** may run in parallel, each in its own worktree from the same base commit,
  and are integrated into the feature branch with `git cherry-pick`.
- **Merging is Tore's.** Check what reached `main` (`gh pr view <n> --json state,mergeCommit`) before
  building on a pull request: it can be merged before its last commits are pushed.

## Principles

- **Design patterns.** Reach for the catalog at [refactoring.guru](https://refactoring.guru/design-patterns)
  when a design problem has a known name. Use a pattern to solve a problem you have, not to decorate code.
- **SOLID.** One reason to change per class, extension without modification, substitutable subtypes,
  small interfaces, and dependencies on abstractions that are passed in.
- **OOP.** Behavior lives in classes with a clear responsibility. Dependencies come through the
  constructor so every class can be tested with fakes.
- **DRY.** One place for each piece of knowledge.
- **KISS.** Prefer the simplest design that works.
- **Clean Code** by Robert C. Martin. Small functions that do one thing, intention-revealing names,
  no surprises.
- **Press only what Vivaldi has settled.** Before pressing a Vivaldi element right after an opening,
  a mounting or an animation, probe it per frame (`npm run live -- --probe <file>`) and write in
  `design.md` whether it gives an end signal. With one, hold the press until it or a stated limit;
  without one, add no delay unless a failing timeline was captured. A lab scenario waits for an
  unchanged state snapshot for a stated time (400 ms to start) and prints it if it never settles.
  Measured: the popups (spec 080, `AppearGate`). Inferred: the Library panel (spec 097, PR #631).
  See [spec 109](specs/109-settled-press/spec.md).

## Style

- English everywhere: code, documentation, commit messages, issues and pull requests.
- Readability for humans first. If code needs explaining, rename or extract it.
- **No `//` comments, anywhere.** The `local/no-line-comments` ESLint rule fails the build on them.
  Do not add `#` comments to Python either.
- The no-comment rule applies to code (TypeScript, JavaScript, Python). Workflow YAML
  (`.github/workflows/*.yml`) may carry a `#` comment when it explains a structural constraint that a
  step `name:` cannot carry — for example, why a block is repeated, why a path looks unexpected, or
  why a concurrency group is built the way it is. Comments that narrate what a line already says
  remain out. Keep them to the point.
- JSDoc (`/** */`) only on exposed APIs, stating the purpose, the inputs and the outputs. Private
  members get none. Python uses docstrings the same way.

## Tooling

The payload in `src/` is TypeScript and SCSS. `npm run build` compiles it to `dist/`, which is what
the installer deploys. Users never need Node.

| Command | Purpose |
|---|---|
| `npm ci` | Install the pinned dev dependencies |
| `npm run lint` | ESLint (typescript-eslint) and Stylelint |
| `npm run typecheck` | `tsc --noEmit` with `strict`, `noUncheckedIndexedAccess`, `exactOptionalPropertyTypes` |
| `npm test` | Node's test runner through `tsx` |
| `npm run build` | Build `dist/` |
| `npm run install` | Build `dist/`, then run `python3 installer install`, falling back to `python`; skipped during `npm install` and `npm ci` |
| `make test-py` | Installer tests (Python 3.9+, standard library only) |
| `make check` | Lint, typecheck, all tests and build in one go |
| `npm run live` | Build, deploy the payload into the lab copy at the extension origin, then run the boot check, the selector check and the live scenarios on that copy; `--only <name or spec>`, `--probe <file>`, `--channel snapshot`, `--vivaldi <root>`, `--vivaldi-version <v>`, `--no-sandbox` |
| `npm run watch -- run --channel snapshot\|stable [--no-issues]` | What the nightly `snapshot-watch` workflow runs: download the newest Vivaldi of the channel, unpack it, run the live checks, update the issue (Linux with `dpkg-deb` only) |
| `npm run watch -- triage [--issue <n>] [--limit <n>] [--dry-run]` | On the operator's machine: one read-only Claude pass over each open watch issue with new failing checks, posted as a comment; see [docs/watch-triage.md](docs/watch-triage.md) |
| `npm run watch -- verify [--issue <n>] [--limit <n>] [--dry-run]` | On the operator's machine, after the triage: rerun the failing checks of a triaged watch issue three times through `live-lab.yml` (the full catalog for boot and selector checks), on the same commit and Vivaldi version, then comment and close the issue when every run passes ([spec 113](specs/113-watch-verify/spec.md)) |
| `npm run lab -- plan\|run\|gate\|summary\|comment` | What the `live-lab` workflow runs: check the inputs and plan the runs, run one lab job, decide whether `main` must run, write the summary table, write the pull request comment; inputs come from `LAB_*` variables |
| `npm run review-wait -- [--since <date>] [--out <dir>]` | Read the merged pull requests with `gh` and report how long each stage (spec, design, code, manual checks) waited; saves `<YYYY-MM-DD>.md` in `--out`, else in the private `.claude/review-wait/`, else in `build/review-wait/` |
| `npm run release -- check --base origin/main --branch <branch>` | The branch and version check that CI runs on pull requests |

`gh workflow run live-lab.yml -f ref=<branch> -f only=<spec or name;…> -f repeat=<n> -f compare=true`
runs the lab on Linux in GitHub Actions; the label `lab` on a pull request runs it on each push.

`any` is not allowed. Add tests with every behavior change.

`npm ci` installs the hooks of `scripts/git-hooks/` in the repository's common git directory, so they
cover every branch and worktree of the clone:

- `commit-msg` refuses a commit whose subject is not 50 to 80 characters long. Merges and `fixup!`,
  `squash!` and `amend!` commits pass.
- `pre-push` runs `npm run lint` and `npm run typecheck` on each pushed commit and refuses the push when
  one fails: fix the code, commit and push again. A worktree needs its own `node_modules` (`npm ci`) to
  push.

## Branches, versions and releases

VivArcDi follows [semantic versioning](https://semver.org) and stays at `0.x.y` until the base of the
project is complete. The rules are in [spec 006](specs/006-versioning-and-releases/spec.md); in short:

| Branch | Use | Version change in the pull request |
|---|---|---|
| `features/<name>` | A new feature or module, from an approved spec | Minor: `0.2.3` to `0.3.0` |
| `fix/<name>` | A bug fix | Patch: `0.3.0` to `0.3.1` |
| anything else, e.g. `docs/<name>` | Specs, documentation, tooling | None |

- `<name>` is short, lowercase and hyphenated, e.g. `features/peek`, `fix/tile-drag`.
- The version lives in `package.json` and `installer/vivarcdi/__init__.py`; change both.
- The `branch-policy` CI job fails a pull request whose version change does not match its branch.
- Every merge into `main` that carries a new version is tagged `v<version>` and published as a GitHub
  release by CI, with notes generated from the merged pull requests. Nobody tags by hand.
- Moving to `1.0.0` is Tore's decision and changes the policy in spec 006 first.

## Promotion criteria

A version is promoted when `main` is green on stable in the live lab, with the exceptions below.

- **Blocks promotion:** a check that fails in every run on stable (a deterministic fail), for example the six fails of main 0.96.0 caused by #557.
- **Does not block promotion:**
  - a check that fails in fewer than 5% of its own runs over at least 10 runs, with an open issue that carries a timebox;
  - the time of the CI run;
  - fails on the snapshot channel that are already tracked (#559, spec 080).
- The threshold is per check, not over the whole run: one flaky check in 154 is not a rate for that check.
- An issue with a timebox that expires without a fix becomes an entry in the known problems of [docs/compatibility.md](docs/compatibility.md), and the promotion goes ahead.
- The criterion is not yet met for `settleLayout` (`the layout did not settle within 3000 ms`, #563): it fails in 3 of 4 runs. Promotion is conditional on closing #563 or bringing the check below the threshold.

## Commits and pull requests

- A commit message is a **subject line only**, 50 to 80 characters. No body, no trailers, no
  `Co-Authored-By`.
- Keep commits small and logical.
- A pull request description does not contain a "Generated by Claude Code" line or any other
  generation notice.
