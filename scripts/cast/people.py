"""Reusable cast. Neutral portraits and context-specific gestures share one pattern."""
from studio import oval, shape, tube, line, box, mark, place
from faces import face
from mathutils import Vector

# label, stature factor, extra leg length, jacket, trousers, shoes, haircut scale
CAST = {
    'father': ('爸爸',1.22,.365,'teal','coffee','mocha',.88),
    'brother': ('哥哥',1.16,.276,'blue','navy','blue',.92),
    'little-brother': ('弟弟',.80,-.095,'vanilla','red','red',1.04),
    'speaker': ('我',1,0,'gold','navy','gold',1),
    'little-sister': ('妹妹',.76,-.10,'lilac','violet','violet',1.035),
    'sister': ('姐姐',1.13,.25,'green','coffee','mocha',.93),
    'mother': ('妈妈',1.17,.322,'red','cream','red',.918),
    'classmate': ('你',.925,-.047,'vanilla','denim','denim',1.02),
    'teacher': ('老师',1.18,.318,'plum','cream','mocha',.918)
}
SIDES = (-1,1)
UNIT = .374


def lower(key, leg, pants, shoe):
    skirt = key in ('sister','little-sister')
    shorts = key in ('speaker','little-brother')
    for s in SIDES:
        x = s*.216
        shoe_start = mark()
        shape('Outsole','vanilla',[(0,.148,.244,0,-.056),(.026,.165,.258,0,-.056),
              (.088,.166,.259,0,-.056),(.105,.147,.231,0,-.056)])
        shape('Shoe',shoe,[(.078,.162,.252,0,-.055),(.148,.161,.244,0,-.055),
              (.189,.153,.202,0,-.023),(.248,.136,.147),(.276,.113,.119)])
        if key not in ('father','mother','sister','teacher'):
            for y,z in [(-.187,.214),(-.159,.239)]:
                line('Lace','vanilla',.015,(-.073,y+.015,z-.008),(0,y,z),(.073,y+.015,z-.008))
        place(shoe_start,'Shoe',(x,0,0),1,(0,0,10*s))
        if shorts or skirt:
            shape('Leg','skin',[(.174,.095,.102,x),(.564,.107,.108,x),(.97+leg,.125,.147,s*.16)])
            shape('Sock','vanilla',[(.194,.106,.109,x),(.35,.113,.111,x),(.381,.108,.11,x)])
        if not skirt:
            h = (.713 if shorts else .258)+leg*(.75 if shorts else 0)
            shape('Pants',pants,[(h,.154,.169,x),(h+.066,.164,.179,x),
                  (.89+leg,.177,.201,s*.161),(1.12+leg,.18,.194,s*.154)],12,False)
            shape('Hem',pants,[(h,.162,.18,x),(h+.069,.17,.188,x)],12)
    if skirt:
        h = .614 if key=='little-sister' else .426
        shape('Skirt',pants,[(h,.494,.342),(h+.042,.512,.35),(1.12,.381,.262),
              (1.32+leg,.303,.217)],18,False)
        shape('Skirt trim', 'lilac' if key=='little-sister' else 'mocha',
              [(h+.043,.514,.352),(h+.078,.506,.348)],18,False)


def clothes(key, coat, pants):
    shape('Neck','skin',[(1.625,.16,.14),(2,.17,.16)])
    shape('Jacket',coat,[(.958,.339,.243),(.997,.392,.271),(1.15,.41,.29),
          (1.54,.373,.253),(1.699,.344,.218),(1.788,.221,.163),(1.812,.164,.14)],18)
    if key=='speaker':
        oval('Hood','gold',(0,.131,1.733),(.489,.309,.239))
        shape('Ribbing','amber',[(.946,.343,.242),(.986,.383,.263),(1.013,.378,.266)])
        box('Pouch','gold',(0,-.257,1.194),(.524,.119,.235),.056)
        for s in SIDES:
            line('Hood fold','amber',.055,(s*.335,-.095,1.789),(s*.236,-.192,1.727),(0,-.245,1.686))
            line('Cord','vanilla',.018,(s*.085,-.24,1.704),(s*.109,-.281,1.47+s*.036))
            oval('Aglet','vanilla',(s*.109,-.281,1.47+s*.036),(.025,.023,.037),n=8)
            line('Pocket welt','amber',.012,(s*.247,-.304,1.126),(s*.153,-.31,1.302))
    elif key in ('little-brother','classmate','little-sister'):
        shape('Overalls',pants,[(.934,.385,.275),(1.16,.414,.297),(1.233,.41,.293)])
        box('Bib',pants,(0,-.248,1.371),(.46,.091,.369),.04)
        box('Pocket',pants,(0,-.30,1.31),(.26,.038,.174))
        for s in SIDES:
            line('Strap',pants,.054,(s*.18,-.248,1.52),(s*.225,-.148,1.737),
                 (s*.236,.02,1.782),(s*.206,.191,1.616),(s*.176,.261,1.174))
            oval('Buckle','gold',(s*.174,-.298,1.501),(.042,.019,.042),n=9)
    else:
        trim = dict(father='aqua',brother='vanilla',mother='coral',teacher='red',sister='sage')[key]
        shape('Shirt','vanilla',[(1.012,.108,.033,0,-.26),(1.219,.106,.04,0,-.267),
                (1.59,.102,.053,0,-.224),(1.763,.136,.043,0,-.161)])
        for s in SIDES:
            line('Placket',trim,.028,(s*.078,-.277,.999),(s*.082,-.31,1.215),
                 (s*.089,-.266,1.557),(s*.195,-.157,1.787))
            if key=='father':
                box('Chest pocket',coat,(s*.23,-.216,1.475),(.169,.064,.147),.015)
                box('Flap','teal',(s*.23,-.244,1.528),(.179,.056,.06),.016)
        if key=='brother':
            shape('Varsity stripe','vanilla',[(1.023,.398,.281),(1.057,.4,.286)])
        if key!='brother':
            for z,y in [(1.113,-.29),(1.341,-.281),(1.54,-.253)]:
                oval('Button','cream',(.122,y,z),(.032,.018,.032),n=8)


def arm(s, key, coat, pose):
    # Points are relative to the hip offset, in front-view coordinates.
    elbow, hand = (.531,.006,1.296),(.493,-.148,.913)
    special = {
        'wave': ((.69,-.093,1.39),(.908,-.177,1.827)),
        'show': ((.574,-.079,1.346),(.948,-.175,1.56)),
        'self': ((.501,-.144,1.283),(.114,-.375,1.495)),
        'look': ((.788,-.267,1.822),(.532,-.655,2.468)),
        'listen': ((.808,-.204,1.673),(.755,-.217,2.133)),
        'reach': ((.414,-.437,1.841),(.36,-.856,2.152)),
        'hold': ((.45,-.313,1.303),(.232,-.564,1.478)),
        'gift': ((.49,-.316,1.295),(.398,-.722,1.36)),
        'eat': ((.416,-.322,1.566),(.225,-.686,1.937)),
        'sip': ((.414,-.341,1.601),(.219,-.688,1.99)),
        'lift': ((.614,-.185,1.366),(.952,-.277,1.612)),
        'place': ((.689,-.16,1.462),(1.045,-.191,1.285)),
        'write': ((.487,-.298,1.297),(.238,-.624,1.392)),
        'point': ((.592,-.137,1.324),(.91,-.272,1.561)),
        'ask': ((.66,-.13,1.47),(1.17,-.24,1.6)),
        'good': ((.538,-.093,1.348),(.647,-.489,1.565)),
        'no': ((.406,-.25,1.246),(-.248,-.452+.0710*s,1.568))
    }
    if key in ('father','brother','mother') and not pose:
        elbow,hand = (.544,.04,1.283),(.373,-.184,1.034)
    if pose in special:
        elbow, hand = special[pose]
    a,b,c = [Vector((x*s,y,z)) for x,y,z in [(.319,0,1.608),elbow,hand]]
    wrist = c.lerp(b,.224)
    sleeve = 'vanilla' if key=='brother' else coat
    tube('Sleeve',sleeve,[(*a.lerp(b,-.149),.074),(*a,.146),(*a.lerp(b,.32),.154),
          (*a.lerp(b,.78),.142),(*b,.136),(*b.lerp(c,.33),.139),(*wrist,.115)],12)
    line('Cuff',coat if key=='brother' else sleeve,.119,b.lerp(c,.641),b.lerp(c,.822))
    palm = (.119,.093,.147) if pose in ('wave','listen') else (.123,.112,.12)
    oval('Hand','skin',c,palm,-s*.25)
    thumb = c+Vector((-.0710*s,-.074,.043))
    if pose=='good':
        thumb = c+Vector((.014*s,0,.135))
    oval('Thumb','skin',thumb,(.054,.05,.096 if pose=='good' else .067),-.25*s,n=9)


def person(key='speaker', pos=(0,0,0), turn=0, gesture='', mood='', tilt=0, nod=0, gaze=0, hand=1):
    """`hand` is the side that makes a one-handed gesture: 1 is the viewer's right."""
    _, stature, leg, coat, pants, shoe, ratio = CAST[key]
    start = mark()
    lower(key,leg,pants,shoe)
    top = mark()
    clothes(key,coat,pants)
    for s in SIDES:
        gesture_side = gesture if s==hand or gesture in ('hold','eat','sip','gift','reach','no') else ''
        arm(s,key,coat,gesture_side)
    head = mark()
    face(key,mood)
    place(head,'Head',(0,0,1.866+.522*ratio),ratio,(nod,tilt,gaze))
    place(top,'Upper',(0,0,leg))
    place(start,key,pos,stature,(0,0,turn))
