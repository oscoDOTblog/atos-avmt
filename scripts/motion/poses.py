"""One two-second performance per concept. Coordinates are the cast's authoring units."""
from math import radians, pi, sin
from mathutils import Euler, Vector
from rig import part, key, ease, solve, body, upper, lower_arm, palm, REST, END
from studio import oval, box, line, shape, mark, place
from people import CAST, clothes, lower, arm
from faces import face
import food


def rotation(x=0, y=0, z=0):
    return Euler(tuple(map(radians, (x,y,z)))).to_quaternion()


def pose(obj, frame, xyz, rot=None):
    key(obj,frame,Vector(xyz),rotation() if rot is None else rot)


class Speaker:
    """The moving arm uses a world-space target so a grasp remains locked."""
    def __init__(self, mood='', mobile=False, side=1):
        self.side=side
        self.mobile = mobile
        if mobile:
            def jacket():
                clothes('speaker','gold','navy')
                arm(-side,'speaker','gold','')
            self.body = part('Torso',jacket,(0,0,1))
            self.legs = []
            for side in (-1,1):
                def leg(side=side):
                    import bpy
                    before = mark()
                    lower('speaker',0,'navy','gold')
                    bpy.context.view_layer.update()
                    for ob in mark()-before:
                        if side*sum((ob.matrix_world@v.co).x for v in ob.data.vertices)<0:
                            bpy.data.objects.remove(ob,do_unlink=True)
                self.legs.append(part('Leg'+str(side),leg))
        else:
            self.body = part('Speaker',body)
        self.head = part('Head',lambda:face('speaker',mood))
        self.upper = part('UpperArm',upper)
        self.fore = part('Forearm',lower_arm)
        self.hand = part('Hand',palm)

    def at(self, f, wrist, head, hand=None, offset=(0,0,0), lean=None, feet=None, pole=None):
        offset = Vector(offset)
        turn = lean if lean is not None else rotation()
        hip = offset+Vector((0,0,1))
        if self.mobile:
            pose(self.body,f,hip,turn)
            for leg,xyz in zip(self.legs,feet or [offset,offset]):
                pose(leg,f,xyz)
        else:
            pose(self.body,f,offset)
        shoulder = hip+turn@Vector((.319*self.side,0,.608))
        elbow = solve(wrist,shoulder,pole)
        pose(self.head,f,hip+turn@Vector((0,0,1.388)),turn@head)
        pose(self.upper,f,shoulder,(elbow-shoulder).to_track_quat('Z','Y'))
        pose(self.fore,f,elbow,(wrist-elbow).to_track_quat('Z','Y'))
        pose(self.hand,f,wrist,hand)


def door(action):
    actor = Speaker(mobile=True)
    hinge = Vector((1.595,.44,0))
    knob = Vector((-.839,-.191,1.48))

    def frame():
        box('Lintel','mocha',(1.595,.44,3.426),(2.78,.38,.32),.056)
        for x in [.434,2.756]:
            box('Post','wood',(x,.44,1.66),(.25,.32,3.32))
        for i in range(3):
            box('Fixed board','red',(1.767+i*.337,.44,1.649),(.336,.174,3.21))
        oval('Pull','gold',(1.767,.28,1.48),(.096,.103,.096))

    def leaf():
        for i in range(3):
            box('Panel','red',(-(i+.5)*.337,0,1.649),(.336,.174,3.21))
        for z in [.355,2.903]:
            box('Brace','wood',(-.509,.132,z),(.904,.098,.162))
        oval('Pull','gold',(-.839,-.156,1.48),(.096,.107,.096))
    part('Frame',frame)
    panel = part('Door',leaf)
    for f in range(END+1):
        a = ease(f,7,39)
        opening = a if action=='open' else 1-a
        # Centre hinge swings toward the viewer. Stand outside the leaf's arc.
        rot = rotation(z=58*opening)
        pose(panel,f,hinge,rot)
        wrist = hinge+rot@knob
        actor.at(f,wrist,rotation(7,0,28),rotation(0,-25,0),
                 offset=(.056,-.048,0),lean=rotation(5,8+6*opening,2))


def meal(action):
    drink = action=='drink'
    actor = Speaker('sip' if drink else 'eat',mobile=True)

    def food_item():
        if drink:
            shape('Cup','sky',[(0,.139,.139),(.025,.156,.156),(.378,.174,.174),
                (.396,.166,.166),(.396,.151,.151),(.03,.136,.136)],20)
            shape('Stripe','vanilla',[(.076,.16,.16),(.107,.162,.162)],20)
        else:
            start=mark()
            food.bread()
            place(start,'Roll',scale=.053)
    prop=part('Cup' if drink else 'Bread',food_item)
    for f in range(END+1):
        rise=ease(f,4,22)
        tip=ease(f,20,32)
        settle=ease(f,33,43)
        high=rise-.12*settle
        head=rotation(7-8*rise-(6*tip if drink else 0)+4*settle,0,8)
        # Anchor the rim or crust at the lip, then turn around that contact.
        lean=rotation(0,0,-17*rise)
        head=rotation(z=17*rise)@head
        lip=Vector((0,0,2.388))+lean@head@Vector((0,-.538,-.293))
        if drink:
            rot=rotation(-12*rise-45*tip+11*settle)
            target=lip-rot@Vector((0,.157,.39))
            grip=Vector((.2,.041,.206))
        else:
            rot=rotation(-10*rise,-11*rise,-12*rise)
            target=lip-rot@Vector((0,.143,.135))
            grip=Vector((.195,-.029,.067))
        pos=Vector((.335,-.484,1.179)).lerp(target,high)
        pos.y-=.08*sin(high*pi)
        pose(prop,f,pos,rot)
        actor.at(f,pos+rot@grip,head,rot,lean=lean,pole=Vector((1,.27,-.6)))


def attention(action):
    hear=action=='listen'
    actor=Speaker('listen' if hear else 'look')
    from scenes import stand
    part('Stand',lambda:stand(1.755,1.489))

    def bird():
        oval('Body','sky',(0,0,.304),(.316,.245,.265))
        oval('Crown','blue',(-.168,0,.524),(.221,.222,.225))
        oval('Wing','blue',(.082,-.196,.29),(.207,.068,.127),-.35)
        oval('Tail','blue',(.315,0,.372),(.232,.12,.086),-.46)
        for s in (-1,1):
            oval('Eye','ink',(-.279,s*.17,.56),(.035,.034,.04))
            line('Foot','amber',.032,(s*.093,0,.114),(s*.093,0,.032),(s*.093,-.103,.032))
        oval('Beak','gold',(-.398,0,.48),(.11,.091,.053))
    finch=part('Finch',bird)
    notes=[]
    if hear:
        for i in range(2):
            def arc():
                line('Chirp','gold',.023,*[(0,0,0),(-.054,0,.11),(-.075,0,.226),(-.054,0,.334)])
            notes.append(part('Sound'+str(i),arc))
    for f in range(END+1):
        t=ease(f,5,27)
        chirp=sin(2*pi*ease(f,23,42))
        pose(finch,f,(1.755,0,1.489),rotation(0,6*chirp))
        for i,note in enumerate(notes):
            note.scale=(.001+.999*ease(f,21+i*4,27+i*4),)*3
            note.keyframe_insert(data_path='scale',frame=f)
            pose(note,f,(1.231-.162*i-.03*chirp,-.036,2.101+.024*chirp))
        head=rotation(3*t,14*t if hear else 3*t,(-12 if hear else 27)*t)
        end=Vector((.825,-.205,2.106) if hear else (.658,-.419,2.297))
        wrist=REST.lerp(end,t)
        wrist.x+=.219*sin(t*pi)
        actor.at(f,wrist,head,rotation(0,-73*t,0),pole=Vector((1,.08,-.6)))


class Relative:
    """Keep relative stature and floor fixed. Animate the response about the neck."""
    def __init__(self, name, x, y=0, turn=-14, gift=False):
        _,scale,leg,coat,pants,shoes,ratio = CAST[name]
        self.turn = rotation(z=turn)
        self.neck = Vector((x,y,0))+Vector((0,0,scale*(1.866+leg+.522*ratio)))

        def figure():
            start=mark()
            lower(name,leg,pants,shoes)
            torso=mark()
            clothes(name,coat,pants)
            for side in (-1,1):
                arm(side,name,coat,'gift' if gift else '')
            if gift:
                box('Parcel','cream',(0,-.722,1.395),(.66,.48,.443))
                box('Lid','oak',(0,-.722,1.595),(.69,.51,.092))
                box('Ribbon','red',(0,-.722,1.403),(.099,.521,.494))
                for s in (-1,1):
                    oval('Bow','red',(s*.111,-.72,1.72),(.151,.083,.072),-.473*s)
            place(torso,'Top',(0,0,leg))
            place(start,'Cast',(x,y,0),scale,(0,0,turn))

        part(name+'-body',figure)
        self.head=part(name+'-head',lambda:face(name,''))
        self.head.scale=(scale*ratio,)*3

    def respond(self,f,start=19,duration=20,gaze=12):
        t=ease(f,start,start+duration)
        pose(self.head,f,self.neck,self.turn@rotation(14*sin(t*pi),-4*t,gaze*t))


def conversation(action):
    if action=='thanks':
        actor=Speaker('bow',mobile=True)
        donor=Relative('mother',2.41,turn=-47,gift=True)
        for f in range(END+1):
            bow=ease(f,9,24)-.54*ease(f,29,43)
            touch=ease(f,1,12)
            lean=rotation(21*bow,19*bow,32)
            wrist=Vector((0,0,1))+lean@(REST.lerp(Vector((.112,-.385,1.514)),touch)-Vector((0,0,1)))
            actor.at(f,wrist,rotation(14*bow,0,8),rotation(0,0,23),lean=lean)
            donor.respond(f,26,16)
        return

    hello=action=='hello'
    actor=Speaker('wave',mobile=True)
    friend=Relative('classmate',1.246,turn=-20 if hello else 25)
    for f in range(END+1):
        # Stagger footfalls. Move the torso between the two planted centres.
        feet=[]
        for i in range(2):
            stride=ease(f,3+i*14,17+i*14)
            step=stride if hello else 1-stride
            feet.append(Vector((-1.806+.696*step,0,.119*sin(pi*stride))))
        if hello:
            feet.reverse()
        root=(feet[0]+feet[1])*.5
        root.z*=.55
        raise_hand=ease(f,7 if hello else 1,23 if hello else 15)
        wave=sin(4*pi*ease(f,19 if hello else 12,44))
        turn=22 if hello else 15-52*ease(f,17,41)
        wrist=root+REST.lerp(Vector((.878+.105*wave,-.22,1.948)),raise_hand)
        wrist.x+=.18*sin(raise_hand*pi)
        actor.at(f,wrist,rotation(1,3*wave,8),
                 rotation(0,-69+20*wave,4),root,rotation(z=turn),feet,
                 pole=Vector((.5,.13,-1)))
        friend.respond(f,20,20,13 if hello else 17)


def introduction(action):
    if action=='family':
        xs=[-4.791,-3.163,-1.513,0,1.472,3.037,4.654]
        names=['father','brother','little-brother','speaker','little-sister','sister','mother']
        family=[Relative(who,x,abs(x)*.168,-x*3.6) for who,x in zip(names,xs)]
        for f in range(END+1):
            for i,member in enumerate(family):
                member.respond(f,3+i*4,16,xs[i]*3.6)
        return
    actor=Speaker('happy',mobile=True)
    relative=Relative(action,2.045)
    for f in range(END+1):
        offer=ease(f,7,25)
        glance=ease(f,1,15)-.53*ease(f,29,42)
        wrist=REST.lerp(Vector((1.086,-.217,1.586)),offer)
        wrist.y-=.196*sin(pi*offer)
        look=-10 if action in ('father','mother','brother','sister') else 11
        actor.at(f,wrist,rotation(look*glance,0,25*glance),rotation(0,-38*(1-offer),0),
                 lean=rotation(0,5*offer,7*offer))
        relative.respond(f,20,19)
