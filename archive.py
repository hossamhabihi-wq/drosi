#!/usr/bin/env python3
"""Rebuild the drosak archive from the deployed data.json (workspace was reset)."""
import json, os, re, subprocess, unicodedata
from concurrent.futures import ThreadPoolExecutor

DATA = json.load(open('/tmp/dr/data.json', encoding='utf-8'))
ROOT = '/downloads/archive'
BAD = re.compile(r'[\\/:*?"<>|\x00-\x1f]')

def clean(s, maxlen=70):
    s = unicodedata.normalize('NFC', str(s or ''))
    s = BAD.sub(' ', s)
    s = re.sub(r'\s+', ' ', s).strip().strip('.')
    return (s[:maxlen].rstrip() or 'x')

def ext_for(f):
    m = (f.get('mime') or '').lower()
    url = (f.get('url') or '').split('?')[0]
    e = os.path.splitext(url)[1].lower()
    if e in ('.pdf','.doc','.docx','.ppt','.pptx','.xls','.xlsx','.zip','.rar','.png','.jpg','.jpeg','.mp4'):
        return e
    if 'pdf' in m: return '.pdf'
    if 'image' in m: return '.png'
    if 'word' in m: return '.docx'
    if 'sheet' in m: return '.xlsx'
    return e or '.bin'

MIN_FREE = 2 * 1024**3
STOP = {'v': False}
def free_bytes():
    st = os.statvfs('/downloads')
    return st.f_bavail * st.f_frsize

def dl(job):
    url, path = job
    if os.path.exists(path) and os.path.getsize(path) > 0:
        return path, os.path.getsize(path), 'cached'
    if STOP['v'] or free_bytes() < MIN_FREE:
        STOP['v'] = True
        return path, 0, 'disk-full'
    r = subprocess.run(['curl','-sL','-m','600','-o',path,'-w','%{http_code}',url],
                       capture_output=True, text=True)
    code = (r.stdout or '').strip()
    size = os.path.getsize(path) if os.path.exists(path) else 0
    if code != '200' or size == 0:
        try: os.remove(path)
        except OSError: pass
        size = 0
    print('%s %9d B  %s' % (code, size, os.path.basename(path)[:68]), flush=True)
    return path, size, code

jobs, seen = [], {}
plan = []
for s in DATA['subjects']:
    for t in s['teachers']:
        for c in t['chapters']:
            for li, l in enumerate(c['lessons']):
                ldir = os.path.join(ROOT, clean(s['name']), clean(t['name']), clean(c['name']),
                                    '%02d - %s' % (li + 1, clean(l['title'], 55)))
                os.makedirs(ldir, exist_ok=True)
                ents = []
                for i, f in enumerate(l.get('files') or [], 1):
                    url = f['url']
                    if url in seen:
                        path = seen[url]
                    else:
                        path = os.path.join(ldir, '%02d - %s%s' % (i, clean(f.get('name') or 'file'), ext_for(f)))
                        seen[url] = path
                        jobs.append((url, path))
                    ents.append({'name': f.get('name'), 'url': url, 'path': path})
                with open(os.path.join(ldir, 'lesson.json'), 'w', encoding='utf-8') as fh:
                    json.dump({'title': l['title'], 'videos': l.get('videos'), 'files': ents}, fh, ensure_ascii=False, indent=1)
                plan.append({'subject': s['name'], 'lesson': l['title'], 'files': ents})

print('files queued:', len(jobs), flush=True)
done = {}
with ThreadPoolExecutor(max_workers=2) as ex:
    for path, size, code in ex.map(dl, jobs):
        done[path] = (size, code)

ok = sum(1 for p,(s,c) in done.items() if s and c in ('200','cached'))
print('downloaded ok:', ok, 'of', len(jobs), flush=True)
print('total bytes:', sum(s for s,c in done.values()), flush=True)
