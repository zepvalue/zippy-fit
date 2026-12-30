# Zippy mood clips

How the animated Zippy clips in `mobile/assets/mascot/` are made. Everything runs on the local ComfyUI.

Models (Apache-2.0 or MIT, commercial use allowed): Qwen-Image-Edit 2511, Wan 2.2 I2V 14B with the lightx2v 4-step LoRAs, RIFE 4.9, BiRefNet.

## Before you start

- ComfyUI must run from its own environment (`D:\Comfy\ComfyUI\.venv`), on port 8188.
- `zippy_master.png` (720 by 1456, Zippy on white) must be in the ComfyUI `input` folder.
- **Check committed memory, not only free RAM.** One still or one animation peaks about 25 GB above the idle level. Start a run only when the PC has that much room under its commit limit, and run one at a time.

## Steps

All commands run from this folder. `wf` is any scratch folder.

1. Write the workflows. Moods and their prompts are in `make_workflows.py`.

   ```
   py -X utf8 make_workflows.py wf sad proud cheering frozen
   ```

2. Make the still: run `wf/1_still_<mood>.json`. Look at it. Change the seed or the prompt and run again until it is right.
3. Resize the still to 384 by 768 and put it in the ComfyUI `input` folder as `zippy_<mood>_384.png`.
4. Animate: run `wf/2_animate_<mood>.json`. The first and last frame are the same still, so the clip loops. Look at the frames.
5. Copy the video to the ComfyUI `input` folder as `zippy_wan_<mood>.mp4`.
6. Smooth to 48 fps and remove the background, 16 frames per job:

   ```
   py -X utf8 submit.py wf/3_matte_<mood>_*.json
   ```

7. Build the WebP (228 by 384, 72 frames at 24 fps, quality 62):

   ```
   py -X utf8 build_webp.py ../../mobile/assets/mascot <mood>
   For a clip that plays one time (the celebration, the wave), set `ONCE=1`: it keeps its last frame and does not loop.
   ```

8. Add the clip to `CLIPS` in `mobile/components/game/Zippy.tsx`.

## Checks before you commit a clip

- Play it on a dark and on a light background: no white rim.
- The last frame must meet the first frame with no jump.
- The size should be near 1 MB.
