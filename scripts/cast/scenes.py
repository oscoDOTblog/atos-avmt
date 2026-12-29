"""A static illustration for each panel. Reuse the original AVMT prop recipes."""
from math import pi, sin, cos, tau
from random import Random
from studio import mark, place, oval, line, box, shape, tube
from people import person, CAST, SIDES
import models
import craft
import food
import market
from shapes import mat as pigment


def apple(pos, diameter=.52):
    start = mark()
    models.apple(0,pigment)
    place(start,'Apple',pos,diameter/.084)


def stand(x,z,y=0):
    box('Top','oak',(x,y,z-.061),(.964,.81,.122),.045)
    for i in SIDES:
        for j in SIDES:
            box('Leg','wood',(x+.346*i,y+.28*j,(z-.112)/2),(.109,.108,z-.112))


def classroom(key):
    if key in ('self','you'):
        person(pos=(-.973,0,0),gesture='self' if key=='self' else 'show',turn=12,mood='happy')
        person('classmate',(.973,0,0),-14,tilt=-4)
    if key=='teacher':
        person('teacher',(-1.27,0,0),gesture='point',turn=13,gaze=14)
        box('Board frame','oak',(1.226,.287,2.334),(2.745,.18,1.995),.086)
        box('Slate','chalk',(1.226,.19,2.334),(2.522,.096,1.791),.04)
        for i in SIDES:
            box('Easel','wood',(1.226+i*1.053,.295,.785),(.13,.12,1.57))
        box('Chalk','white',(2.014,.057,1.449),(.357,.082,.071))
        line('Triangle','vanilla',.026,(.246,.117,2.056),(.715,.117,2.814),
             (1.185,.117,2.056),(.246,.117,2.056))
        line('Circle','vanilla',.027,*[(1.83+.409*cos(i*tau/28),.113,2.409+.409*sin(i*tau/28))
                                       for i in range(29)])
        line('Pointer','oak',.035,(-.221,-.1,2.12),(.629,.095,2.574))
    if key=='student':
        person(gesture='write',nod=15)
        box('Desk','oak',(0,-.85,1.169),(1.907,.94,.131),.045)
        for s in SIDES:
            for j in SIDES:
                box('Leg','wood',(s*.787,-.85+j*.342,.56),(.135,.131,1.12))
            box('Page','vanilla',(.242*s,-.864,1.281),(.478,.573,.091),.025,s*.077)
        line('Pencil','gold',.034,(.345,-.576,1.682),(.188,-.882,1.345))
        line('Pencil lead','ink',.015,(.188,-.882,1.345),(.18,-.908,1.324))
        box('Rucksack','blue',(-1.148,-.58,.459),(.728,.53,.919),.18)
        box('Outside pocket','denim',(-1.148,-.86,.325),(.589,.186,.452),.086)
        box('Buckle','cream',(-1.148,-.961,.457),(.106,.048,.155))
        line('Handle','blue',.045,(-1.333,-.58,.861),(-1.314,-.58,1.05),
             (-.982,-.58,1.05),(-.964,-.58,.861))
    if key=='look':
        person(gesture='look',turn=16,nod=-12,gaze=14,mood='look')
        start = mark()
        for s in SIDES:
            oval('Wing','blue',(s*.232,0,.15),(.173,.067,.32),s*.743)
            oval('Wing spot','sky',(s*.248,-.047,.186),(.114,.041,.216),s*.745)
            oval('Wing','sky',(s*.172,0,-.129),(.114,.059,.177),-s*.693)
            line('Antenna','ink',.012,(0,-.074,.127),(s*.111,-.068,.322))
        oval('Body','coffee',(0,-.06,0),(.051,.051,.226))
        place(start,'Butterfly',(1.626,-.69,3.304),1,(0,19,-23))
    if key=='listen':
        person(gesture='listen',tilt=12,mood='listen')
        stand(1.712,1.031)
        box('Radio','green',(1.712,0,1.44),(1.173,.571,.824),.146)
        for i in range(4):
            box('Speaker grille','ink',(1.493,-.281,1.238+.118*i),(.484,.046,.048))
        for z in [1.285,1.572]:
            oval('Dial','vanilla',(2.01,-.294,z),(.111,.052,.111))
        line('Aerial','coffee',.029,(1.967,0,1.789),(2.223,0,2.508))
        oval('Tip','gold',(2.223,0,2.508),(.063,)*3)
        for r in [.32,.486]:
            line('Sound','gold',.032,*[(1.713-r*cos(i*.138),-.181,1.757+r*sin(i*.138))
                                       for i in range(4,12)])


def scene(key):
    group,name = key.split('-',1)
    if group=='01':
        for who,x,y,turn,tilt in zip(list(CAST)[:7],[-4.791,-3.163,-1.513,0,1.472,3.037,4.654],
                [.61,.383,0,-.101,0,.383,.61],[13,8,11,0,-12,-7,-13],[3,5,9,0,-6,-4,-5]):
            person(who,(x,y,0),turn,mood='happy' if who=='little-brother' else '',tilt=tilt)
        return 0,5
    if group=='02':
        person(pos=(-.982,0,0),turn=14,gesture='show',gaze=9,mood='happy')
        person(name,(.993,0,0),-11,tilt=-5)
    if group=='03':
        classroom(name)
    if group=='04':
        social(name)
    if group=='05':
        actions(name)
    if group=='06':
        return position(name)
    if group=='07':
        # Match original AVMT product dimensions in isolation.
        start = mark()
        angles = quantity(name)
        factor = dict(apple=.084/.804,tea=.165/(.085*9.283),book=1,
                      bottle=.24/(.102*9.97),have=.36/(.18*9.16),empty=.36/(.18*9.16))
        from people import UNIT
        place(start,'Market',scale=factor[name]/UNIT)
        return angles
    if group=='13':
        phrase(name)
    return (15,13) if name=='student' else (0,5)


def bubble(x, z, side, question):
    """A speech bubble whose tail points at the speaker. The mark is the only sign
    in it: it separates asking from telling without a word."""
    y = -.35
    oval('Bubble','white',(x,y,z),(.62,.16,.44),n=20)
    tube('Tail','white',[(x-side*.12,y,z-.28,.17),(x-side*.3,y,z-.5,.09),(x-side*.4,y,z-.68,.02)],10)
    if question:
        line('Question','red',.062,*[(x+.15*sin(a),y-.17,z+.1+.15*cos(a)) for a in (-1.5,-.9,-.3,.3,.9,1.5,2.1,2.7)],
             (x,y-.17,z-.12))
        oval('Dot','red',(x,y-.17,z-.25),(.066,.05,.066))
    else:
        for i in (-1,0,1):
            oval('Dot','ink',(x+i*.24,y-.15,z),(.072,.05,.072))


def phrase(name):
    """Two people who keep their places and props. Only the speaker's bubble and
    gesture change: a hand to the chest means me, a stretched arm means you."""
    if name in ('teacher-yes','teacher-no'):
        reply = 'good' if name.endswith('yes') else 'no'
        person('teacher',gesture=reply,mood=reply,tilt=5 if reply=='good' else 0)
        return
    form,noun = name.split('-')
    me = form=='i'
    speaker = noun if me else dict(student='teacher',teacher='student')[noun]
    for role,who,x,side in (('student','speaker',-.83,1),('teacher','teacher',.83,-1)):
        talks = role==speaker
        asks = talks and not me
        person(who,(x,-.25 if role=='student' else 0,0),side*(24 if asks else 6),gesture=('self' if me else 'ask') if talks else '',
               mood='open' if talks else '',tilt=side*(8 if asks else 0),gaze=side*(12 if asks or not talks else 0),hand=side)
    # Above the student there is room. The teacher is taller, so hers stands outside.
    if speaker=='student':
        bubble(-1.02,3.56,-1,not me)
    else:
        bubble(1.72,4.12,1,not me)
    # As on their word cards: the student's rucksack and book, the teacher's board.
    box('Rucksack','blue',(-1.62,.05,.46),(.62,.53,.92),.18)
    box('Outside pocket','denim',(-1.62,-.23,.33),(.5,.19,.45),.086)
    box('Buckle','cream',(-1.62,-.33,.46),(.11,.05,.16))
    box('Board frame','oak',(.95,.95,1.75),(2.1,.16,1.6),.08)
    box('Slate','chalk',(.95,.86,1.75),(1.9,.09,1.4),.04)
    for i in SIDES:
        box('Easel','wood',(.95+i*.8,.96,.5),(.12,.11,1.0))


def social(name):
    if name=='want':
        person(turn=56,gesture='reach',mood='open',nod=-15)
        stand(1.718,2.341,-.398)
        apple((1.718,-.398,2.341))
    if name=='like':
        person(gesture='hold',mood='smile',tilt=8)
        apple((0,-.591,1.302),.626)
        for s in SIDES:
            oval('Heart','cherry',(.941+s*.071,-.478,2.433),(.091,.061,.158),s*.691)
    if name=='thanks':
        person(pos=(-1.013,0,0),turn=49,gesture='gift',mood='bow',nod=18)
        person('mother',(1.071,0,0),-36,gesture='self',tilt=-6)
        start = mark()
        box('Parcel','cream',(0,0,0),(.653,.484,.452))
        box('Lid','oak',(0,0,.217),(.695,.52,.086))
        box('Ribbon','red',(0,0,0),(.099,.537,.541))
        for s in SIDES:
            oval('Bow','red',(s*.11,0,.333),(.154,.086,.074),-.473*s)
        place(start,'Gift',(-.46,-.486,1.434),1,(0,0,49))
    if name=='bye':
        person('mother',(-1.227,0,0),-31,gesture='wave',gaze=51)
        person(pos=(1.096,0,0),turn=39,gaze=-51,gesture='wave',mood='wave')
    if name in ('good','no'):
        person(gesture=name,mood=name,tilt=5 if name=='good' else 0)


def actions(name):
    if name=='eat':
        person(gesture='eat',mood='eat')
        start = mark()
        food.bread()
        place(start,'Loaf',(0,-.693,1.818),.069,(5,-9,0))
    if name=='drink':
        person(gesture='sip',mood='sip',nod=-6)
        start = mark()
        shape('Tumbler','sky',[(0,.149,.149),(.02,.162,.162),(.383,.194,.194),
              (.397,.19,.19),(.397,.17,.17),(.026,.141,.141)],16)
        place(start,'Glass',(0,-.921,1.897),1,(-52,0,0))
    if name in ('lift','place'):
        person(gesture=name,tilt=7,gaze=12)
        stand(1.112,.843,-.2)
        apple((.966,-.261,1.689) if name=='lift' else (1.074,-.207,.843),.471)
    if name in ('open','close'):
        # The hinge stays in place. The listener sees the moving leaf edge-on when open.
        box('Lintel','mocha',(0,0,3.442),(3.328,.382,.327),.053)
        for s in SIDES:
            box('Post','wood',(s*1.413,0,1.672),(.252,.318,3.344))
            start = mark()
            for i in range(3):
                box('Panel','red',(-s*(i+.5)*.428,0,1.661),(.428,.174,3.226),.024)
            for z in [.39,2.864]:
                box('Brace','mocha',(-s*.638,.132,z),(1.235,.104,.17))
            oval('Boss','gold',(-s*1.028,-.113,1.707),(.096,.079,.096))
            line('Pull','gold',.029,*[(-s*1.028+.142*sin(i*pi/10),-.184,1.573+.142*cos(i*pi/10))
                                       for i in range(21)])
            angle = -73 if name=='open' and s==-1 else 0
            place(start,'Door',(s*1.285,0,0),1,(0,0,angle))
        if name=='open':
            person(pos=(-2.163,-1.081,0),turn=17,gaze=25,gesture='point',mood='open')
        else:
            person(pos=(-1.014,-.775,0),turn=55,gesture='point',gaze=23)


def position(name):
    if name in ('above','below','left','right'):
        start = mark()
        craft.table()
        place(start,'Table',(0,0,0),.324)
        x = dict(left=-2.205,right=2.205).get(name,0)
        apple((x,-.29,6.39*.324 if name=='above' else 0),.923)
        return 0,10
    if name=='soil':
        rng = Random(25)
        shape('Earth','earth',[(0,1.43,1.23),(.228,1.146,.95),(.631,.732,.685),
              (.803,.526,.446),(.888,.241,.218)],13,False)
        for i in range(51):
            a,r = rng.uniform(0,tau),rng.uniform(.15,1.51)
            size = rng.uniform(.096,.226)
            oval('Clod',rng.choice(['earth','earth','soil']), (r*cos(a),r*.87*sin(a),
                 max(size,.98-.612*r)),(size,size,size*.832),a,7,False)
    if name=='field':
        box('Soil','soil',(0,0,.14),(3.262,2.688,.28),.107)
        for i in SIDES:
            for j in SIDES:
                box('Bed','earth',(.797*i,.677*j,.25),(1.415,1.152,.208),.092)
                for a in range(4):
                    for b in range(3):
                        x=.797*i+(a-1.5)*.333
                        y=.677*j+(b-1)*.3
                        for s in SIDES:
                            tube('Sprout','green' if s<0 else 'leaf',[(x,y,.315,.036),
                                (x+s*.059,y,.477,.094),(x+s*.116,y,.637,.018)],6,False)
        return 11,43
    return 19,19


def quantity(name):
    if name=='apple':
        apple((0,0,0),.804)
        return 13,17
    if name=='tea':
        for s in SIDES:
            start = mark()
            market.cup()
            shape('Tea','tea',[(6,2.961,2.961),(6.138,2.976,2.976)],24)
            place(start,'Tea',(s*.342,0,0),.085,(0,0,180 if s<0 else 0))
        return 0,23
    if name=='book':
        models.book(0,pigment)
        return -24,42
    if name=='bottle':
        start = mark()
        market.bottle()
        place(start,'Bottle',(0,0,0),.102)
        return 18,12
    start = mark()
    market.basket()
    place(start,'Basket',(0,0,0),.18)
    if name=='have':
        apple((0,-.056,.066),1.246)
    return 12,18
