"""Build a transparent animated WebP for each Zippy mood from the smoothed frames and their masks.

Usage: py -X utf8 build_webp.py OUT_DIR MOOD [MOOD ...]   (set Q to change the quality, default 62)
"""
import glob, os, sys
from PIL import Image
SRC = os.environ.get('ZIPPY_SRC', 'D:/Comfy/ComfyUI/output/zippy')
W, H, TOP, OUT_H = 228, 456, 23, 384   # same scale and crop as the five existing clips
def build(mood, out_dir, quality=int(os.environ.get("Q", "62"))):
    d = f'{SRC}/wrm_{mood}'
    masks = {}
    for p in glob.glob(f'{d}/m[0-9][0-9][0-9]_*_.png'):
        start, k = os.path.basename(p)[1:].split('_')[:2]
        masks[int(start) + int(k)] = p          # 1-based frame number
    frames = []
    for n in range(1, 144, 2):                   # 48 fps -> 24 fps, 72 frames; frame 145 repeats frame 1
        rgb = Image.open(f'{d}/f_{n:05d}_.png').convert('RGB').resize((W, H), Image.LANCZOS)
        a = Image.open(masks[n]).convert('L').resize((W, H), Image.LANCZOS)
        rgba = rgb.copy(); rgba.putalpha(a)
        frames.append(rgba.crop((0, TOP, W, TOP + OUT_H)))
    out = f'{out_dir}/zippy_{mood}.webp'
    durations = [42 if i % 3 != 2 else 41 for i in range(len(frames))]
    frames[0].save(out, save_all=True, append_images=frames[1:], duration=durations, loop=0,
                   lossless=False, quality=quality, method=4, minimize_size=False, allow_mixed=False)
    print(mood, len(frames), 'frames', sum(durations), 'ms', os.path.getsize(out) // 1024, 'KB', out)
if __name__ == '__main__':
    for m in sys.argv[2:]:
        build(m, sys.argv[1])
