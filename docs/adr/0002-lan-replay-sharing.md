# Share a single Replay over LAN with an ephemeral path and port

Encore shares a single built **Replay** over a local network through `--lan` and `--host <addr>` flags on existing CLI flows instead of adding a separate `share` subcommand or a multi-Replay daemon. This keeps sharing aligned with the single-Replay lifecycle, reuses the zero-dependency static **Player**, and avoids exposing unredacted local **Raw Logs**.

When `serveReplayDir` binds to a non-loopback host, it mounts the **Replay** under an ephemeral random path (`/s/<token>/`), returns `404` on `/`, redirects `/s/<token>` to `/s/<token>/` so relative Player assets resolve cleanly, and defaults to an OS-assigned random port unless `--port` is explicitly passed. Because a Replay carries code and session context that may still have residual details flagged by **Leak Check**, combining a random port with a capability path blocks casual same-network port scanning without asking recipients to enter a password.

## Considered Options

- **Plain `http://<ip>:4180/` (Vite `--host` style)**: Shortest URL and easy to dictate verbally, but anyone on a shared office or cafe Wi-Fi scanning port `4180` can fetch `session.json` directly.
- **Password or PIN gate**: Adds login friction for friends opening a shared link and requires extra server/UI state for a throwaway CLI session.
- **Separate `encore share` subcommand or persistent server**: Duplicates the existing `encore` / `encore play` entry points and widens the exposure window compared to a foreground process stopped with `Ctrl+C`.
