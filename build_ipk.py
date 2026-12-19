#!/usr/bin/env python3
"""Build the QC Radio .ipk in the webOS packager's exact byte style.

appinstalld's verifier rejects GNU-dialect archives (see AGENTS.md,
"Verified webOS ipk packaging"). This mirrors the Homebrew Channel ipk:
packager-style ar headers, POSIX ustar tars, no ./ prefixes, control file
with webOS-Package-Format-Version: 2 and Installed-Size.

Usage: python3 build_ipk.py <version>
"""
import gzip
import io
import json
import os
import re
import sys
import tarfile
import time

APP_ID = "com.starkillervv.qcradio"
HERE = os.path.dirname(os.path.abspath(__file__))
SRC = os.path.join(HERE, "qc-radio")
FILES = ["appinfo.json", "index.html", "icon.png", "largeIcon.png", "splash.png", "foyer-tv.js"]
LOGOS = sorted(os.listdir(os.path.join(SRC, "logos")))


def main():
    version = sys.argv[1]
    mt = int(time.time())

    appinfo_path = os.path.join(SRC, "appinfo.json")
    appinfo = json.load(open(appinfo_path))
    appinfo["version"] = version
    json.dump(appinfo, open(appinfo_path, "w"), indent=2, sort_keys=True)

    # Keep the app's built-in update check in sync with the package version.
    index_path = os.path.join(SRC, "index.html")
    html = open(index_path).read()
    html = re.sub(r"var APP_VERSION = '[^']*';",
                  f"var APP_VERSION = '{version}';", html, count=1)
    open(index_path, "w").write(html)

    installed_size = sum(os.path.getsize(os.path.join(SRC, f)) for f in FILES)
    installed_size += sum(os.path.getsize(os.path.join(SRC, "logos", f)) for f in LOGOS)
    control = (
        f"Package: {APP_ID}\n"
        f"Version: {version}\n"
        "Section: misc\n"
        "Priority: optional\n"
        "Architecture: all\n"
        f"Installed-Size: {installed_size}\n"
        "Maintainer: StarkillerVv <nobody@example.com>\n"
        "Description: Quebec radio player: 18 stations with their real "
        "logos, one black-screen button for listening in the dark.\n"
        "webOS-Package-Format-Version: 2\n"
        "webOS-Packager-Version: 1.0.0\n"
    ).encode()

    def tar_gz(entries):
        buf = io.BytesIO()
        with tarfile.open(fileobj=buf, mode="w", format=tarfile.USTAR_FORMAT) as tf:
            for arcname, data, mode, is_dir in entries:
                ti = tarfile.TarInfo(arcname + "/" if is_dir else arcname)
                if is_dir:
                    ti.type = tarfile.DIRTYPE
                else:
                    ti.size = len(data)
                ti.mode = mode
                ti.mtime = mt
                ti.uid = 1001
                ti.gid = 1001
                ti.uname = ""
                ti.gname = ""
                tf.addfile(ti, None if is_dir else io.BytesIO(data))
        return gzip.compress(buf.getvalue(), mtime=mt)

    base = f"usr/palm/applications/{APP_ID}"
    data_entries = [
        ("usr", None, 0o777, True),
        ("usr/palm", None, 0o777, True),
        ("usr/palm/applications", None, 0o777, True),
        (base, None, 0o777, True),
        (base + "/logos", None, 0o777, True),
    ]
    for f in FILES:
        data_entries.append((f"{base}/{f}", open(os.path.join(SRC, f), "rb").read(), 0o644, False))
    for f in LOGOS:
        data_entries.append((f"{base}/logos/{f}", open(os.path.join(SRC, "logos", f), "rb").read(), 0o644, False))
    ctl_gz = tar_gz([("control", control, 0o664, False)])
    dat_gz = tar_gz(data_entries)

    def member(name, data):
        hdr = "%-16s%-12d%-6d%-6d%-8s%-10d`\n" % (name, mt, 0, 0, "100644", len(data))
        out = hdr.encode() + data
        if len(data) % 2:
            out += b"\n"
        return out

    ipk = (
        b"!<arch>\n"
        + member("debian-binary", b"2.0\n")
        + member("control.tar.gz", ctl_gz)
        + member("data.tar.gz", dat_gz)
    )
    out_path = os.path.join(HERE, f"{APP_ID}_{version}_all.ipk")
    open(out_path, "wb").write(ipk)
    print(f"{out_path}: {len(ipk)} bytes (Installed-Size {installed_size})")


if __name__ == "__main__":
    main()
