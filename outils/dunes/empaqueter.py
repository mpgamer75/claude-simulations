# Range A3.bin (hauteurs float32, 2048 x 2048, en mètres) dans dunes.png : R = octet fort, G = octet faible, 160 m = 65535.
import numpy as np
from PIL import Image
h = np.fromfile('A3.bin', '<f4').reshape(2048, 2048)
v = np.clip(np.round(h / 160 * 65535), 0, 65535).astype(np.uint16)
Image.fromarray(np.stack([v >> 8, v & 255, np.zeros_like(v)], -1).astype('uint8')).save('../../mer-des-harpes/dunes.png')
