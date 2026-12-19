"""
Zero-Dependency glTF 2.0 Binary (.glb) Exporter for Blender 3.6 & 4.x.

Works completely without `numpy` (uses Python stdlib `struct` + `json`),
converting Blender Z-up hierarchies, evaluated modifiers (Bevel, Smooth),
multi-material meshes, Principled BSDF PBR materials, and emissive strengths
into spec-compliant `.glb` files readable by Three.js `GLTFLoader`.
"""

import json
import math
import os
import struct

import bpy
from mathutils import Matrix


# Proper right-handed rotation (-90 deg around X): Blender Z-up -> glTF Y-up
_C = Matrix.Rotation(math.radians(-90.0), 4, "X")
_C_INV = _C.inverted()


def _pad4(data: bytes, pad_byte: bytes = b"\x00") -> bytes:
    rem = len(data) % 4
    return data if rem == 0 else data + pad_byte * (4 - rem)


def _extract_material(mat, used_extensions):
    """Convert a Blender Principled BSDF material to a glTF 2.0 PBR material dict."""
    if mat is None:
        return {
            "name": "DefaultMat",
            "pbrMetallicRoughness": {
                "baseColorFactor": [0.7, 0.7, 0.7, 1.0],
                "metallicFactor": 0.0,
                "roughnessFactor": 0.65,
            },
        }

    base_col = [0.7, 0.7, 0.7, 1.0]
    metallic = 0.0
    roughness = 0.6
    emissive = [0.0, 0.0, 0.0]
    em_strength = 0.0

    if mat.use_nodes and mat.node_tree:
        bsdf = mat.node_tree.nodes.get("Principled BSDF")
        if bsdf:
            bc = bsdf.inputs["Base Color"].default_value
            base_col = [float(bc[0]), float(bc[1]), float(bc[2]), float(bc[3])]
            metallic = float(bsdf.inputs["Metallic"].default_value)
            roughness = float(bsdf.inputs["Roughness"].default_value)
            em_key = "Emission Color" if "Emission Color" in bsdf.inputs else "Emission"
            if em_key in bsdf.inputs:
                ec = bsdf.inputs[em_key].default_value
                emissive = [float(ec[0]), float(ec[1]), float(ec[2])]
            if "Emission Strength" in bsdf.inputs:
                em_strength = float(bsdf.inputs["Emission Strength"].default_value)

    out = {
        "name": mat.name,
        "pbrMetallicRoughness": {
            "baseColorFactor": base_col,
            "metallicFactor": max(0.0, min(1.0, metallic)),
            "roughnessFactor": max(0.04, min(1.0, roughness)),
        },
        "doubleSided": True,
    }
    if em_strength > 0.001 and (emissive[0] > 0.001 or emissive[1] > 0.001 or emissive[2] > 0.001):
        out["emissiveFactor"] = [
            max(0.0, min(1.0, emissive[0])),
            max(0.0, min(1.0, emissive[1])),
            max(0.0, min(1.0, emissive[2])),
        ]
        if em_strength > 1.0:
            used_extensions.add("KHR_materials_emissive_strength")
            out["extensions"] = {
                "KHR_materials_emissive_strength": {
                    "emissiveStrength": round(em_strength, 3),
                }
            }
    return out


def export_scene_to_glb(out_path, root_objects=None, anim_clips=None):
    """
    Export all visible MESH & EMPTY objects in the current Blender scene
    (preserving exact parent-child node hierarchy, object names, and optional
    embedded glTF 2.0 keyframe AnimationClips!) to a spec-compliant `.glb` file.

    anim_clips: optional list of (clip_name, fps, frame_count, pose_fn) tuples.
      pose_fn(frame_idx, frame_count) mutates Blender object transforms per frame.
    """
    scene = bpy.context.scene
    bpy.context.view_layer.update()
    depsgraph = bpy.context.evaluated_depsgraph_get()

    if root_objects is None:
        all_objs = [o for o in scene.objects if o.type in ("MESH", "EMPTY") and not o.hide_render]
    else:
        seen = set()
        all_objs = []

        def collect(o):
            if o in seen or o.hide_render:
                return
            if o.type in ("MESH", "EMPTY"):
                seen.add(o)
                all_objs.append(o)
            for ch in o.children:
                collect(ch)

        for r in root_objects:
            collect(r)

    obj_to_node_idx = {obj: idx for idx, obj in enumerate(all_objs)}

    bin_chunks = bytearray()
    buffer_views = []
    accessors = []
    materials = []
    mat_index_map = {}
    meshes = []
    nodes = []
    used_extensions = set()

    def get_mat_idx(mat):
        key = mat.name if mat is not None else "__default__"
        if key not in mat_index_map:
            mat_index_map[key] = len(materials)
            materials.append(_extract_material(mat, used_extensions))
        return mat_index_map[key]

    def append_bin(raw_bytes, target=None):
        # Ensure 4-byte offset alignment
        rem = len(bin_chunks) % 4
        if rem:
            bin_chunks.extend(b"\x00" * (4 - rem))
        offset = len(bin_chunks)
        bin_chunks.extend(raw_bytes)
        bv = {
            "buffer": 0,
            "byteOffset": offset,
            "byteLength": len(raw_bytes),
        }
        if target is not None:
            bv["target"] = target
        bv_idx = len(buffer_views)
        buffer_views.append(bv)
        return bv_idx

    def extract_mesh_index(obj):
        eval_obj = obj.evaluated_get(depsgraph)
        me = eval_obj.to_mesh()
        if me is None or len(me.polygons) == 0:
            eval_obj.to_mesh_clear()
            return None

        me.calc_loop_triangles()
        by_mat = {}
        for tri in me.loop_triangles:
            by_mat.setdefault(tri.material_index, []).append(tri)

        primitives = []
        verts = me.vertices
        polys = me.polygons
        mat_slots = eval_obj.material_slots

        for m_slot_idx, tris in by_mat.items():
            pos_list = []
            nrm_list = []
            idx_list = []
            min_p = [1e9, 1e9, 1e9]
            max_p = [-1e9, -1e9, -1e9]

            v_cursor = 0
            for tri in tris:
                poly = polys[tri.polygon_index]
                use_smooth = poly.use_smooth
                f_nrm = tri.normal
                for loop_v_idx, v_idx in enumerate(tri.vertices):
                    co = verts[v_idx].co
                    # Convert local Blender Z-up -> glTF Y-up: (x, z, -y)
                    gx, gy, gz = float(co.x), float(co.z), float(-co.y)
                    pos_list.extend((gx, gy, gz))
                    if gx < min_p[0]:
                        min_p[0] = gx
                    if gy < min_p[1]:
                        min_p[1] = gy
                    if gz < min_p[2]:
                        min_p[2] = gz
                    if gx > max_p[0]:
                        max_p[0] = gx
                    if gy > max_p[1]:
                        max_p[1] = gy
                    if gz > max_p[2]:
                        max_p[2] = gz

                    vn = verts[v_idx].normal if use_smooth else f_nrm
                    nx, ny, nz = float(vn.x), float(vn.z), float(-vn.y)
                    nlen = math.sqrt(nx * nx + ny * ny + nz * nz)
                    if nlen > 1e-6:
                        nx /= nlen
                        ny /= nlen
                        nz /= nlen
                    else:
                        nx, ny, nz = 0.0, 1.0, 0.0
                    nrm_list.extend((nx, ny, nz))
                    idx_list.append(v_cursor)
                    v_cursor += 1

            if v_cursor == 0:
                continue

            pos_bytes = struct.pack(f"<{len(pos_list)}f", *pos_list)
            nrm_bytes = struct.pack(f"<{len(nrm_list)}f", *nrm_list)
            use_u16 = v_cursor <= 65535
            idx_fmt = f"<{len(idx_list)}H" if use_u16 else f"<{len(idx_list)}I"
            idx_bytes = struct.pack(idx_fmt, *idx_list)

            bv_pos = append_bin(pos_bytes, target=34962)
            bv_nrm = append_bin(nrm_bytes, target=34962)
            bv_idx = append_bin(idx_bytes, target=34963)

            acc_pos = len(accessors)
            accessors.append(
                {
                    "bufferView": bv_pos,
                    "componentType": 5126,  # FLOAT
                    "count": v_cursor,
                    "type": "VEC3",
                    "min": min_p,
                    "max": max_p,
                }
            )
            acc_nrm = len(accessors)
            accessors.append(
                {
                    "bufferView": bv_nrm,
                    "componentType": 5126,  # FLOAT
                    "count": v_cursor,
                    "type": "VEC3",
                }
            )
            acc_idx = len(accessors)
            accessors.append(
                {
                    "bufferView": bv_idx,
                    "componentType": 5123 if use_u16 else 5125,  # UNSIGNED_SHORT / UNSIGNED_INT
                    "count": len(idx_list),
                    "type": "SCALAR",
                }
            )

            mat_obj = mat_slots[m_slot_idx].material if m_slot_idx < len(mat_slots) else None
            primitives.append(
                {
                    "attributes": {"POSITION": acc_pos, "NORMAL": acc_nrm},
                    "indices": acc_idx,
                    "material": get_mat_idx(mat_obj),
                    "mode": 4,  # TRIANGLES
                }
            )

        eval_obj.to_mesh_clear()
        if not primitives:
            return None
        mesh_idx = len(meshes)
        meshes.append({"name": obj.name, "primitives": primitives})
        return mesh_idx

    # Build glTF node list with exact parent-child local transforms in Y-up space
    root_indices = []
    for obj in all_objs:
        if obj.parent and obj.parent in obj_to_node_idx:
            # Local matrix relative to parent in Blender space
            local_m = obj.parent.matrix_world.inverted() @ obj.matrix_world
        else:
            local_m = obj.matrix_world.copy()
            root_indices.append(obj_to_node_idx[obj])

        gltf_m = _C @ local_m @ _C_INV
        t, q, s = gltf_m.decompose()

        node_dict = {
            "name": obj.name,
            "translation": [round(float(t.x), 5), round(float(t.y), 5), round(float(t.z), 5)],
            "rotation": [round(float(q.x), 5), round(float(q.y), 5), round(float(q.z), 5), round(float(q.w), 5)],
            "scale": [round(float(s.x), 5), round(float(s.y), 5), round(float(s.z), 5)],
        }
        child_ids = [obj_to_node_idx[ch] for ch in obj.children if ch in obj_to_node_idx]
        if child_ids:
            node_dict["children"] = child_ids
        if obj.type == "MESH":
            m_idx = extract_mesh_index(obj)
            if m_idx is not None:
                node_dict["mesh"] = m_idx
        nodes.append(node_dict)

    # Optional embedded glTF 2.0 keyframe AnimationClips (Idle / Walk / Attack / Gallop)
    animations = []
    if anim_clips:
        for clip_name, fps, frame_count, pose_fn in anim_clips:
            n_frames = max(2, int(frame_count))
            times = [round(f / max(1.0, float(fps)), 5) for f in range(n_frames)]
            node_trans = {idx: [] for idx in range(len(all_objs))}
            node_rots = {idx: [] for idx in range(len(all_objs))}

            for f_idx in range(n_frames):
                pose_fn(f_idx, n_frames)
                bpy.context.view_layer.update()
                for obj_idx, obj in enumerate(all_objs):
                    if obj.parent and obj.parent in obj_to_node_idx:
                        local_m = obj.parent.matrix_world.inverted() @ obj.matrix_world
                    else:
                        local_m = obj.matrix_world.copy()
                    gltf_m = _C @ local_m @ _C_INV
                    t, q, _s = gltf_m.decompose()
                    node_trans[obj_idx].append((float(t.x), float(t.y), float(t.z)))
                    node_rots[obj_idx].append((float(q.x), float(q.y), float(q.z), float(q.w)))

            # Write shared keyframe timestamp accessor for this clip
            time_bytes = struct.pack(f"<{len(times)}f", *times)
            bv_time = append_bin(time_bytes)
            acc_time = len(accessors)
            accessors.append(
                {
                    "bufferView": bv_time,
                    "componentType": 5126,
                    "count": len(times),
                    "type": "SCALAR",
                    "min": [times[0]],
                    "max": [times[-1]],
                }
            )

            channels = []
            samplers = []
            for obj_idx in range(len(all_objs)):
                t_seq = node_trans[obj_idx]
                r_seq = node_rots[obj_idx]
                t_changed = any(
                    abs(a[k] - t_seq[0][k]) > 1e-4 for a in t_seq[1:] for k in range(3)
                )
                r_changed = any(
                    abs(a[k] - r_seq[0][k]) > 1e-4 for a in r_seq[1:] for k in range(4)
                )
                if t_changed:
                    flat_t = [v for tup in t_seq for v in tup]
                    bv_t = append_bin(struct.pack(f"<{len(flat_t)}f", *flat_t))
                    acc_t = len(accessors)
                    accessors.append({"bufferView": bv_t, "componentType": 5126, "count": len(t_seq), "type": "VEC3"})
                    s_idx = len(samplers)
                    samplers.append({"input": acc_time, "interpolation": "LINEAR", "output": acc_t})
                    channels.append({"sampler": s_idx, "target": {"node": obj_idx, "path": "translation"}})
                if r_changed:
                    # Ensure quaternion hemisphere continuity across consecutive frames
                    fixed_r = [r_seq[0]]
                    for q_cur in r_seq[1:]:
                        q_prev = fixed_r[-1]
                        dot = sum(q_cur[k] * q_prev[k] for k in range(4))
                        fixed_r.append(tuple(-v for v in q_cur) if dot < 0.0 else q_cur)
                    flat_r = [v for tup in fixed_r for v in tup]
                    bv_r = append_bin(struct.pack(f"<{len(flat_r)}f", *flat_r))
                    acc_r = len(accessors)
                    accessors.append({"bufferView": bv_r, "componentType": 5126, "count": len(fixed_r), "type": "VEC4"})
                    s_idx = len(samplers)
                    samplers.append({"input": acc_time, "interpolation": "LINEAR", "output": acc_r})
                    channels.append({"sampler": s_idx, "target": {"node": obj_idx, "path": "rotation"}})

            if channels:
                animations.append({"name": clip_name, "channels": channels, "samplers": samplers})

        # Restore frame 0 of first clip as clean default rest pose
        anim_clips[0][3](0, max(2, int(anim_clips[0][2])))
        bpy.context.view_layer.update()

    bin_padded = _pad4(bytes(bin_chunks), b"\x00")
    gltf = {
        "asset": {"version": "2.0", "generator": "OneRing Zero-Numpy Blender GLB Exporter"},
        "scene": 0,
        "scenes": [{"name": "OneRingAsset", "nodes": root_indices}],
        "nodes": nodes,
        "meshes": meshes,
        "materials": materials,
        "accessors": accessors,
        "bufferViews": buffer_views,
        "buffers": [{"byteLength": len(bin_padded)}],
    }
    if animations:
        gltf["animations"] = animations
    if used_extensions:
        gltf["extensionsUsed"] = sorted(used_extensions)

    json_bytes = _pad4(json.dumps(gltf, separators=(",", ":")).encode("utf-8"), b" ")
    total_len = 12 + 8 + len(json_bytes) + 8 + len(bin_padded)

    os.makedirs(os.path.dirname(out_path), exist_ok=True)
    with open(out_path, "wb") as fh:
        # GLB Header
        fh.write(struct.pack("<4sII", b"glTF", 2, total_len))
        # JSON Chunk
        fh.write(struct.pack("<II", len(json_bytes), 0x4E4F534A))
        fh.write(json_bytes)
        # BIN Chunk
        fh.write(struct.pack("<II", len(bin_padded), 0x004E4942))
        fh.write(bin_padded)

    return out_path
