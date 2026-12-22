"""Tableware and market utensils."""
from math import cos, sin, pi, tau
from shapes import ball, body, block, lathe, ring, tube


def teapot():
    lathe('Clay body','Clay',[(0,2),(.2,2.12),(.6,2.81),(1.21,3.3),(1.93,3.46),
          (2.61,3.35),(3.36,2.89),(3.9,2.07),(4.07,1.75)],24)
    lathe('Lid','Clay',[(4,1.81),(4.13,1.94),(4.26,1.85),(4.57,.99),(4.6,.31)],24)
    ring('Rim','Chestnut',(0,0,4.07),1.84,.073)
    ball('Knob','Clay',(0,0,4.94),(.5,.5,.48))
    tube('Handle','Clay',[(2.16,0,3.44,.4),(3.26,0,3.84,.34),(4.06,0,3.87,.33),
          (4.63,0,3.45,.34),(4.85,0,2.91,.35),(4.8,0,2.26,.36),
          (4.36,0,1.56,.39),(3.66,0,1.09,.43),(2.58,0,.85,.46)],12)
    body('Spout','Clay',[(1.1,.67,.55,-2.55),(1.8,1.12,.99,-3.03),
         (2.62,.87,.8,-3.55),(3.5,.6,.64,-3.99),(4.18,.63,.59,-4.47),
         (4.45,.75,.67,-4.69),(4.45,.55,.45,-4.69),(4.18,.48,.41,-4.49)],16)
    body('Spout depth','Umber',[(4.18,.47,.4,-4.49),(4.23,.49,.423,-4.53)],16)


def cup():
    lathe('Porcelain','Cream',[(0,2.89),(.16,3.09),(1,3.14),(6.6,3.34),
          (6.71,3.29),(6.71,3.04),(6.59,2.97),(.58,2.77),(.37,2.55)],24)
    ring('Stripe','Indigo',(0,0,.73),3.1,.116)
    tube('Handle','Paper',[(2.96,0,5.68,.46),(3.98,0,5.99,.48),(4.71,0,5.81,.46),
       (5.36,0,5.14,.46),(5.48,0,4.18,.46),(5.29,0,3.15,.46),(4.45,0,2.15,.46),
       (3.01,0,1.29,.49)],12)


def bottle():
    lathe('Glaze','Celadon',[(0,1.76),(.24,2.02),(.6,2.12),(5.66,2.17),
          (6.24,2.04),(6.73,1.68),(7.39,.99),(7.78,.88),(8.65,.87),
          (8.67,1.08),(9.12,1.08),(9.22,1.01),(9.22,.69),(8.87,.68)],16)
    lathe('Cork','Bamboo',[(9,.68),(9.84,.835),(9.97,.77)],12)


def porcelain(empty=True,dark=False):
    clay,trim=('Indigo','Wheat') if dark else ('Paper','Indigo')
    lathe('Bowl',clay,[(0,1.72),(.48,1.8),(.69,2.22),(1.42,3.15),(2.26,3.84),
         (3.55,4.47),(4.45,4.79),(4.56,4.68),(4.56,4.48),(3.62,4.15),
         (2.48,3.52),(1.65,2.89),(.93,1.84),(.87,1.58)],28)
    ring('Rim',trim,(0,0,4.53),4.655,.153,False,28)
    ring('Foot',trim,(0,0,.24),1.753,.083)
    if empty:
        # Painted blossom conforms to the sloping outer wall.
        for i in range(6):
            a=tau*i/6
            x,z=.55*sin(a),2.79+.49*cos(a)
            o=ball('Petal',trim,(x,-3.84-.48*(z-2.26),z),(.25,.13,.43),0,8,6)
            o.rotation_euler.x=.46
            o.rotation_euler.rotate_axis('Y',a)
        for s in [-1,1]:
            tube('Twig',trim,[(s*x,y,z,.074) for x,y,z in [(.25,-3.91,2.45),
                 (1.5,-3.6,2.45),(2.71,-3.18,2.95),(3.66,-2.43,3.42)]],7)
            for x,y,z in [(1.49,-3.72,2.79),(2.33,-3.03,2.34),(3.19,-2.92,3.5)]:
                ball('Leaf',trim,(s*x,y,z),(.32,.16,.19),-.5*s,8,6)


def bowl():
    porcelain()


def chopsticks():
    for side in [-1,1]:
        def section(name, color, low, high, extra):
            def point(d):
                return (d*.69+side*.36,-.1*side,d*.77-side*.33,.14+.013*(d+5)+extra)
            tube(name,color,[point(low),point(high)],8)
        section('Chopstick','Cinnabar',-5,5,0)
        for z in [3.53,4.01]:
            section('Inlay','Ochre',z,z+.17,.012)


def basket():
    lathe('Interior','Bamboo',[(0,3),(.21,3.29),(4.35,4.28),(4.38,4.06),(.35,3.12)],24)
    # Alternating overlap of broad upright staves and horizontal bands.
    for i in range(20):
        a=tau*i/20
        for j in range(5):
            r=3.37+j*.19+(.09 if (i+j)%2 else -.03)
            o=block('Weave','Reed' if (i+j)%2 else 'Bamboo',
                    (r*sin(a),-r*cos(a),.54+.82*j),(r*.313,.23,.856),0)
            o.rotation_euler=(.227,0,a)
    for z,r in [(.24,3.33),(4.28,4.32)]:
        ring('Binding','Reed',(0,0,z),r,.24,False,32)
    tube('Hoop','Bamboo',[(4.1*cos(a),0,3.97+4.77*sin(a),.343)
         for a in [pi*i/18 for i in range(19)]],8)
    for i in range(10):
        a=tau*i/10
        o=block('Rim tie','Ochre',(4.32*sin(a),-4.32*cos(a),4.28),(.42,.59,.57),0)
        o.rotation_euler.z=a
