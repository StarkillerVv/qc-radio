# QC Radio — Québec radio player for webOS TVs

A simple radio player for rooted LG webOS TVs: **26 stations** in a
logo grid, one click to listen, and an **Écran noir** (black screen) button
on the player for listening in the dark while the station keeps playing.

Built and tested on an RCA RWOSU6547-B (webOS 5.6) with the
[webosbrew](https://www.webosbrew.org/) Homebrew Channel.

## Stations

In dial order, lowest number first:

| | |
|---|---|
| The Beat 92.5 (Montréal) | FM93 93.3 (Québec) |
| Énergie 94.3 (Montréal) | ICI Première 95.1 (Montréal) |
| CKOI 96.9 (Montréal) | CHOM 97.7 (Montréal) |
| Radio X 98.1 (Québec) | 98.5 FM (Montréal) |
| WKND 99.5 (Montréal) | ICI Musique 100.7 (Montréal) |
| BLVD 102.1 (Québec) | 104.7 Outaouais (Gatineau) |
| Rythme 105.7 (Montréal) | 106.9 Mauricie (Trois-Rivières) |
| Rouge 107.3 (Montréal) | QUB radio (numérique) |
| TSN 690 (Montréal) | CJAD 800 (Montréal) |
| La radio de Noël (webradio) | Christmas Lounge — SomaFM (USA) |
| Boot Liquor — country (SomaFM) | Radio Paradise — rock (USA) |
| Left Coast 70s (SomaFM) | Groove Salad — electro chill (SomaFM) |
| Sonic Universe — jazz (SomaFM) | Fluid — hip-hop soul (SomaFM) |

All streams are the stations' official live feeds. Station logos belong to
their respective stations.

## Controls

- **Station grid** — D-pad to browse, **OK** to listen, **Back** to exit.
- **Player** — **OK** play/pause (pause drops the connection; resume rejoins
  the live edge), **◀ ▶** previous/next station, **▲ ▼** move between the
  play button and Écran noir, **Back** returns to the station list.
- **Écran noir** — full black screen, audio keeps playing; any key wakes.
- The remote's Play / Pause / Stop keys also work on the player.

If a stream drops or stalls, the player rotates through the station's
fallback servers and reconnects on its own.

At launch, the app checks this repo's Releases for a newer version. If one
exists, a pop-up asks whether to install it now: pick **Oui** and the app
downloads and installs the new `.ipk` itself, then asks you to reopen it.
Self-install uses the webosbrew Homebrew Channel root exec service, so it
needs a rooted TV; on a non-rooted TV the install fails and the pop-up
points back here. Silent if you're up to date or offline.

## Install

You need a rooted webOS TV (Homebrew Channel) or developer mode.
Download the `.ipk` from the
[Releases](https://github.com/StarkillerVv/qc-radio/releases) page, then
over SSH on the TV:

```sh
curl -L '<release .ipk URL>' -o /tmp/qcradio.ipk
luna-send -w 20000 -i 'luna://com.webos.appInstallService/dev/install' '{"id":"com.starkillervv.qcradio","ipkUrl":"/tmp/qcradio.ipk","subscribe":true}'
```

Reboot once if the app doesn't appear in the launcher right away.
Installing a newer version over an old one just works — no uninstall needed.

## Build from source

Python 3 only, no dependencies:

```sh
python3 build_ipk.py 1.0.7
```

Produces `com.starkillervv.qcradio_1.0.7_all.ipk`. The packager writes the
POSIX-ustar / ar byte format the webOS app verifier expects. The app itself
is a plain web app (`qc-radio/index.html`) — no service, no root calls.

## Notes

- Rouge, Énergie and CHOM (Bell/Triton feeds) refuse connections from
  non-Canadian IPs; they play fine from a TV in Canada.
- The icon is original artwork made for this app.
