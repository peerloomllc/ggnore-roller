"""Cut named lines found in the full podcast transcripts (research/transcripts/podcast).

Each target is (podcast episode id or youtube:<id>, seconds, words). Downloads a
few seconds around it, finds the words with faster-whisper and cuts them.
Adds rows (named: true) to research/clips/cand.jsonl.

Run (GPU): LD_LIBRARY_PATH=$(cat research/.ldpath) research/.venv/bin/python -I research/named_podcast.py
"""
import difflib
import json
import os
import re
import subprocess
import urllib.request

import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, 'clips', 'cand')
LIST = os.path.join(HERE, 'clips', 'cand.jsonl')
TMP = os.path.join(HERE, 'audio', 'named')
FEED = 'https://anchor.fm/s/1f001bc/podcast/rss'

TARGETS = [
    ('92300', 116.25, 'my monster is ready'),
    ('youtube:NXEVsLPx8eE', 675.0, 'my muster is ready'),
    ('116002480', 657.24, 'my seatbelt is ready'),
    ('72454596', 2380.94, 'bone magnet'),
    ('72454596', 2406.38, 'bone magnet for the win'),
    ('72454596', 3096.60, 'bone magnet'),
    ('72454596', 1612.24, 'im the bone magnet master'),
    ('72454255', 547.45, 'bone magnet'),
    ('72455822', 1241.79, 'im going to bone magnet you guys to pieces'),
    ('72455460', 902.89, 'thank you bone magnet'),
    ('116004092', 7602.95, 'im making an executive decision'),
]


def norm(s):
    return re.sub(r'[^a-z ]', '', s.lower().replace('-', ' ').replace("'", ''))


def main():
    xml = urllib.request.urlopen(FEED, timeout=60).read().decode('utf-8')
    eps = {}
    for item in xml.split('<item>')[1:]:
        url = re.search(r'enclosure url="([^"]+)"', item).group(1).replace('&amp;', '&')
        title = re.search(r'<title>(?:<!\[CDATA\[)?(.*?)(?:\]\]>)?</title>', item, re.S).group(1).strip()
        eps[re.search(r'/play/(\d+)/', url).group(1)] = (url, title)
    from faster_whisper import WhisperModel
    model = WhisperModel('turbo', device='cuda', compute_type='float16')
    os.makedirs(TMP, exist_ok=True)
    rows = []
    for n, (ep, t, want) in enumerate(TARGETS, 1):
        a = max(0, t - 2)
        src = os.path.join(TMP, f'{ep.replace(":", "-")}-{int(a)}.m4a')
        if ep.startswith('youtube:'):
            vid = ep.split(':')[1]
            title = 'Tomb of Annihilation (Part 1)'
            subprocess.run([os.path.join(HERE, '.venv', 'bin', 'yt-dlp'), '-q', '-f', 'bestaudio[ext=m4a]/bestaudio',
                            '--download-sections', f'*{a:.0f}-{a + 20:.0f}', '-o', src, f'https://youtu.be/{vid}'],
                           capture_output=True)
        else:
            url, title = eps[ep]
            # ffmpeg reads only the part it needs over HTTP.
            subprocess.run(['ffmpeg', '-loglevel', 'error', '-y', '-ss', f'{a:.2f}', '-t', '10', '-i', url, '-c:a', 'aac',
                            src], stdin=subprocess.DEVNULL, check=True)
        pcm = subprocess.run(['ffmpeg', '-loglevel', 'error', '-i', src, '-f', 's16le', '-ac', '1', '-ar', '16000', '-'],
                             capture_output=True, stdin=subprocess.DEVNULL).stdout
        audio = np.frombuffer(pcm, np.int16).astype(np.float32) / 32768
        segs, _ = model.transcribe(audio, language='en', word_timestamps=True, condition_on_previous_text=False)
        words = [w for s in segs for w in (s.words or [])]
        k = len(want.split())
        best = None
        for i in range(len(words)):
            for j in range(i, min(len(words), i + k + 2)):
                r = difflib.SequenceMatcher(None, norm(' '.join(w.word for w in words[i:j + 1])).strip(), want).ratio()
                if best is None or r > best[0]:
                    best = (r, i, j)
        if not best or best[0] < 0.6:
            print('not found:', want, [w.word for w in words])
            continue
        _, i, j = best
        s, e = words[i].start, words[j].end + 0.12
        name = f'pnamed-{n:03d}.mp3'
        subprocess.run(['ffmpeg', '-loglevel', 'error', '-y', '-ss', f'{max(0, s - 0.06):.2f}', '-t', f'{e - s + 0.12:.2f}', '-i', src,
                        '-af', 'afade=t=in:d=0.03,areverse,afade=t=in:d=0.06,areverse,dynaudnorm=p=0.9:m=8,loudnorm=I=-16:TP=-1.5',
                        '-ac', '1', '-ar', '44100', '-b:a', '96k', os.path.join(OUT, name)], check=True, stdin=subprocess.DEVNULL)
        text = ' '.join(w.word.strip() for w in words[i:j + 1])
        rows.append({'file': name, 'ep': ep, 'title': title, 'date': '', 'at': round(a + s, 2), 'dur': round(e - s + 0.12, 2),
                     'text': text, 'alone': True, 'conf': 1, 'loud': 0, 'laugh': False, 'named': want})
        print(f'{e - s:.2f}s', want, '|', text, '|', title[:50], flush=True)
    with open(LIST, 'a') as f:
        for r in rows:
            f.write(json.dumps(r) + '\n')


main()
