#!/usr/bin/env python3
"""Voice clips of the Spanish course: public/lang-audio/es/<name>.mp3, spoken by Kokoro (voice ef_dora).
The texts are the ones French has clips for: vocabulary words, their example sentences, the grammar examples and the
filled-in gap sentences of the lessons. Like the French clips they are trimmed, levelled and 64 kbit/s (the ffmpeg of CT 105,
pve has none). Resumable: a clip that is there is left alone.  Usage: scripts/gen-es-clips.py"""
import hashlib, io, json, os, re, subprocess, tarfile, time, unicodedata, urllib.request
from concurrent.futures import ThreadPoolExecutor

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
DATA, OUT = os.path.join(ROOT, 'app/local/data'), os.path.join(ROOT, 'public/lang-audio/es')
URL, VOICE = 'http://192.168.178.55:8880/v1/audio/speech', 'ef_dora'
# run in CT 105 on a tar of wavs, answers with a tar of mp3s: silence cut to a short lead-in / tail, mean volume -19.5 dB like the French
ENCODE = r'''d=$(mktemp -d) && cd $d && tar xf - || exit 1
T=silenceremove=start_periods=1:start_threshold=-45dB:start_silence=0.05,areverse,silenceremove=start_periods=1:start_threshold=-45dB:start_silence=0.1,areverse
for f in *.wav; do
  m=$(ffmpeg -hide_banner -nostdin -i $f -af $T,volumedetect -f null - 2>&1 | sed -n 's/.*mean_volume: \(.*\) dB/\1/p')
  g=$(awk "BEGIN { print -19.5 - ($m) }")
  ffmpeg -v error -nostdin -i $f -af $T,volume=${g}dB,alimiter=limit=0.6:level=false -ar 24000 -ac 1 -b:a 64k ${f%.wav}.mp3
done
find . -name '*.mp3' | tar cf - -T -; cd /; rm -rf $d'''


def clean(text):
    """the same steps as clipName in app/utils/lang.ts"""
    s = unicodedata.normalize('NFC', text).replace('\u0301', '')
    return re.sub(r'\s*\([^)]*\)\s*$', '', s).replace('’', "'").strip()


def texts():
    load = lambda f: json.load(open(os.path.join(DATA, f), encoding='utf-8'))
    for w in load('es-vocab.json'):
        yield w['es']
        if w.get('ex'):
            yield w['ex'][0]
    for p in load('es-grammar-a.json'):
        for e in p['examples']:
            yield e['t']
        for e in p['exercises']:  # as grammarFills (app/local/langLesson.ts) reads them out
            if e['type'] == 'choice' and '＿＿' in e['q'] and len(e.get('options', [])) == 4:
                m = re.match(r'^(.+?)\s*[(（]([^()（）]+)[)）]\s*[.。]?\s*$', e['q'], re.S)
                q = re.sub(r'\*+', '', m[1] if m else e['q']).strip()
                yield q.replace('＿＿', e['options'][e['a']], 1)


def speak(item):
    name, text = item
    body = json.dumps({'model': 'kokoro', 'voice': VOICE, 'input': text, 'response_format': 'wav'}).encode()
    for attempt in range(3):
        try:
            req = urllib.request.Request(URL, body, {'Content-Type': 'application/json'})
            wav = urllib.request.urlopen(req, timeout=60).read()
            if len(wav) < 1000:
                raise ValueError('empty clip')
            return name, wav, None
        except Exception as e:
            err = f'{text!r}: {e}'
            time.sleep(2 * (attempt + 1))
    return name, None, err


def encode(wavs):
    """one trip to ffmpeg for a whole batch; a clip is moved into place only when it is complete"""
    buf = io.BytesIO()
    with tarfile.open(fileobj=buf, mode='w') as tar:
        for name, wav in wavs:
            info = tarfile.TarInfo(name + '.wav')
            info.size = len(wav)
            tar.addfile(info, io.BytesIO(wav))
    out = subprocess.run(['pct', 'exec', '105', '--', 'sh', '-c', ENCODE], input=buf.getvalue(), capture_output=True, check=True, timeout=300).stdout
    with tarfile.open(fileobj=io.BytesIO(out)) as tar:
        for m in tar:
            name = os.path.basename(m.name)
            if m.isfile() and re.fullmatch(r'[0-9a-f]{16}\.mp3', name):
                audio = tar.extractfile(m).read()
                if len(audio) > 500:
                    path = os.path.join(OUT, name)
                    with open(path + '.part', 'wb') as f:
                        f.write(audio)
                    os.replace(path + '.part', path)


os.makedirs(OUT, exist_ok=True)
want = {}
for t in texts():
    s = clean(t)
    if s:
        want[hashlib.sha1(s.encode()).hexdigest()[:16]] = s
todo = [(n, t) for n, t in want.items() if not os.path.exists(os.path.join(OUT, n + '.mp3'))]
print(f'{len(want)} clips, {len(todo)} to make')
failed = []
with ThreadPoolExecutor(2) as pool:
    for i in range(0, len(todo), 100):
        done = list(pool.map(speak, todo[i:i + 100]))
        failed += [err for _, _, err in done if err]
        encode([(name, wav) for name, wav, _ in done if wav])
        print(f'{min(i + 100, len(todo))} / {len(todo)}', flush=True)
for e in failed:
    print('FAIL', e)
have = [os.path.getsize(os.path.join(OUT, n + '.mp3')) for n in want if os.path.exists(os.path.join(OUT, n + '.mp3'))]
print(f'done: {len(have)} of {len(want)}, {sum(have) / 1e6:.1f} MB, {sum(have) / max(1, len(have)) / 1000:.1f} KB each')
raise SystemExit(1 if failed else 0)
