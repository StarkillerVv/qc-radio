# Foyer ffmpeg assets — download & verification report

Prepared 2026-12-18 for the QC Radio on-TV Foyer mixer. The app downloads
the build matching the TV's CPU architecture once, gunzips it, and runs it
locally to mix fireplace video + station audio into one HLS stream.

## Source

John Van Sickle static builds (https://johnvansickle.com/ffmpeg/):

- arm64: https://johnvansickle.com/ffmpeg/releases/ffmpeg-release-arm64-static.tar.xz (19,337,412 bytes)
- armhf: https://johnvansickle.com/ffmpeg/releases/ffmpeg-release-armhf-static.tar.xz (16,150,344 bytes)

Only the `ffmpeg` binary was extracted from each archive (the archives
also contain ffprobe, qt-faststart and man pages; not needed).

## Assets

| File | Arch | Raw size | .gz size | sha256 of .gz |
|---|---|---|---|---|
| `ffmpeg-arm64.gz` | aarch64 (ARM 64-bit) | 51,134,160 | 25,602,735 | `a46eee426c0d34bb08cfedb7418f68c2aa5fcda697f4c24fe0cc5b88688f7191` |
| `ffmpeg-armhf.gz` | armhf (ARM 32-bit, EABI5) | 31,793,580 | 19,201,778 | `ce1443ed29e51922581cfe44b136312d577aa64f7ce2a550c7b3f7c392f9558b` |

sha256 of the uncompressed binaries:

- arm64: `6bb182d0d75d23028db82e9e4f723ca69b853d055698486e6984ddb2c06fb8ce`
- armhf: `0afba4a11110e6e402053e0fc14c33a7eb207d7a588688ae87dba471a0f06c71`

## Verification

`file` output:

- arm64: `ELF 64-bit LSB executable, ARM aarch64, version 1 (GNU/Linux), statically linked, for GNU/Linux 3.7.0, stripped`
- armhf: `ELF 32-bit LSB executable, ARM, EABI5 version 1 (GNU/Linux), statically linked, for GNU/Linux 3.2.0, stripped`

Both are fully static (no dynamic loader dependency), so they run on any
glibc/musl webOS userland of the matching architecture.

## Smoke test (qemu user-mode)

qemu-aarch64-static and qemu-arm-static were present on the build machine;
both binaries executed successfully:

- arm64: `ffmpeg version 7.0.2-static https://johnvansickle.com/ffmpeg/`, built with gcc 8 (Debian 8.3.0-6)
- armhf: `ffmpeg version 7.0.2-static https://johnvansickle.com/ffmpeg/`, built with gcc 6.3.0 (Debian 6.3.0-18+deb9u1)

Capability check (both builds, via qemu): `amix` filter present, native
`aac` encoder present, `hls` and `mpegts` muxers present, `hevc`, `aac`
and `mp3` decoders present — everything the foyer mix graph needs
(video stream copy, two audios through amix, AAC encode, HLS output).

Not yet tested: execution on real TV hardware (kernel/arch detection and
first run happen in the app's TV-side probe).
