#!/usr/bin/env python3
"""Backt zwei Landschaften nach models/: fjord (Eishöhle) und kluft (Lavahalle im Drachenhort).
_n.jpg Normale + Mondschatten bzw. Lavalicht, _m.jpg Verdeckung, Rinnen, Höhe, .bin 512x320 Höhen (uint16)
Aufruf: python3 tools/fjord.py [fjord|kluft]"""
import os, subprocess, sys, tempfile
import numpy as np
from PIL import Image
D = os.path.dirname(os.path.abspath(__file__)); O = os.path.join(D, '..', 'models'); W, H = 1024, 640
for name in sys.argv[1:] or ['fjord', 'kluft']:
    with tempfile.TemporaryDirectory() as t:
        subprocess.run(['clang', '-O3', '-ffast-math', *(['-DKLUFT'] if name == 'kluft' else []), '-o', t + '/f', D + '/fjord.c', '-lm'], check=True)
        subprocess.run([t + '/f', t + '/o'], check=True); b = open(t + '/o', 'rb').read()
    n = W * H * 3
    for i, k in enumerate('nm'): Image.fromarray(np.frombuffer(b[i * n:(i + 1) * n], np.uint8).reshape(H, W, 3)).save(f'{O}/{name}_{k}.jpg', quality=90 if name == 'fjord' else 84, subsampling=0)
    open(f'{O}/{name}.bin', 'wb').write(b[2 * n:])
    h = np.frombuffer(b[2 * n:], np.uint16) / 65535 * 72 - 14; print(name, 'Höhe', h.min().round(1), h.max().round(1))
