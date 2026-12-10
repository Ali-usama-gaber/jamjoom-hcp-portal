"""Simulation of the ElevenLabs key fallback in server.py. No real key and no real provider call:
the provider function is replaced by a fake that answers per key. Usage: python tts_sim.py <project root>"""
import sys, os, io, json, re, threading, time, urllib.request, urllib.error, contextlib
root = sys.argv[1]
A, B, C = 'fake-key-AAAA', 'fake-key-BBBB', 'fake-key-CCCC'
os.environ.update(ELEVENLABS_API_KEY=A, ELEVENLABS_API_KEY_2=B, ELEVENLABS_API_KEY_3=C, ELEVENLABS_VOICE_ID_EN='voice-en', ELEVENLABS_VOICE_ID_AR='voice-ar')
sys.path.insert(0, root)
log = io.StringIO()
real_err = sys.stderr
sys.stderr = log
import server
for n in list(os.environ):                       # ignore any further real keys that .env supplied
    m = server.KEY_NAME.match(n.upper())
    if m and int(m.group(1) or 1) > 3:
        del os.environ[n]
NAME = {A: 'A', B: 'B', C: 'C'}
plan, calls = {}, []

def err(code, status):
    return urllib.error.HTTPError('u', code, 'x', {}, io.BytesIO(json.dumps({'detail': {'status': status, 'message': 'provider text that must not leak'}}).encode()))

def fake(url, body, key):
    lang = 'ar' if url.split('/text-to-speech/')[1].startswith('voice-ar') else 'en'
    calls.append(NAME[key] + ':' + lang)
    what = plan.get(NAME[key], 'ok')
    if isinstance(what, dict):
        what = what.get(lang, 'ok')
    if what == 'ok':
        return io.BytesIO(b'ID3' + b'\x00' * 500)
    if what == 'net':
        raise OSError('down')
    raise err(*what)
server.provider_tts = fake
srv = server.ThreadingHTTPServer(('127.0.0.1', 4199), server.Handler)
threading.Thread(target=srv.serve_forever, daemon=True).start()
seen = []

def post(lang='en'):
    req = urllib.request.Request('http://127.0.0.1:4199/api/tts', data=json.dumps({'text': 'Hello', 'lang': lang}).encode(), headers={'Content-Type': 'application/json'})
    try:
        r = urllib.request.urlopen(req, timeout=10); b = r.read(); out = (r.status, 'audio %d bytes' % len(b))
    except urllib.error.HTTPError as e:
        b = e.read(); out = (e.code, json.loads(b))
    seen.append(b)
    return out

def status():
    b = urllib.request.urlopen('http://127.0.0.1:4199/api/tts/keys', timeout=10).read(); seen.append(b)
    return json.loads(b)

def states():
    return ' '.join('%d=%s' % (k['position'], k['state']) for k in status()['keys'])

fails = []
def case(title, setup, steps):
    global plan
    server._keys.clear(); server._hits.clear(); plan = setup
    print('\n' + title)
    for lang, want_code, want_calls in steps:
        calls.clear(); code, body = post(lang)
        ok = code == want_code and calls == want_calls
        if not ok: fails.append(title)
        print('  %s %s -> http %s %s | provider calls %s | keys %s' % ('PASS' if ok else 'FAIL', lang, code, body, calls, states()))

Q, RL, BAD, NOV, S500 = (401, 'quota_exceeded'), (429, 'too_many_concurrent_requests'), (401, 'invalid_api_key'), (404, 'voice_not_found'), (500, 'server_error')
case('1. Primary key healthy', {}, [('en', 200, ['A:en']), ('ar', 200, ['A:ar'])])
case('2. Key 1 quota exceeded -> same request retried on key 2; key 1 then skipped', {'A': Q}, [('en', 200, ['A:en', 'B:en']), ('ar', 200, ['B:ar'])])
case('3. Key 1 rate limited -> no fallback, key stays usable', {'A': RL}, [('en', 503, ['A:en']), ('en', 503, ['A:en'])])
case('4. Key 1 invalid -> no fallback on that request; key 1 never retried afterwards', {'A': BAD}, [('en', 502, ['A:en']), ('en', 200, ['B:en']), ('ar', 200, ['B:ar'])])
case('5. Every key out of quota -> each tried once, then none (no loop)', {'A': Q, 'B': Q, 'C': Q}, [('en', 502, ['A:en', 'B:en', 'C:en']), ('en', 502, []), ('ar', 502, [])])
case('6. Network error on key 1 -> no fallback', {'A': 'net'}, [('en', 502, ['A:en']), ('en', 502, ['A:en'])])
case('7. Provider 500 on key 1 -> no fallback', {'A': S500}, [('en', 502, ['A:en'])])
case('8. Key 1 lacks the Arabic voice -> no fallback, never another voice; later Arabic uses key 2, English stays on key 1', {'A': {'ar': NOV}}, [('ar', 502, ['A:ar']), ('ar', 200, ['B:ar']), ('en', 200, ['A:en'])])
case('9. Keys 1 and 2 out of quota -> key 3 answers', {'A': Q, 'B': Q}, [('en', 200, ['A:en', 'B:en', 'C:en']), ('en', 200, ['C:en'])])

print('\n10. Quota hold ends -> key 1 is tried again')
server._keys.clear(); plan = {'A': Q}; post('en'); plan = {}
server._keys[1]['until'] = time.time() - 1; calls.clear(); code, _ = post('en')
ok = code == 200 and calls == ['A:en']; print('  %s -> http %s | provider calls %s | keys %s' % ('PASS' if ok else 'FAIL', code, calls, states()))
if not ok: fails.append('10')

print('\n11. Numbered keys beyond 3 are read, in number order')
os.environ['ELEVENLABS_API_KEY_10'] = 'fake-key-TEN'; os.environ['ELEVENLABS_API_KEY_4'] = 'fake-key-FOUR'
pos = [p for p, _ in server.api_keys()]; ok = pos == [1, 2, 3, 4, 10]; print('  %s positions %s' % ('PASS' if ok else 'FAIL', pos))
if not ok: fails.append('11')
del os.environ['ELEVENLABS_API_KEY_10'], os.environ['ELEVENLABS_API_KEY_4']

sys.stderr = real_err
everything = b' '.join(seen).decode('utf-8', 'replace') + log.getvalue()
leak = [w for w in ('fake-key', 'voice-en', 'voice-ar', 'must not leak') if w in everything]
print('\n12. No key, voice id or provider message in any response or log line: %s' % ('PASS' if not leak else 'FAIL ' + str(leak)))
if leak: fails.append('12')
print('\nSample status:', json.dumps(status()))
print('Sample log lines:'); print('\n'.join('  ' + l for l in log.getvalue().splitlines() if ' tts ' in l and 'POST' not in l)[:900])
print('\nRESULT:', 'ALL PASS' if not fails else 'FAILED: %s' % fails)
srv.shutdown()
