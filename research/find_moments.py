"""Find clip-worthy moments in the gg no re YouTube captions.

Reads research/transcripts/youtube/*.srt and writes research/moments.md: the
best natural 20 / crit moments, natural 1 / fumble moments, big laughs and
catchphrases, each with a YouTube link at that second and the words around it.

A moment scores higher the more the table reacts around it: laughter,
"let's go", "oh no", "oh my god" and the like within a few seconds.

Run: python3 -I research/find_moments.py
"""
import glob
import os
import re

HERE = os.path.dirname(os.path.abspath(__file__))
SRC = os.path.join(HERE, 'transcripts', 'youtube')
OUT = os.path.join(HERE, 'moments.md')

KINDS = {
    'Natural 20 and crits': r"\bnat(ural)? ?(20|twenty)\b|\bcrit(s|ted|ical hit)?\b(?! ?fail)|\bcritical(?! ?fail)\b",
    'Natural 1 and fumbles': r"\bnat(ural)? ?(1|one)\b|\bcrit(ical)? ?fail(ure)?\b|\bfumble",
    'Catchphrases': r"\broll tide\b|\bgg no re\b",
}
REACTIONS = [
    (r"\[laughter\]", 2), (r"\blet's go\b", 2), (r"\boh my god\b", 2), (r"\boh no\b", 2),
    (r"\bno no\b", 1), (r"\byes\b", 1), (r"\bwhat\b", 1), (r"\bdude\b", 1), (r"\bholy\b", 2),
    # An actual roll at the table rather than talk about the rules.
    (r"\b(i|you|he|she|just) rolled\b", 3), (r"\bcome on\b", 2), (r"\bnatural\b", 1),
    (r"\bcrit range\b|\bif you crit\b|\bmeans\b|\brules?\b|\bmechanic", -3),
]
PER_KIND = 30
PER_EPISODE = 3
WINDOW = 12  # seconds either side counted as the reaction


def seconds(t):
    h, m, rest = t.split(':')
    s, ms = rest.split(',')
    return int(h) * 3600 + int(m) * 60 + int(s) + int(ms) / 1000


def read(path):
    cues = []
    for block in open(path, encoding='utf-8').read().split('\n\n'):
        lines = block.strip().split('\n')
        if len(lines) < 3 or '-->' not in lines[1]:
            continue
        start = seconds(lines[1].split(' --> ')[0].strip())
        text = ' '.join(lines[2:]).replace('>>', ' ').strip()
        cues.append((start, text))
    return cues


def episode(path):
    name = os.path.basename(path)
    m = re.match(r'(\d{8}) (.*) \[([\w-]{11})\]\.en-orig\.srt$', name)
    date, title, vid = m.group(1), m.group(2), m.group(3)
    return f'{date[:4]}-{date[4:6]}-{date[6:]}', title.replace('：', ':'), vid


def around(cues, t, before, after):
    return [c for c in cues if t - before <= c[0] <= t + after]


def score(cues, t):
    near = ' '.join(c[1].lower() for c in around(cues, t, WINDOW / 2, WINDOW))
    return sum(w * len(re.findall(p, near)) for p, w in REACTIONS)


def stamp(t):
    t = int(t)
    return f'{t // 3600}:{t % 3600 // 60:02d}:{t % 60:02d}' if t >= 3600 else f'{t // 60}:{t % 60:02d}'


def main():
    found = {k: [] for k in list(KINDS) + ['Big laughs']}
    for path in sorted(glob.glob(os.path.join(SRC, '*.srt'))):
        date, title, vid = episode(path)
        cues = read(path)
        last = {}
        for t, text in cues:
            low = text.lower()
            for kind, pattern in KINDS.items():
                if re.search(pattern, low) and t - last.get(kind, -99) > 20:
                    if kind == 'Catchphrases' and t < 90:
                        continue  # the show's own intro
                    last[kind] = t
                    found[kind].append((score(cues, t), date, title, vid, t))
            # Laughter that keeps going: two or more marks within 20 seconds.
            if '[laughter]' in low and t - last.get('laugh', -99) > 30:
                if sum('[laughter]' in c[1].lower() for c in around(cues, t, 0, 20)) >= 2:
                    last['laugh'] = t
                    found['Big laughs'].append((score(cues, t), date, title, vid, t))
        found.setdefault('_cues', {})[vid] = cues

    cues_by = found.pop('_cues')
    out = ['# Clip moments from the gg no re captions', '',
           'Ranked by how much the table reacts around each moment. Links open YouTube at that second;',
           'the podcast audio for the same episode may be a few seconds off.', '']
    for kind, items in found.items():
        items.sort(key=lambda x: -x[0])
        picked, per = [], {}
        for it in items:
            if per.get(it[3], 0) >= PER_EPISODE:
                continue
            per[it[3]] = per.get(it[3], 0) + 1
            picked.append(it)
            if len(picked) == PER_KIND:
                break
        out += [f'## {kind} ({len(items)} found, top {len(picked)})', '']
        for i, (sc, date, title, vid, t) in enumerate(picked, 1):
            words = ' '.join(c[1] for c in around(cues_by[vid], t, 4, 10))
            words = re.sub(r'\s+', ' ', words)[:320]
            out += [f'{i}. **{title}** ({date}), [{stamp(t)}](https://youtu.be/{vid}?t={int(t)}), score {sc}',
                    f'   > {words}', '']
    open(OUT, 'w', encoding='utf-8').write('\n'.join(out))
    print('wrote', OUT, {k: len(v) for k, v in found.items()})


main()
