"""Food studies. Grains, noodle paths and pleats remain individually editable."""
from math import sin, cos, tau, pi, sqrt
from random import Random
from market import porcelain
from shapes import ball, block, body, lathe, panel, ring, tube


def rice():
    porcelain(False)
    ball('Rice mound','Paper',(0,0,3.9),(4.22,4.22,2.1),0,20,10)
    rng=Random(13)
    for i in range(48):
        a=2.39996*i
        r=4*sqrt(i/48)
        z=3.88+2.09*sqrt(1-(r/4.22)**2)
        grain=ball('Grain','Paper' if i%4 else 'Cream',(r*cos(a),r*sin(a),z),
                   (.84,.41,.37),rng.uniform(-.48,.48),8,4)
        grain.rotation_euler.z=a+rng.uniform(-1.5,1.5)


def noodles():
    porcelain(False,True)
    lathe('Broth','Amber',[(3.71,4.07),(4.03,4.33)],28)
    for i in range(7):
        a=i*2.39996
        strand=[]
        for j in range(30):
            t=tau*j/29
            u=2.14*cos(t)+1.31
            v=1.64*sin(t)+.41*sin(2*t)
            z=4.08+.26*sin(3*t+a)+.16*cos(2*t)+i*.048
            strand.append((u*cos(a)-v*sin(a),u*sin(a)+v*cos(a),z,.285))
        tube('Noodle','Wheat' if i%2 else 'Ochre',strand,7)
    for x,y in [(.5,.8),(-.56,.1),(.63,-.58)]:
        ring('Scallion','Jade',(x,y,4.93),.385,.126,False,12)


def bread():
    body('Loaf','Reed',[(0,3.75,2.19),(.39,4.53,2.81),(1.59,4.87,3.24),
          (2.38,4.48,3.07),(3,3.76,2.67),(3.32,2.86,2.31)],18)
    for i in range(-1,2):
        obj=ball('Split','Wheat',(i*2.11,0,2.94-.21*abs(i)),(.73,2.58,1.17),i*.45,14,10)
        obj.rotation_euler.z=-.26
    for i in [-1.5,-.5,.5,1.5]:
        obj=ball('Crust','Reed',(i*2.01,0,2.42-.36*abs(i)),(1.55,3.22-.32*abs(i),2.21),i*.23,16,10)
        obj.rotation_euler.z=-.2


def milk():
    block('Carton','Cream',(0,0,4.24),(5.07,4.5,5.52),.092)
    block('Band','Mist',(0,0,.884),(5.09,4.52,1.76),.082)
    roof=panel('Fold','Paper',[(-2.25,6.89),(2.25,6.89),(.12,9.02),(-.12,9.02)],0,4.96)
    roof.rotation_euler.z=pi/2
    for s in [-1,1]:
        o=block('Gable','Cream',(0,s*1.16,7.98),(5.14,3.12,.15),.044)
        o.rotation_euler.x=-s*.757
    block('Seal','Paper',(0,0,9.49),(5.11,.29,1.11),.064)
    for s in [-1,1]:
        ball('Badge','Ink',(0,s*2.246,4.39),(1.35,.085,1.43))
        ball('Blaze','Cream',(.35,s*2.303,4.59),(.77,.054,1.07))
        ball('Muzzle','Wheat',(0,s*2.33,3.68),(.99,.091,.63))
        for t in [-1,1]:
            ball('Ear','Ink',(t*1.24,s*2.27,5.04),(.64,.087,.34),-.35*t,9,5)
            ball('Nostril','Ink',(.42*t,s*2.426,3.71),(.122,.045,.179),0,8,5)


def egg():
    lathe('Eggshell','Wheat',[(0,.71),(.19,1.55),(.58,2.29),(1.22,2.92),
          (2.14,3.46),(3.36,3.76),(4.56,3.72),(6,3.39),(7.37,2.84),
          (8.44,2.22),(9.26,1.51),(9.68,.81),(9.82,.32)],18)


def orange():
    ball('Citrus','Orange',(0,0,3.81),(4.13,4.13,3.88),0,24,14)
    # A convex pith patch and inset segment shapes underneath the curled peel.
    ball('Pith','Wheat',(.7,-3.69,4.13),(2.32,.73,2.16),-.11,18,10)
    for a in [tau*i/8 for i in range(8)]:
        ball('Segment','Orange',(.7+1.035*sin(a),-4.244,4.13+.934*cos(a)),
             (.57,.318,.98),a,9,6)
    path=[(-1.39,-3.85,3.63,.24),(-.83,-4.37,3,.54),(.03,-4.78,2.67,.62),
          (1.09,-4.88,2.73,.64),(2.34,-4.75,3.38,.69),(3.61,-4.61,3.75,.66),
          (4.47,-4.52,3.54,.59),(4.93,-4.4,2.87,.53),(4.96,-4.29,2.12,.42),
          (4.61,-4.14,1.71,.32),(4.04,-4,1.73,.12)]
    tube('Peel','Orange',path,8)
    tube('Peel lining','Wheat',[(x,y+.15,z+.18,r*.88) for x,y,z,r in path],8)


def dumpling():
    body('Wrapper','Paper',[(0,4.58,1.59),(.43,4.93,1.94),(1.42,4.54,2.27),
          (2.68,3.64,1.82),(3.37,2.57,1.02),(3.71,1.64,.62),(3.92,.44,.36)],20)
    edge=[]
    for j in range(23):
        a=pi*j/22
        x=4.69*cos(a)
        y=.12*sin(a)+.31*cos(9*a)
        z=.48+3.84*sin(a)
        edge.append((x,y,z,.51))
        if j%2==1:
            tube('Pinched fold','Paper',[(.84*x,-1.02,z*.53,.48),(.92*x,y-.77,z*.79,.62),
                 (x,y-.08,z,.52)],8)
    tube('Pinched seam','Paper',edge,10)


def peach():
    for s in [-1,1]:
        body('Blushing cheek','Coral',[(0,.68,1.14,s*1.17),(.59,1.67,2.64,s*1.6),
             (1.94,2.34,3.68,s*1.86),(3.14,2.49,3.97,s*1.85),(4.73,2.33,3.86,s*1.68),
             (6.16,1.82,3.01,s*1.4),(7.36,1.07,1.87,s*.83),
             (8.31,.45,.78,s*.3),(8.98,.095,.16,.11)],18)
    tube('Stem','Umber',[(.59,-.18,7.69,.18),(1.44,-.22,8.33,.13)])
    body('Leaf','Jade',[(4.68,.053,.052,5.23,-.2),(5.36,.47,.43,4.86,-.4),
          (6.54,.86,.72,4.04,-.53),(7.63,1.24,.83,3.07,-.51),
          (8.2,1.09,.61,2.35,-.39),(8.36,.32,.21,1.58,-.31)],10)
