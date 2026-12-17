"""Cut known catchphrases found in the YouTube captions.

For each phrase below, find caption lines that say it, download those few
seconds of audio from YouTube, find the words with faster-whisper and cut
just the phrase. Adds rows (named: true) to research/clips/cand.jsonl.

Run (GPU): LD_LIBRARY_PATH=$(cat research/.ldpath) research/.venv/bin/python -I research/named.py
"""
import glob
import json
import os
import re
import subprocess
import difflib

import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
SRC = os.path.join(HERE, 'transcripts', 'youtube')
OUT = os.path.join(HERE, 'clips', 'cand')
LIST = os.path.join(HERE, 'clips', 'cand.jsonl')
TMP = os.path.join(HERE, 'audio', 'named')
YTDLP = os.path.join(HERE, '.venv', 'bin', 'yt-dlp')

# caption pattern -> the words to cut
PHRASES = {
    r'bone magnet': 'bone magnet',
    r'scrambl\w* up a tree': 'scrambling up a tree',
    r'hey freak': 'hey freako',
    r'rookie numbers': 'rookie numbers',
    r'executive decision': 'executive decision',
    r'plot twist': 'plot twist',
    r'murder hobo': 'murder hobo',
    r'pew pew': 'pew pew',
    r'leroy jenkins': 'leroy jenkins',
    r'easy peasy': 'easy peasy',
    r'yadda yadda': 'yadda yadda',
    r'sicko mode': 'sicko mode',
    r'kool.?aid man': 'oh yeah',
    r'macho man': 'macho man',
    r'natural (20|twenty)|nat (20|twenty)': 'natural twenty',
    r'natural (1|one)\b': 'natural one',
}
PER = 4


def seconds(t):
    h, m, rest = t.split(':')
    s, ms = rest.split(',')
    return int(h) * 3600 + int(m) * 60 + int(s) + int(ms) / 1000


def hits():
    for path in sorted(glob.glob(os.path.join(SRC, '*.srt'))):
        m = re.match(r'(\d{8}) (.*) \[([\w-]{11})\]', os.path.basename(path))
        for block in open(path, encoding='utf-8').read().split('\n\n'):
            lines = block.strip().split('\n')
            if len(lines) < 3 or '-->' not in lines[1]:
                continue
            text = ' '.join(lines[2:]).lower()
            for pat, want in PHRASES.items():
                if re.search(pat, text):
                    yield want, m.group(3), m.group(2).replace('：', ':'), m.group(1), seconds(lines[1].split(' --> ')[0])


def norm(s):
    return re.sub(r'[^a-z ]', '', s.lower().replace('-', ' '))


def main():
    from faster_whisper import WhisperModel
    model = WhisperModel('turbo', device='cuda', compute_type='float16')
    os.makedirs(TMP, exist_ok=True)
    count, n = {}, 0
    rows = []
    for want, vid, title, date, t in hits():
        if count.get(want, 0) >= PER:
            continue
        a = max(0, t - 4)
        src = os.path.join(TMP, f'{vid}-{int(a)}.m4a')
        if not os.path.exists(src):
            r = subprocess.run([YTDLP, '-q', '-f', 'bestaudio[ext=m4a]/bestaudio', '--download-sections', f'*{a:.0f}-{a + 14:.0f}',
                                '-o', src, f'https://youtu.be/{vid}'], capture_output=True)
            if r.returncode or not os.path.exists(src):
                continue
        pcm = subprocess.run(['ffmpeg', '-loglevel', 'error', '-i', src, '-f', 's16le', '-ac', '1', '-ar', '16000', '-'],
                             capture_output=True).stdout
        audio = np.frombuffer(pcm, np.int16).astype(np.float32) / 32768
        segs, _ = model.transcribe(audio, language='en', word_timestamps=True, condition_on_previous_text=False)
        words = [w for s in segs for w in (s.words or [])]
        k = len(want.split())
        best = None
        for i in range(len(words)):
            for j in range(i, min(len(words), i + k + 2)):
                got = norm(' '.join(w.word for w in words[i:j + 1]))
                r = difflib.SequenceMatcher(None, got, want).ratio()
                if best is None or r > best[0]:
                    best = (r, i, j)
        if not best or best[0] < 0.7:
            continue
        _, i, j = best
        s, e = words[i].start, words[j].end + 0.12
        if not 0.3 <= e - s <= 2.4:
            continue
        n += 1
        name = f'named-{n:03d}.mp3'
        subprocess.run(['ffmpeg', '-loglevel', 'error', '-y', '-ss', f'{max(0, s - 0.06):.2f}', '-t', f'{e - s + 0.12:.2f}', '-i', src,
                        '-af', 'afade=t=in:d=0.03,areverse,afade=t=in:d=0.06,areverse,dynaudnorm=p=0.9:m=8,loudnorm=I=-16:TP=-1.5',
                        '-ac', '1', '-ar', '44100', '-b:a', '96k', os.path.join(OUT, name)], check=True)
        count[want] = count.get(want, 0) + 1
        text = ' '.join(w.word.strip() for w in words[i:j + 1])
        rows.append({'file': name, 'ep': vid, 'title': title, 'date': f'{date[:4]}-{date[4:6]}-{date[6:]}', 'at': round(a + s, 2),
                     'dur': round(e - s + 0.12, 2), 'text': text, 'alone': True, 'conf': 1, 'loud': 0, 'laugh': False,
                     'named': want, 'youtube': True})
        print(want, '|', text, '|', title[:50], flush=True)
    with open(LIST, 'a') as f:
        for r in rows:
            f.write(json.dumps(r) + '\n')
    print(n, 'named clips')


main()
