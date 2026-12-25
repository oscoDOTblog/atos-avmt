"""Contrast sets and tabletop props. Units, palette and floor follow studio.py."""
from math import cos, pi, sin
from studio import box, line, mark, oval, place, shape


def acorn(x, r, selected):
    # Keep the scale and location of both nuts fixed. Only the selected
    # one has warm pigment and a ring, so rotating the pair preserves its cue.
    start = mark()
    shape('Nut', 'tan' if selected else 'aqua',
          [(0,.1,.1),(.12,.45,.45),(.5,.72,.72),(1.02,.78,.78),(1.35,.64,.64)])
    shape('Cap', 'mocha' if selected else 'teal',
          [(1.15,.77,.77),(1.2,.86,.86),(1.37,.86,.86),(1.59,.54,.54),(1.68,.16,.16)])
    line('Twig', 'wood' if selected else 'teal', .075,(0,0,1.58),(.06,0,1.83),(.18,0,1.95))
    for i in range(12):
        t=i*pi/6
        oval('Scales','wood' if selected else 'teal',(.8*cos(t),.8*sin(t),1.34),(.082,.082,.102),n=6)
    if selected:
        shape('Selection ring','gold',[(-.08,1.04,1.04),(0,1.04,1.04)],24)
        shape('Inset','vanilla',[(0,.92,.92),(.02,.92,.92)],24)
    place(start,'',pos=(x,0,.08*r if selected else 0),scale=r)


def house():
    box('Foundation','mocha',(0,0,.06),(2,1.41,.12))
    box('Back','cream',(0,.601,.75),(1.87,.128,1.35))
    box('Interior','teal',(0,.51,.75),(1.82,.045,1.31))
    for side in [-1,1]:
        box('Wall','vanilla',(.653*side,0,.75),(.562,1.29,1.31))
        box('Post','wood',(.91*side,-.644,.75),(.115,.12,1.33))
        box('Frame','tan',(.357*side,-.642,.72),(.097,.116,1.24))
        box('Shutter','wood',(.625*side,-.662,.817),(.37,.055,.498))
        for j in [-1,1]:
            for k in [-1,1]:
                box('Glass','aqua',(.625*side+j*.081,-.694,.817+.11*k),(.127,.037,.185))
        box('Eave','cherry',(.503*side,0,1.69),(1.273,1.67,.15),.04,side*.51)
        for j in range(-4,5):
            line('Tile','coral',.045,(0,.188*j,2.05),(1.066*side,.188*j,1.46))
    box('Lintel','wood',(0,0,1.37),(1.97,1.46,.155))
    for i in range(6):
        box('Gable','cream',(0,0,1.484+i*.087),(1.8-.309*i,1.36,.095))
    line('Ridge','red',.092,(0,-.9,2.05),(0,.9,2.05))
    box('Step','oak',(0,-.755,.066),(.814,.322,.12))


def build(key):
    name = key[3:]
    if name in ('big','small','tiny'):
        for x,r in [(-.53,.69),(.69,.356)]:
            acorn(x,r,(name=='big')==(x<0) and name!='tiny')
        if name=='tiny':
            acorn(1.29,.141,True)
            for i in [-1,0,1]:
                line('Glint','gold',.027,(1.29+i*.091,0,.414),(1.29+i*.162,0,.555-.061*abs(i)))
        return 7,18
    if name=='inch':
        box('Ruler','oak',(0,0,.29),(2.24,.152,.55),.046)
        for i in range(21):
            h=.289 if i%5==0 else .141
            for s in [-1,1]:
                box('Tick','coffee',(i*.1-1,s*.078,.56-h*.5),(.025,.021,h),.004)
        for x in [-.5,0]:
            box('End','red',(x,0,.724),(.045,.145,.259))
        box('Span','coral',(-.25,0,.811),(.53,.145,.074))
        return 9,11
    if name=='enclosure':
        box('Yard','sage',(0,0,.066),(1.95,1.95,.123))
        for s in [-1,1]:
            for t in [-1,1]:
                box('Post','wood',(.9*s,.9*t,.441),(.187,.187,.862))
                box('Cap','gold',(.9*s,.9*t,.886),(.202,.202,.098))
            for z in [.306,.623]:
                box('Fence','tan',(0,.9*s,z),(1.8,.125,.238))
                box('Fence','tan',(.9*s,0,z),(.125,1.8,.238))
        oval('Crown','leaf',(0,0,.855),(.385,.376,.445),n=9,smooth=False)
        line('Trunk','mocha',.089,(0,0,.108),(0,0,.654))
        return 17,42
    if name=='house':
        house()
        return 14,12
    if name=='tray':
        box('Bamboo','oak',(0,0,.052),(1.58,1.025,.104),.048)
        box('Inlay','cream',(0,0,.103),(1.42,.871,.013))
        for s in [-1,1]:
            box('Lip','wood',(0,s*.49,.128),(1.59,.083,.142))
            box('Edge','wood',(s*.752,0,.128),(.082,.942,.142))
            line('Handle','teal',.041,(s*.757,-.226,.141),(s*.891,-.226,.25),(s*.89,.226,.25),(s*.757,.226,.142))
        return 19,34
    if name=='brush':
        shape('Bristles','cream',[(0,.016,.016),(.217,.093,.093),(.425,.102,.102),(.488,.077,.077)])
        shape('Ink','ink',[(-.024,.006,.006),(.142,.073,.073),(.204,.089,.089)])
        for z,h,r,c in [(.458,.163,.11,'teal'),(.606,1.374,.077,'tan'),(.626,.05,.086,'gold'),
                        (1.887,.106,.085,'teal'),(1.852,.044,.087,'gold')]:
            shape('Handle',c,[(z,r,r),(z+h,r,r)])
        line('Loop','red',.021,(0,0,1.975),(-.062,0,2.094),(0,0,2.154),(.062,0,2.094),(0,0,1.975))
        place(set(),'',scale=.36,angles=(0,42,0))
        return 0,4
    raise ValueError(key)
