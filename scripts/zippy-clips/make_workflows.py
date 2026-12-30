"""Write the ComfyUI workflows for Zippy mood clips into a folder.

Usage: py -X utf8 make_workflows.py OUT_DIR MOOD [MOOD ...]
"""
import json, os, sys

HERE = os.path.dirname(os.path.abspath(__file__))
CHUNK = 16  # frames per background-removal job; one big job blocks the shared ComfyUI queue

STILL_KEEP = (
    "Keep everything exactly the same: same character, same drawing style with thick dark navy outlines and cel shading, "
    "same position, same size, same framing, same blue kit, medal, watch and sneakers, same plain white background. "
)
CLIP_HEAD = (
    "Clean 2.5D cartoon animation of a yellow lightning-bolt mascot with thick dark navy outlines and flat cel-shaded colors, "
    "wearing a blue tank top with a gold medal, blue shorts, white socks and orange sneakers, on a plain pure white background. "
    "Static camera, no camera movement. He stands centered, full body, "
)
CLIP_TAIL = " His feet return to the same spot, his size and design never change, and he ends exactly in the same pose as he started."

# mood: (still seed, change for the still, clip seed, action for the clip)
MOODS = {
    "sad": (
        23,
        "Change only the expression and the posture: he looks sad and disappointed, eyebrows tilted up in the middle, eyes looking down with half-closed eyelids, a small downturned mouth, head tilted slightly down, shoulders slumped, both arms hanging loosely at his sides. His feet stay exactly where they are.",
        5001,
        "looking sad with drooping eyelids and a small frown, his arms hanging at his sides. He does a slow sad idle loop: he takes a deep sigh so his shoulders rise and then drop, his head droops a little lower, he sniffs once and blinks slowly, then he slowly lifts his head back up.",
    ),
    "proud": (
        11,
        "Change only the expression and the posture: he looks proud and confident, chin up, chest out, a big closed-mouth grin, one hand lifting the gold medal on his chest to show it off, the other fist resting on his hip. His feet stay exactly where they are.",
        6001,
        "smiling proudly with one arm flexed and the other fist on his hip. He does a proud idle loop: he flexes his raised arm twice, puffs out his chest, bounces lightly on his heels and nods with a confident grin.",
    ),
    "cheering": (
        11,
        "Change only the expression and the posture: he is cheering a friend on, mouth wide open in a happy shout, eyes bright, one fist raised high above his head, the other hand cupped beside his mouth, leaning slightly forward. His feet stay exactly where they are.",
        7001,
        "cheering with one fist raised high and the other hand cupped beside his open mouth. He does an energetic cheering loop: he pumps his raised fist up and down three times while bouncing on his toes and shouting happily, his medal swinging.",
    ),
    "frozen": (
        47,
        "Change only the expression and the arms, and add a little frost: he is standing upright on straight legs exactly as before, feeling cold but still cute and friendly, hugging himself with both arms crossed over his chest, shoulders raised, big round eyes looking up, a small wobbly shivering smile with chattering teeth, light blue cheeks, a thin cap of white snow and pale blue frost on the top edge of his lightning-bolt head with three small icicles hanging from it. No frost on his body. He does not crouch or sit. His feet and legs stay exactly where they are.",
        8001,
        "feeling cold, hugging himself with crossed arms, with a cap of snow and small icicles on his head and light blue cheeks. He does a shivering idle loop: his whole body shivers quickly, his teeth chatter, he rubs his upper arms with his hands, the icicles wobble, he blinks, and the shivering calms down.",
    ),
}


def template(name):
    with open(os.path.join(HERE, "templates", name), encoding="utf-8") as f:
        return json.load(f)


def write(out_dir, name, graph):
    with open(os.path.join(out_dir, name), "w", encoding="utf-8") as f:
        json.dump(graph, f, indent=1)


def main(out_dir, moods):
    os.makedirs(out_dir, exist_ok=True)
    for mood in moods:
        still_seed, change, clip_seed, action = MOODS[mood]

        still = template("still.json")  # input: zippy_master.png
        still["170:151"]["inputs"]["prompt"] = STILL_KEEP + change
        still["170:169"]["inputs"]["seed"] = still_seed
        still["195"]["inputs"]["filename_prefix"] = f"zippy/key_{mood}"
        write(out_dir, f"1_still_{mood}.json", still)

        clip = template("animate.json")  # input: zippy_<mood>_384.png, the still at 384x768
        clip["6"]["inputs"]["text"] = CLIP_HEAD + action + CLIP_TAIL
        clip["68"]["inputs"]["image"] = clip["62"]["inputs"]["image"] = f"zippy_{mood}_384.png"
        clip["57"]["inputs"]["noise_seed"] = clip_seed
        clip["61"]["inputs"]["filename_prefix"] = f"zippy/wan_{mood}"
        write(out_dir, f"2_animate_{mood}.json", clip)

        for start in range(0, 145, CHUNK):  # input: zippy_wan_<mood>.mp4
            matte = template("matte.json")
            matte["1"]["inputs"]["file"] = f"zippy_wan_{mood}.mp4"
            matte["9"]["inputs"]["batch_index"] = start
            matte["8"]["inputs"]["filename_prefix"] = f"zippy/wrm_{mood}/m{start:03d}"
            if start == 0:
                matte["4"]["inputs"]["filename_prefix"] = f"zippy/wrm_{mood}/f"
            else:
                del matte["4"]
            write(out_dir, f"3_matte_{mood}_{start:03d}.json", matte)


if __name__ == "__main__":
    main(sys.argv[1], sys.argv[2:])
