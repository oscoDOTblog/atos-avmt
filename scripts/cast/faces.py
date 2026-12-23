"""Head shapes, expressions, sculpted fringes and eyewear."""
from math import cos, sin, tau, pi
from studio import oval, shape, tube, line, make, mat


def hair_cap(key):
    # Drop below the ears at the back, sweep up across the forehead.
    n = 32
    bob = key == 'mother'
    fringe = key == 'speaker'
    verts, faces = [], []
    for i in range(n):
        a = tau*i/n
        x, y = sin(a), -cos(a)
        back = max(0, min(1, (y+.64)*1.32))
        brim = (.33 if fringe else .36) - (.92 if bob else .67)*back
        for z,r in [(brim-.025,.79-.15*back),(brim,1-.171*back),
                    (brim+.08,1.04-.114*back),(.455-.26*back,.95+.08*back),
                    (.6,.80),(.72,.56),(.78,.30),(.797,.08)]:
            verts.append((x*.699*r,y*.626*r+.042,z))
    for i in range(n):
        k,j = i*8,((i+1)%n)*8
        for h in range(7):
            faces.append((k+h,j+h,j+h+1,k+h+1))
    faces.extend([list(range(0,8*n,8))[::-1],list(range(7,8*n,8))])
    make('Crown',verts,faces,mat('hair'),False)


def locks(key):
    hair_cap(key)
    if key == 'speaker':
        for i in range(-2,3):
            x = i*.23
            y = -.547+.61*x*x
            z = [.259,.216,.258,.189,.29][i+2]
            shape('Fringe','locks' if i%2 else 'hair',[
                (z,.084,.06,x+.036,y),(z+.07,.143,.096,x+.024,y),
                (.49,.154,.111,x-.04,y+.046),(.66,.129,.10,x*.76-.065,y+.19),
                (.76,.074,.065,x*.46-.052,y+.39)],9,False)
    elif key in ('brother','little-brother','father'):
        for i, (x,z,t) in enumerate([(-.44,.414,.81),(-.28,.57,.94),(.052,.64,1.19),(.38,.47,-.66)]):
            if key=='father':
                t,z = .99,z-.055
            oval('Quiff','hair' if i%2 else 'locks',(x,-.291,z),(.195,.264,.37),t,11,False)
        if key != 'father':
            tube('Cowlick','locks',[(0,-.17,.62,.15),(.22,-.1,.807,.13),
                  (.32,-.06,.933,.074),(.35,-.02,.99,.009)],9,False)
    else:
        for s in (-1,1):
            oval('Part','locks',(s*.30,-.372,.465),(.217,.225,.46),-s*.89,14,False)
            oval('Temple','hair',(s*.569,-.257,.163),(.121,.19,.32),-s*.24,10,False)
            if key=='mother':
                oval('Bob','locks',(s*.574,.026,-.025),(.204,.445,.56),-s*.07,14,False)
            if key=='little-sister':
                oval('Bun','locks',(s*.606,.08,.55),(.293,.295,.289),0,13,False)
                oval('Tie','violet',(s*.53,-.092,.426),(.181,.15,.09),s*.77)
            if key=='classmate':
                tube('Pigtail','hair',[(s*.54,.05,-.13,.14),(s*.75,.09,-.257,.178),
                     (s*.856,.04,-.425,.182),(s*.938,0,-.567,.047)],10,False)
                oval('Tie','gold',(s*.63,-.025,-.193),(.104,.156,.135),s*.65)
    if key=='teacher':
        oval('Chignon','locks',(0,.354,.725),(.368,.357,.346),0,16,False)
    if key=='sister':
        oval('Ribbon','green',(.21,.484,.577),(.214,.235,.185))
        tube('Ponytail','locks',[(.21,.49,.62,.134),(.4,.621,.6,.249),(.557,.672,.32,.28),
              (.633,.682,-.17,.248),(.69,.618,-.563,.171),(.8,.55,-.747,.023)],13,False)


def glasses(round_frame):
    for s in (-1,1):
        path = []
        for i in range(25):
            a = i*tau/24
            p = 1 if round_frame else .47
            x = .244 + .218*(1 if cos(a)>0 else -1)*abs(cos(a))**p
            z = (.21 if round_frame else .166)*(1 if sin(a)>0 else -1)*abs(sin(a))**p
            path.append((s*x,-.628+.17*x,z-.018))
        line('Frame','ink',.025,*path)
        line('Temple bar','ink',.022,(s*.446,-.55,.045),(s*.632,-.32,.03),(s*.675,0,.032))
    line('Bridge','ink',.023,(-.049,-.609,.009),(0,-.624,.028),(.049,-.609,.009))


def face(key, mood):
    shape('Face','skin',[(-.61,.137,.148),(-.586,.282,.284),(-.493,.463,.423),
          (-.362,.573,.506),(-.20,.64,.55),(.02,.655,.567),(.275,.613,.55),
          (.486,.487,.418),(.625,.312,.263),(.68,.098,.1)],24)
    locks(key)
    for s in (-1,1):
        oval('Ear','skin',(s*.633,-.05,-.175),(.128,.114,.153))
        oval('Ear curl','blush',(s*.67,-.144,-.18),(.059,.029,.086))
        x = .225*s
        if mood in ('smile','sip','bow','listen'):
            line('Happy eyes','ink',.017,(x-.071,-.54-s*.03,-.078),(x,-.54,-.017),(x+.071,-.54+s*.03,-.078))
        else:
            oval('Eye','ink',(x,-.534,-.056),(.064,.04,.087),n=12)
            oval('Glint','white',(x-.014,-.567,-.029),(.014,.009,.016),n=7)
        oval('Cheek','blush',(s*.361,-.441,-.195),(.096,.019,.041),n=10).rotation_euler.z=s*.612
        tube('Brow','cocoa',[(s*.152,-.55,.148,.012),(s*.24,-.526,.166,.019),
                              (s*.317,-.496,.132,.008)])
    oval('Nose','skin',(0,-.559,-.14),(.049,.043,.044))
    if mood in ('eat','sip','happy','wave','look','open'):
        shape('Laugh','lip',[(-.37,.03,.015,0,-.498),(-.354,.075,.026,0,-.504),
              (-.297,.114,.035,0,-.511),(-.24,.137,.027,0,-.526),(-.231,.118,.018,0,-.529)],14)
        oval('Tongue','pink',(0,-.525,-.334),(.065,.017,.025))
    else:
        a = -1 if mood=='no' else 1
        line('Smile','lip',.014,*[(.114*i/4,-.525-.00051*(i*i),-.319+a*.047*(i/4)**2)
                                   for i in range(-4,5)])
    if key in ('father','teacher'):
        glasses(key=='teacher')
