# 102 Fewer whole-window style invalidations: tasks

| | |
|---|---|
| Status | Draft |
| Spec | [spec.md](spec.md) |
| Design | [design.md](design.md) |

Ordered, small and independently reviewable. Each task names the acceptance criteria it satisfies
and is done when its check passes. Tests come before the code they check.

- [x] **T1.** Before material on 0.91.2: computed styles and screenshots of the open site controls
  panel (page actions, extensions, More menu open) and of the Favorites grid. Needed by AC-4 and T8.
- [ ] **T2.** Tests first: AC-1 (fails on the current styles), the three marks of AC-2, AC-3 and AC-6
  (fail). Done when they fail for the expected reason.
- [x] **T3.** The three panel marks and the six rules. Satisfies AC-1 and AC-2. Done when `make
  check` passes and the match-set diff with the panel open finds the same elements.
- [ ] **T4.** The grid writes its layout once and only on change. Satisfies AC-3.
- [ ] **T5.** The tab bar anchor writes its mark only when missing. Satisfies AC-6.
- [ ] **T6.** Measure `@property --vivarcdi-favorites-columns` with `inherits: false`; keep it only if
  it saves at least 1,000 elements (Q-2).
- [ ] **T7.** Patch version bump on the `fix/` branch, read from `main` right before the bump.
- [ ] **T8.** Invalidation benchmark on the built branch against 0.91.2 (97,328), the T1 material again,
  and the live scenarios of the specs that own the changed code on lab B and lab C. Satisfies AC-5.
- [ ] **T9.** Manual verification checklist for Tore from AC-4 and AC-5.
