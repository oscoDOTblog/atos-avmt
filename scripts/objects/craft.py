"""Traditional forms and wooden furniture."""
from math import pi, sin, cos, tau
from shapes import ball, block, body, lathe, panel, ring, tube


def door():
    block('Lintel','Walnut',(0,0,9.43),(9.81,1.08,1.04),.17)
    for s in [-1,1]:
        block('Post','Umber',(s*4.09,0,4.53),(.86,1,9.06),.12)
        angle=.81 if s>0 else 0
        def place(obj,x,y):
            obj.location.x=s*3.69+x*cos(angle)-y*sin(angle)
            obj.location.y=x*sin(angle)+y*cos(angle)
            obj.rotation_euler.z=angle
        for i in range(3):
            place(block('Board','Cinnabar',(0,0,4.57),(1.219,.47,8.62),.05),-s*(.61+1.218*i),0)
        for z in [1.14,7.93]:
            place(block('Brace','Walnut',(0,0,z),(3.49,.22,.43)), -1.82*s,.27)
        place(ball('Boss','Ochre',(0,0,4.97),(.36,.28,.36)), -2.79*s,-.29)
        place(ring('Pull','Ochre',(0,0,4.48),.5,.11,True), -2.79*s,-.45)


def bow():
    def xyz(x,z):
        return (x*.76-z*.65,0,x*.65+z*.76)
    ends=[]
    for s in [-1,1]:
        tube('Limb','Walnut',[(*xyz(x*s,z),r) for x,z,r in
             [(.58,0,.31),(1.72,-.09,.35),(2.48,-.37,.34),(3.89,-1.61,.21),
              (4.66,-1.94,.16),(5.11,-1.9,.22)]],10)
        tube('Binding','Ochre',[(*xyz(x*s,z),.218) for x,z in [(4.46,-1.85),(4.81,-1.94)]])
        ends.append((*xyz(4.71*s,-1.95),.052))
    tube('String','Wheat',ends)
    tube('Grip','Umber',[(*xyz(x,0),.362) for x in [-1,1]])
    for i in range(-3,4):
        tube('Wrap','Ochre',[(*xyz(.28*i+dx,0),.395) for dx in [-.118,.118]])


def shell():
    ball('Cowrie','Paper',(0,0,0),(2.98,2.21,4.61),0,20,14)
    ball('Aperture','Umber',(0,-2.1,0),(.48,.35,3.97))
    for s in [-1,1]:
        ball('Lip','Wheat',(s*.99,-1.42,0),(.96,1.06,3.89))
        for j in range(-7,8):
            z=j*.464
            y=-2.39+.061*z*z
            ball('Tooth','Paper',(s*(.74-.017*z*z),y,z),(.49,.265,.23),-.24*s,7,4)
        for i in range(4):
            z=(i-1.5)*1.52
            ball('Mark','Bamboo',(s*(2.52-.067*z*z),-1.02,z),(.32,.24,.43),s*.19,9,6)
    for x,z in [(-1,1.65),(1,-.89),(.38,2.78),(-1.44,-1.7)]:
        ball('Mark','Bamboo',(x,2.21*(1-(x/2.98)**2-(z/4.61)**2)**.5,z),(.39,.12,.48),0,9,6)


def clothing():
    body('Robe','Indigo',[(0,3.23,1.4),(.25,3.19,1.42),(2.6,2.27,1.34),(4.46,1.91,1.1),
          (6.68,2.46,1.14),(7.43,2.18,.99),(7.96,1.13,.75),(8.09,.93,.73),
          (8.09,.78,.57),(7.12,.63,.47)],16)
    for s in [-1,1]:
        panel('Draped sleeve','Indigo',[(s*x,z) for x,z in
              [(1.42,7.71),(3.2,7.08),(5.77,6.14),(4.42,2.63),(3.6,2.85),
               (2.83,3.62),(2.42,4.52),(1.76,5.07)]],0,1.68,.21)
        tube('Cuff','Indigo',[(5.56*s,0,6.08,.26),(4.41*s,0,2.87,.26)])
    panel('Inner lapel','Paper',[(-1.61,7.7),(-1.07,8.15),(.48,6.19),(-.04,5.43)],-1.015,.32)
    panel('Outer lapel','Paper',[(1.37,8.13),(1.96,7.64),(-.89,4.58),(-1.64,4.58)],-1.17,.34)
    body('Sash','Jade',[(4.02,2.21,1.45),(4.29,2.28,1.57),(4.97,2.26,1.53),(5.13,2.17,1.36)],16)
    ball('Knot','Jade',(.91,-1.52,4.51),(.64,.59,.58))
    for s in [-1,1]:
        panel('Sash end','Jade',[(.68,4.46),(1.16,4.46),(1.28+s*.59,1.4+s*.32),
              (.62+s*.59,1.34+s*.32)],-1.61+s*.19,.34)


def silk():
    for side in [-1,1]:
        for i in range(6):
            path=[]
            for j in range(23):
                a=tau*j/22
                x=side*(2.22-2.24*cos(a))
                z=sin(a)*(1.48-.65*cos(a))+.45*cos(i*tau/6)+.29*x
                path.append((x,.53*sin(i*tau/6)+.18*cos(2*a+i),z,.32))
            tube('Strand','Cinnabar',path,7)
    for s in [-1,1]:
        o=ring('Cord','Ochre',(.21*s,0,.06*s),.904,.207)
        o.rotation_euler.y=pi/2-.25
    tube('Loose end','Cinnabar',[(0,-.48,-.51,.22),(.71,-.94,-1.66,.21),
        (2.65,-1.12,-1.86,.19),(3.31,-1.3,-2.36,.16),(3.07,-1.33,-2.93,.13),
        (1.68,-1.46,-3.37,.08),(1.33,-1.45,-3.66,.025)])


def knife():
    panel('Blade','Steel',[(-5.21,1.09),(-3.18,4.12),(1.34,1.03),(-.47,-1.81)],0,.28,.088)
    panel('Honed edge','Cream',[(-5.2,1.09),(-4.95,1.47),(-.25,-1.44),(-.47,-1.81)],0,.292,.018)
    tube('Tang','Steel',[(.46,0,.38,.33),(1.84,0,-.62,.34)])
    tube('Ferrule','Bamboo',[(1,0,.04,.607),(1.64,0,-.41,.61)])
    tube('Grip','Umber',[(1.55,0,-.34,.58),(3.87,0,-2.06,.66),(4.46,0,-2.38,.62),
          (4.63,0,-2.51,.48)],10)


def table():
    for i in range(4):
        block('Plank','Walnut' if i!=2 else 'Chestnut',(0,(i-1.5)*1.51,6.1),(10.45,1.51,.58),.063)
    for s in [-1,1]:
        for k in [-1,1]:
            block('Post','Walnut',(s*4.57,k*2.51,2.94),(.57,.58,5.88))
        panel('Apron','Umber',[(-4.56,5.85),(4.56,5.85),(4.56,4.69),(2.71,4.94),
              (1.64,4.87),(0,4.56),(-1.64,4.87),(-2.71,4.94),(-4.56,4.69)],s*2.53,.33)
        block('Side rail','Umber',(s*4.53,0,5.39),(.41,5.14,.92))


def lantern():
    lathe('Silk shade','Cinnabar',[(3,.99),(3.31,1.86),(3.92,2.59),(4.82,3.09),
          (5.66,3.19),(6.62,2.99),(7.46,2.46),(7.94,1.8),(8.26,1)],16)
    for z in [2.92,8.09]:
        lathe('Cap','Bamboo',[(z,.99),(z+.1,1.17),(z+.43,1.17),(z+.54,.99)],16)
        ring('Brass trim','Ochre',(0,0,z+.4),1.13,.07)
    ring('Loop','Bamboo',(0,0,9),.59,.159,True)
    ball('Knot','Cinnabar',(0,0,2.62),(.4,)*3)
    lathe('Tassel','Cinnabar',[(0,.82),(.24,.8),(1.15,.43),(1.9,.27),(2.31,.28)],12)
    ring('Tie','Ochre',(0,0,2.02),.274,.082)
