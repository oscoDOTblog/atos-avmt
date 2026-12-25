"""Short single-play gestures. Targets in the same shoulder frame as poses.py."""
from math import sin, cos, pi
from mathutils import Vector
from poses import Speaker, Relative, pose, rotation
from rig import part, ease, END, REST, solve, upper, lower_arm, palm
from studio import oval, box, line, mark, place, mat
from people import lower, clothes, arm
from faces import face
from scenes import stand, apple


def pronoun(action):
    actor=Speaker('happy',mobile=True)
    friend=Relative('classmate',2.05,turn=-18)
    me=action=='me'
    for f in range(END+1):
        reach=ease(f,5,26)
        tap=sin(pi*ease(f,26,39))
        wrist=Vector((.092,-.426-.086*tap,1.47) if me else (1.104,-.216,1.615+.08*tap))
        actor.at(f,REST.lerp(wrist,reach),rotation(11*reach if me else 0,-6*reach,(-4 if me else 33)*reach),
                 rotation(y=-5 if not me else -24,z=170*reach if me else 0),
                 lean=rotation(z=6*reach))
        friend.respond(f,21,19,4 if me else -7)


def build(action):
    if action in ('me','you'):
        pronoun(action)
    else:
        performance(action)


def furnished(action):
    """Fixed hand props are removed before combining the classroom furnishings."""
    import bpy
    from scenes import classroom
    import scenes
    original=scenes.person
    start=mark()
    try:
        scenes.person=lambda *a,**kw: None
        classroom(action)
    finally:
        scenes.person=original
    for ob in mark()-start:
        if ob.name.startswith(('Pencil','Pointer')):
            bpy.data.objects.remove(ob,do_unlink=True)


def student_intro(_action):
    # One speaker, one continuous take. Indicate self, nod, then lower the
    # pencil to the exercise book. Keep the fingers and pencil together.
    part('Classroom', lambda: furnished('student'))
    actor = Speaker('happy', mobile=True)
    pen = part('Pencil', pencil)
    for f in range(END + 1):
        reach = ease(f, 0, 10)
        nod = sin(pi * ease(f, 10, 22))
        lower_hand = ease(f, 20, 32)
        write = ease(f, 32, 46)
        start = Vector((.86, -.43, 1.72))
        tap = Vector((.092, -.475 + .044 * nod, 1.53))
        page = Vector((.17 + .238 * write, -.765 - .032 * sin(6 * pi * write), 1.461))
        wrist = start.lerp(tap, reach).lerp(page, lower_hand)
        hand = rotation(y=-26 * reach * (1 - lower_hand), z=-67 * lower_hand)
        actor.at(f, wrist, rotation(14 * nod + 18 * lower_hand, 0, 6 * lower_hand), hand)
        pose(pen, f, wrist, rotation(y=-28 * reach * (1 - lower_hand)))


def pencil():
    line('Pencil','gold',.033,(.063,.077,.205),(-.036,-.056,-.093))
    line('Lead','ink',.016,(-.036,-.056,-.093),(-.049,-.077,-.133))


def classroom(action):
    teacher=action=='teacher'
    part('Classroom',lambda:furnished(action))
    if teacher:
        # The teacher's shoulders and sleeves use the same proportions as the
        # active speaker, shifted up by the longer trouser length.
        def outfit():
            lower('teacher',.318,'cream','mocha')
            start=mark()
            clothes('teacher','plum','cream')
            arm(-1,'teacher','plum','')
            place(start,'Top',(0,0,.318))
        def sleeve(fn):
            before=mark()
            fn()
            for ob in mark()-before:
                ob.data.materials[0]=mat('plum' if ob.name!='Cuff' else 'violet')
        base=Vector((-1.27,0,0))
        part('Teacher',lambda:translated(outfit,base))
        head=part('Instructor',lambda:face('teacher',''))
        top=part('Sleeve',lambda:sleeve(upper))
        fore=part('Arm',lambda:sleeve(lower_arm))
        hand=part('Hand',palm)
        stick=part('Pointer',lambda:line('Rod','tan',.032,(-.17,0,0),(1.22,0,0)))
        shoulder=base+Vector((.319,0,1.926))
    else:
        actor=Speaker(mobile=True)
        pen=part('Pencil',pencil)
    for f in range(END+1):
        if teacher:
            reach=ease(f,4,23)
            sweep=ease(f,24,39)
            tip=Vector((.185+.479*reach,.072,1.386+1.332*reach-.503*sweep))
            wrist=Vector((-.449+.067*reach,-.307,1.731+.452*reach-.095*sweep))
            direction=(tip-wrist).normalized()
            wrist=tip-direction*1.22
            elbow=solve(wrist,shoulder)
            pose(head,f,base+Vector((0,0,2.706)),rotation(-4*reach,0,33*reach))
            pose(top,f,shoulder,(elbow-shoulder).to_track_quat('Z','Y'))
            pose(fore,f,elbow,(wrist-elbow).to_track_quat('Z','Y'))
            pose(hand,f,wrist)
            pose(stick,f,wrist,direction.to_track_quat('X','Z'))
        else:
            u=ease(f,3,14)-ease(f,17,29)
            writing=ease(f,29,43)
            wrist=Vector((.186+.238*writing,-.765-.032*sin(6*pi*writing),1.461))
            wrist=wrist.lerp(Vector((.936,-.329,2.118)),u)
            wrist.x+=.13*sin(pi*u)
            actor.at(f,wrist,rotation(18-24*u,0,6),rotation(z=-67))
            pose(pen,f,wrist)


def translated(fn,offset):
    start=mark()
    fn()
    place(start,'',offset)


class Carry:
    """Two independent chains, both anchored to the same carried object."""
    def __init__(self,mood):
        def body():
            lower('speaker',0,'navy','gold')
            clothes('speaker','gold','navy')
        part('Speaker',body)
        self.head=part('Head',lambda:face('speaker',mood))
        self.arms=[(side,part('Sleeve'+str(side),upper),part('Arm'+str(side),lower_arm),
                    part('Hand'+str(side),palm)) for side in (-1,1)]

    def at(self,f,centre,width,tilt):
        pose(self.head,f,(0,0,2.388),tilt)
        for side,top,fore,hand in self.arms:
            shoulder=Vector((side*.319,0,1.608))
            goal=centre+Vector((width*side,0,0))
            elbow=solve(goal,shoulder,Vector((side*.46,.11,-1)))
            pose(top,f,shoulder,(elbow-shoulder).to_track_quat('Z','Y'))
            pose(fore,f,elbow,(goal-elbow).to_track_quat('Z','Y'))
            pose(hand,f,goal,rotation(z=-90-29*side))


def lifting(action):
    heavy=action=='power'
    actor=Carry('open' if heavy else 'smile')
    def crate():
        box('Crate','wood',(0,0,0),(.958,.596,.542))
        for z in [-.211,.211]:
            box('Brace','oak',(0,-.307,z),(1,.062,.093))
        for s in [-1,1]:
            box('Strap','coffee',(.336*s,0,0),(.092,.65,.58))
        box('Brace','tan',(0,-.314,0),(.759,.057,.103),.016,.434)
    if heavy:
        part('Plinth',lambda:box('Plinth','teal',(0,-.641,.39),(1.29,.842,.78)))
        prop=part('HeavyBox',crate)
    else:
        prop=part('Fruit',lambda:apple((0,0,-.32),.64))
        def heart():
            for s in (-1,1):
                oval('Heart','cherry',(s*.086,0,0),(.112,.058,.191),s*.691)
        badge=part('Affection',heart)
    for f in range(END+1):
        up=ease(f,5,36)
        if heavy:
            shake=sin(8*pi*up)*sin(pi*up)
            pos=Vector((0,-.64,1.07+.394*up+.071*shake))
            actor.at(f,pos,.524,rotation(16-22*up,5*shake))
        else:
            pos=Vector((0,-.799+.213*up,1.214+.176*up))
            actor.at(f,pos,.354,rotation(13*up,11*up))
            pose(badge,f,(.869,-.44,1.784+.72*up),rotation(y=12*up))
            badge.scale=(.001+.999*up,)*3
            badge.keyframe_insert(data_path='scale',frame=f)
        pose(prop,f,pos)


def walking():
    actor=Speaker('happy',mobile=True)
    for f in range(END+1):
        # Four steps. Each foot travels only when airborne, with shorter
        # first and last steps so both feet finish under the hips.
        off=Vector((0,0,0))
        feet=[]
        for s in [0,1]:
            a=ease(f,3+s*10,13+s*10)
            b=ease(f,23+s*10,33+s*10)
            feet.append(Vector(((.39+.39*s)*a+( .78-.39*s)*b,0,.145*(sin(pi*a)+sin(pi*b)))))
        off=(feet[0]+feet[1])*.5
        off.z*=.37
        stride=feet[0].x-feet[1].x
        actor.at(f,off+REST+Vector((stride*.50,-.13,.066+.155*abs(stride))),rotation(z=29),offset=off,
                 feet=feet,lean=rotation(0,5*stride,15))


def handover():
    from market import basket
    def counter():
        box('Counter','oak',(0,-.87,.846),(3.282,1.291,.158))
        box('Stall','wood',(0,-.87,.414),(3.09,1.122,.828))
        for i in range(7):
            box('Awning','vanilla' if i%2 else 'red',((i-3)*.451,-1.441,.658),(.446,.058,.281))
        box('Apron','teal',(0,-.31,1.421),(.761,.126,.955))
        box('Pocket','jade',(0,-.385,1.348),(.386,.04,.217))
    part('Counter',counter)
    shop=Relative('mother',0,turn=0)
    def woven():
        start=mark()
        basket()
        place(start,'Basket',scale=.097)
    bag=part('Basket',woven)
    for f in range(END+1):
        give=ease(f,3,21)
        nod=sin(pi*ease(f,27,43))
        pos=Vector((-.793+.793*give,-1.032+.3*give,.925))
        pose(bag,f,pos)
        pose(shop.head,f,shop.neck,rotation(5+17*nod,3*give,-13+13*give))


def performance(action):
    if action in ('teacher','student'):
        return classroom(action)
    if action in ('like','power'):
        return lifting(action)
    if action=='walk':
        return walking()
    if action=='handover':
        return handover()
    actor=Speaker('open' if action in ('speech','want') else 'happy',mobile=True,
                  side=-1 if action=='right-hand' else 1)
    if action=='want':
        part('HighShelf',lambda:stand(1.549,2.079,-.308))
        part('Fruit',lambda:apple((1.549,-.308,2.079)))
    elif action=='show':
        def book():
            box('Pages','vanilla',(0,0,.252),(.499,.154,.479))
            for y in (-.091,.091):
                box('Cover','blue',(0,y,.252),(.529,.039,.51))
            box('Spine','navy',(-.232,0,.252),(.067,.222,.522))
            for z in (.111,.394):
                box('Band','cream',(-.231,0,z),(.073,.232,.044))
        prop=part('Book',book)
    elif action=='work':
        def workshop():
            stand(1.082,.816,-.282)
            for z in [.888,1.033]:
                box('Timber','tan',(1.082,-.282,z),(.87,.589,.145))
            line('Nail','ink',.022,(1.043,-.302,1.113),(1.043,-.302,1.201))
        part('Bench',workshop)
        def mallet():
            line('Haft','wood',.048,(-.164,0,0),(.388,0,0))
            box('Mallet','coffee',(.388,0,0),(.19,.22,.327))
        tool=part('Mallet',mallet)
    elif action=='speech':
        waves=[]
        for i in range(3):
            r=.333+i*.194
            def arc(r=r):
                line('Sound','sky',.035,*[(r*cos(a),0,r*sin(a)) for a in [j*.14 for j in range(-4,5)]])
            waves.append(part('Sound'+str(i),arc))
    for f in range(END+1):
        up=ease(f,4,31)
        head=rotation(z=20*up)
        turn=rotation()
        if action=='want':
            target=Vector((1.041,-.354,1.975))
            wrist=REST.lerp(target,up)
            head=rotation(-9*up,0,39*up)
        elif action=='show':
            wrist=Vector((.656+.354*up,-.35,1.03+.691*up))
            pose(prop,f,wrist+Vector((.035,0,.097)),rotation(z=-15*up))
        elif action=='work':
            beat=sin(pi*ease(f,2,18))**2+sin(pi*ease(f,20,39))**2
            wrist=Vector((.655,-.302,1.365+.292*beat))
            turn=rotation(y=-49*beat)
            pose(tool,f,wrist,turn)
            head=rotation(17-9*beat,0,28)
        elif action=='speech':
            wrist=REST.lerp(Vector((.852,-.276,1.471)),up)
            for i,wave in enumerate(waves):
                size=.01+.99*(ease(f,6+i*3,12+i*3)-ease(f,16+i*3,19+i*3)+ease(f,24+i*3,32+i*3))
                pose(wave,f,(.257,-.602,2.109))
                wave.scale=(size,)*3
                wave.keyframe_insert(data_path='scale',frame=f)
            head=rotation(5*sin(4*pi*up),0,18)
        elif action=='right-hand':
            # Same right-hand beat twice, followed by a readable pause.
            repeat=ease(f,3,12)-ease(f,13,22)+ease(f,24,34)
            wrist=Vector((-.879,-.276,1.273+.642*repeat))
            turn=rotation(y=-74*repeat,z=180)
            head=rotation(6*repeat,0,-8)
        else:
            raise ValueError(action)
        actor.at(f,wrist,head,turn)
