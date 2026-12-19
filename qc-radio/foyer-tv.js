#!/usr/bin/env node
/* Foyer mixer for QC Radio, ON-TV version.
 *
 * webOS plays only ONE media element at a time, so the app can never
 * play the fireplace video and the radio at once. This little server
 * runs on the TV itself (started by the app through the Homebrew
 * Channel root exec service) and welds them into a single stream
 * instead: the fireplace video (copied, no re-encode) + the
 * fireplace's own crackle turned down + the chosen station's audio,
 * mixed by ffmpeg into one live HLS stream served on localhost.
 *
 * It is a port of the proven VPS version (foyer.py); same ffmpeg
 * graph, same behaviour. Running it on the TV also removes the
 * geo-fence problem: the TV sits in Canada, so every station the
 * app can play can also be mixed here.
 *
 * Endpoints (127.0.0.1:8910 only):
 *   GET /start?s=<stationId>&u=<urlencoded audio stream URL>
 *       Resolve redirects for u, (re)start the mix, wait until the
 *       playlist has at least 2 segments, then {"ok":true}.
 *       502 {"ok":false} if ffmpeg dies or takes too long.
 *   GET /live.m3u8        the live playlist of the current mix
 *   GET /seg_<digits>.ts  one segment of the current mix
 *   GET /stop             stop the mix now
 * A reaper stops ffmpeg after 90 s without any request. One mix at
 * a time: a new /start replaces the old one.
 *
 * Written for webOS 5's Node 8.12: no optional chaining, no nullish
 * coalescing, no fs.rmSync, no async/await. Core modules only.
 */
'use strict';

var http = require('http');
var https = require('https');
var fs = require('fs');
var path = require('path');
var url = require('url');
var childProcess = require('child_process');

var PORT = 8910;
var HOST = '127.0.0.1';
var FFMPEG = process.env.FFMPEG_PATH ||
  '/media/developer/qcradio-ffmpeg/ffmpeg';
var WORK = '/tmp/qcradio-foyer';
var LOGFILE = '/tmp/qcradio-foyer-ffmpeg.log';
var FIRE_VIDEO = 'https://d21izs34d0y5tl.cloudfront.net/' +
  '1080_2p-vtt/index.m3u8';
var START_TIMEOUT_MS = 25000;
var IDLE_LIMIT_MS = 90000;

var state = {
  proc: null,        // current ffmpeg ChildProcess or null
  procExited: true,  // whether that proc has exited
  station: null,     // station id of the current mix
  rawUrl: null,      // raw (unresolved) audio URL of the current mix
  last: 0            // Date.now() of the last served request
};
var resolved = {};   // raw URL -> final URL after redirects

/* ---------------------------------------------------------------- */
/* Redirect resolution (the Python version's resolve(), cached).     */
/* A slow redirector must never hang the server: hard 15 s timeout,  */
/* and any failure just falls back to the raw URL.                   */
/* ---------------------------------------------------------------- */
function resolveUrl(rawUrl, cb) {
  if (resolved[rawUrl]) {
    cb(resolved[rawUrl]);
    return;
  }
  follow(rawUrl, 5, function (finalUrl) {
    resolved[rawUrl] = finalUrl;
    cb(finalUrl);
  });
}

function follow(current, redirectsLeft, cb) {
  var mod = current.indexOf('https:') === 0 ? https : http;
  var req;
  try {
    req = mod.get(current, {
      headers: { 'User-Agent': 'QC-Radio-Foyer/1.0' }
    }, function (res) {
      var status = res.statusCode || 0;
      var loc = res.headers.location;
      res.resume();
      if (status >= 300 && status < 400 && loc &&
          redirectsLeft > 0) {
        req.abort();
        follow(url.resolve(current, loc), redirectsLeft - 1, cb);
      } else {
        req.abort();
        cb(current);
      }
    });
  } catch (e) {
    cb(current);
    return;
  }
  req.on('error', function () { cb(current); });
  req.setTimeout(15000, function () {
    req.abort();
    cb(current);
  });
}

/* ---------------------------------------------------------------- */
/* Workdir: Node 8 has no recursive delete, so just unlink the      */
/* files the mix owns (playlist + segments) and reuse the dir.      */
/* ---------------------------------------------------------------- */
function cleanWorkdir() {
  try {
    if (!fs.existsSync(WORK)) fs.mkdirSync(WORK);
  } catch (e) { /* ffmpeg will fail loudly enough */ }
  var names;
  try {
    names = fs.readdirSync(WORK);
  } catch (e) {
    return;
  }
  for (var i = 0; i < names.length; i++) {
    if (names[i] === 'live.m3u8' || /^seg_\d+\.ts$/.test(names[i])) {
      try { fs.unlinkSync(path.join(WORK, names[i])); } catch (e) {}
    }
  }
}

/* ---------------------------------------------------------------- */
/* Mix control                                                       */
/* ---------------------------------------------------------------- */
function stopMix() {
  var p = state.proc;
  state.proc = null;
  state.station = null;
  state.rawUrl = null;
  if (p && !state.procExited) {
    state.procExited = true;
    try { p.kill('SIGTERM'); } catch (e) {}
    // Escalate if ffmpeg ignores SIGTERM.
    var killer = setTimeout(function () {
      try { p.kill('SIGKILL'); } catch (e) {}
    }, 5000);
    if (killer.unref) killer.unref();
  }
}

function playlistSegmentCount() {
  try {
    var data = fs.readFileSync(path.join(WORK, 'live.m3u8'), 'utf8');
    var m = data.match(/\.ts/g);
    return m ? m.length : 0;
  } catch (e) {
    return 0;
  }
}

/* Start requests are serialized through a tiny queue: resolving and
 * spawning are callback-based, and two overlapping /start calls must
 * not interleave their stop/spawn steps. */
var startQueue = [];
var startBusy = false;

function queueStart(station, rawUrl, done) {
  startQueue.push({ station: station, rawUrl: rawUrl, done: done });
  runStartQueue();
}

function runStartQueue() {
  if (startBusy) return;
  var job = startQueue.shift();
  if (!job) return;
  startBusy = true;
  doStart(job.station, job.rawUrl, function (ok) {
    startBusy = false;
    job.done(ok);
    runStartQueue();
  });
}

function doStart(station, rawUrl, done) {
  resolveUrl(rawUrl, function (audio) {
    stopMix();
    cleanWorkdir();
    var args = [
      '-hide_banner', '-loglevel', 'warning',
      '-thread_queue_size', '1024', '-i', FIRE_VIDEO,
      '-thread_queue_size', '1024', '-i', audio,
      '-filter_complex',
      // Both audios are re-stamped from zero first: the fireplace
      // HLS carries absolute timestamps while the radio stream
      // starts at 0, and amix aligns by timestamp - un-rebased, the
      // radio lands hours away and the mix comes out near-silent
      // (proven in tests on the VPS version).
      '[0:a]asetpts=PTS-STARTPTS,aresample=48000,volume=0.35[fa];' +
      '[1:a]asetpts=PTS-STARTPTS,aresample=48000,volume=1.0[ra];' +
      '[fa][ra]amix=inputs=2:duration=longest' +
      ':dropout_transition=0:normalize=0[aout]',
      '-map', '0:v:0', '-map', '[aout]',
      '-c:v', 'copy', '-tag:v', 'hvc1',
      '-c:a', 'aac', '-b:a', '160k',
      '-ar', '48000',
      '-f', 'hls', '-hls_time', '4', '-hls_list_size', '8',
      '-hls_flags', 'delete_segments',
      '-hls_segment_filename', path.join(WORK, 'seg_%06d.ts'),
      path.join(WORK, 'live.m3u8')
    ];
    var logFd;
    try {
      logFd = fs.openSync(LOGFILE, 'a');
    } catch (e) {
      done(false);
      return;
    }
    var proc;
    try {
      proc = childProcess.spawn(FFMPEG, args, {
        stdio: ['ignore', logFd, logFd]
      });
    } catch (e) {
      try { fs.closeSync(logFd); } catch (e2) {}
      done(false);
      return;
    }
    try { fs.closeSync(logFd); } catch (e) {}
    state.proc = proc;
    state.procExited = false;
    state.station = station;
    state.rawUrl = rawUrl;
    state.last = Date.now();
    var finished = false;
    proc.on('exit', function () {
      if (state.proc === proc) state.procExited = true;
      if (!finished) {
        finished = true;
        // Dead ffmpeg most likely means a dead resolved URL:
        // drop the cache entry so the next /start re-resolves.
        delete resolved[rawUrl];
        if (state.proc === proc) {
          state.proc = null;
          state.station = null;
          state.rawUrl = null;
        }
        done(false);
      }
    });
    proc.on('error', function () {
      if (!finished) {
        finished = true;
        if (state.proc === proc) {
          state.proc = null;
          state.station = null;
          state.rawUrl = null;
        }
        done(false);
      }
    });
    var deadline = Date.now() + START_TIMEOUT_MS;
    var timer = setInterval(function () {
      if (finished) {
        clearInterval(timer);
        return;
      }
      if (playlistSegmentCount() >= 2) {
        finished = true;
        clearInterval(timer);
        state.last = Date.now();
        done(true);
      } else if (Date.now() > deadline) {
        finished = true;
        clearInterval(timer);
        stopMix();
        done(false);
      }
    }, 500);
  });
}

/* Reaper: stop ffmpeg after 90 s without any request. */
setInterval(function () {
  if (state.proc && !state.procExited &&
      Date.now() - state.last > IDLE_LIMIT_MS) {
    stopMix();
  }
}, 15000);

/* ---------------------------------------------------------------- */
/* HTTP server                                                       */
/* ---------------------------------------------------------------- */
function sendJson(res, code, obj) {
  var body = JSON.stringify(obj);
  res.writeHead(code, {
    'Content-Type': 'application/json',
    'Content-Length': Buffer.byteLength(body),
    'Cache-Control': 'no-cache'
  });
  res.end(body);
}

function send404(res) {
  res.writeHead(404, { 'Content-Type': 'text/plain' });
  res.end('not found');
}

function sendFile(res, filePath, ctype) {
  fs.readFile(filePath, function (err, data) {
    if (err) {
      send404(res);
      return;
    }
    state.last = Date.now();
    res.writeHead(200, {
      'Content-Type': ctype,
      'Content-Length': data.length,
      'Cache-Control': 'no-cache'
    });
    res.end(data);
  });
}

var server = http.createServer(function (req, res) {
  if (req.method !== 'GET') {
    send404(res);
    return;
  }
  var parsed = url.parse(req.url, true);
  var pathname = parsed.pathname || '';

  if (pathname === '/start') {
    var station = parsed.query.s;
    var rawUrl = parsed.query.u;
    if (!station || !rawUrl) {
      sendJson(res, 400, { ok: false });
      return;
    }
    queueStart(String(station), String(rawUrl), function (ok) {
      if (ok) {
        sendJson(res, 200, { ok: true });
      } else {
        sendJson(res, 502, { ok: false });
      }
    });
    return;
  }

  if (pathname === '/live.m3u8') {
    sendFile(res, path.join(WORK, 'live.m3u8'),
      'application/x-mpegURL');
    return;
  }

  if (/^\/seg_\d+\.ts$/.test(pathname)) {
    sendFile(res, path.join(WORK, pathname.slice(1)), 'video/mp2t');
    return;
  }

  if (pathname === '/stop') {
    // A queued or running start is superseded too.
    startQueue.length = 0;
    stopMix();
    res.writeHead(200, {
      'Content-Type': 'text/plain',
      'Content-Length': 2,
      'Cache-Control': 'no-cache'
    });
    res.end('ok');
    return;
  }

  send404(res);
});

server.on('error', function (err) {
  if (err && err.code === 'EADDRINUSE') {
    // Another instance is already serving: exit quietly.
    process.exit(0);
  }
  throw err;
});

server.listen(PORT, HOST, function () {
  console.log('foyer-tv: listening on ' + HOST + ':' + PORT);
});
