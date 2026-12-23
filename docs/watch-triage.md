# Triage of the snapshot watch issues

[Spec 111](../specs/111-watch-triage/spec.md): after the nightly watch, `npm run watch -- triage` gives
every open `snapshot-watch` issue with new failing checks one read-only Claude Code pass and posts its
reading as one comment. It runs on the operator's machine, never in GitHub Actions.

```bash
npm run watch -- triage --dry-run
npm run watch -- triage
```

| Option | Effect |
|---|---|
| `--issue <n>` | Consider only that issue |
| `--limit <n>` | Triage at most `n` issues, newest first; 3 by default |
| `--dry-run` | Print the comment and write nothing to GitHub; the agent still runs and costs |

It exits `0` when every issue was triaged or skipped, `1` when one failed or another triage runs, `2` on
a wrong option.

## What the machine needs

- A checkout of this repository with an `origin` remote, Node 24 and `npm ci`.
- `git`, `tar` and an authenticated `gh` that can comment on issues.
- `claude` 2.1.248 or later, with a login or with `ANTHROPIC_API_KEY` or `CLAUDE_CODE_OAUTH_TOKEN`. A
  credential set in the user settings is not read. Never add it to the repository.
- Each pass stops after 10 minutes and spends at most 1 USD; `TRIAGE_BUDGET_USD` changes the amount.

The pass loads no user, project or local settings, has no editing tool and no MCP server, reads only the
downloaded artifact and the unpacked sources, and has no shell, so it cannot run `gh`: the command hands it
the watch issues of the same Vivaldi version. Managed settings still apply.

## Cache

Artifacts, sources and the lock are in `$XDG_CACHE_HOME/vivarcdi-triage`, else `~/.cache/vivarcdi-triage`.
Directories older than 14 days are removed at the start of a run. The record of what was triaged is the
marker in the comment, so the cache may be deleted at any time.

## Timer on Debian

The watch starts at 04:30 UTC. Create the two user units, with the path of the checkout and of `npm`.

`~/.config/systemd/user/vivarcdi-triage.service`:

```ini
[Unit]
Description=Triage of the VivArcDi snapshot watch issues

[Service]
Type=oneshot
WorkingDirectory=%h/VivArcDi
EnvironmentFile=-%h/.config/vivarcdi-triage.env
ExecStartPre=/usr/bin/git pull --ff-only --quiet
ExecStartPre=/usr/bin/npm ci --silent
ExecStart=/usr/bin/npm run watch -- triage
```

`~/.config/systemd/user/vivarcdi-triage.timer`:

```ini
[Unit]
Description=Daily triage after the VivArcDi snapshot watch

[Timer]
OnCalendar=*-*-* 07:00:00 UTC
Persistent=true

[Install]
WantedBy=timers.target
```

```bash
systemctl --user daemon-reload
systemctl --user enable --now vivarcdi-triage.timer
loginctl enable-linger "$USER"
journalctl --user -u vivarcdi-triage
```

Put the credential, when it is a variable, in `~/.config/vivarcdi-triage.env` with mode `600`. When
`claude`, `node` or `gh` are not in the default `PATH` of systemd, add a `PATH=` line to the same file.
Keep that checkout for the timer only: it follows `main`.
