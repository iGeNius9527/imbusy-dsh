"""Rebuild the original miniature illustrations with Blender 5 in background mode.
Usage: blender -b -t 6 -P scripts/render-world.py [-- order-hub pay-guard ...]
This is an art source, not a build or runtime dependency.
"""
import bpy, math, os, sys
from mathutils import Vector
from math import pi, sin, cos
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '../src/client/desk/art'))
os.makedirs(ROOT, exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.render.engine='CYCLES'
scene.cycles.samples=32
scene.cycles.use_denoising=True
scene.cycles.max_bounces=6
scene.render.film_transparent=True
scene.render.resolution_percentage=100
scene.render.image_settings.file_format='WEBP'
scene.render.image_settings.quality=95
scene.render.image_settings.color_mode='RGBA'
scene.view_settings.view_transform='AgX'
scene.view_settings.look='AgX - Medium High Contrast'
scene.view_settings.exposure=-0.55
scene.world=bpy.data.worlds.new("Softbox")
scene.world.use_nodes=True
scene.world.node_tree.nodes['Background'].inputs[0].default_value=(0.80,0.87,1.,1.)
scene.world.node_tree.nodes['Background'].inputs[1].default_value=.80
bpy.ops.object.camera_add()
cam = scene.camera = bpy.context.object
cam.data.type='ORTHO'
def camera(pos, target, scale, w, h):
    scene.render.resolution_x=w
    scene.render.resolution_y=h
    cam.location=pos
    cam.rotation_euler=(Vector(target)-Vector(pos)).to_track_quat('-Z','Y').to_euler()
    cam.data.ortho_scale=scale
def lamp(pos, power, size, color):
    bpy.ops.object.light_add(type='AREA',location=pos)
    obj=bpy.context.object
    obj.data.energy=power
    obj.data.color=color
    obj.data.shape='DISK'
    obj.data.size=size
    obj.rotation_euler=(Vector((0,0,1))-Vector(pos)).to_track_quat('-Z','Y').to_euler()
lamp((-4,-6,9),1080,5,(1,0.94,0.85))
lamp((4,3,7),900,4,(0.80,0.89,1.))
lamp((2,-4,1),80,4,(1,1,1))
mats={}
def mat(s):
    if s in mats:return mats[s]
    m=mats[s]=bpy.data.materials.new(s)
    m.use_nodes=True
    shader=m.node_tree.nodes['Principled BSDF']
    shader.inputs['Base Color'].default_value=tuple((int(s[i:i+2],16)/255.)**2.2 for i in [0,2,4])+(1,)
    shader.inputs['Roughness'].default_value=0.30
    if s==silver: shader.inputs['Metallic'].default_value=0.60
    return m
white='FCFCFF'; pale='DCE6FB'; silver='A7B6CB'; dark='183455'; black='1B2435'
glass='225593'; sky='55B8FF'; aqua='17ADAC'; mint='43D7C4'; cobalt='1953E4'; blue='3082FF'
yellow='FFAD13'; orange='FF6918'; coral='E43239'; rose='FF6D69'; sand='E79944'
purple='7950E6'; lilac='AD92FF'; green='48C55B'; forest='13886B'
def finish(c,r=(0,0,0),bevel=0,smooth=True):
    o=bpy.context.object
    o.rotation_euler=r
    o.data.materials.append(mat(c))
    if smooth:
        for p in o.data.polygons: p.use_smooth=True
    if bevel:
        m=o.modifiers.new('Rounded edges','BEVEL')
        m.width=bevel
        m.segments=4
        m.harden_normals=True
        o.modifiers.new('Face normals','WEIGHTED_NORMAL')
    return o
def box(p,d,c,b=.04,r=(0,0,0)):
    bpy.ops.mesh.primitive_cube_add(size=1,location=p)
    bpy.context.object.dimensions=d
    bpy.ops.object.transform_apply(location=False,rotation=False,scale=True)
    return finish(c,r,min(b,min(d)*.495),False)
def dot(p,d,c,r=(0,0,0)):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=32,ring_count=20,radius=1,location=p)
    bpy.context.object.scale=(d,d,d) if isinstance(d,(float,int)) else d
    return finish(c,r)
def cyl(p,rad,h,c,r=(0,0,0),b=.02):
    bpy.ops.mesh.primitive_cylinder_add(vertices=48,radius=rad,depth=h,location=p)
    return finish(c,r,min(b,h*.45,rad*.45))
def ring(p,rad,th,c,r=(pi/2,0,0)):
    bpy.ops.mesh.primitive_torus_add(major_radius=rad,minor_radius=th,location=p,major_segments=48,minor_segments=14)
    return finish(c,r)
def line(a,b,rad,c):
    v=Vector(a)-Vector(b)
    cyl((Vector(a)+Vector(b))*.5,rad,v.length,c,v.to_track_quat('Z','Y').to_euler())
def tree(x,y,s=1):
    cyl((x,y,.28*s),.067*s,.54*s,'96684A')
    dot((x,y,.72*s),(.32*s,.32*s,.49*s),forest)
    dot((x-.065*s,y-.05*s,.88*s),(.29*s,.29*s,.38*s),green)
def parcel(x,y,z=0,s=1):
    box((x,y,z+.29*s),(.74*s,.67*s,.58*s),sand,.045*s)
    box((x,y,z+.30*s),(.155*s,.68*s,.59*s),'FFD68D')
    box((x+.20*s,y-.338*s,z+.36*s),(.17*s,.018*s,.13*s),white)
def base(c):
    box((0,0,-.16),(4.55,4.12,.34),c,.165)
    box((0,0,-.015),(4.56,4.13,.17),pale,.08)
    box((0,0,.048),(4.48,4.06,.11),white,.053)
def shop():
    base(coral)
    box((0,.32,1.19),(3.25,2.37,2.3),'FFEDDE',.14)
    box((0,.32,2.36),(3.53,2.62,.26),coral,.105)
    box((0,.34,2.49),(3.18,2.26,.075),rose)
    box((.8,-.88,.94),(.85,.16,1.79),dark)
    box((.8,-.985,.98),(.68,.065,1.57),sky)
    dot((.58,-1.04,.85),.064,yellow)
    box((-.63,-.93,1.04),(1.53,.17,1.33),glass,.085)
    for x in [-1.0,-.26]:box((x,-1.03,1.15),(.68,.10,.97),sky)
    box((-.63,-1.06,.36),(1.68,.38,.16),coral)
    for y in [-.27,.48,1.05]: box((1.626,y,1.38),(.10,.4,1.1),glass)
    for i in range(9):
        c=coral if i%2==0 else white
        x=(i-4)*.38
        box((x,-1.105,2.09),(.389,.98,.17),c,.05,(.48,0,0))
        cyl((x,-1.496,1.88),.19,.17,c,(pi/2,0,0))
    box((0,-.18,2.78),(1.1,.56,.92),coral,.13)
    ring((0,-.18,3.27),.245,.068,white)
    tree(1.82,1.19,1.08); tree(-1.85,-1.36,.82)
    parcel(1.58,-1.34,.1,.97); parcel(1.04,-1.73,.1,.66)
def bank():
    base(blue)
    box((0,-.05,.23),(3.6,3.31,.25),pale)
    box((0,.04,.44),(3.38,2.88,.22),white)
    box((0,.31,1.28),(2.95,1.76,1.87),glass)
    for x in [-1.28,-.455,.455,1.28]:
        cyl((x,-1.02,1.34),.213,1.71,white)
        for z in [.62,2.07]:box((x,-1.02,z),(.58,.58,.2),pale)
    for y in [-.22,.48,1.05]:
        box((1.475,y,1.37),(.14,.34,1.60),white)
    box((0,.02,2.22),(3.47,2.85,.28),white)
    bpy.ops.mesh.primitive_cylinder_add(vertices=3,radius=1,depth=2.88,location=(0,0,2.625))
    o=bpy.context.object
    o.scale=(1.97,.68,1)
    bpy.ops.object.transform_apply(location=False,rotation=False,scale=True)
    finish(cobalt,(pi/2,0,0),.055,False)
    for x,sign in [(-.9,-1),(.9,1)]:
        box((x,0,2.86),(2.19,3.08,.155),blue,.06,(0,.49*sign,0))
    cyl((0,-1.535,2.735),.35,.12,yellow,(pi/2,0,0))
    ring((0,-1.61,2.735),.239,.037,'FFDE67')
    for x in [-1.88,1.88]:tree(x,-.54,.86)
def warehouse(stock):
    c,d=(aqua,mint) if stock else (orange,yellow)
    base(c)
    box((-.11,.40,1.13),(3.30,2.31,2.13),white,.095)
    box((-.11,.40,2.22),(3.58,2.58,.30),c,.10)
    for i in range(8):
        box((-1.53+i*.407,.40,2.38),(.14,2.30,.08),d)
    for y in [-.39,.22,.83,1.34]:
        box((1.56,y,1.16),(.13,.35,.78),glass)
        box((1.604,y,1.16),(.08,.37,.084),white)
    if stock:
        box((-.10,-.81,1.03),(2.80,.18,1.91),dark)
        for z in [.18,.76,1.34,1.9]:
            box((-.10,-.94,z),(2.82,.40,.085),aqua)
            if z<1.8:
                for x in [-1.14,-.51,.17,.87]:parcel(x,-.97,z+.05,.776)
        for x in [-.78,.59]:box((x,-1.13,1.04),(.10,.11,1.84),mint)
        box((-.98,.49,2.51),(.80,.74,.20),white)
    else:
        box((-.64,-.80,.98),(1.82,.23,1.72),dark)
        for i in range(4):box((-.64,-.96,1.83-.18*i),(1.87,.15,.18),silver)
        box((.95,-.80,.99),(.69,.18,1.75),c)
        box((.95,-.91,1.32),(.51,.12,.56),glass)
        box((-.05,-1.27,.31),(.74,1.51,.31),dark)
        for i in range(9):
            cyl((-.05,-.63-.16*i,.46),.064,.78,silver,(0,pi/2,0))
        parcel(-.05,-1.34,.51,.81)
        for i in [0,1]:box((.26+i*.59,.58,2.55),(.53,.87,.31),white)
    tree(1.87,1.25,.94)
    parcel(1.42,-1.32,.10,1);parcel(.87,-1.58,.1,.65);parcel(1.42,-1.32,.69,.75)
    parcel(-1.51,-1.51,.1,.94)
def courier():
    base(yellow)
    box((.06,.01,.55),(3.90,1.77,.45),dark,.14)
    box((-.91,.01,1.59),(2.24,1.90,1.99),yellow,.19)
    box((1.18,0,1.22),(1.61,1.79,1.6),yellow,.24)
    box((1.23,0,1.62),(1.49,1.824,.675),dark,.16)
    box((1.28,0,1.995),(1.23,1.67,.11),yellow)
    box((1.83,0,1.08),(.55,1.87,.68),yellow,.175)
    box((2.02,0,.66),(.25,1.96,.28),pale)
    box((2.11,0,1.02),(.10,.89,.29),dark)
    for x in [-1.24,1.23]:
        for y in [-.86,.86]:
            cyl((x,y,.54),.465,.32,black,(pi/2,0,0),.085)
            cyl((x,y*1.19,.54),.242,.12,pale,(pi/2,0,0))
    for s in [-1,1]:
        box((2.105,.67*s,1.045),(.087,.37,.25),white,.04)
        box((-.75,-.959,1.67+s*.145),(.67,.10,.195),white,.065,(0,s*.61,0))
    box((-1.27,-.97,1.67),(.60,.10,.18),white,.075)
    for x in [-1.64,-.79]:parcel(x,-1.5,.1,1)
    parcel(-1.36,-1.49,.69,.78)
    tree(-1.62,1.55,1.19)
def notice():
    base(purple)
    box((-.29,.52,1.56),(2.16,.48,3.34),dark,.227)
    box((-.29,.25,1.56),(1.98,.145,3.16),purple,.07)
    box((-.29,.155,3),(.69,.087,.14),dark,.059)
    for i in range(2):box((-.31,.13,2.56-.29*i),(1.44,.1,.15),lilac)
    box((.16,-.67,1.05),(2.83,.65,1.89),lilac,.19)
    box((.16,-1.018,1.08),(2.64,.108,1.68),white,.05)
    for s in [-1,1]:
        line((.16,-1.101,1.047),(.16+1.31*s,-1.11,1.91),.083,purple)
        line((.16,-1.09,1.25),(.16+1.31*s,-1.09,.29),.035,pale)
    dot((.95,-.16,2.89),(.626,.304,.626),coral)
    box((.95,-.47,2.89),(.155,.081,.615),white)
    tree(-1.79,-.53,1.025); tree(1.78,.86,.84)
def video():
    base(rose)
    box((-.44,.66,1.40),(2.73,1.03,1.96),dark,.15)
    cyl((.97,.66,1.39),.69,.70,coral,(0,pi/2,0))
    cyl((1.36,.66,1.39),.51,.11,glass,(0,pi/2,0))
    for x in [-1.14,.19]:
        cyl((x,.66,2.67),.63,.76,black,(pi/2,0,0))
        for a in range(5):
            cyl((x+.37*sin(a*1.257),.26,2.67+.37*cos(a*1.257)),.14,.09,silver,(pi/2,0,0))
    for x,c in [(-.91,coral),(.85,sky)]:
        cyl((x,-.97,.79),.55,1.34,c,b=.10)
        ring((x,-.97,1.45),.493,.058,white,(0,0,0))
        cyl((x,-.97,1.45),.45,.04,'793A26')
        ring((x+.51,-.97,.83),.30,.09,c)
def software():
    base(cobalt)
    box((0,.21,1.61),(3.87,.52,2.84),dark,.206)
    box((0,-.08,1.61),(3.51,.11,2.48),glass,.05)
    for x,c in [(-1.42,coral),(-1.1,yellow),(-.78,mint)]: dot((x,-.17,2.53),.102,c)
    for k in [-1,1]:
        for j in [-1,1]:
            line((.67*k,-.18,1.46+.48*j),(1.21*k,-.18,1.46),.092,white)
    line((-.25,-.18,.81),(.25,-.18,2.14),.095,mint)
    box((0,-.84,.22),(3.91,1.52,.25),silver,.102)
    for i in range(3):
        for j in range(10):
            box((j*.342-1.55,-.43-.30*i,.37),(.29,.234,.07),dark)
    box((0,-1.34,.38),(1.62,.23,.07),dark)
    dot((1.6,-.53,2.52),(.58,.34,.58),aqua)
    line((1.33,-.864,2.52),(1.53,-.864,2.32),.084,white)
    line((1.53,-.864,2.32),(1.87,-.864,2.76),.084,white)
def clear():
    for o in list(scene.objects):
        if o.type=='MESH': bpy.data.objects.remove(o,do_unlink=True)
    mats.clear()
    bpy.ops.outliner.orphans_purge(do_recursive=True)
def save(name):
    scene.render.filepath=os.path.join(ROOT,name+'.webp')
    bpy.ops.render.render(write_still=True)
    clear()
requested = sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else []
camera((7.2,-10.5,8.35),(0,0,1.13),6.81,480,408)
for name,fn in [('order-hub',shop),('pay-guard',bank),('pick-wave',lambda:warehouse(False)),('stock-hold',lambda:warehouse(True)),('ship-notice',notice),('label-desk',courier),('order-service',software),('store-video',video)]:
    if not requested or name in requested:
        fn()
        save(name)

# Portraits use the same material and lighting as the miniature world.
def person(n):
    i=n%8
    tone=['F1B083','FFCAA1','F8B488','CA8866','FFCEA4','ECA77D','FFC999','EFAF80'][i]
    hair=['212643','422538','664537','282035','25263A','392339','A94B29','151D35'][(i+3*(n//8))%8]
    shirt=[orange,blue,aqua,coral,lilac,green,yellow,cobalt,rose,purple,forest,black,'F5AD35',aqua,blue,coral][n%16]
    long=n in [0,2,5,7,9,11,14,15,17,18,20,22]
    dot((0,.02,-1.14),(1.02,.64,.73),shirt)
    cyl((0,0,-.59),.25,.63,tone)
    ring((0,0,-.56),.334,.075,shirt,(0,0,0))
    dot((0,0,0),(.765,.683,.838),tone)
    dot((0,.045,.32),(.86,.74,.738),hair)
    for k in [-1,1]:
        dot((.734*k,0,-.016),(.142,.124,.206),tone)
        dot((.721*k,-.11,.286),(.098,.256,.326),hair)
        dot((.295*k,-.637,.01),(.057,.05,.095),black)
        dot((.284*k,-.682,.044),.017,white)
        dot((.292*k,-.618,.201),(.134,.045,.037),hair,(0,k*.085,0))
        dot((.433*k,-.549,-.145),(.101,.032,.05),'EE8B73',(0,0,k*.58))
        if long:
            dot((.67*k,.19,-.04),(.289,.56,.864),hair,(0,-k*.083,0))
            dot((.758*k,-.20,-.17),.086,yellow)
        if i in (1,4,7):
            ring((.307*k,-.715,.02),.216,.035,dark)
    if i in (1,4,7):line((-.113,-.714,.036),(.113,-.714,.036),.033,dark)
    dot((0,-.671,-.102),(.081,.106,.076),tone)
    for j in range(10):
        a,b=(j-5)*.032,(j-4)*.032
        line((a,-.637,-.313+1.4*a*a),(b,-.637,-.313+1.4*b*b),.024,'672D39')
    if n%3==0:
        for k in [-1,1]:dot((.38*k,-.451,.637),(.52,.254,.271),hair,(0,k*.50,0))
    elif n%3==1:
        for k in range(5):dot((k*.279-.54,-.493,.602+.115*sin(k*.835)),(.277,.269,.259),hair)
    else:
        dot((-.205,-.474,.649),(.679,.295,.298),hair,(0,-.352,0))
        dot((.52,-.383,.613),(.335,.281,.204),hair,(0,.647,0))
    if long and i in [0,1,2,6]:
        dot((.406,.125,.965),.344,hair)
        dot((.527,-.475,.61),(.198,.086,.077),shirt,(0,.65,0))
    if n in [3,6,10,13,16,21]:
        dot((0,0,.683),(.896,.793,.552),shirt)
        dot((0,-.633,.681),(.845,.645,.108),shirt,(.138,0,0))
        cyl((0,-.757,.933),.126,.057,white,(pi/2,0,0))
    if n in [4,8,13,19]:
        for k in [-1,1]:dot((.088*k,-.676,-.217),(.146,.036,.054),hair,(0,k*.251,0))
scene.cycles.samples=18
for n in range(24):
    if not requested or 'people' in requested:
        camera(((1 if n%2 else -1)*1.73,-9,1.2),(0,0,.12),2.52,128,128)
        person(n)
        save('person-'+str(n))
