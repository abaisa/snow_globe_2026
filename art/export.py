"""Export a copy with short-range occlusion baked into the vertex tints.
Tint data in the source .blend stays untouched. Moving parts are isolated.
"""

import math
import sys
from array import array

import bmesh
import bpy
from mathutils import Vector
from mathutils.bvhtree import BVHTree


def ambient_occlusion():
    scene = bpy.context.scene
    bpy.context.view_layer.update()
    solids = [o for o in scene.objects if o.type == "MESH"]
    fixed = [o for o in solids if not o.parent and o.name != "Gondola"]
    groups = [fixed, [o for o in solids if o.parent and o.parent.name == "Pip"]]
    # Deterministic cosine-weighted directions on a local hemisphere.
    count = 16
    directions = []
    for i in range(count):
        r = math.sqrt((i + 0.5) / count)
        phi = i * 2.399963
        directions.append(Vector((r * math.cos(phi), r * math.sin(phi), math.sqrt(1 - r * r))))
    up = Vector((0, 0, 1))
    for group in groups:
        if not group:
            continue
        points, faces = [], []
        for ob in group:
            base = len(points)
            points.extend(ob.matrix_world @ v.co for v in ob.data.vertices)
            faces.extend(tuple(base + i for i in f.vertices) for f in ob.data.polygons)
        tree = BVHTree.FromPolygons(points, faces)
        for ob in group:
            mesh = ob.data
            tint = mesh.color_attributes.get("Tint")
            if not tint or tint.domain != "POINT":
                continue
            dist = 0.31 if ob.parent else 1.06
            skip = {i for i, slot in enumerate(ob.material_slots) if slot.name == "Light"}
            protected = {
                i for poly in mesh.polygons if poly.material_index in skip for i in poly.vertices
            }
            cols = array("f", [0]) * len(mesh.vertices) * 4
            tint.data.foreach_get("color", cols)
            normal_matrix = ob.matrix_world.inverted_safe().transposed().to_3x3()
            for v in mesh.vertices:
                if v.index in protected:
                    continue
                normal = (normal_matrix @ v.normal).normalized()
                origin = ob.matrix_world @ v.co + normal * 0.008
                span = up.rotation_difference(normal)
                occlusion = 0
                for d in directions:
                    length = tree.ray_cast(origin, span @ d, dist)[3]
                    if length is not None:
                        occlusion += 1 - length / dist
                f = occlusion / count
                # Preserve blue skylight in crevices and avoid over-darkening buried seams.
                i = v.index * 4
                cols[i] *= max(0.22, (1 - f * 0.88) ** 1.6)
                cols[i + 1] *= max(0.24, (1 - f * 0.81) ** 1.55)
                cols[i + 2] *= max(0.31, (1 - f * 0.71) ** 1.45)
            tint.data.foreach_set("color", cols)
            mesh.update()


def split_banks(source, name):
    """Make the south bank movable in the exported scene only.

    The original modelling file batches both shores together. In Blender's
    local axes the two sets of decorations are separated by Y = -1.55.
    Assign whole islands so handmade additions are never sliced in two.
    """
    back = bpy.data.objects.get(source)
    if not back or name in bpy.data.objects:
        return
    mesh = bmesh.new()
    mesh.from_mesh(back.data)
    near = set()
    seen = set()
    for start in mesh.verts:
        if start in seen:
            continue
        island = [start]
        seen.add(start)
        for vertex in island:
            for edge in vertex.link_edges:
                other = edge.other_vert(vertex)
                if other not in seen:
                    seen.add(other)
                    island.append(other)
        if sum(v.co.y for v in island) < -1.55 * len(island):
            near.update(v.index for v in island)
    if near and len(near) < len(mesh.verts):
        front = back.copy()
        front.data = back.data.copy()
        front.name = name
        bpy.context.scene.collection.objects.link(front)
        copy = mesh.copy()
        for part, obj in ((mesh, back), (copy, front)):
            remove = [v for v in part.verts if (v.index in near) == (obj == back)]
            bmesh.ops.delete(part, geom=remove, context="VERTS")
            part.to_mesh(obj.data)
            obj.data.update()
        copy.free()
    mesh.free()


ambient_occlusion()
split_banks("Promenade", "SouthBank")
split_banks("Presents", "SleighGifts")
bpy.ops.export_scene.gltf(
    filepath=sys.argv[sys.argv.index("--") + 1],
    export_format="GLB",
    export_yup=True,
    export_vertex_color="ACTIVE",
    export_materials="EXPORT",
)
