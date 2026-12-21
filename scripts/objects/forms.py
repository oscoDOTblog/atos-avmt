"""Additional Foundations forms. Coordinates in metres, +Z up, facing -Y."""
import math
import bpy
from mathutils import Vector


def loft(name, sections, mat, sides=20, smooth=True):
    """Join horizontal elliptical rings (z, x radius, y radius, x, y)."""
    vertices, faces = [], []
    for row in sections:
        z, rx, ry, x, y = (*row, 0, 0)[:5]
        for i in range(sides):
            a = math.tau*i/sides
            vertices.append((x+rx*math.cos(a), y+ry*math.sin(a), z))
    for k in range(0, len(vertices)-sides, sides):
        for i in range(sides):
            j = (i+1) % sides
            faces.append((k+i, k+j, k+j+sides, k+i+sides))
    faces.extend([list(reversed(range(sides))), list(range(len(vertices)-sides, len(vertices)))])
    return make(name, vertices, faces, mat, smooth)


def make(name, vertices, faces, mat, smooth):
    data = bpy.data.meshes.new(name)
    data.from_pydata(vertices, [], faces)
    data.update()
    obj = bpy.data.objects.new(name, data)
    bpy.context.collection.objects.link(obj)
    data.materials.append(mat)
    for p in data.polygons:
        p.use_smooth = smooth and len(p.vertices) <= 4
    return obj


def sweep(name, points, mat, sides=10, smooth=True):
    """Taper along a path, keeping a consistent cross-section orientation."""
    vertices, faces = [], []
    axis = Vector((0, 1, 0))
    centres = [Vector(p[:3]) for p in points]
    for k, (p, centre) in enumerate(zip(points, centres)):
        tangent = (centres[min(k+1, len(points)-1)]-centres[max(k-1, 0)]).normalized()
        if abs(axis.dot(tangent)) > .98:
            axis = tangent.orthogonal().normalized()
        up = tangent.cross(axis).normalized()
        axis = up.cross(tangent)
        for i in range(sides):
            a = math.tau*i/sides
            vertices.append(centre+p[3]*(math.cos(a)*axis+math.sin(a)*up))
        if k:
            for i in range(sides):
                a, b = sides*k+i, sides*k+(i+1) % sides
                faces.append((a-sides, b-sides, b, a))
    faces.extend([list(reversed(range(sides))), list(range(len(vertices)-sides, len(vertices)))])
    return make(name, vertices, faces, mat, smooth)


def oval(name, centre, radii, mat, segments=12):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=segments, ring_count=8, location=centre)
    obj = bpy.context.object
    obj.name = name
    obj.scale = radii
    obj.data.materials.append(mat)
    for p in obj.data.polygons:
        p.use_smooth = True
    return obj


def banana(level, m):
    sweep("Peel", [(-.105,0,.055,.005),(-.096,0,.042,.011),(-.08,0,.027,.017),
          (-.05,0,.017,.02),(-.016,0,.014,.021),(.018,0,.017,.021),
          (.049,0,.027,.019),(.073,0,.043,.016),(.088,0,.064,.012),
          (.092,0,.08,.008),(.096,0,.097,.009)], m("Ochre"), 8, False)
    sweep("Cut stalk", [(.095,0,.094,.0092),(.097,0,.1,.009)], m("Umber"))
    sweep("Blossom", [(-.109,0,.059,.004),(-.103,0,.052,.006)], m("Umber"))


def water(level, m):
    # A single stylized drop touching two concentric ripples.
    loft("Drop", [(.012,.006,.006),(.016,.019,.019),(.029,.032,.032),
         (.043,.036,.036),(.057,.034,.034),(.076,.025,.025),
         (.097,.012,.012,.002),(.122,.0007,.0007,.006)], m("River"), 24)
    loft("Pool", [(0,.07,.056),(.004,.085,.068),(.008,.08,.064),
         (.009,.058,.046),(.014,.024,.018)], m("River"), 36)
    for r in [.046,.072]:
        bpy.ops.mesh.primitive_torus_add(major_radius=r, minor_radius=.002,
            major_segments=36, minor_segments=6, location=(0,0,.009 if r>.05 else .011))
        ring = bpy.context.object
        ring.name = "Ripple"
        ring.scale.y = .8
        ring.data.materials.append(m("Paper"))
    oval("Glint", (-.011,-.030,.056), (.005,.003,.009), m("Paper"))


def tea(level, m):
    # Revolve a cross-section back down the inner wall.
    loft("Porcelain", [(0,.027,.027),(.009,.027,.027),(.014,.037,.037),
         (.024,.045,.045),(.053,.054,.054),(.059,.057,.057),
         (.059,.053,.053),(.05,.05,.05),(.022,.039,.039),(.015,.025,.025)],
         m("Paper"), 32)
    for z, r in [(.058,.056),(.013,.036),(.047,.0525)]:
        bpy.ops.mesh.primitive_torus_add(major_radius=r, minor_radius=.0017,
            major_segments=32, minor_segments=6, location=(0,0,z))
        bpy.context.object.name = "Glaze band"
        bpy.context.object.data.materials.append(m("Jade"))
    loft("Brew", [(.044,.049,.049),(.05,.0504,.0504)], m("Amber"), 32)
    for x, y, angle in [(-.013,.007,.7),(.012,-.009,-.4)]:
        leaf = oval("Tea leaf", (x,y,.0503), (.015,.005,.0018), m("Jade"))
        leaf.rotation_euler.z = angle


def chair(level, m):
    def plank(name, xyz, width, depth, height, role, edge):
        bpy.ops.mesh.primitive_cube_add(size=1, location=xyz)
        o = bpy.context.object
        o.name = name
        o.dimensions = (width, depth, height)
        bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
        o.data.materials.append(m(role))
        mod = o.modifiers.new("Soft edge", 'BEVEL')
        mod.width, mod.segments = edge, 3
        bpy.ops.object.modifier_apply(modifier=mod.name)
    plank("Seat", (0,0,.44), .45,.43,.052,"Umber",.016)
    plank("Woven cane", (0,0,.467), .37,.35,.009,"Bamboo",.004)
    for side in [-1,1]:
        x = .181*side
        for end in [-1,1]:
            sections = [(0,.017,.017,x*1.09,end*.191),(.41,.023,.023,x,end*.17),
                        (.428,.023,.023,x,end*.17)]
            if end == 1:
                sections.extend([(.65,.02,.02,x,.197),(.858,.023,.023,x,.228)])
            loft("Post", sections, m("Umber"), 12)
        plank("Apron", (x,0,.396), .027,.34,.052,"Umber",.005)
    plank("Rail", (0,-.17,.396), .36,.025,.05,"Umber",.005)
    plank("Crest", (0,.228,.843), .48,.061,.063,"Umber",.021)
    loft("Curved splat", [(.455,.076,.013,0,.18),(.53,.055,.012,0,.185),
         (.65,.044,.014,0,.19),(.74,.057,.013,0,.203),
         (.825,.091,.016,0,.226)], m("Bamboo"), 16)


def pet(level, m, dog):
    coat = m("Bamboo" if dog else "Ochre")
    dark, white, ink = m("Umber"), m("Paper"), m("Ink")
    loft("Body", [(.013,.064,.075,0,.02),(.04,.078,.088,0,.025),
         (.096,.067,.081,0,.025),(.165,.059,.057,0,-.003),
         (.205,.052,.047,0,-.012)], coat)
    oval("Bib", (0,-.052,.123), (.044,.022,.066), white)
    oval("Head", (0,-.025,.232), (.098,.084,.084), coat, 24)
    for s in [-1,1]:
        oval("Haunch", (s*.06,.025,.059), (.041,.061,.055), coat)
        oval("Hind paw", (s*.078,-.004,.019), (.027,.042,.019), coat)
        loft("Foreleg", [(.012,.019,.018,s*.032,-.062),
             (.053,.019,.021,s*.034,-.054),(.128,.025,.023,s*.038,-.034)], coat,12)
        oval("Paw", (s*.033,-.071,.017), (.024,.033,.017), white)
        if dog:
            loft("Folded ear", [(.157,.009,.012,s*.101,-.04),(.171,.027,.032,s*.109,-.037),
                 (.21,.033,.039,s*.11,-.026),(.264,.023,.04,s*.099,-.021),
                 (.294,.017,.025,s*.074,-.018),(.297,.01,.013,s*.068,-.015)], dark, 14)
        else:
            loft("Ear", [(.258,.043,.033,s*.059,-.018),(.294,.031,.022,s*.066,-.016),
                 (.352,.003,.003,s*.085,-.013)], coat,12)
            loft("Inner ear", [(.283,.022,.005,s*.067,-.041),
                 (.336,.002,.001,s*.082,-.022)], dark,10)
        oval("Eye", (s*.042,-.1,.239), (.011,.008,.014), ink)
        oval("Catchlight", (s*.042-.003,-.107,.244), (.003,.002,.003), white,8)
        if not dog:
            oval("Cheek", (s*.014,-.102,.211), (.021,.012,.015), white)
    if dog:
        oval("Muzzle", (0,-.11,.207), (.054,.048,.037), white,16)
        oval("Nose", (0,-.151,.222), (.021,.015,.014), ink)
        oval("Tongue", (0,-.132,.178), (.014,.009,.021), m("Cinnabar"))
        sweep("Tail", [(.044,.068,.052,.019),(.103,.10,.078,.026),
              (.14,.102,.127,.03),(.157,.093,.183,.016),(.155,.089,.205,.002)], coat)
    else:
        oval("Nose", (0,-.114,.219), (.009,.006,.006), dark)
        for x in [-.024,0,.024]:
            sweep("Forehead stripe", [(x,-.034,.315-abs(x)*.15,.007),
                  (x,-.066,.302-abs(x)*.15,.007),(x,-.093,.28-abs(x)*.15,.001)], dark)
        sweep("Curled tail", [(.039,.06,.042,.016),(.112,.062,.043,.016),
             (.145,.055,.062,.015),(.159,.042,.11,.014),(.15,.037,.147,.013),
             (.133,.031,.158,.012),(.118,.026,.151,.011),(.113,.025,.135,.005)], coat)
