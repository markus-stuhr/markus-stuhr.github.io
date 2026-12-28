#!/usr/bin/env python3
"""Backt models/fjord_n.jpg (Normale, Mondschatten), fjord_m.jpg (Verdeckung, Rinnen, Höhe) und fjord.bin (512x320 Höhen, uint16)."""
import os, subprocess, tempfile
import numpy as np
from PIL import Image
D = os.path.dirname(os.path.abspath(__file__)); O = os.path.join(D, '..', 'models'); W, H = 1024, 640
with tempfile.TemporaryDirectory() as t:
    subprocess.run(['clang', '-O3', '-ffast-math', '-o', t + '/f', D + '/fjord.c', '-lm'], check=True)
    subprocess.run([t + '/f', t + '/o'], check=True); b = open(t + '/o', 'rb').read()
n = W * H * 3
for i, k in enumerate('nm'): Image.fromarray(np.frombuffer(b[i * n:(i + 1) * n], np.uint8).reshape(H, W, 3)).save(f'{O}/fjord_{k}.jpg', quality=90, subsampling=0)
open(O + '/fjord.bin', 'wb').write(b[2 * n:])
h = np.frombuffer(b[2 * n:], np.uint16) / 65535 * 72 - 14; print('Höhe', h.min().round(1), h.max().round(1))
