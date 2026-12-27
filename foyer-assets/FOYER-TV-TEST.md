# foyer-tv.js — smoke test results

Tested 2026-12-18 on the build machine (Node v24 locally; the file
itself is written to webOS 5's Node 8.12 rules and uses no syntax
past ES6 + callbacks). System ffmpeg 8.1.2 at /usr/bin/ffmpeg, passed
to the server via FFMPEG_PATH. Test server killed afterwards.

## Static checks

- `node --check foyer-tv.js` — OK.
- Grep for Node 8.12-forbidden constructs (`?.`, `??`, `fs.rmSync`,
  `async`/`await`): the only hits are in the header comment that
  names them. None in code.

## Live tests (real ffmpeg, real streams)

Test URL: `https://ice1.somafm.com/groovesalad-128-mp3` (SomaFM
Groove Salad, station id `groove`), fireplace input from the fixed
CloudFront URL in the code — the exact production graph.

| Check | Result |
|---|---|
| `GET /nope` | 404 |
| `GET /live.m3u8` with no mix running | 404 |
| `GET /start?s=groove&u=<somafm>` | **200 `{"ok":true}` in ~3.6 s** |
| Playlist on disk | `live.m3u8` with 2 segments (`seg_000000.ts`, `seg_000001.ts`) |
| `GET /live.m3u8` | 200, valid HLS playlist |
| `GET /seg_000000.ts` | 200, 1,930,760 bytes |
| `ffprobe` on the segment | **hevc video + aac audio** — the weld is real |
| `GET /stop` | 200 `ok`; ffmpeg process gone within 2 s |
| Second instance while port 8910 is bound | exits quietly, code 0 (EADDRINUSE) |
| Reaper (no requests after /start) | ffmpeg stopped automatically by the ≤120 s check (90 s idle limit + 15 s check interval). One loop reported a false "still running": the test shell's own command line matched the `pgrep -f` pattern; re-checked with `pgrep -x ffmpeg` — no ffmpeg process. |

## Failure path

The sandbox's egress proxy made the CloudFront input flaky during
the first attempts (direct connections from this machine are
proxied; ffmpeg is not a proxy-aware client here). Those runs still
verified the contract's failure behaviour:

- ffmpeg unable to open an input → `/start` answers
  **502 `{"ok":false}`**.
- ffmpeg stalled past the 25 s start deadline → `/start` answers
  502 and the mix is stopped (SIGTERM, SIGKILL escalation after
  5 s).
- A later identical `/start` succeeded end to end (above), so the
  failures were the sandbox network, not the graph: the same graph
  is the one proven on the VPS, and this run reproduced it locally
  with the real ffmpeg.

## Not tested here

- Redirect resolution against StreamTheWorld (the `u=` used above
  answers 200 directly; STW's 302 path is the same code path as the
  VPS version's proven `resolve()`, ported line for line).
- Anything on the TV itself: ffmpeg path default
  (`/media/developer/qcradio-ffmpeg/ffmpeg`), Node 8.12 runtime,
  and the app starting this server via the Homebrew Channel exec
  service are all for the on-TV step.
