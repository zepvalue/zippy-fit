"""Send workflow files to the local ComfyUI one at a time, so other work in its queue can run in between.

Usage: py -X utf8 submit.py WORKFLOW.json [WORKFLOW.json ...]
"""
import glob, json, sys, time, urllib.request
API = 'http://127.0.0.1:8188'
def call(path, data=None):
    req = urllib.request.Request(API + path, data=json.dumps(data).encode() if data is not None else None, headers={'Content-Type': 'application/json'})
    return json.loads(urllib.request.urlopen(req, timeout=30).read())
# PowerShell does not expand * in a file name, so it is done here.
jobs = [name for pattern in sys.argv[1:] for name in sorted(glob.glob(pattern)) or [pattern]]
for i, name in enumerate(jobs, 1):
    with open(name, encoding='utf-8') as f:
        g = json.load(f)
    pid = call('/prompt', {'prompt': g})['prompt_id']
    t = time.time()
    while True:
        h = call('/history/' + pid)
        if pid in h:
            st = h[pid]['status']
            print(f'{i}/{len(jobs)} {name} {st["status_str"]} {time.time()-t:.0f}s', flush=True)
            if st['status_str'] != 'success': sys.exit(1)
            break
        if time.time() - t > 1800:
            print(f'{name} timed out', flush=True); sys.exit(2)
        time.sleep(2)
print('ALL DONE', flush=True)
