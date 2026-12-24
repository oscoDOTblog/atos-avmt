"""Foundations and market miniatures, in cast units. Front is -Y."""
from math import cos, sin, pi, radians
from studio import SWATCHES, shape, oval, line, box, mark, place, mat
from forms import make
from people import person

SWATCHES.update(water='49bde6', pool='1e90c5', glass='b8e5ee', ice='eafffe',
                cap='08767a', brass='f8ad28', bronze='437672', caramel='ae632d',
                ruby='bc262c', rose='ff7561', dusk='ff8742', clay='eb9260')


def water(bottle):
    # Paint reflected light and the water line into opaque geometry. This
    # keeps the liquid legible from both sides without sorting transparent faces.
    def band(c, *rows):
        shape('Glass', c, [(z,r,r) for z,r in rows],24,False)
    if bottle:
        band('glass',(0,.255),(.055,.30),(.10,.304))
        band('pool',(.096,.304),(.18,.312),(.54,.312),(.59,.28))
        band('water',(.58,.28),(.65,.309),(.98,.31),(1,.305))
        band('ice',(.998,.307),(1.021,.307))
        band('glass',(1.02,.305),(1.10,.294),(1.28,.155),(1.34,.146))
        band('ice',(1.28,.18),(1.31,.18))
        band('cap',(1.32,.166),(1.44,.166),(1.46,.151))
        for i in range(14):
            t=i*pi/7
            line('Grip','teal',.009,(.165*cos(t),.165*sin(t),1.33),(.165*cos(t),.165*sin(t),1.435))
        line('Glint','ice',.021,(-.16,-.266,.70),(-.16,-.266,.924))
        line('Glint','white',.022,(-.16,-.266,.32),(-.16,-.266,.48))
    else:
        band('glass',(0,.365),(.06,.405),(.14,.412))
        band('pool',(.138,.412),(.28,.424),(.66,.457))
        band('water',(.65,.457),(.784,.47))
        # Join the inside and outside rings around the opening without a lid.
        def wall(c, rows):
            vertices=[(r*cos(i*pi/12),r*sin(i*pi/12),z) for z,r in rows for i in range(24)]
            faces=[]
            for k in range(4):
                for i in range(24):
                    j=(i+1)%24
                    a,b=24*k,24*((k+1)%4)
                    faces.append((a+i,a+j,b+j,b+i))
            make('Rim',vertices,faces,mat(c),False)
        wall('glass',[(.78,.47),(1.09,.50),(1.09,.458),(.78,.424)])
        wall('ice',[(1.07,.499),(1.098,.502),(1.098,.454),(1.07,.453)])
        band('ice',(.757,.469),(.79,.472))
        band('water',(.79,.436),(.87,.436))
        line('Glint','ice',.029,(-.259,-.375,.59),(-.285,-.389,.954))
        line('Glint','ice',.023,(-.24,-.35,.29),(-.25,-.36,.421))


def ingot():
    # Boat-shaped rim and curved underside of a yuanbao.
    ob=shape('Ingot','brass',[(0,.45,.32),(.12,.662,.422),(.409,.90,.547),
              (.52,.949,.58),(.55,.932,.568),(.55,.85,.49),(.25,.47,.315)],24,False)
    for v in ob.data.vertices:
        v.co.z+=max(0,v.co.z)*.95*v.co.x**2
    oval('Dome','gold',(0,0,.453),(.553,.43,.397),n=18,smooth=False)
    oval('Glint','light',(-.204,-.33,.677),(.098,.026,.052),-.4)


def build(key):
    name=key[3:]
    start=mark()
    if name=='gold':
        ingot()
        place(start,'',scale=.21)
        return 17,22
    if name in ('cup','bottle'):
        water(name=='bottle')
        place(start,'',scale=.436 if name=='bottle' else .305)
        return 9,25
    return other(name,start)


def relief(c, points, y=0, depth=.13, bevel=.024):
    """Solid silhouette in the XZ plane with a softly rounded cut edge."""
    n=len(points)
    obj=make('Carving',[(x,a,z) for a in (y-depth/2,y+depth/2) for x,z in points],
             [list(range(n)), list(reversed(range(n,2*n)))]+[
             (i,(i+1)%n,(i+1)%n+n,i+n) for i in range(n)],mat(c),False)
    if bevel:
        m=obj.modifiers.new('Edge','BEVEL')
        m.width=bevel
        m.segments=2


def nature(name):
    if name=='sunset':
        oval('Sun','dusk',(0,.26,.63),(.642,.102,.642),n=24)
        for k,(c,heights) in enumerate([
            ('jade',[.52,.73,.86,.75,.55,.46,.55,.74,.94,.81,.62]),
            ('aqua',[.36,.42,.54,.42,.37,.49,.52,.47,.38,.47,.54]),
            ('teal',[.31,.25,.17,.21,.32,.41,.3,.22,.18,.31,.39])]):
            relief(c,[(-1,0),(1,0)]+[(1-.2*i,z) for i,z in enumerate(heights)],.14-.14*k,.148)
    if name=='dagger-axe':
        box('Haft','wood',(.34,0,1.14),(.152,.133,2.28),.043)
        for z in [.04,.43,1.55,2.17]:
            box('Ferrule','tan',(.34,0,z),(.198,.168,.094))
        relief('bronze',[(-.96,1.87),(-.645,2.07),(-.36,2.095),(.76,2.095),(.69,1.87),(.429,1.87),(.429,1.57),(.158,1.57),(.118,1.79),(-.58,1.807)],0,.19)
        for s in (-1,1):
            relief('cream',[(-.93,1.87),(-.51,1.908),(.124,1.905),(.124,1.808),(-.58,1.82)],s*.096,.012,0)
            line('Inlay','tan',.019,(-.486,.101*s,2.031),(.22,.101*s,2.031),(.22,.101*s,1.666))
            for x in [-.29,-.108,.545]:
                box('Inlay','cream',(x,.099*s,1.97),(.084,.014,.086),.005,.79)
    if name=='eat':
        shape('Bowl','teal',[(0,.294,.294),(.1,.297,.297),(.213,.484,.484),(.405,.619,.619),(.692,.716,.716)],24)
        shape('Lip','cream',[(.684,.728,.728),(.723,.739,.739)],24)
        shape('Lid','jade',[(.723,.71,.71),(.812,.617,.617),(.936,.365,.365),(.96,.15,.15)],24)
        shape('Knob','teal',[(.95,.095,.095),(1.05,.18,.18),(1.086,.178,.178)])
        for i in range(12):
            a=i*pi/6
            oval('Grain','cream',(.629*cos(a),.629*sin(a),.482),(.05,.05,.096),.27)
        for s in (-1,1):
            x=s*.194
            line('Steam','cream',.026,(x,0,1.154),(x-.055,0,1.236),(x-.033,0,1.29),(x+.025,0,1.345),(x,0,1.43))
    if name=='short-tailed-bird':
        oval('Body','tan',(0,0,.513),(.638,.402,.468),-.25)
        oval('Crown','mocha',(.396,0,.861),(.307,.291,.306))
        oval('Mask','cream',(.489,0,.83),(.269,.306,.233))
        oval('Beak','coffee',(.752,0,.828),(.139,.102,.065),.2)
        for s in [-1,1]:
            oval('Wing','mocha',(-.164,s*.294,.541),(.495,.13,.24),-.27)
            oval('Eye','ink',(.563,s*.276,.905),(.066,.041,.069))
            oval('Glint','white',(.59,s*.309,.932),(.017,)*3)
            line('Brow','caramel',.024,(.144,s*.213,.899),(.41,s*.26,1.016),(.58,s*.195,1.013))
            for j in range(4):
                oval('Feather','oak',(-.437+j*.163,s*.412,.445+.045*j),(.078,.015,.031),-.46)
                oval('Spot','wood',(-.203+j*.134,s*.341,.28+.022*j),(.034,.027,.041))
            line('Foot','wood',.033,(.021,s*.139,.21),(.012,s*.139,.031),(.189,s*.139,.031))
        oval('Tail','coffee',(-.617,0,.456),(.15,.162,.075),.213)


def anatomy(name):
    if name=='heart':
        # Radial bevels keep the cleft sharp and the lobes round.
        ring=[(sin(t)**3,(13*cos(t)-5*cos(2*t)-2*cos(3*t)-cos(4*t))/16) for t in (i*pi/20 for i in range(40))]
        layers=[(.23,-.355),(.72,-.256),(.98,-.094),(1,0),(.98,.094),(.72,.256),(.23,.355)]
        vertices=[(x*r,y,z*r) for r,y in layers for x,z in ring]
        faces=[list(range(40)),list(range(279,239,-1))]
        for a in range(0,240,40):
            for i in range(40):
                j=(i+1)%40
                faces.append((a+i,a+j,a+j+40,a+i+40))
        make('Heart',vertices,faces,mat('cherry'),False)
    if name=='hand':
        shape('Palm','skin',[(0,.256,.157),(.246,.273,.168),(.591,.419,.163),(.895,.427,.14),(1.03,.364,.105)])
        for i,(x,z) in enumerate([(-.316,1.655),(-.097,1.777),(.117,1.67),(.32,1.463)]):
            r=.104 if i<3 else .088
            line('Finger','skin',r,(x,0,.841),(x*1.1,0,1.22),(x*1.32,-.048,z))
            oval('Tip','skin',(x*1.32,-.048,z),(r,r,r))
        line('Thumb','skin',.126,(-.174,0,.359),(-.474,-.075,.636),(-.673,-.094,.956))
        oval('Thumb','skin',(-.673,-.094,.956),(.125,)*3)
        line('Crease','clay',.015,(-.29,-.129,.791),(.052,-.164,.76),(.239,-.134,.69))
    if name=='foot':
        shape('Foot','skin',[(0,.385,.782,0,-.207),(.098,.431,.808,0,-.174),(.25,.401,.792,0,-.172),(.431,.327,.543,0,.055),(.58,.289,.34,0,.184),(.919,.254,.286,0,.204)])
        for i in range(5):
            r=.135-.012*i
            oval('Toe','skin',(-.331+.187*i,-.965+.05*i,.14),(r,r*1.77,r))
    if name=='ear':
        oval('Pinna','skin',(0,0,0),(.521,.176,.806),.24,n=22)
        oval('Bowl','clay',(.008,-.101,.097),(.403,.106,.574),.286,n=20)
        oval('Concha','ear',(-.164,-.189,-.052),(.158,.052,.204))
        line('Antihelix','skin',.066,(-.136,-.155,-.49),(.041,-.19,-.27),(.197,-.197,.093),(.19,-.176,.321),(.081,-.176,.425),(-.079,-.158,.366))
        oval('Tragus','skin',(-.392,-.159,-.131),(.124,.096,.177),-.32)
        oval('Lobe','skin',(-.168,-.024,-.596),(.24,.151,.254))
    if name=='mouth':
        relief('lip',[(-.951,.167),(-.362,.41),(0,.35),(.362,.41),(.951,.167),(.498,-.36),(0,-.489),(-.498,-.36)])
        oval('Tongue','rose',(0,-.063,-.213),(.449,.079,.193))
        for i in range(6):
            box('Tooth','white',((i-2.5)*.213,-.106,.125+.023*abs(i-2.5)),(.21,.121,.213),.055)
        for side in (-1,1):
            line('Lip','cherry',.105,(0,-.121,.263),(side*.339,-.137,.337),(side*.852,-.084,.174))
            line('Lip','rose',.11,(0,-.128,-.395),(side*.298,-.122,-.351),(side*.521,-.123,-.201),(side*.852,-.075,.174))
    if name=='eye':
        xs=[i/10 for i in range(-10,11)]
        contour=[(x,(1-x*x)*.469) for x in xs]+[(x,-(1-x*x)*.384) for x in xs[-2:0:-1]]
        relief('white',contour,0,.246)
        oval('Iris','mocha',(0,-.114,.043),(.419,.104,.419),n=24)
        oval('Pupil','ink',(0,-.2,.054),(.249,.063,.271))
        oval('Glint','white',(.112,-.263,.191),(.078,.037,.083))
        line('Lid','coffee',.046,*[(x,-.134,(1-x*x)*.47) for x in xs])
        line('Lid','clay',.03,*[(x,-.12,-(1-x*x)*.386) for x in xs])


def stall():
    for side in (-1,1):
        box('Post','wood',(side*1.72,.43,1.99),(.132,.142,3.98))
    box('Counter','wood',(0,0,.615),(3.47,1.55,1.23))
    for i in range(9):
        box('Panel','tan',((i-4)*.38,-.78,.63),(.363,.089,1.21))
        c='red' if i%2==0 else 'vanilla'
        box('Canopy',c,((i-4)*.443,0,4.028),(.446,2.14,.152)).rotation_euler.x=.19
        oval('Scallop',c,((i-4)*.443,-1.016,3.817),(.225,.087,.257))
    box('Top','oak',(0,0,1.256),(3.81,1.812,.17))
    for i,c in enumerate(['cherry','leaf','dusk']):
        x=(i-1)*1.141
        box('Crate','mocha',(x,0,1.455),(1.097,1.12,.227))
        for a in (-1,1):
            for b in (-1,1):
                oval('Fruit',c,(x+a*.231,b*.225,1.677),(.236,)*3)


def vendor():
    person('mother',mood='happy',gesture='show')
    box('Apron','teal',(0,-.323,1.603),(.792,.139,1.072),.065)
    box('Pocket','jade',(0,-.411,1.527),(.482,.04,.284))


def other(name,start):
    if name in ('woman','person','child'):
        who={'person':'brother','woman':'mother','child':'speaker'}[name]
        person(who,mood='happy',tilt=4 if name=='child' else 0)
        if name=='person':
            for ob in mark()-start:
                if ob.active_material.name=='blue':
                    ob.data.materials[0]=mat('teal')
        return 11,6
    if name=='stall':
        stall()
        return 19,11
    if name=='vendor':
        vendor()
        return 8,6
    if name in ('sunset','dagger-axe','eat','short-tailed-bird'):
        nature(name)
    else:
        anatomy(name)
    factor={'sunset':.68,'dagger-axe':1.51,'eat':.417,'short-tailed-bird':.315,
            'hand':.279,'foot':.35,'ear':.161,'eye':.175,'mouth':.169,'heart':.235}[name]
    place(start,'',scale=factor)
    return {'sunset':(10,7),'foot':(45,28),'short-tailed-bird':(23,11),'eat':(17,12)}.get(name,(7,6))
