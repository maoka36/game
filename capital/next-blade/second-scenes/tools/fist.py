"""握拳：同一张画稿（横握一根木棍，胳膊从下面来），去掉棍子，换三种袖子和手套颜色。锚点在拳心，也就是柄的中线。"""
import cv2, numpy as np
from PIL import Image
from common import SRC, key, small
def load(name='fist'):
    a, m = key(Image.open(SRC/f'{name}.png')); return a, m
