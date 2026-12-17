"""Cut short (1 to 2 second) shout-outs and laughs from every gg no re episode.

For each episode in the podcast feed:
  1. download the mp3 (deleted again afterwards),
  2. find the loudest short bursts (shouts, cheers, groans, laughs),
  3. transcribe only those bursts with word times (faster-whisper),
  4. keep bursts that are a short phrase on their own, or a laugh, and cut each
     to research/clips/cand/<episode>-<n>.mp3 with a list in cand.jsonl.

Then pick.py ranks them for review.

Run (GPU): LD_LIBRARY_PATH=$(cat research/.ldpath) research/.venv/bin/python -I research/clips.py
Safe to stop and rerun: finished episodes are skipped.
"""
import json
import os
import re
import subprocess
import sys
import threading
import queue
import urllib.request

import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
FEED = 'https://anchor.fm/s/1f001bc/podcast/rss'
WORK = os.path.join(HERE, 'audio', 'work')
OUT = os.path.join(HERE, 'clips', 'cand')
LIST = os.path.join(HERE, 'clips', 'cand.jsonl')
DONE = os.path.join(HERE, 'clips', 'done.txt')
SR = 16000
HOP = 0.02           # loudness frame, seconds
CORES = 60           # loud bursts looked at per episode
WIN = 2.5            # seconds either side of a burst sent to whisper
GAP = 1.0            # silence between windows when they are joined


def episodes():
    xml = urllib.request.urlopen(FEED, timeout=60).read().decode('utf-8')
    for item in xml.split('<item>')[1:]:
        title = re.search(r'<title>(?:<!\[CDATA\[)?(.*?)(?:\]\]>)?</title>', item, re.S).group(1).strip()
        url = re.search(r'enclosure url="([^"]+)"', item).group(1)
        date = re.search(r'<pubDate>(.*?)</pubDate>', item).group(1)
        eid = re.search(r'/play/(\d+)/', url).group(1)
        yield {'id': eid, 'title': title, 'url': url.replace('&amp;', '&'), 'date': date}


def fetch(ep):
    path = os.path.join(WORK, ep['id'] + '.mp3')
    if not os.path.exists(path):
        subprocess.run(['curl', '-sL', '--retry', '3', '-o', path + '.part', ep['url']], check=True)
        os.rename(path + '.part', path)
    pcm = subprocess.run(['ffmpeg', '-loglevel', 'error', '-i', path, '-f', 's16le', '-ac', '1', '-ar', str(SR), '-'],
                         capture_output=True, check=True).stdout
    return path, np.frombuffer(pcm, np.int16).astype(np.float32) / 32768


def loudness(audio):
    n = int(HOP * SR)
    frames = audio[: len(audio) // n * n].reshape(-1, n)
    return 20 * np.log10(np.sqrt((frames ** 2).mean(1)) + 1e-6)


def bursts(db):
    """Centres (seconds) of the loudest short bursts, loudest first."""
    speech = db[db > np.percentile(db, 30) + 6]
    if len(speech) == 0:
        return []
    hot = db > np.percentile(speech, 97)
    out, i = [], 0
    while i < len(hot):
        if not hot[i]:
            i += 1
            continue
        j = i
        while j < len(hot) and (hot[j] or hot[j:j + 8].any()):
            j += 1
        if (j - i) * HOP <= 2.5:
            out.append((db[i:j].max(), (i + j) / 2 * HOP))
        i = j
    out.sort(reverse=True)
    picked = []
    for peak, t in out:
        if all(abs(t - u) > WIN for _, u in picked):
            picked.append((peak, t))
        if len(picked) == CORES:
            break
    return sorted(picked, key=lambda x: x[1])


def transcribe(model, audio, cores):
    """Whisper the windows around each burst in one pass; words get episode times."""
    pieces, spans, at = [], [], 0.0
    silence = np.zeros(int(GAP * SR), np.float32)
    for _, t in cores:
        a, b = max(0, t - WIN), min(len(audio) / SR, t + WIN)
        pieces += [audio[int(a * SR):int(b * SR)], silence]
        spans.append((at, at + b - a, a))
        at += b - a + GAP
    if not pieces:
        return []
    joined = np.concatenate(pieces)
    segs, _ = model.transcribe(joined, language='en', word_timestamps=True, vad_filter=False,
                               condition_on_previous_text=False)
    words = []
    for s in segs:
        for w in s.words or []:
            for lo, hi, a in spans:
                if lo - 0.05 <= w.start <= hi:
                    words.append({'w': w.word.strip(), 's': w.start - lo + a, 'e': w.end - lo + a, 'p': w.probability})
                    break
    return words


def phrase(words, t, db):
    """The short phrase spoken at burst t: nearby words with no long pause inside."""
    near = [w for w in words if w['e'] > t - 1.2 and w['s'] < t + 1.2]
    if not near:
        return None
    k = min(range(len(near)), key=lambda i: abs((near[i]['s'] + near[i]['e']) / 2 - t))
    lo = hi = k
    while lo > 0 and near[lo]['s'] - near[lo - 1]['e'] < 0.18 and near[hi]['e'] - near[lo - 1]['s'] < 2.0:
        lo -= 1
    while hi < len(near) - 1 and near[hi + 1]['s'] - near[hi]['e'] < 0.18 and near[hi + 1]['e'] - near[lo]['s'] < 2.0:
        hi += 1
    run = near[lo:hi + 1]
    s, e = run[0]['s'], run[-1]['e']
    # Whisper's word ends run short and starts run early; trust the loudness.
    s, e = edge(db, s, -1), edge(db, e, 1)
    before = [w for w in words if w['e'] <= run[0]['s'] and w['e'] > s - 0.35]
    after = [w for w in words if w['s'] >= run[-1]['e'] and w['s'] < e + 0.35]
    return {'text': ' '.join(w['w'] for w in run), 's': s, 'e': e, 'alone': not before and not after,
            'conf': float(np.mean([w['p'] for w in run]))}


def edge(db, t, way):
    """Move t outwards until the sound drops well below the burst."""
    i = int(t / HOP)
    i = max(0, min(len(db) - 1, i))
    ref = db[max(0, i - 10):i + 10].max()
    for _ in range(15):
        j = i + way
        if j < 0 or j >= len(db) or db[j] < ref - 22:
            break
        i = j
    return i * HOP


def cut(src, s, e, dst):
    subprocess.run(['ffmpeg', '-loglevel', 'error', '-y', '-ss', f'{max(0, s - 0.08):.2f}', '-t', f'{e - s + 0.16:.2f}', '-i', src,
                    '-af', 'afade=t=in:d=0.03,areverse,afade=t=in:d=0.06,areverse,dynaudnorm=p=0.9:m=8,loudnorm=I=-16:TP=-1.5',
                    '-ac', '1', '-ar', '44100', '-b:a', '96k', dst], check=True)


LAUGH = re.compile(r'^(ha|ah|heh|he|haha|hahaha|ha-ha|oh|ho)[\s,.!-]*', re.I)


def handle(model, ep, path, audio):
    db = loudness(audio)
    cores = bursts(db)
    words = transcribe(model, audio, cores)
    med = float(np.median(db[db > np.percentile(db, 30) + 6]))
    n = 0
    rows = []
    for peak, t in cores:
        p = phrase(words, t, db)
        if p is None:
            # Loud with no words: often a laugh or a cheer.
            s, e = edge(db, t, -1), edge(db, t, 1)
            p = {'text': '', 's': s, 'e': e, 'alone': True, 'conf': 0}
        dur = p['e'] - p['s']
        if not 0.35 <= dur <= 2.2:
            continue
        n += 1
        name = f"{ep['id']}-{n:03d}.mp3"
        cut(path, p['s'], p['e'], os.path.join(OUT, name))
        rows.append({'file': name, 'ep': ep['id'], 'title': ep['title'], 'date': ep['date'], 'at': round(p['s'], 2),
                     'dur': round(dur + 0.16, 2), 'text': p['text'], 'alone': p['alone'], 'conf': round(p['conf'], 2),
                     'loud': round(float(peak) - med, 1),
                     'laugh': not p['text'] or all(LAUGH.fullmatch(x) for x in p['text'].split())})
    with open(LIST, 'a') as f:
        for r in rows:
            f.write(json.dumps(r) + '\n')
    with open(DONE, 'a') as f:
        f.write(ep['id'] + '\n')
    return len(rows)


def main():
    os.makedirs(WORK, exist_ok=True)
    os.makedirs(OUT, exist_ok=True)
    done = set(open(DONE).read().split()) if os.path.exists(DONE) else set()
    todo = [e for e in episodes() if e['id'] not in done]
    if len(sys.argv) > 1:
        todo = todo[:int(sys.argv[1])]
    print(len(todo), 'episodes to do', flush=True)
    from faster_whisper import WhisperModel
    model = WhisperModel('turbo', device='cuda', compute_type='float16')
    q = queue.Queue(maxsize=2)

    def loader():
        for ep in todo:
            try:
                q.put((ep, *fetch(ep)))
            except Exception as err:
                print('skip', ep['title'], err, flush=True)
        q.put(None)
    threading.Thread(target=loader, daemon=True).start()
    k = 0
    while (item := q.get()) is not None:
        ep, path, audio = item
        k += 1
        got = handle(model, ep, path, audio)
        os.remove(path)
        print(f'{k}/{len(todo)} {ep["title"][:60]}: {got} clips', flush=True)


main()
