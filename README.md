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
- **Écran noir** — full black screen, and the TV backlight drops to 0
  (full panel screen-off where the firmware supports it); audio keeps
  playing; any key wakes and restores your backlight level.
- The remote's Play / Pause / Stop keys also work on the player.

If a stream drops or stalls, the player rotates through the station's
fallback servers and reconnects on its own.

At launch, the app checks this repo's Releases for a newer version. If one
exists, a pop-up asks whether to install it now: pick **Oui** and the app
downloads and installs the new `.ipk` itself, then restarts itself on the
new version. Self-install uses the webosbrew Homebrew Channel root exec
service, so it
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
is a plain web app (`qc-radio/index.html`) with no bundled service; on
rooted TVs it uses the Homebrew Channel exec service for self-updates and
the Écran noir backlight control.

## Notes

- Rouge, Énergie and CHOM (Bell/Triton feeds) refuse connections from
  non-Canadian IPs; they play fine from a TV in Canada.
- The icon is original artwork made for this app.

---

# QC Radio — lecteur radio du Québec pour téléviseurs webOS

Un lecteur radio simple pour les téléviseurs webOS rootés : **26 stations**
dans une grille de logos, un clic pour écouter, et un bouton **Écran noir**
sur le lecteur pour écouter dans le noir pendant que la station continue
de jouer.

Conçu et testé sur un RCA RWOSU6547-B (webOS 5.6) avec le
[Homebrew Channel](https://www.webosbrew.org/) de webosbrew.

## Stations

En ordre de cadran, du plus petit numéro au plus grand :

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
| La radio de Noël (webradio) | Christmas Lounge — SomaFM (É.-U.) |
| Boot Liquor — country (SomaFM) | Radio Paradise — rock (É.-U.) |
| Left Coast 70s (SomaFM) | Groove Salad — électro chill (SomaFM) |
| Sonic Universe — jazz (SomaFM) | Fluid — hip-hop soul (SomaFM) |

Tous les flux sont les flux officiels en direct des stations. Les logos
appartiennent à leurs stations respectives.

## Contrôles

- **Grille des stations** — flèches pour naviguer, **OK** pour écouter,
  **Retour** pour quitter.
- **Lecteur** — **OK** lecture/pause (la pause coupe la connexion; la
  reprise rejoint le direct), **◀ ▶** station précédente/suivante,
  **▲ ▼** pour passer du bouton lecture à Écran noir, **Retour** pour
  revenir à la liste des stations.
- **Écran noir** — écran noir complet, et le rétroéclairage de la TV
  descend à 0 (extinction complète du panneau quand le micrologiciel le
  permet); le son continue de jouer; n'importe quelle touche réveille
  l'écran et restaure ton niveau de rétroéclairage.
- Les touches Lecture / Pause / Stop de la télécommande fonctionnent
  aussi sur le lecteur.

Si un flux coupe ou fige, le lecteur passe tout seul aux serveurs de
secours de la station et se reconnecte.

Au lancement, l'application vérifie les versions (Releases) de ce dépôt.
S'il y en a une plus récente, une fenêtre demande si tu veux l'installer
maintenant : choisis **Oui** et l'application télécharge et installe le
nouveau `.ipk` elle-même, puis redémarre toute seule sur la nouvelle
version. L'auto-installation passe par le service d'exécution root du
Homebrew Channel, donc ça prend une TV rootée; sur une TV non rootée,
l'installation échoue et la fenêtre te ramène ici. Silence radio si tu es
à jour ou hors ligne.

## Installation

Ça prend une TV webOS rootée (Homebrew Channel) ou le mode développeur.
Télécharge le `.ipk` depuis la page des
[versions](https://github.com/StarkillerVv/qc-radio/releases), puis, en
SSH sur la TV :

```sh
curl -L '<adresse du .ipk de la version>' -o /tmp/qcradio.ipk
luna-send -w 20000 -i 'luna://com.webos.appInstallService/dev/install' '{"id":"com.starkillervv.qcradio","ipkUrl":"/tmp/qcradio.ipk","subscribe":true}'
```

Redémarre une fois si l'application n'apparaît pas tout de suite dans le
lanceur. Installer une nouvelle version par-dessus l'ancienne fonctionne
directement — pas besoin de désinstaller.

## Compiler depuis les sources

Python 3 seulement, aucune dépendance :

```sh
python3 build_ipk.py 1.0.7
```

Produit `com.starkillervv.qcradio_1.0.7_all.ipk`. L'outil écrit le format
d'archive POSIX-ustar / ar que le vérificateur d'applications de webOS
exige. L'application elle-même est une simple application web
(`qc-radio/index.html`) sans service intégré; sur une TV rootée, elle
utilise le service d'exécution du Homebrew Channel pour les mises à jour
automatiques et le contrôle du rétroéclairage de l'Écran noir.

## Notes

- Rouge, Énergie et CHOM (flux Bell/Triton) refusent les connexions
  venant d'adresses IP hors Canada; ils fonctionnent très bien depuis
  une TV au Canada.
- L'icône est une illustration originale créée pour cette application.
