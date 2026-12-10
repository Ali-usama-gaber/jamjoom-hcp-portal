# ---------------- JAM's visual identity: an animated mark, not a person ----------------
# An original element. It borrows two things from the Jamjoom Pharma logo's geometry: a pair of upright
# bars and the diagonal cut. Here the pair is point-symmetric (one bar cut at the foot, the other at the head)
# and sits inside orbital rings, so it is never the logo itself. Three looks share one core:
# a = minimal orbital, b = layered luminous, c = expressive multi-ring. html[data-jam-look] picks one.
def _ring(r, cls='', extra=''):
    return f'<circle r="{r}" class="jm-r {cls}"{extra}/>'


def _orbit(t, inner, rev=False, cls=''):
    d = '; --dir: reverse' if rev else ''
    return f'<g class="jm-o {cls}" style="--t: {t}s{d}">{inner}</g>'


def _tilt(a, k, t, r, rev=False, dash='', cls=''):
    da = f' stroke-dasharray="{dash}"' if dash else ''
    return (f'<g class="jm-tilt jm-far {cls}" style="--a: {a}deg; --k: {k}">'
            + _orbit(t, f'<circle r="{r}" class="jm-r"{da}/><path d="M{r} 0h.01" class="jm-n"/>', rev) + '</g>')


JM_A = (_ring(50, 'q1') + _orbit(46, _ring(66, 'q3', ' stroke-dasharray="300 114.7"'))
        + _orbit(28, _ring(84, 'q0 jm-far') + '<path d="M84 0h.01" class="jm-n jm-far"/>', True)
        + _tilt(-24, .42, 20, 94, cls='jm-x'))
JM_B = ('<circle r="47" class="jm-band"/>' + _ring(53, 'q2')
        + _tilt(-22, .40, 16, 72) + _tilt(34, .52, 24, 84, True, '2 7')
        + _orbit(60, _ring(94, 'q1 jm-far', ' stroke-dasharray="150 440.6"'))
        + _tilt(72, .30, 30, 96, cls='jm-x'))
JM_C = (_ring(46, 'q2') + _orbit(20, _ring(56, 'q3 seg', ' stroke-dasharray="1.5 6.5"'))
        + '<circle r="66" class="jm-band"/>'
        + _tilt(-28, .36, 12, 76) + _tilt(18, .50, 19, 82, True) + _tilt(64, .30, 27, 88, False, '2 7')
        + _orbit(36, _ring(93, 'q3 jm-far', ' stroke-dasharray="90 202.2"'), True) + _ring(98, 'q0 jm-far')
        + _tilt(-62, .44, 23, 97, True, cls='jm-x'))
JM_DEFS = '''<defs>
    <radialGradient id="jmGlow"><stop offset="0" style="stop-color: var(--jm-glow-in); stop-opacity: .95"/><stop offset=".42" style="stop-color: var(--jm-glow-in); stop-opacity: .5"/><stop offset=".7" style="stop-color: var(--jm-glow-out); stop-opacity: .14"/><stop offset="1" style="stop-color: var(--jm-glow-out); stop-opacity: 0"/></radialGradient>
    <radialGradient id="jmPlate" cx=".36" cy=".28" r=".95"><stop offset="0" style="stop-color: var(--jm-plate-1)"/><stop offset="1" style="stop-color: var(--jm-plate-2)"/></radialGradient>
    <linearGradient id="jmBlade" x1="0" y1="0" x2="0" y2="1"><stop offset="0" style="stop-color: var(--jm-core-1)"/><stop offset="1" style="stop-color: var(--jm-core-2)"/></linearGradient>
  </defs>'''


def mark(defs=False):
    return f'''<svg class="jm" viewBox="-100 -100 200 200" aria-hidden="true" focusable="false">
  {JM_DEFS if defs else ''}
  <circle class="jm-halo" r="99" fill="url(#jmGlow)"/>
  <g class="jm-field">
    <g class="jm-v jm-va">{JM_A}</g>
    <g class="jm-v jm-vb">{JM_B}</g>
    <g class="jm-v jm-vc">{JM_C}</g>
  </g>
  <circle class="jm-ripple" r="40"/>
  <g class="jm-core">
    <circle class="jm-plate" r="36" fill="url(#jmPlate)"/>
    <g class="jm-pair"><path class="jm-b jm-b1" d="M-17 -20H-5V4L-17 20Z" fill="url(#jmBlade)"/><path class="jm-b jm-b2" d="M17 20H5V-4L17 -20Z" fill="url(#jmBlade)"/></g>
  </g>
</svg>'''
