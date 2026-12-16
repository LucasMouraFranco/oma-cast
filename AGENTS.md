# AGENTS.md

Project instructions for coding agents live in [CLAUDE.md](CLAUDE.md). Read it first.

(This is a plain file, not a symlink: `omarchy plugin validate` rejects symlinks inside a plugin.)

## Testing without interrupting the user

The person running you is usually working on this same desktop, and omacast runs inside their live `omarchy-shell`. Some checks take over their screen, so pick checks that don't.

**Safe at any time** (nothing shows on screen):

- `node --test tests/*.test.js`
- `python3 -I -m unittest discover -s tests -p expander_test.py`
- `omarchy plugin validate .`
- `omacast doctor`
- `omacast call` with read-only methods, such as `rootSearch.search`, `system.info` and `settings.getGeneralSettings`. Methods that run, paste or copy something act on the desktop.
- Reading the shell log: `qs log -n -p "$OMARCHY_PATH/shell" -t 50`

**Ask the user first**, and run each one once:

- `tests/smoke.sh`: it opens and closes the launcher 5 times to time it.
- `omacast show`, `hide`, `toggle` and `run`, and any `wtype`.
- `tests/e2e_nested.py`: it opens a nested Hyprland window on their screen.
- Anything that changes files in the installed plugin (`~/.config/omarchy/plugins/typecraft.omacast`), such as `git pull` or `git checkout` there. The shell reloads the plugin once for every changed file, often dozens of times in a row. Do it once, at the end, and say so first.

**Don't:**

- Switch the installed plugin between versions to compare them. Each switch reloads the plugin many times. Compare with unit tests, or ask the user.
- Repeat a live check because a number looked off. A busy machine slows the latency check; say so instead of running it again.
