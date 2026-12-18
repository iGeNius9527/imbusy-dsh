"""Rebuild the miniature architectural dioramas and 3D character portraits with Blender 5 Cycles.
Usage: blender -b --factory-startup -t 6 -P scripts/render-world.py [-- order-hub pay-guard ... people]
This is an art source, not a build or runtime dependency.
"""
import bpy, math, os, sys
from mathutils import Vector
from math import pi, sin, cos

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '../src/client/desk/art'))
os.makedirs(ROOT, exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True)

scene = bpy.context.scene
scene.render.engine = 'CYCLES'
scene.cycles.samples = 64
scene.cycles.use_denoising = True
scene.cycles.max_bounces = 8
scene.cycles.glossy_bounces = 4
scene.cycles.transmission_bounces = 6
scene.render.film_transparent = True
scene.render.resolution_percentage = 100
scene.render.image_settings.file_format = 'WEBP'
scene.render.image_settings.quality = 92
scene.render.image_settings.color_mode = 'RGBA'
scene.view_settings.view_transform = 'AgX'
scene.view_settings.look = 'AgX - Medium High Contrast'
scene.view_settings.exposure = -0.42

# Enable Apple Metal GPU acceleration when available, falling back cleanly to CPU.
try:
    prefs = bpy.context.preferences.addons['cycles'].preferences
    for backend in ('METAL', 'CUDA', 'OPTIX', 'HIP'):
        try:
            prefs.compute_device_type = backend
            prefs.get_devices()
            if any(d.type == backend for d in prefs.devices):
                for d in prefs.devices:
                    d.use = True
                scene.cycles.device = 'GPU'
                break
        except Exception:
            continue
except Exception:
    pass

world = bpy.data.worlds.new('StudioWorld')
scene.world = world
world.use_nodes = True
bg = next(n for n in world.node_tree.nodes if n.type == 'BACKGROUND')
bg.inputs[0].default_value = (0.84, 0.90, 1.0, 1.0)
bg.inputs[1].default_value = 0.88

bpy.ops.object.camera_add()
cam = scene.camera = bpy.context.object
cam.data.type = 'ORTHO'


def camera(pos, target, scale, w, h):
    scene.render.resolution_x = w
    scene.render.resolution_y = h
    cam.location = pos
    cam.rotation_euler = (Vector(target) - Vector(pos)).to_track_quat('-Z', 'Y').to_euler()
    cam.data.ortho_scale = scale


def lamp(pos, power, size, color, aim=(0, 0, 1)):
    bpy.ops.object.light_add(type='AREA', location=pos)
    obj = bpy.context.object
    obj.data.energy = power
    obj.data.color = color
    obj.data.shape = 'DISK'
    obj.data.size = size
    obj.rotation_euler = (Vector(aim) - Vector(pos)).to_track_quat('-Z', 'Y').to_euler()


# Three-point studio softbox + cool rim light for crisp dimensional separation
lamp((-4.4, -6.2, 9.4), 1150, 5.4, (1.0, 0.95, 0.88))
lamp((4.6, 3.2, 7.2), 860, 4.4, (0.80, 0.89, 1.0))
lamp((-3.8, 5.2, 5.5), 420, 3.6, (0.90, 0.95, 1.0))
lamp((2.0, -4.4, 1.2), 95, 4.2, (1.0, 0.98, 0.96))

white = 'FCFDFF'
ivory = 'FFF4E8'
pale = 'DFE8FA'
slate = '26334D'
silver = 'B4C2D6'
chrome = 'DCE5F2'
dark = '162944'
obsidian = '0F1726'
black = '182030'
glass = '1E4E8C'
sky = '5CC0FF'
aqua = '14A8A8'
mint = '45DFC8'
cobalt = '1D56E8'
blue = '3282FF'
yellow = 'FFB11A'
gold = 'F6C445'
warm_glow = 'FFE3A8'
orange = 'FF6B1A'
coral = 'E83842'
rose = 'FF726F'
sand = 'E29849'
kraft = 'D4883E'
tape = 'FFE09E'
purple = '7A52EB'
lilac = 'B39BFF'
green = '3CCB66'
forest = '128568'
terracotta = 'B86B4B'
asphalt = '232D3F'

mats = {}


def srgb_to_linear(hex_code):
    return tuple((int(hex_code[i : i + 2], 16) / 255.0) ** 2.2 for i in (0, 2, 4))


def set_in(node, name, val):
    if name in node.inputs:
        node.inputs[name].default_value = val


def mat(s, kind='arch'):
    key = f'{s}:{kind}'
    if key in mats:
        return mats[key]
    m = mats[key] = bpy.data.materials.new(key)
    m.use_nodes = True
    shader = next(n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')
    rgb = srgb_to_linear(s)
    set_in(shader, 'Base Color', rgb + (1.0,))

    if kind == 'metal':
        set_in(shader, 'Metallic', 0.84)
        set_in(shader, 'Roughness', 0.22)
    elif kind == 'glass':
        set_in(shader, 'Roughness', 0.06)
        set_in(shader, 'Transmission Weight', 0.28)
        set_in(shader, 'Coat Weight', 0.90)
        set_in(shader, 'Coat Roughness', 0.04)
        set_in(shader, 'IOR', 1.50)
    elif kind == 'gloss':
        set_in(shader, 'Roughness', 0.16)
        set_in(shader, 'Coat Weight', 0.60)
        set_in(shader, 'Coat Roughness', 0.08)
    elif kind == 'glow':
        set_in(shader, 'Roughness', 0.20)
        set_in(shader, 'Emission Color', rgb + (1.0,))
        set_in(shader, 'Emission Strength', 1.85)
    elif kind == 'soft_glow':
        set_in(shader, 'Roughness', 0.25)
        set_in(shader, 'Emission Color', rgb + (1.0,))
        set_in(shader, 'Emission Strength', 0.85)
    elif kind == 'skin':
        set_in(shader, 'Roughness', 0.46)
        set_in(shader, 'Subsurface Weight', 0.36)
        set_in(shader, 'Subsurface Scale', 0.055)
        set_in(shader, 'Subsurface Radius', (1.0, 0.46, 0.30))
        set_in(shader, 'Coat Weight', 0.05)
    elif kind == 'fabric':
        set_in(shader, 'Roughness', 0.68)
        set_in(shader, 'Sheen Weight', 0.48)
        set_in(shader, 'Sheen Roughness', 0.42)
    elif kind == 'hair':
        set_in(shader, 'Roughness', 0.38)
        set_in(shader, 'Anisotropic', 0.30)
        set_in(shader, 'Coat Weight', 0.14)
        set_in(shader, 'Coat Roughness', 0.24)
    elif kind == 'rubber':
        set_in(shader, 'Roughness', 0.72)
    else:
        if s in (silver, chrome):
            set_in(shader, 'Metallic', 0.68)
            set_in(shader, 'Roughness', 0.24)
        elif s == glass:
            set_in(shader, 'Roughness', 0.08)
            set_in(shader, 'Coat Weight', 0.80)
        else:
            set_in(shader, 'Roughness', 0.36)
            set_in(shader, 'Coat Weight', 0.10)
            set_in(shader, 'Coat Roughness', 0.22)
    return m


def finish(c, r=(0, 0, 0), bevel=0, smooth=True, kind='arch'):
    o = bpy.context.object
    o.rotation_euler = r
    o.data.materials.append(mat(c, kind))
    if smooth:
        for p in o.data.polygons:
            p.use_smooth = True
    if bevel:
        mod = o.modifiers.new('Rounded edges', 'BEVEL')
        mod.width = bevel
        mod.segments = 4
        mod.harden_normals = True
        o.modifiers.new('Face normals', 'WEIGHTED_NORMAL')
    return o


def box(p, d, c, b=0.04, r=(0, 0, 0), kind='arch'):
    bpy.ops.mesh.primitive_cube_add(size=1, location=p)
    bpy.context.object.dimensions = d
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    return finish(c, r, min(b, min(d) * 0.495), False, kind)


def dot(p, d, c, r=(0, 0, 0), kind='arch'):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=36, ring_count=24, radius=1, location=p)
    bpy.context.object.scale = (d, d, d) if isinstance(d, (float, int)) else d
    return finish(c, r, 0, True, kind)


def cyl(p, rad, h, c, r=(0, 0, 0), b=0.02, kind='arch', verts=48):
    bpy.ops.mesh.primitive_cylinder_add(vertices=verts, radius=rad, depth=h, location=p)
    return finish(c, r, min(b, h * 0.45, rad * 0.45), True, kind)


def ring(p, rad, th, c, r=(pi / 2, 0, 0), kind='arch'):
    bpy.ops.mesh.primitive_torus_add(
        major_radius=rad, minor_radius=th, location=p, major_segments=52, minor_segments=16
    )
    return finish(c, r, 0, True, kind)


def line(a, b, rad, c, kind='arch'):
    v = Vector(a) - Vector(b)
    return cyl(
        (Vector(a) + Vector(b)) * 0.5,
        rad,
        v.length,
        c,
        v.to_track_quat('Z', 'Y').to_euler(),
        min(0.015, rad * 0.35),
        kind,
    )


def tree(x, y, s=1.0):
    # Ceramic planter pot + soil rim + sculpted layered canopy
    cyl((x, y, 0.14 * s), 0.19 * s, 0.22 * s, terracotta, b=0.03 * s)
    ring((x, y, 0.24 * s), 0.18 * s, 0.032 * s, white, (0, 0, 0))
    cyl((x, y, 0.38 * s), 0.062 * s, 0.42 * s, '7D533B')
    dot((x, y, 0.78 * s), (0.33 * s, 0.33 * s, 0.48 * s), forest)
    dot((x - 0.075 * s, y - 0.06 * s, 0.95 * s), (0.27 * s, 0.27 * s, 0.36 * s), green)
    dot((x + 0.08 * s, y + 0.05 * s, 0.68 * s), (0.21 * s, 0.21 * s, 0.26 * s), mint)


def parcel(x, y, z=0.0, s=1.0):
    box((x, y, z + 0.29 * s), (0.74 * s, 0.67 * s, 0.58 * s), sand, 0.048 * s)
    box((x, y, z + 0.30 * s), (0.15 * s, 0.682 * s, 0.592 * s), tape, 0.018 * s)
    box((x + 0.19 * s, y - 0.34 * s, z + 0.37 * s), (0.19 * s, 0.02 * s, 0.14 * s), white, 0.008 * s)
    box((x + 0.19 * s, y - 0.348 * s, z + 0.35 * s), (0.12 * s, 0.012 * s, 0.03 * s), dark, 0.004 * s)


def base(c, pad_color=white):
    box((0, 0, -0.17), (4.60, 4.16, 0.34), c, 0.17, kind='gloss')
    box((0, 0, -0.02), (4.58, 4.14, 0.17), pale, 0.085)
    box((0, 0, 0.052), (4.46, 4.02, 0.11), pad_color, 0.055)


def shop():
    base(coral)
    # Main boutique building with cornice & rooftop parapet
    box((0, 0.32, 1.20), (3.28, 2.38, 2.32), ivory, 0.13)
    box((0, 0.32, 2.38), (3.56, 2.64, 0.25), coral, 0.10, kind='gloss')
    box((0, 0.34, 2.52), (3.22, 2.28, 0.08), rose, 0.03)
    # Framed boutique door with warm glass & brass handle
    box((0.82, -0.88, 0.96), (0.88, 0.17, 1.82), dark, 0.04)
    box((0.82, -0.96, 0.99), (0.70, 0.05, 1.60), warm_glow, 0.02, kind='soft_glow')
    box((0.82, -0.99, 0.99), (0.70, 0.03, 1.60), sky, 0.01, kind='glass')
    dot((0.57, -1.04, 0.88), 0.065, gold, kind='metal')
    box((0.82, -1.16, 0.115), (0.86, 0.36, 0.035), coral, 0.015)
    # Warm illuminated storefront display window
    box((-0.64, -0.92, 1.06), (1.56, 0.18, 1.36), dark, 0.07)
    for x in (-1.01, -0.27):
        box((x, -0.99, 1.15), (0.67, 0.05, 0.98), warm_glow, 0.02, kind='soft_glow')
        box((x, -1.03, 1.15), (0.67, 0.04, 0.98), sky, 0.015, kind='glass')
    box((-0.64, -1.07, 0.37), (1.72, 0.40, 0.16), coral, 0.05, kind='gloss')
    # Side windows with warm glow
    for y in (-0.27, 0.48, 1.08):
        box((1.63, y, 1.38), (0.11, 0.42, 1.12), dark, 0.03)
        box((1.67, y, 1.38), (0.04, 0.34, 0.98), sky, 0.01, kind='glass')
    # Striped scalloped awning + brushed metal bar
    cyl((0, -0.88, 2.28), 0.038, 3.38, chrome, (0, pi / 2, 0), kind='metal')
    for i in range(9):
        c = coral if i % 2 == 0 else white
        x = (i - 4) * 0.38
        box((x, -1.12, 2.10), (0.386, 0.98, 0.16), c, 0.048, (0.48, 0, 0), kind='gloss')
        cyl((x, -1.51, 1.89), 0.188, 0.16, c, (pi / 2, 0, 0), kind='gloss')
    # Rooftop boutique shopping-bag sign
    box((0, -0.16, 2.82), (1.14, 0.56, 0.94), coral, 0.14, kind='gloss')
    box((0, -0.445, 2.80), (0.62, 0.04, 0.14), warm_glow, 0.015, kind='glow')
    ring((0, -0.16, 3.32), 0.24, 0.066, white, kind='gloss')
    tree(1.82, 1.20, 1.04)
    tree(-1.84, -1.34, 0.84)
    parcel(1.56, -1.34, 0.10, 0.96)
    parcel(1.02, -1.71, 0.10, 0.66)


def bank():
    base(blue)
    # Stepped marble podium
    box((0, -0.05, 0.22), (3.68, 3.36, 0.24), pale, 0.06)
    box((0, 0.03, 0.43), (3.44, 2.94, 0.22), white, 0.05)
    # Deep sapphire glass hall + warm interior lobby + central brass double doors
    box((0, 0.30, 1.30), (2.98, 1.80, 1.88), glass, 0.06, kind='glass')
    box((0, -0.58, 1.06), (0.86, 0.12, 1.34), dark, 0.03)
    for dx in (-0.19, 0.19):
        box((dx, -0.63, 1.04), (0.33, 0.05, 1.20), warm_glow, 0.015, kind='soft_glow')
        cyl((dx * 0.42, -0.67, 0.98), 0.022, 0.24, gold, kind='metal')
    # Classical columns with bases & capitals
    for x in (-1.28, -0.45, 0.45, 1.28):
        cyl((x, -1.02, 1.34), 0.21, 1.72, white, b=0.02)
        for z in (0.60, 2.08):
            box((x, -1.02, z), (0.56, 0.56, 0.19), pale, 0.04)
    for y in (-0.22, 0.48, 1.06):
        box((1.49, y, 1.36), (0.15, 0.34, 1.62), white, 0.03)
    # Entablature & precision-sealed gable roof with ridge cap
    box((0, 0.02, 2.23), (3.52, 2.90, 0.27), white, 0.06)
    bpy.ops.mesh.primitive_cylinder_add(vertices=3, radius=1, depth=2.92, location=(0, 0.02, 2.64))
    o = bpy.context.object
    o.scale = (1.98, 0.68, 1)
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    finish(cobalt, (pi / 2, 0, 0), 0.055, False)
    for x, sign in ((-0.84, -1), (0.84, 1)):
        box((x, 0.02, 2.86), (2.22, 3.12, 0.17), blue, 0.055, (0, 0.49 * sign, 0), kind='gloss')
    cyl((0, 0.02, 3.22), 0.105, 3.11, blue, (pi / 2, 0, 0), 0.03, kind='gloss')
    # Brushed gold coin/vault crest on pediment
    cyl((0, -1.48, 2.74), 0.36, 0.13, gold, (pi / 2, 0, 0), kind='metal')
    ring((0, -1.55, 2.74), 0.25, 0.04, 'FFE885', kind='metal')
    box((0, -1.56, 2.74), (0.11, 0.05, 0.26), white, 0.02, kind='gloss')
    for x in (-1.86, 1.86):
        tree(x, -0.56, 0.86)


def warehouse(stock):
    c, d = (aqua, mint) if stock else (orange, yellow)
    base(c)
    box((-0.10, 0.40, 1.14), (3.34, 2.34, 2.16), white, 0.095)
    box((-0.10, 0.40, 2.24), (3.60, 2.60, 0.29), c, 0.10, kind='gloss')
    for i in range(8):
        box((-1.52 + i * 0.405, 0.40, 2.40), (0.14, 2.30, 0.08), d, 0.025, kind='gloss')
    for y in (-0.38, 0.22, 0.82, 1.34):
        box((1.57, y, 1.18), (0.12, 0.36, 0.80), dark, 0.025)
        box((1.61, y, 1.18), (0.04, 0.30, 0.68), sky, 0.01, kind='glass')
        box((1.62, y, 1.18), (0.06, 0.36, 0.07), white, 0.015)
    if stock:
        box((-0.10, -0.80, 1.04), (2.82, 0.20, 1.92), dark, 0.03)
        for z in (0.18, 0.76, 1.34, 1.90):
            box((-0.10, -0.94, z), (2.84, 0.42, 0.085), aqua, 0.025, kind='gloss')
            if z < 1.8:
                for x in (-1.14, -0.51, 0.17, 0.87):
                    parcel(x, -0.97, z + 0.05, 0.77)
        for x in (-1.46, -0.78, 0.59, 1.26):
            box((x, -1.13, 1.04), (0.09, 0.11, 1.86), mint, 0.02, kind='gloss')
        dot((1.26, -1.18, 1.96), 0.075, green, kind='glow')
        box((-0.96, 0.48, 2.52), (0.84, 0.76, 0.22), white, 0.05)
        cyl((-0.96, 0.48, 2.65), 0.24, 0.06, silver, kind='metal')
    else:
        # Loading bay with brushed metal sectional shutter + illuminated scanner arch over roller conveyor
        box((-0.64, -0.80, 0.99), (1.84, 0.24, 1.74), dark, 0.03)
        for i in range(4):
            box((-0.64, -0.96, 1.84 - 0.18 * i), (1.88, 0.14, 0.17), chrome, 0.03, kind='metal')
        box((0.96, -0.80, 1.00), (0.70, 0.18, 1.76), c, 0.04, kind='gloss')
        box((0.96, -0.90, 1.32), (0.50, 0.08, 0.56), warm_glow, 0.02, kind='soft_glow')
        box((0.96, -0.93, 1.32), (0.50, 0.04, 0.56), sky, 0.01, kind='glass')
        # Roller conveyor & barcode scanner portal
        box((-0.06, -1.28, 0.31), (0.76, 1.54, 0.31), slate, 0.05)
        for i in range(9):
            cyl((-0.06, -0.63 - 0.16 * i, 0.47), 0.062, 0.78, chrome, (0, pi / 2, 0), kind='metal')
        box((-0.06, -0.92, 0.88), (0.88, 0.14, 0.86), dark, 0.04)
        box((-0.06, -0.92, 0.78), (0.68, 0.18, 0.68), obsidian, 0.02)
        box((-0.06, -1.00, 1.24), (0.46, 0.05, 0.06), green, 0.015, kind='glow')
        parcel(-0.06, -1.38, 0.51, 0.80)
        for i in (0, 1):
            box((0.26 + i * 0.60, 0.58, 2.55), (0.54, 0.88, 0.30), white, 0.05)
    tree(1.86, 1.24, 0.94)
    parcel(1.42, -1.32, 0.10, 0.98)
    parcel(0.86, -1.58, 0.10, 0.65)
    parcel(1.42, -1.32, 0.68, 0.75)
    parcel(-1.52, -1.50, 0.10, 0.92)


def courier():
    base(yellow, pad_color='F4F7FC')
    # Subtle dispatch lane stripe
    box((0.12, -1.22, 0.112), (3.40, 0.12, 0.016), yellow, 0.005, kind='gloss')
    # Chassis & cargo box
    box((0.06, 0.02, 0.55), (3.92, 1.78, 0.44), dark, 0.13)
    box((-0.90, 0.02, 1.60), (2.28, 1.92, 2.02), yellow, 0.19, kind='gloss')
    box((-0.90, 0.02, 2.63), (2.06, 1.70, 0.07), white, 0.03)
    # Cab & tinted wraparound glass + glowing headlights + side mirrors
    box((1.18, 0.02, 1.23), (1.62, 1.80, 1.60), yellow, 0.23, kind='gloss')
    box((1.24, 0.02, 1.63), (1.50, 1.83, 0.68), glass, 0.15, kind='glass')
    box((1.28, 0.02, 2.01), (1.22, 1.66, 0.11), yellow, 0.04, kind='gloss')
    box((1.84, 0.02, 1.08), (0.56, 1.86, 0.68), yellow, 0.17, kind='gloss')
    box((2.03, 0.02, 0.66), (0.26, 1.96, 0.28), chrome, 0.06, kind='metal')
    box((2.12, 0.02, 1.02), (0.10, 0.90, 0.28), dark, 0.03)
    # Tires with alloy rims
    for x in (-1.24, 1.24):
        for y in (-0.86, 0.88):
            cyl((x, y, 0.54), 0.465, 0.33, black, (pi / 2, 0, 0), 0.09, kind='rubber')
            cyl((x, y + (0.15 if y > 0 else -0.15), 0.54), 0.25, 0.10, chrome, (pi / 2, 0, 0), kind='metal')
            cyl((x, y + (0.18 if y > 0 else -0.18), 0.54), 0.10, 0.08, dark, (pi / 2, 0, 0), kind='metal')
    # Headlights, mirrors & clean precision express arrow emblem on side of cargo box
    for s in (-1, 1):
        box((2.11, 0.02 + 0.67 * s, 1.05), (0.09, 0.36, 0.24), warm_glow, 0.04, kind='glow')
        box((1.62, 0.02 + 1.00 * s, 1.56), (0.14, 0.14, 0.32), dark, 0.03)
        line((-0.90, -0.96, 1.66 + 0.24 * s), (-0.48, -0.96, 1.66), 0.082, white, kind='gloss')
    line((-1.46, -0.96, 1.66), (-0.54, -0.96, 1.66), 0.082, white, kind='gloss')
    dot((-0.48, -0.96, 1.66), 0.082, white, kind='gloss')
    for x in (-1.64, -0.78):
        parcel(x, -1.50, 0.10, 0.98)
    parcel(-1.35, -1.49, 0.68, 0.78)
    tree(-1.62, 1.52, 1.12)


def notice():
    base(purple)
    # Titanium-framed smartphone with glowing OLED message cards
    box((-0.28, 0.52, 1.58), (2.20, 0.46, 3.36), dark, 0.22, kind='metal')
    box((-0.28, 0.27, 1.58), (2.00, 0.12, 3.16), '261B54', 0.08, kind='gloss')
    box((-0.28, 0.20, 3.00), (0.66, 0.06, 0.13), obsidian, 0.05)
    box((-0.30, 0.19, 2.52), (1.48, 0.07, 0.34), lilac, 0.06, kind='soft_glow')
    box((-0.30, 0.19, 2.08), (1.48, 0.07, 0.26), purple, 0.05, kind='soft_glow')
    # Sculpted dimensional envelope with clean recessed V-flap & badge seal
    box((0.16, -0.68, 1.05), (2.82, 0.62, 1.88), lilac, 0.18, kind='gloss')
    box((0.16, -1.00, 1.06), (2.60, 0.10, 1.66), white, 0.05)
    for s in (-1, 1):
        line((0.16, -1.06, 0.98), (0.16 + 1.18 * s, -1.06, 1.80), 0.065, purple, kind='gloss')
        line((0.16 + 0.22 * s, -1.055, 0.96), (0.16 + 1.16 * s, -1.055, 0.32), 0.032, pale)
    cyl((0.16, -1.09, 0.96), 0.18, 0.07, gold, (pi / 2, 0, 0), kind='metal')
    # Glossy coral notification badge with crisp exclamation stem + dot
    dot((0.96, -0.14, 2.88), (0.62, 0.30, 0.62), coral, kind='gloss')
    box((0.96, -0.45, 2.99), (0.14, 0.08, 0.42), white, 0.04, kind='gloss')
    dot((0.96, -0.45, 2.63), (0.085, 0.05, 0.085), white, kind='gloss')
    tree(-1.79, -0.54, 1.00)
    tree(1.78, 0.86, 0.84)


def video():
    base(rose)
    # Cinema camera body on studio baseplate + twin film reels + coated cinema lens
    box((-0.46, 0.64, 0.30), (2.40, 1.16, 0.22), silver, 0.06, kind='metal')
    box((-0.46, 0.64, 1.42), (2.72, 1.04, 1.96), dark, 0.15)
    dot((-1.58, 0.09, 2.12), 0.075, coral, kind='glow')
    cyl((0.98, 0.64, 1.42), 0.70, 0.72, coral, (0, pi / 2, 0), 0.08, kind='gloss')
    ring((1.33, 0.64, 1.42), 0.60, 0.055, chrome, (0, pi / 2, 0), kind='metal')
    cyl((1.36, 0.64, 1.42), 0.54, 0.10, glass, (0, pi / 2, 0), kind='glass')
    dot((1.40, 0.50, 1.56), (0.04, 0.09, 0.09), sky, kind='glow')
    for x in (-1.14, 0.18):
        cyl((x, 0.64, 2.69), 0.63, 0.74, black, (pi / 2, 0, 0), 0.06)
        cyl((x, 0.25, 2.69), 0.14, 0.10, chrome, (pi / 2, 0, 0), kind='metal')
        for a in range(5):
            cyl(
                (x + 0.37 * sin(a * 1.257), 0.26, 2.69 + 0.37 * cos(a * 1.257)),
                0.125,
                0.08,
                silver,
                (pi / 2, 0, 0),
                kind='metal',
            )
    # Iconic pair of glazed coral & sky-blue promo mugs with warm coffee & steam highlight
    for x, c in ((-0.92, coral), (0.86, sky)):
        cyl((x, -0.96, 0.80), 0.55, 1.34, c, b=0.10, kind='gloss')
        ring((x, -0.96, 1.46), 0.495, 0.058, white, (0, 0, 0), kind='gloss')
        cyl((x, -0.96, 1.45), 0.45, 0.05, '6E3320', kind='gloss')
        ring((x + 0.51, -0.96, 0.83), 0.30, 0.09, c, kind='gloss')


def software():
    base(cobalt)
    # Brushed aluminum display stand
    box((0, 0.36, 0.20), (1.36, 0.86, 0.12), silver, 0.04, kind='metal')
    box((0, 0.44, 0.65), (0.42, 0.22, 0.88), silver, 0.05, kind='metal')
    # Ultra-wide dark-glass studio monitor with glowing code emblem & syntax bars
    box((0, 0.22, 1.70), (3.88, 0.46, 2.76), dark, 0.20, kind='metal')
    box((0, -0.02, 1.70), (3.56, 0.08, 2.44), obsidian, 0.05, kind='gloss')
    for x, c in ((-1.44, coral), (-1.14, yellow), (-0.84, green)):
        dot((x, -0.08, 2.58), 0.095, c, kind='glow')
    # Glowing </> code brackets
    for k in (-1, 1):
        for j in (-1, 1):
            line((0.64 * k, -0.09, 1.56 + 0.45 * j), (1.16 * k, -0.09, 1.56), 0.088, sky, kind='glow')
    line((-0.24, -0.09, 0.94), (0.24, -0.09, 2.18), 0.092, mint, kind='glow')
    # Mechanical keyboard with sculpted keycaps & accent keys
    box((0, -0.92, 0.22), (3.84, 1.44, 0.23), chrome, 0.095, kind='metal')
    for i in range(3):
        for j in range(10):
            kc = coral if (i == 0 and j == 0) else (cobalt if (i == 1 and j == 9) else slate)
            box((j * 0.34 - 1.53, -0.53 - 0.29 * i, 0.36), (0.285, 0.225, 0.075), kc, 0.022)
    box((0, -1.39, 0.36), (1.64, 0.22, 0.075), slate, 0.022)
    # Floating emerald verification check badge
    dot((1.58, -0.38, 2.56), (0.56, 0.28, 0.56), green, kind='gloss')
    line((1.33, -0.68, 2.53), (1.51, -0.68, 2.35), 0.076, white, kind='gloss')
    line((1.51, -0.68, 2.35), (1.84, -0.68, 2.75), 0.076, white, kind='gloss')
    dot((1.51, -0.68, 2.35), 0.076, white, kind='gloss')


def clear():
    for o in list(scene.objects):
        if o.type == 'MESH':
            bpy.data.objects.remove(o, do_unlink=True)
    mats.clear()
    bpy.ops.outliner.orphans_purge(do_recursive=True)


def save(name):
    scene.render.filepath = os.path.join(ROOT, name + '.webp')
    bpy.ops.render.render(write_still=True)
    clear()


requested = sys.argv[sys.argv.index('--') + 1 :] if '--' in sys.argv else []
camera((7.2, -10.5, 8.35), (0, 0, 1.13), 6.81, 520, 442)
for name, fn in [
    ('order-hub', shop),
    ('pay-guard', bank),
    ('pick-wave', lambda: warehouse(False)),
    ('stock-hold', lambda: warehouse(True)),
    ('ship-notice', notice),
    ('label-desk', courier),
    ('order-service', software),
    ('store-video', video),
]:
    if not requested or name in requested:
        fn()
        save(name)


# Portraits use subsurface skin shading, woven fabric sheen and studio lighting.
def person(n):
    i = n % 8
    tone = ['F3B58A', 'FFCCA6', 'F7B78E', 'CC8B68', 'FFD0A8', 'EDA97F', 'FFCB9E', 'EEB082'][i]
    hair = ['1E243D', '3F2336', '684536', '271F34', '222538', '3B223A', 'A64B2A', '151C33'][
        (i + 3 * (n // 8)) % 8
    ]
    shirt = [
        orange,
        blue,
        aqua,
        coral,
        lilac,
        green,
        yellow,
        cobalt,
        rose,
        purple,
        forest,
        slate,
        'F5AD35',
        aqua,
        blue,
        coral,
    ][n % 16]
    long = n in (0, 2, 5, 7, 9, 11, 14, 15, 17, 18, 20, 22)

    # Shoulders, soft collar & neck
    dot((0, 0.02, -1.14), (1.04, 0.66, 0.75), shirt, kind='fabric')
    cyl((0, 0, -0.59), 0.245, 0.62, tone, kind='skin')
    ring((0, 0, -0.56), 0.34, 0.082, shirt, (0, 0, 0), kind='fabric')
    ring((0, -0.01, -0.52), 0.275, 0.036, white, (0.08, 0, 0), kind='fabric')

    # Sculpted head & back hair crown
    dot((0, 0, 0), (0.765, 0.685, 0.838), tone, kind='skin')
    dot((0, 0.05, 0.33), (0.865, 0.745, 0.742), hair, kind='hair')

    for k in (-1, 1):
        # Ears & sideburns
        dot((0.735 * k, 0, -0.016), (0.14, 0.122, 0.204), tone, kind='skin')
        dot((0.72 * k, -0.11, 0.286), (0.098, 0.256, 0.326), hair, kind='hair')
        # Expressive eyes with dual specular catchlights
        dot((0.292 * k, -0.638, 0.014), (0.064, 0.052, 0.102), obsidian, kind='gloss')
        dot((0.276 * k, -0.686, 0.050), 0.021, white, kind='glow')
        dot((0.308 * k, -0.682, -0.018), 0.010, white, kind='glow')
        # Sculpted eyebrows & warm blush
        dot((0.292 * k, -0.62, 0.205), (0.138, 0.044, 0.036), hair, (0, k * 0.085, 0), kind='hair')
        dot((0.435 * k, -0.552, -0.145), (0.106, 0.032, 0.054), 'EF8C76', (0, 0, k * 0.58), kind='skin')
        if long:
            dot((0.67 * k, 0.19, -0.04), (0.292, 0.565, 0.87), hair, (0, -k * 0.085, 0), kind='hair')
            dot((0.758 * k, -0.20, -0.17), 0.084, gold, kind='metal')
        if i in (1, 4, 7):
            ring((0.307 * k, -0.718, 0.02), 0.216, 0.034, dark, kind='metal')
        # Studio headphones on select engineers/creators (vertical headband over crown)
        if n in (1, 9, 14, 22):
            cyl((0.81 * k, -0.02, 0.02), 0.19, 0.13, shirt, (0, pi / 2, 0), kind='gloss')
            ring((0.77 * k, -0.02, 0.02), 0.17, 0.042, dark, (0, pi / 2, 0), kind='rubber')
    if n in (1, 9, 14, 22):
        ring((0, 0.03, 0.08), 0.84, 0.042, dark, (pi / 2, 0, 0), kind='metal')

    if i in (1, 4, 7):
        line((-0.112, -0.716, 0.036), (0.112, -0.716, 0.036), 0.031, dark, kind='metal')

    # Nose & smooth curved smile
    dot((0, -0.674, -0.10), (0.078, 0.104, 0.074), tone, kind='skin')
    for j in range(12):
        a, b = (j - 6) * 0.027, (j - 5) * 0.027
        line(
            (a, -0.640, -0.312 + 1.45 * a * a),
            (b, -0.640, -0.312 + 1.45 * b * b),
            0.023,
            '6D2E3B',
            kind='gloss',
        )

    # Front hairstyles
    if n % 3 == 0:
        for k in (-1, 1):
            dot((0.38 * k, -0.452, 0.638), (0.52, 0.256, 0.272), hair, (0, k * 0.50, 0), kind='hair')
    elif n % 3 == 1:
        for k in range(5):
            dot(
                (k * 0.278 - 0.54, -0.492, 0.604 + 0.112 * sin(k * 0.835)),
                (0.276, 0.268, 0.258),
                hair,
                kind='hair',
            )
    else:
        dot((-0.205, -0.474, 0.65), (0.68, 0.296, 0.298), hair, (0, -0.352, 0), kind='hair')
        dot((0.52, -0.384, 0.614), (0.336, 0.282, 0.204), hair, (0, 0.647, 0), kind='hair')

    if long and i in (0, 1, 2, 6):
        dot((0.406, 0.125, 0.965), 0.344, hair, kind='hair')
        dot((0.527, -0.475, 0.61), (0.198, 0.086, 0.077), shirt, (0, 0.65, 0), kind='gloss')

    if n in (3, 6, 10, 13, 16, 21):
        dot((0, 0, 0.684), (0.896, 0.794, 0.552), shirt, kind='fabric')
        dot((0, -0.635, 0.682), (0.846, 0.646, 0.108), shirt, (0.138, 0, 0), kind='fabric')
        cyl((0, -0.758, 0.934), 0.124, 0.056, white, (pi / 2, 0, 0), kind='gloss')

    if n in (4, 8, 13, 19):
        for k in (-1, 1):
            dot((0.088 * k, -0.676, -0.217), (0.146, 0.036, 0.054), hair, (0, k * 0.251, 0), kind='hair')


scene.cycles.samples = 42
for n in range(24):
    if not requested or 'people' in requested:
        camera(((1 if n % 2 else -1) * 1.73, -9, 1.2), (0, 0, 0.12), 2.52, 160, 160)
        person(n)
        save('person-' + str(n))
