"""Topic illustration for Ophthalmology: an iris drawn in code, with a measuring graticule.
An original illustration for the prototype, not a photograph and not Jamjoom content.
The approved topic image is Data Required from Jamjoom; it replaces this in the same slot."""
import math, random


def iris():
    rnd = random.Random(7)
    pol = lambda r, a: (round(r * math.cos(a), 2), round(r * math.sin(a), 2))
    # outer fibres: fine, long, slightly uneven
    outer = []
    n = 132
    for i in range(n):
        a = (i + rnd.uniform(-.32, .32)) * 2 * math.pi / n
        x1, y1 = pol(rnd.uniform(58, 70), a)
        x2, y2 = pol(rnd.uniform(104, 119), a + rnd.uniform(-.02, .02))
        outer.append(f'M{x1} {y1}L{x2} {y2}')
    # inner fibres: shorter and brighter, around the pupil
    inner = []
    n = 76
    for i in range(n):
        a = (i + rnd.uniform(-.3, .3)) * 2 * math.pi / n
        x1, y1 = pol(rnd.uniform(41, 45), a)
        x2, y2 = pol(rnd.uniform(58, 74), a + rnd.uniform(-.03, .03))
        inner.append(f'M{x1} {y1}L{x2} {y2}')
    # collarette: the uneven ring where the two zones meet
    pts = []
    n = 64
    for i in range(n):
        a = i * 2 * math.pi / n
        pts.append('%s %s' % pol(66 + (4.5 if i % 2 else -2.5) + rnd.uniform(-1.5, 1.5), a))
    # graticule: a tick every 5 degrees, longer every 15 and 45
    ticks = []
    for d in range(0, 360, 5):
        a = math.radians(d)
        r2 = 172 if d % 45 == 0 else 166 if d % 15 == 0 else 162
        x1, y1 = pol(156, a)
        x2, y2 = pol(r2, a)
        ticks.append(f'M{x1} {y1}L{x2} {y2}')
    sx, sy = pol(148, math.radians(-64))
    ex, ey = pol(148, math.radians(-18))
    return f'''<svg class="iris" viewBox="-200 -200 400 400" aria-hidden="true" focusable="false">
  <defs>
    <radialGradient id="irBase"><stop offset="0" stop-color="#6E90FF"/><stop offset=".36" stop-color="#2C56E8"/><stop offset=".78" stop-color="#0B2CA8"/><stop offset="1" stop-color="#04104F"/></radialGradient>
    <radialGradient id="irPupil"><stop offset="0" stop-color="#01030F"/><stop offset=".8" stop-color="#020722"/><stop offset="1" stop-color="#0A1A66"/></radialGradient>
    <radialGradient id="irShade" cx=".5" cy=".3" r=".8"><stop offset=".55" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000418" stop-opacity=".55"/></radialGradient>
    <filter id="irSoft" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="3"/></filter>
  </defs>
  <g class="iris-grat">
    <circle r="156" class="g-line"/><circle r="186" class="g-faint"/>
    <path class="g-line" d="{''.join(ticks)}"/>
    <path class="g-faint" d="M-198 0H-132M132 0H198M0 -198V-132M0 132V198"/>
    <g class="iris-scan"><path d="M{sx} {sy}A148 148 0 0 1 {ex} {ey}"/><circle cx="{ex}" cy="{ey}" r="3.2"/></g>
  </g>
  <g class="iris-eye">
    <circle r="122" fill="url(#irBase)"/>
    <g class="iris-fibres"><path class="f-out" d="{''.join(outer)}"/></g>
    <g class="iris-fibres rev"><path class="f-in" d="{''.join(inner)}"/></g>
    <polygon class="f-coll" points="{' '.join(pts)}"/>
    <circle r="122" fill="url(#irShade)"/>
    <circle r="121" class="limbus"/>
    <g class="iris-pupil"><circle r="42" fill="url(#irPupil)"/><circle r="42" class="p-rim"/></g>
    <ellipse class="glint" cx="-40" cy="-46" rx="22" ry="12" transform="rotate(-32 -40 -46)" filter="url(#irSoft)"/>
    <circle class="glint g2" cx="34" cy="40" r="4.5"/>
  </g>
</svg>'''
