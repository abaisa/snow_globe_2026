"""Christmas Wishes. Run in a fresh Blender process with npm run assets.
Shape helpers use Three.js axes (+Y up, +Z towards the viewer), converted once
when a part is baked. Each independently moving part gets a local pivot.
"""

import math
import random
from itertools import pairwise
from math import cos, pi, sin, tau
from pathlib import Path

import bpy
from mathutils import Euler, Matrix, Vector

root = Path(__file__).resolve().parents[1]
rng = random.Random(207)
rand = rng.uniform
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.name = "Christmas Wishes"
snow, frost, spruce, pine = "f2f9ff", "bfdff8", "105060", "197267"
oak, chocolate, gold, cream = "97452c", "4c2223", "ffc053", "ffe7b3"
bulb, candle, fire, red = "fff4b4", "ffb333", "ff6624", "bf2130"
navy, brass = "173850", "b7682e"
materials = {}
for name, rough, metallic in [
    ("Felt", 0.79, 0),
    ("Brass", 0.32, 0.42),
    ("Light", 0.4, 0),
    ("Walnut", 0.32, 0.05),
    ("Satin", 0.32, 0.1),
    ("Lacquer", 0.19, 0.3),
]:
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nodes = m.node_tree.nodes
    bsdf = nodes.get("Principled BSDF")
    vc = nodes.new("ShaderNodeVertexColor")
    vc.layer_name = "Tint"
    vc.location = (-500, 300)
    m.node_tree.links.new(vc.outputs["Color"], bsdf.inputs["Base Color"])
    bsdf.inputs["Roughness"].default_value = rough
    bsdf.inputs["Metallic"].default_value = metallic
    materials[name] = m


def xyz(p):
    return (p[0], -p[2], p[1])


def tint(code):
    return tuple(((int(code[i : i + 2], 16) / 255 + 0.055) / 1.055) ** 2.4 for i in (0, 2, 4)) + (1,)


def empty(name, pos=(0, 0, 0), parent=None):
    ob = bpy.data.objects.new(name, None)
    scene.collection.objects.link(ob)
    ob.location, ob.parent = xyz(pos), parent
    ob.empty_display_size = 0.18
    return ob


class Part:
    def __init__(self, name, origin=(0, 0, 0), parent=None):
        self.name, self.origin, self.parent = name, origin, parent
        self.verts, self.faces, self.colours, self.slots, self.smooth = [], [], [], [], []
        self.mats = []
        self.offset, self.turn = Vector((0, 0, 0)), Matrix.Identity(3)

    def place(self, pos=(0, 0, 0), angle=0):
        self.offset, self.turn = Vector(pos), Matrix.Rotation(angle, 3, "Y")

    def add(self, verts, faces, color, mat="Felt", smooth=True):
        if mat not in self.mats:
            self.mats.append(mat)
        base = len(self.verts)
        self.verts.extend(xyz(self.turn @ Vector(v) + self.offset) for v in verts)
        self.colours.extend([tint(color)] * len(verts))
        self.faces.extend(tuple(base + i for i in face) for face in faces)
        self.slots.extend([self.mats.index(mat)] * len(faces))
        self.smooth.extend([smooth] * len(faces))

    def bake(self):
        mesh = bpy.data.meshes.new(self.name)
        mesh.from_pydata(self.verts, [], self.faces)
        for name in self.mats:
            mesh.materials.append(materials[name])
        mesh.polygons.foreach_set("material_index", self.slots)
        mesh.polygons.foreach_set("use_smooth", self.smooth)
        colors = mesh.color_attributes.new(name="Tint", type="BYTE_COLOR", domain="POINT")
        from array import array

        colors.data.foreach_set("color", array("f", (v for c in self.colours for v in c)))
        mesh.color_attributes.active_color = colors
        mesh.update()
        ob = bpy.data.objects.new(self.name, mesh)
        scene.collection.objects.link(ob)
        ob.location, ob.parent = xyz(self.origin), self.parent
        return ob

    def box(self, pos, size, color, angle=0, mat="Felt"):
        rot = (
            Matrix.Rotation(angle, 3, "Z")
            if isinstance(angle, (float, int))
            else Euler(angle).to_matrix()
        )
        x, y, z = (s / 2 for s in size)
        vs = [rot @ Vector((a, b, c)) + Vector(pos) for c in [-z, z] for b in [-y, y] for a in [-x, x]]
        self.add(
            vs,
            [(0, 2, 3, 1), (4, 5, 7, 6), (0, 1, 5, 4), (3, 2, 6, 7), (0, 4, 6, 2), (1, 3, 7, 5)],
            color,
            mat,
            False,
        )

    def lathe(
        self, pos, profile, color, n=16, mat="Felt", scales=(1, 1), wobble=None, rot=None, smooth=True
    ):
        # profiles are ordered from the foot to the crown
        verts, faces = [], []
        for j, (h, r) in enumerate(profile):
            for i in range(n):
                a = tau * i / n
                dr, dy = wobble(a, j) if wobble else (0, 0)
                p = Vector(((r + dr) * sin(a) * scales[0], h + dy, (r + dr) * cos(a) * scales[1]))
                verts.append(Vector(pos) + (rot @ p if rot else p))
                if j:
                    k, l = (j - 1) * n + i, (j - 1) * n + (i + 1) % n
                    faces.append((k, l, l + n, k + n))
        faces += [tuple(reversed(range(n))), tuple(range(len(verts) - n, len(verts)))]
        self.add(verts, faces, color, mat, smooth)

    def ball(self, pos, radii, color, n=12, mat="Felt"):
        x, y, z = radii if isinstance(radii, tuple) else (radii,) * 3
        m = max(4, n // 2)
        self.lathe(
            pos,
            [(-y * cos(pi * j / m), max(0.001, sin(pi * j / m))) for j in range(m + 1)],
            color,
            n,
            mat,
            (x, z),
        )

    def beam(self, a, b, r, color, n=8, mat="Felt", r2=None):
        v = Vector(b) - Vector(a)
        rot = Vector((0, 1, 0)).rotation_difference(v).to_matrix()
        self.lathe(a, [(0, r), (v.length, r2 if r2 is not None else r)], color, n, mat, rot=rot)

    def line(self, pts, r, color, n=6, mat="Felt"):
        for a, b in pairwise(pts):
            self.beam(a, b, r, color, n, mat)

    def star(self, pos, r, color=bulb, points=5, mat="Light"):
        vs = [(0, 0, r * 0.36), (0, 0, -r * 0.36)]
        faces = []
        for i in range(points * 2):
            s = r * (0.47 if i % 2 else 1)
            vs.append((s * sin(pi * i / points), s * cos(pi * i / points), 0))
            q, t = i + 2, (i + 1) % (points * 2) + 2
            faces.extend([(0, t, q), (1, q, t)])
        self.add([Vector(pos) + Vector(v) for v in vs], faces, color, mat, False)


def bow(p, origin, size, trim=True):
    """Sweep two rolled silk loops and forked tails, with narrow gold piping."""

    def pos(x, y, z):
        return Vector(origin) + size * Vector((x, y, z))

    def cloth(sample, width, steps):
        vertices, faces = [], []
        for i in range(steps + 1):
            for j in range(width + 1):
                vertices.append(sample(i / steps, 2 * j / width - 1))
                if i * j:
                    k = i * (width + 1) + j
                    faces.append((k - width - 2, k - 1, k, k - width - 1))
        p.add(vertices, faces, "ca0824", "Satin")
        if trim:
            for u in (-0.86, 0.86):
                p.line(
                    [sample(i / steps, u) for i in range(steps + 1)], 0.012 * size, "ffc269", 5, "Brass"
                )

    for side in [-1, 1]:

        def loop(t, u, side=side):
            a = t * tau
            w = 0.5 - 0.5 * cos(a)
            fold = cos(2 * pi * u) * (0.08 - 0.052 * w)
            return pos(
                side * (0.14 + 1.94 * w - 0.105 * u * sin(a)),
                0.36 * w + u * (0.24 + 0.53 * w),
                0.23 + 0.45 * sin(a) + fold - 0.16 * w + 0.14 * u * u * w,
            )

        def tail(t, u, side=side):
            return pos(
                side * (0.08 + t * 1.63 + 0.14 * sin(t * 5) + 0.20 * u),
                -0.09 - 1.19 * t + 0.16 * sin(7 * t) + u * 0.34 + (1 - abs(u)) * 0.26 * t**6,
                0.089 + 0.185 * sin(t * 5) + 0.068 * cos(u * 3),
            )

        cloth(tail, 8, 20)
        cloth(loop, 10, 40)
    p.ball(pos(0, 0, 0.34), (0.41 * size, 0.415 * size, 0.334 * size), "e71629", 24, "Satin")
    if trim:
        for s in (-1, 1):
            p.line(
                [
                    pos(0.22 * s, 0.34 * sin(j * pi / 14), 0.35 + 0.275 * cos(j * pi / 14))
                    for j in range(-7, 8)
                ],
                0.018 * size,
                gold,
                6,
                "Brass",
            )


def jingle(p, x, y, z, r):
    p.lathe(
        (x, y, z),
        [
            (-0.8 * r, 1.05 * r),
            (-0.66 * r, 1.08 * r),
            (-0.58 * r, 0.91 * r),
            (0.18 * r, 0.59 * r),
            (0.64 * r, 0.53 * r),
            (0.89 * r, 0.25 * r),
            (0.91 * r, 0.03 * r),
        ],
        "ffbf47",
        20,
        "Brass",
    )
    p.ball((x, y - 0.84 * r, z), 0.32 * r, gold, 12, "Brass")


def garland(p, a, b, dip, count):
    for i in range(count + 1):
        t = i / count
        v = Vector(a).lerp(Vector(b), t)
        v.y -= sin(t * pi) * dip
        p.ball(v, (0.146, 0.122, 0.103), pine if i % 2 else "08422b", 8)
        for s in [-1, 1]:
            q = v + Vector((0.075, s * 0.165, 0.04))
            p.beam(v, q, 0.067, "1c8351" if i % 3 else "2e9350", 5, r2=0.009)
        if i % 3 == 0:
            p.ball(v + Vector((0, -0.044, 0.12)), 0.081, "d5101b", 10, "Lacquer")
        elif i % 2 == 0:
            p.ball(v + Vector((0, 0.035, 0.105)), 0.047, bulb, 8, "Light")


def holiday():
    p = Part("VelvetBow", (0, -1.47, 9.02))
    bow(p, (0, 0, 0), 1.05)
    for s in (-1, 1):
        p.beam((0, -0.12, 0.42), (s * 0.34, -0.62, 0.51), 0.038, gold, 8, "Brass")
        jingle(p, s * 0.34, -0.75, 0.52, 0.36)
    p.bake()

    p = Part("ChristmasWreath")
    p.place((-1.85, 0, -3.77), 0.14)
    for i in range(36):
        a = tau * i / 36
        v = Vector((0.866 * sin(a), 3.78 + 0.77 * cos(a), 1.79))
        p.ball(v, (0.234, 0.198, 0.185), "126139" if i % 3 else "0e4732", 8)
        p.beam(
            v,
            v + Vector((0.26 * sin(a + 0.43), 0.27 * cos(a + 0.43), 0.085)),
            0.116,
            "228844",
            6,
            r2=0.014,
        )
        if i % 4 == 0:
            p.ball(v + Vector((0, 0, 0.151)), 0.108, "e51822", 12, "Lacquer")
        if i % 4 == 2:
            p.ball(v + Vector((0, 0, 0.158)), 0.067, candle, 8, "Light")
    bow(p, (0, 3.04, 2.02), 0.42, False)
    jingle(p, 0, 3.76, 1.92, 0.307)
    p.bake()
    p = Part("WinterMarket")
    for s in [-1, 1]:
        for j in range(3):
            a = 0.35 + j * 0.314
            b = a + 0.314
            garland(
                p,
                (s * 7.96 * sin(a), 0.866, 7.96 * cos(a)),
                (s * 7.96 * sin(b), 0.866, 7.96 * cos(b)),
                0.31,
                20,
            )
        for a in [0.35, 0.664, 0.978]:
            p.place((s * 7.91 * sin(a), 0.86, 7.91 * cos(a)), s * a)
            bow(p, (0, 0, 0.174), 0.266, False)
        p.place()
        # Peppermint poles framing the footpaths.
        x = s * 5.63
        p.place((x, 0, 3.04), -0.07 * s)
        pts = [(0, 0.095 * i, 0) for i in range(18)]
        pts.extend(
            [
                (-s * 0.334 * (1 - cos(pi * j / 16)), 1.615 + 0.334 * sin(pi * j / 16), 0)
                for j in range(1, 17)
            ]
        )
        for i, (a, b) in enumerate(pairwise(pts)):
            p.beam(a, b, 0.115, "ec1126" if i % 4 < 2 else cream, 12, "Lacquer")
        p.ball(pts[-1], 0.116, cream)
        bow(p, (0, 1.19, 0.14), 0.19, False)
        p.place()

    # Snowman with a top hat, carrot, knitted scarf and twig arms.
    p.place((-4.25, 0, 5.18), 0.42)
    p.ball((0, 0.45, 0), (0.55, 0.58, 0.524), snow, 20)
    p.ball((0, 1.168, 0), 0.43, snow, 20)
    for s in [-1, 1]:
        p.ball((s * 0.151, 1.22, 0.402), 0.046, "171527", 10)
        p.line([(s * 0.34, 0.69, 0), (s * 0.65, 0.93, 0), (s * 0.77, 1.16, 0)], 0.037, chocolate)
        p.beam((s * 0.65, 0.93, 0), (s * 0.88, 1, 0), 0.031, chocolate)
    p.beam((0, 1.151, 0.42), (0.093, 1.12, 0.74), 0.082, "ff7223", 12, r2=0.01)
    for j in range(3):
        p.ball((0, 0.286 + 0.19 * j, 0.53), 0.057, chocolate, 10)
    p.ball((0, 0.899, 0), (0.46, 0.116, 0.45), "cb0f1f", 16)
    p.box((-0.21, 0.674, 0.493), (0.145, 0.44, 0.079), "cf0d1f", 0.28)
    p.lathe((0, 1.501, 0), [(0, 0.492), (0.074, 0.496), (0.09, 0.306), (0.5, 0.349)], "142337", 20)
    p.lathe((0, 1.601, 0), [(0, 0.326), (0.133, 0.34)], red, 20)
    p.ball((0, 2.01, 0), (0.36, 0.064, 0.36), snow, 16)
    p.bake()
    p = Part("Presents")
    for x, z, r, c, trim in [
        (4.03, 5.46, 0.836, "c60d23", gold),
        (3.36, 5.97, 0.563, "006353", cream),
        (4.46, 5.92, 0.432, "ffb03d", red),
        (2.46, -0.545, 0.84, "b8071d", gold),
        (1.164, -0.45, 0.676, "057759", cream),
        (0.76, -0.29, 0.47, "dc2533", gold),
        (3.18, -0.722, 0.606, gold, red),
    ]:
        p.place((x, r * 0.5, z), rand(-0.58, 0.58))
        p.box((0, 0, 0), (r, r, r), c)
        p.box((0, r * 0.391, 0), (r * 1.047, r * 0.226, r * 1.047), c)
        p.box((0, 0, 0), (0.192 * r, 1.024 * r, 1.059 * r), trim, 0, "Satin")
        p.box((0, 0, 0), (r * 1.059, 1.024 * r, 0.192 * r), trim, 0, "Satin")
        for s in [-1, 1]:
            p.ball((s * 0.144 * r, r * 0.61, 0), (0.17 * r, 0.099 * r, 0.118 * r), trim, 12, "Satin")
    p.bake()


def base():
    p = Part("MusicBox")
    p.lathe(
        (0, 0, 0),
        [
            (-3.12, 8.45),
            (-3.09, 8.73),
            (-2.96, 8.96),
            (-2.82, 9.03),
            (-2.66, 9),
            (-2.5, 8.77),
            (-2.4, 8.41),
            (-2.27, 8.29),
            (-1.18, 8.29),
            (-1.09, 8.43),
            (-0.95, 8.86),
            (-0.82, 9.04),
            (-0.64, 9.07),
            (-0.50, 8.96),
            (-0.38, 8.76),
            (-0.38, 0.04),
        ],
        "612811",
        128,
        "Walnut",
    )
    for y, r, h, c in [
        (-2.9, 9.04, 0.09, brass),
        (-2.59, 8.98, 0.08, gold),
        (-2.4, 8.56, 0.05, brass),
        (-2.28, 8.37, 0.04, gold),
        (-1.17, 8.37, 0.04, gold),
        (-1.05, 8.68, 0.06, brass),
        (-0.79, 9.1, 0.105, gold),
        (-0.48, 9.01, 0.065, brass),
        (-0.37, 8.88, 0.095, gold),
    ]:
        p.lathe(
            (0, y, 0),
            [(-h, r - 0.12), (-h * 0.8, r - 0.018), (0, r), (h * 0.8, r - 0.018), (h, r - 0.12)],
            c,
            128,
            "Brass",
        )
    p.lathe(
        (0, 0, 0), [(-2.28, 8.34), (-2.19, 8.38), (-1.26, 8.38), (-1.17, 8.34)], "991022", 192, "Satin"
    )
    for i in range(48):
        a = i * tau / 48
        p.place((8.398 * sin(a), -1.73, 8.398 * cos(a)), a)
        if i % 4 == 0:
            for k in range(6):
                b = k * tau / 6
                d = Vector((sin(b), cos(b), 0))
                p.beam((0, 0, 0), d * 0.46, 0.029, gold, 6, "Brass")
                for side in [-1, 1]:
                    p.beam(
                        d * 0.22,
                        d * 0.22 + Vector((sin(b + side * 0.77), cos(b + side * 0.77), 0)) * 0.18,
                        0.022,
                        gold,
                        6,
                        "Brass",
                    )
        else:
            p.star((0, 0, 0), 0.22 if i % 2 == 0 else 0.12, gold, 4, "Brass")
        for j in [-1, 1]:
            p.ball((0.39 * j, 0, -0.006), 0.033, gold, 6, "Brass")
    p.bake()
    p = Part("Snowbank")
    p.lathe((0, 0, 0), [(-0.39, 8.79), (-0.32, 8.78), (-0.08, 8.59), (0, 8.3), (0, 0.001)], snow, 128)
    for i in range(48):
        a = i * tau / 48
        p.place((8.25 * sin(a), -0.16, 8.25 * cos(a)), a)
        p.ball((0, 0, 0), (rand(0.8, 1.34), rand(0.19, 0.38), rand(0.38, 0.62)), snow, 12)
    p.place()
    for i in range(35):
        a = tau * i / 35
        p.ball(
            (6.27 * cos(a), -0.12, 2.38 + 4.46 * sin(a)),
            (rand(0.45, 1.2), rand(0.145, 0.25), rand(0.45, 0.8)),
            snow,
            12,
        )
    p.bake()


def evergreen(p, x, z, h, y=0, festive=False):
    p.place((x, y, z), rand(0, pi))
    p.beam((0, 0, 0), (0, h * 0.6, 0), h * 0.045, chocolate, 9, r2=h * 0.026)
    layers = 6 if festive else 4
    for j in range(layers):
        s = j / layers
        b = h * (0.1 + 0.76 * s)
        r = h * (0.269 if festive else 0.229) * (1 - 0.83 * s)
        height = min(h - b, h * (0.41 - 0.08 * s))
        phase = rand(0, tau)

        def ripple(a, k, phase=phase, r=r):
            v = 0.7 * cos(8 * a + phase) + 0.3 * sin(5 * a + phase)
            return (0.11 * r * v * max(0, 1 - k * 0.25), -0.085 * r * v * max(0, 1 - k * 0.21))

        p.lathe(
            (0, b, 0),
            [
                (0, r * 0.18),
                (0.01 * h, r * 0.98),
                (0.035 * h, r),
                (0.41 * height, 0.58 * r),
                (height, 0.015),
            ],
            [spruce, pine, "126161"][j % 3],
            32,
            wobble=ripple,
        )
        if not festive:
            p.lathe(
                (0, b + 0.045 * h, 0),
                [
                    (0, 0.45 * r),
                    (0.005 * h, 0.88 * r),
                    (0.035 * h, 0.86 * r),
                    (0.21 * height, 0.78 * r),
                    (0.45 * height, 0.53 * r),
                    (0.75 * height, 0.235 * r),
                    (height * 0.935, 0.01),
                ],
                snow,
                32,
                wobble=ripple,
            )
        else:
            for k in range(12):
                a = tau * k / 12 + phase
                p.ball(
                    (r * 0.86 * sin(a), b + 0.037 * h, r * 0.86 * cos(a)),
                    (r * 0.192, h * 0.013, r * 0.192),
                    snow,
                    10,
                )
            path = []
            for k in range(48):
                a = k * tau / 47
                d = r * (1.02 + 0.085 * cos(8 * a + phase))
                pos = (d * sin(a), b + 0.045 * h + 0.02 * h * sin(a * 4 + phase), d * cos(a))
                path.append(pos)
                if k % 2 == 0:
                    p.ball(pos, 0.074, rng.choice([bulb, candle, "ffe496"]), 8, "Light")
                elif k % 4 == 1:
                    center = Vector((0.89 * pos[0], pos[1] + 0.348, 0.89 * pos[2]))
                    tint = rng.choice(["bf0311", "ee1017", "ec1c15", "ffae29", "fff1ba"])
                    radius = (0.209 if k % 8 == 1 else 0.146) * (1 - 0.296 * s)
                    p.ball(center, radius, tint, 16, "Lacquer" if tint[0] != "f" else "Brass")
                    p.beam(center, center + Vector((0, radius + 0.05, 0)), 0.049, gold, 8, "Brass")
            p.line(path, 0.021, brass, 5)
    if festive:
        p.place((x, y, z))
        p.star((0, h + 0.38, 0), 0.881, "ffb427", 5, "Brass")
        p.star((0, h + 0.38, 0.109), 0.708, "ffed99")
        p.ball((0, h - 0.12, 0), 0.19, gold, 10, "Brass")
    p.place()


def landscape():
    p = Part("Forest")
    for x, z, h in [
        (-6, -4, 5.6),
        (-4.6, -5.4, 6.4),
        (-3, -6, 7.8),
        (-0.25, -6.6, 7.4),
        (1.15, -6.2, 5.8),
        (3.05, -5.95, 7.1),
        (4.8, -5, 5.3),
        (6.1, -4.2, 6.3),
        (-7.4, -1.5, 4.8),
        (7.6, -1.55, 4.1),
        (-7, 0.75, 6.6),
        (7.1, 0.92, 5.8),
        (-7.56, 2.36, 3.5),
        (7.4, 2.8, 3.1),
        (-6.1, 4.66, 3.05),
        (6.38, 4.42, 3.9),
        (-5.78, 5.65, 1.95),
        (5.7, 5.33, 1.77),
        (-3.1, -1.82, 2.5),
        (3.66, -0.68, 2.65),
    ]:
        evergreen(p, x, z, h)
        p.ball((x, -0.05, z), (h * 0.31, h * 0.074, h * 0.25), snow)
    p.bake()
    p = Part("WishingTree")
    evergreen(p, 1.94, -2.98, 10.08, festive=True)
    p.bake()
    p = Part("Alps")
    # Keep the rear ridge inside the glass, leaving a narrow ledge for the lift.
    for x, z, h, r in [
        (-4.7, -5.29, 7.76, 1.88),
        (-3.14, -5.66, 8.67, 1.94),
        (0.55, -6.14, 7.72, 2.42),
        (4.49, -5.24, 8.23, 2.04),
    ]:
        p.place((x, 0, z))
        rings = [rand(0.78, 1.08) for _ in range(18)]

        def crag(a, k, rings=rings, r=r):
            return (rings[round(18 * a / tau) % 18] - 1) * r * (1 - k * 0.32), (
                0.32 * cos(a * 8) if k < 3 else 0
            )

        p.lathe(
            (0, 0, 0),
            [(0, r), (0.4 * h, r * 0.95), (0.76 * h, r * 0.65), (h, 0.012)],
            "6385a8",
            18,
            scales=(1, 0.46),
            wobble=crag,
            smooth=False,
        )
        p.lathe(
            (0, h * 0.65, 0),
            [(0, 0.82 * r), (0.17 * h, 0.54 * r), (0.35 * h, 0.01)],
            frost,
            18,
            scales=(1, 0.49),
            wobble=crag,
            smooth=False,
        )
    p.place()
    for i in range(-6, 7):
        x = i * 0.923
        z = -math.sqrt(7.77**2 - x * x)
        p.ball((x, 0, z), (0.92, rand(0.46, 0.81), 0.66), snow)
        evergreen(p, x, z, rand(1.65, 3.5) if abs(i) < 4 else rand(2.3, 4.55), 0.22)
    p.bake()


def cableway():
    p = Part("Cableway")
    for s in [-1, 1]:
        p.place((4.22 * s, 0, -6.7))
        p.beam((0, 0, 0), (0, 5.77, 0), 0.155, navy, 10, r2=0.09)
        p.beam((0, 4.64, 0), (0, 5.71, -0.93), 0.056, brass)
        p.box((0, 5.76, -0.48), (0.184, 0.16, 1.23), navy)
        p.box((0, 5.85, -0.48), (0.202, 0.1, 1.25), snow)
        p.ball((0, 5.99, -1), 0.12, bulb, 10, "Light")
    p.place()
    p.line([(i * 0.211, 5.05 + 0.7 * (i / 20) ** 2, -7.66) for i in range(-20, 21)], 0.036, chocolate)
    p.bake()
    p = Part("Gondola", (0, 5.05, -7.66))
    p.box((0, 0, 0), (0.47, 0.14, 0.15), navy)
    p.beam((0, 0, 0), (0, -0.43, 0), 0.067, chocolate)
    p.box((0, -0.46, 0), (1.5, 0.16, 0.9), red)
    p.ball((0, -0.383, 0), (0.79, 0.105, 0.46), snow)
    p.box((0, -0.85, 0), (1.335, 0.69, 0.82), candle, 0, "Light")
    p.box((0, -1.36, 0), (1.42, 0.48, 0.88), "c61920")
    p.box((0, -1.51, 0), (1.45, 0.07, 0.91), cream)
    for x in [-0.672, 0, 0.672]:
        for z in [-0.419, 0.419]:
            p.box((x, -0.85, z), (0.076, 0.74, 0.076), red)
    p.star((0, -1.32, -0.47), 0.146, cream, 6, "Felt")
    p.bake()


def window(p, x, y, z, w, h):
    p.box((x, y, z), (w + 0.18, h + 0.17, 0.14), chocolate)
    p.box((x, y, z + 0.085), (w, h, 0.052), rng.choice([candle, "ffda70", "ffac33"]), 0, "Light")
    p.box((x, y, z + 0.126), (0.055, h, 0.045), oak)
    p.box((x, y + 0.11 * h, z + 0.126), (w, 0.046, 0.045), oak)
    p.box((x, y - h * 0.5 - 0.082, z + 0.09), (w + 0.29, 0.11, 0.29), oak)
    p.ball((x, y - h * 0.5 - 0.02, z + 0.215), (0.5 * w + 0.14, 0.076, 0.105), snow, 10)


def lodge(name, x, z, w, h, angle, paint):
    p = Part(name)
    p.place((x, 0, z), angle)
    d = w * 0.76
    g = w * 0.48
    p.box((0, h / 2, 0), (w, h, d), paint)
    for i in range(1, round(h / 0.28)):
        p.box((0, i * 0.28, 0), (w + 0.025, 0.024, d + 0.025), oak)
    for s in [-1, 1]:
        for t in [-1, 1]:
            p.box((s * (w / 2 - 0.06), h / 2, t * (d / 2 - 0.025)), (0.2, h, 0.2), chocolate)
        for yy in [0.15, h - 0.09]:
            p.box((0, yy, 0), (w + 0.23, 0.19, d + 0.18), chocolate)
        window(p, s * w * 0.318, h * 0.49, d / 2, 0.59, 0.82)
        # third storey gable and beams
        p.box((0, h + 0.37 * g, s * (d / 2 - 0.035)), (0.135, g * 0.84, 0.15), chocolate)
        a = -s * math.atan2(g, 0.5 * w)
        roof = math.hypot(0.5 * w, g) + 0.62
        p.box((s * (w / 4 + 0.06), h + 0.5 * g, 0), (roof, 0.27, d + 0.81), chocolate, a)
        p.box((s * (w / 4 + 0.18), h + 0.5 * g + 0.199, 0), (roof + 0.04, 0.265, d + 0.86), snow, a)
        for i in range(9):
            u = i / 8
            xx = s * (0.5 * w + 0.36) * u
            yy = h + g + 0.4 - u * (g + 0.27)
            p.ball((xx, yy, d / 2 + 0.38), (0.29, rand(0.142, 0.23), 0.17), snow, 10)
            if i % 2 == 1:
                p.beam(
                    (xx, yy - 0.13, d / 2 + 0.43),
                    (xx, yy - rand(0.27, 0.48), d / 2 + 0.43),
                    0.084,
                    frost,
                    6,
                    r2=0.008,
                )
            p.ball((xx, yy - 0.52, d / 2 + 0.448), 0.061, candle, 8, "Light")
        p.ball((s * (w / 2 + 0.344), h + 0.102, 0), (0.215, 0.19, d / 2 + 0.42), snow, 16)
        p.place((x + cos(angle) * s * w / 2, 0, z - sin(angle) * s * w / 2), angle + s * pi / 2)
        for side in [-1, 1]:
            window(p, side * d * 0.225, h * 0.5, 0, 0.53, 0.82)
        p.place((x, 0, z), angle)
    p.add([(-w / 2, h, 0), (w / 2, h, 0), (0, h + g, 0)], [(0, 1, 2)], paint)
    for s in [-1, 1]:
        p.add(
            [(-w / 2, h, s * d / 2), (w / 2, h, s * d / 2), (0, h + g, s * d / 2)],
            [(0, 1, 2) if s == 1 else (2, 1, 0)],
            paint,
        )
    window(p, 0, h + 0.56, d / 2 + 0.08, 0.58, 0.65)
    p.box((0, 0.81, d / 2 + 0.05), (0.86, 1.62, 0.19), chocolate)
    p.box((0, 0.732, d / 2 + 0.16), (0.62, 1.46, 0.095), "386169")
    p.ball((0.175, 0.58, d / 2 + 0.23), 0.061, gold, 8)
    window(p, 0, 1.05, d / 2 + 0.205, 0.29, 0.36)
    p.box((0, 1.69, d / 2 + 0.24), (1.18, 0.165, 0.61), oak)
    p.ball((0, 1.81, d / 2 + 0.28), (0.69, 0.14, 0.39), snow)
    garland(p, (-w * 0.48, h - 0.05, d / 2 + 0.28), (w * 0.48, h - 0.05, d / 2 + 0.28), 0.48, 32)
    bow(p, (0, h - 0.48, d / 2 + 0.44), 0.32, False)
    p.box((-0.27 * w, h + g * 0.87, -0.32), (0.5, g, 0.53), "984136")
    p.box((-0.27 * w, h + g * 1.34, -0.32), (0.64, 0.21, 0.71), chocolate)
    p.ball((-0.27 * w, h + g * 1.43, -0.32), (0.42, 0.147, 0.45), snow)
    p.bake()


def clocktower():
    p = Part("BellTower", (-1.85, 0, -3.77))
    p.place(angle=0.14)
    p.box((0, 3.77, 0), (2.65, 7.54, 2.65), "c25934")
    for i in range(4):
        p.place(angle=0.14 + i * pi / 2)
        for s in [-1, 1]:
            p.box((s * 1.22, 3.74, 1.334), (0.21, 7.48, 0.155), chocolate)
            window(p, s * 0.54, 2.96, 1.34, 0.47, 1.26)
            p.beam((s * 1.24, 4.21, 1.47), (s * 0.68, 4.76, 1.47), 0.087, chocolate)
        p.box((0, 1, 1.39), (1.26, 2, 0.17), oak)
        window(p, 0, 1.05, 1.46, 0.74, 1.45)
        for yy in [4.78, 7.46]:
            p.box((0, yy, 1.405), (3.32, 0.195, 0.58), chocolate)
            p.box((0, yy + 0.128, 1.535), (3.3, 0.15, 0.42), snow)
            p.ball((0, yy + 0.18, 1.71), (1.68, 0.118, 0.17), snow, 16)
            for k in range(-5, 6):
                p.ball((k * 0.285, yy - 0.114, 1.62), 0.066, bulb, 8, "Light")
        cy = 6.191
        for length, r, col, mat in [
            (1.52, 1.11, chocolate, "Felt"),
            (1.592, 1, gold, "Brass"),
            (1.62, 0.912, "ffdd85", "Light"),
        ]:
            p.beam((0, cy, 1.32), (0, cy, length), r, col, 48, mat)
        for k in range(12):
            a = k * pi / 6
            p.box(
                (0.757 * sin(a), cy + 0.757 * cos(a), 1.642),
                (0.071, 0.211 if k % 3 == 0 else 0.132, 0.068),
                chocolate,
                -a,
            )
        for a, l in [(-1.02, 0.49), (0.865, 0.66)]:
            p.beam((0, cy, 1.682), (l * sin(a), cy + l * cos(a), 1.682), 0.056, chocolate)
        p.ball((0, cy, 1.697), 0.104, chocolate)
    p.place(angle=0.14 + pi / 4)
    p.lathe((0, 7.53, 0), [(0, 2.64), (0.3, 2.18), (2.42, 0.54)], navy, 4, smooth=False)
    p.lathe((0, 7.68, 0), [(0, 2.6), (0.18, 2.49), (2.38, 0.53)], snow, 4, smooth=False)
    p.lathe((0, 9.95, 0), [(0, 0.56), (0.84, 0.56)], candle, 8, "Light")
    for k in range(4):
        a = k * pi / 2
        p.beam(
            (0.54 * sin(a), 9.93, 0.54 * cos(a)), (0.54 * sin(a), 10.88, 0.54 * cos(a)), 0.102, chocolate
        )
    p.lathe((0, 10.77, 0), [(0, 1), (0.13, 0.98), (0.57, 0.51), (1.64, 0.05)], "224858", 8)
    p.lathe((0, 10.97, 0), [(0, 0.93), (0.11, 0.9), (0.62, 0.41), (1.42, 0.05)], snow, 8)
    p.ball((0, 12.45, 0), 0.215, gold, 12, "Brass")
    p.beam((0, 12.48, 0), (0, 13.29, 0), 0.052, gold, 8, "Brass")
    p.place()
    p.add([(0, 13.25, 0), (1.21, 12.97, 0), (0, 12.74, 0)], [(0, 2, 1), (0, 1, 2)], red)
    p.bake()


def decorations():
    p = Part("Promenade")
    for side in [-1, 1]:
        for x, z, h in [(5.69, 0.66, 2.94), (4.87, 5.31, 2.26)]:
            p.place((x * side, 0, z))
            p.lathe(
                (0, 0, 0),
                [(0, 0.28), (0.15, 0.22), (0.41, 0.118), (h - 0.2, 0.078), (h - 0.1, 0.19), (h, 0.22)],
                navy,
                10,
            )
            p.beam((0, h - 0.22, 0), (0, h - 0.155, 0), 0.18, gold)
            p.lathe((0, h, 0), [(0, 0.217), (0.49, 0.269)], bulb, 6, "Light")
            for k in range(6):
                a = k * tau / 6
                p.beam(
                    (0.217 * sin(a), h, 0.217 * cos(a)),
                    (0.272 * sin(a), h + 0.49, 0.272 * cos(a)),
                    0.024,
                    chocolate,
                    5,
                )
            p.lathe((0, h + 0.49, 0), [(0, 0.38), (0.25, 0.105), (0.34, 0.04)], navy, 8)
            p.ball((0, h + 0.646, 0), (0.318, 0.16, 0.318), snow, 10)
            p.ball((0, h + 0.876, 0), 0.092, gold, 8)
        p.place()
        a = (5.69 * side, 2.88, 0.66)
        b = (1.56 if side > 0 else -1.45, 4.57, -2.21)
        path = []
        for i in range(19):
            t = i / 18
            pt = Vector(a).lerp(Vector(b), t) - Vector((0, 3.36 * t * (1 - t), 0))
            path.append(pt)
            if i % 2 == 1:
                p.ball(pt - Vector((0, 0.071, 0)), 0.087, bulb, 8, "Light")
        p.line(path, 0.028, chocolate)
        last = None
        for j in range(7):
            a = 0.35 + j * 0.157
            x, z = side * 7.86 * sin(a), 7.86 * cos(a)
            p.place((x, 0, z), side * a)
            p.box((0, 0.46, 0), (0.21, 0.94, 0.22), oak)
            p.ball((0, 0.956, 0), (0.166, 0.09, 0.171), snow, 8)
            p.place()
            if last:
                for y in [0.26, 0.71]:
                    p.beam((last[0], y, last[1]), (x, y, z), 0.084, chocolate)
                    p.beam((last[0], y + 0.08, last[1]), (x, y + 0.08, z), 0.055, snow)
            last = (x, z)
    for x, z, s, c in [
        (3.07, -1.04, 0.53, red),
        (2.44, -0.83, 0.43, "d08130"),
        (0.57, -0.98, 0.55, red),
        (0.07, -1.24, 0.39, "0b848e"),
        (-0.43, -0.96, 0.67, "dd7825"),
    ]:
        p.place((x, s * 0.5, z), rand(-0.5, 0.5))
        p.box((0, 0, 0), (s, s, s), c)
        p.box((0, 0, 0), (s * 0.23, s + 0.04, s + 0.02), cream)
        p.box((0, 0, 0), (s + 0.02, s + 0.03, s * 0.22), cream)
        for j in [-1, 1]:
            p.ball((j * s * 0.132, s * 0.613, 0), (s * 0.16, s * 0.099, s * 0.103), cream, 8)
    p.bake()


def skater(name, x, coat, hat, scarf, hair, skin):
    actor = empty(name, (x, 0.045, 3.44))
    p = Part(name + "Body", parent=actor)
    p.lathe(
        (0, 0, 0),
        [(0.39, 0.26), (0.43, 0.36), (0.52, 0.399), (0.79, 0.335), (0.965, 0.368), (1.09, 0.217)],
        coat,
        24,
        scales=(1, 0.86),
    )
    for y, d in [(0.48, 0.389), (0.73, 0.37), (0.94, 0.38)]:
        p.ball((0, y, d * 0.83), 0.05, gold, 10, "Brass")
    p.lathe((0, 0, 0), [(0.408, 0.33), (0.436, 0.395), (0.497, 0.386)], hat, 24, scales=(1, 0.88))
    p.ball((0, 1.412, 0), (0.496, 0.49, 0.452), hair, 24)
    p.ball((0, 1.433, 0.128), (0.47, 0.446, 0.408), skin, 24)
    for s in [-1, 1]:
        p.ball((s * 0.431, 1.477, 0.24), (0.09, 0.16, 0.09), hair)
        p.ball((s * 0.192, 1.42, 0.492), (0.046, 0.078, 0.041), "261a2e")
        p.ball((s * 0.2, 1.451, 0.529), 0.014, snow, 8)
        p.ball((s * 0.293, 1.329, 0.443), (0.081, 0.043, 0.031), "fa8070")
        p.ball((s * 0.462, 1.397, 0.072), (0.121, 0.184, 0.186), scarf)
    for j in range(5):
        p.ball(
            ((j - 2) * 0.153, 1.724 + 0.046 * sin(2 * j), 0.377 - 0.028 * (j - 2) ** 2),
            (0.149, 0.147, 0.121),
            hair,
        )
    p.line([(-0.082, 1.297, 0.509), (0, 1.263, 0.497), (0.082, 1.297, 0.509)], 0.014, chocolate)
    p.ball((0, 1.041, 0.053), (0.482, 0.146, 0.441), scarf, 24)
    p.ball((0.224, 0.866, 0.34), (0.112, 0.256, 0.076), scarf, 12)
    p.lathe(
        (0, 0, 0), [(1.64, 0.51), (1.781, 0.535), (1.96, 0.462), (2.11, 0.31), (2.208, 0.057)], coat, 24
    )
    p.beam((0, 1.99, 0), (0.46, 2.39, 0), 0.34, coat, 24, r2=0.131)
    p.beam((0.425, 2.382, 0), (0.691, 2.05, 0), 0.15, coat, 16, r2=0.062)
    p.ball((0.683, 2.008, 0.03), 0.191, cream, 16)
    p.lathe((0, 0, 0), [(1.59, 0.483), (1.629, 0.558), (1.756, 0.564), (1.802, 0.529)], hat, 32)
    for j in range(30):
        a = j * tau / 30
        p.beam(
            (0.553 * sin(a), 1.64, 0.553 * cos(a)),
            (0.551 * sin(a), 1.759, 0.551 * cos(a)),
            0.024,
            hat,
            6,
        )
        p.ball((0.49 * sin(a), 1.87 + 0.045 * (j % 2), 0.49 * cos(a)), 0.037, scarf, 6)
    p.star((0, 1.686, 0.582), 0.088, red, 5, "Brass")
    p.bake()
    for s, side in [(-1, "L"), (1, "R")]:
        p = Part(name + "Arm" + side, (s * 0.29, 0.916, 0), actor)
        p.beam((0, 0, 0), (0.19 * s, -0.32, 0.058), 0.137, coat, 12, r2=0.126)
        p.ball((0, 0, 0), 0.142, coat)
        p.ball((s * 0.169, -0.294, 0.058), 0.139, cream)
        p.ball((s * 0.207, -0.389, 0.088), (0.129, 0.141, 0.149), hat)
        p.ball((s * 0.151, -0.369, 0.196), 0.063, hat)
        p.bake()
        p = Part(name + "Foot" + side, (s * 0.18, 0.462, 0), actor)
        p.beam((0, 0, 0), (0, -0.291, 0), 0.124, navy, 12)
        p.ball((0, -0.313, 0.06), (0.154, 0.146, 0.224), chocolate)
        p.ball((0, -0.244, 0), (0.152, 0.064, 0.166), brass)
        p.box((0, -0.438, 0.06), (0.065, 0.076, 0.348), frost)
        p.bake()
    return actor


base()
landscape()
lodge("CiderMill", -4.82, -2.21, 3.42, 2.65, 0.4, "af3627")
lodge("Bakery", 5, -2.37, 3.28, 3.12, -0.47, "cd642f")
clocktower()
decorations()
cableway()
holiday()
skater("Pip", 0, "d51112", "fff5d9", "0a8b65", "632c17", "ffb885")

# Material-colored viewport for opening the source without a render setup.
for screen in bpy.data.screens:
    for area in screen.areas:
        if area.type == "VIEW_3D":
            space = area.spaces.active
            space.shading.color_type = "VERTEX"
            space.shading.show_cavity = True
            space.overlay.show_overlays = False
            space.region_3d.view_distance = 29
            space.region_3d.view_location = (0, 0, 3.9)
            space.region_3d.view_rotation = Euler((1.31, 0, 0.025)).to_quaternion()
bpy.ops.wm.save_as_mainfile(filepath=str(root / "art" / "Snowfall.blend"), compress=True)
