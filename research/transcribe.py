import sys, time, subprocess
import numpy as np
from faster_whisper import WhisperModel
src, out = sys.argv[1], sys.argv[2]
m = WhisperModel("turbo", device="cuda", compute_type="float16")
t = time.time()
pcm = subprocess.run(["ffmpeg", "-loglevel", "error", "-i", src, "-f", "s16le", "-ac", "1", "-ar", "16000", "-"], capture_output=True, check=True).stdout
audio = np.frombuffer(pcm, np.int16).astype(np.float32) / 32768
segs, info = m.transcribe(audio, language="en", vad_filter=True)
with open(out, "w") as f:
    for s in segs:
        f.write(f"[{int(s.start//3600):02d}:{int(s.start%3600//60):02d}:{s.start%60:05.2f}] {s.text.strip()}\n")
print("done in", round(time.time() - t), "s for", round(info.duration), "s of audio")
