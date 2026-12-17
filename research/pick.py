"""Rank the candidate clips and build the review set.

Reads research/clips/cand.jsonl (from clips.py and named.py), keeps short
complete lines, laughs and the named catchphrases, checks each by
transcribing the cut clip again (a clipped word fails the check), and writes
research/clips/review/ with the chosen mp3s and clips.json for the review page.

Run (GPU): LD_LIBRARY_PATH=$(cat research/.ldpath) research/.venv/bin/python -I research/pick.py
"""
import difflib
import json
import os
import re
import shutil
import subprocess

import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
CAND = os.path.join(HERE, 'clips', 'cand')
REVIEW = os.path.join(HERE, 'clips', 'review')
SHOUTS, LAUGHS, PER_EP = 180, 30, 3
BORING = {'yeah', 'okay', 'ok', 'yes', 'no', 'um', 'uh', 'so', 'right', 'all right', 'alright', 'oh', 'what', 'sure', 'yep',
          'nope', 'hmm', 'mm', 'thank you', 'thanks', 'huh', 'and', 'but', 'i', 'the', 'yeah yeah', 'okay okay', 'oh okay',
          'oh yeah', 'yeah right', 'i know', 'i dont know', 'cool', 'nice', 'wait', 'well', 'like', 'you', 'mhm', 'uh huh'}
FUN = re.compile(r"\b(let's go|no no|oh no|oh my god|yes|dead|die|died|kill|crit|natural|twenty|nat|run|boom|dragon|goblin|"
                 r"fireball|magic|roll|dice|damage|attack|sword|wizard|skeleton|bones?|treasure|gold|loot|trap|doom|"
                 r"holy|what the|come on|nooo|why|help|charge|ready|freak|tide|again|seriously|hey)\b", re.I)


def norm(s):
    return re.sub(r'\s+', ' ', re.sub(r"[^a-z' ]", ' ', s.lower().replace('-', ' '))).replace("'", '').strip()


def load():
    rows = {}
    for line in open(os.path.join(HERE, 'clips', 'cand.jsonl')):
        r = json.loads(line)
        if os.path.exists(os.path.join(CAND, r['file'])):
            rows[r['file']] = r
    return list(rows.values())


def shout_score(r):
    t = r['text'].strip()
    n = len(norm(t).split())
    if not 1 <= n <= 6 or norm(t) in BORING or r['dur'] > 2.2:
        return None
    complete = r['alone'] or (t[:1].isupper() and t[-1:] in '.!?')
    if not complete:
        return None
    return r['loud'] + 3 * r['alone'] + 2 * t.endswith('!') + 4 * bool(FUN.search(t)) + 2 * r['conf'] - 0.6 * abs(n - 3)


def main():
    rows = load()
    named = [r for r in rows if r.get('named')]
    laughs = sorted((r for r in rows if r['laugh'] and not r.get('named') and 0.7 <= r['dur'] <= 2.0),
                    key=lambda r: -r['loud'])
    shouts = sorted(((s, r) for r in rows if not r['laugh'] and not r.get('named') and (s := shout_score(r)) is not None),
                    key=lambda x: -x[0])
    print(len(rows), 'candidates:', len(named), 'named,', len(shouts), 'shouts,', len(laughs), 'laughs')

    from faster_whisper import WhisperModel
    model = WhisperModel('turbo', device='cuda', compute_type='float16')

    def heard(r):
        pcm = subprocess.run(['ffmpeg', '-loglevel', 'error', '-i', os.path.join(CAND, r['file']), '-f', 's16le', '-ac', '1',
                              '-ar', '16000', '-'], capture_output=True).stdout
        a = np.frombuffer(pcm, np.int16).astype(np.float32) / 32768
        a = np.concatenate([np.zeros(8000, np.float32), a, np.zeros(8000, np.float32)])
        segs, _ = model.transcribe(a, language='en', condition_on_previous_text=False)
        return ' '.join(s.text for s in segs).strip()

    def passes(r):
        h = heard(r)
        r['heard'] = h
        if r['laugh']:
            return len([w for w in norm(h).split() if not re.fullmatch(r'(ha|he|ah|oh|ho)+', w)]) <= 1
        return difflib.SequenceMatcher(None, norm(h), norm(r['text'])).ratio() >= 0.75

    picked, seen, per = [], set(), {}

    def take(r, kind, limit):
        key = norm(r['text']) if r['text'] else r['file']
        if key in seen or per.get(r['ep'], 0) >= PER_EP or sum(p['kind'] == kind for p in picked) >= limit:
            return
        if not passes(r):
            return
        seen.add(key)
        per[r['ep']] = per.get(r['ep'], 0) + 1
        picked.append({**r, 'kind': kind})

    for r in named:
        take({**r, 'ep': 'named-' + r['named'] + r['ep']}, 'named', 999)
    for _, r in shouts:
        take(r, 'shout', SHOUTS)
        if sum(p['kind'] == 'shout' for p in picked) >= SHOUTS:
            break
    for r in laughs:
        take(r, 'laugh', LAUGHS)
        if sum(p['kind'] == 'laugh' for p in picked) >= LAUGHS:
            break

    shutil.rmtree(REVIEW, ignore_errors=True)
    os.makedirs(os.path.join(REVIEW, 'a'))
    out = []
    for i, p in enumerate(picked, 1):
        cid = f'c{i:03d}'
        shutil.copy(os.path.join(CAND, p['file']), os.path.join(REVIEW, 'a', cid + '.mp3'))
        out.append({'id': cid, 'kind': p['kind'], 'text': p['text'] or '(laugh)', 'title': p['title'], 'date': p['date'][:16],
                    'at': p['at'], 'dur': p['dur'], 'src': p['file']})
    json.dump(out, open(os.path.join(REVIEW, 'clips.json'), 'w'), indent=0)
    shutil.copy(os.path.join(HERE, 'review.html'), os.path.join(REVIEW, 'index.html'))
    print('picked', {k: sum(p['kind'] == k for p in picked) for k in ('named', 'shout', 'laugh')})


main()
