#!/usr/bin/env python3
"""
TOP RACING 4.0 — PROJECT AUTOMOTIVE DNA (Phase 02)
1. Surgically upgrades existing GLBs 0-4 (gt3, supercar, gtr, jdm, hypercar):
   - Aligns directly to world.js meters (-Z front, +Z rear, +Y up, ground y=0)
   - Excises fused static black wheel cylinders & inserts fitted 3D matte-black inner wheel wells
   - Runs crease-preserving Taubin surface fairing + area-weighted smooth normals
   - Splits mesh into 5 named PBR materials: BodyPaint, CabinGlass, CarbonTrim, HeadlampLens, TaillampLens
   - Optimizes embedded textures to crisp 1024px/512px JPEG (~80% payload reduction)
2. Generates 5 bicubic-spline lofted multi-material automotive GLBs for vehicles 5-9:
   - muscle.glb (Ironclad 427), rally.glb (Mistral Rally RS), suv.glb (Nomad Trail X),
     classic.glb (Monza 68 Classic), concept.glb (Aether Concept X)
   - Compound-curved bodywork, flared open wheel arches + inner wheel wells, sculpted pillars,
     transparent CabinGlass, visible 3D cockpit interiors (seats, harness, dash, roll cage, wheel),
     carbon splitters/diffusers, chrome/aluminium accents, and sculpted LED head/taillamps.
3. Optimizes traffic-sedan.glb and safety-truck.glb texture payloads.
"""
import io
import json
import math
import pathlib
import struct
import numpy as np
from PIL import Image, ImageDraw
from scipy.interpolate import PchipInterpolator

ROOT = pathlib.Path("/Users/mayankgautam/Desktop/game/kumori-racing")
RAW_DIR = ROOT / ".raw-glb-backup"
OUT_DIR = ROOT / "public/assets/models"


# =============================================================================
# GLB READER / WRITER HELPERS
# =============================================================================

def read_glb(path: pathlib.Path):
    b = path.read_bytes()
    magic, ver, total_len = struct.unpack_from("<4sII", b, 0)
    assert magic == b"glTF", f"Not a GLB: {path}"
    jlen, jtype = struct.unpack_from("<II", b, 12)
    gltf = json.loads(b[20 : 20 + jlen].decode("utf-8"))
    blen, btype = struct.unpack_from("<II", b, 20 + jlen)
    bin_data = b[28 + jlen : 28 + jlen + blen]
    return gltf, bin_data


def get_accessor_array(gltf, bin_data, acc_idx):
    acc = gltf["accessors"][acc_idx]
    bv = gltf["bufferViews"][acc["bufferView"]]
    comp_map = {5120: np.int8, 5121: np.uint8, 5122: np.int16, 5123: np.uint16, 5125: np.uint32, 5126: np.float32}
    type_n = {"SCALAR": 1, "VEC2": 2, "VEC3": 3, "VEC4": 4}
    dtype = comp_map[acc["componentType"]]
    ncomp = type_n[acc["type"]]
    count = acc["count"]
    off = bv.get("byteOffset", 0) + acc.get("byteOffset", 0)
    stride = bv.get("byteStride", 0)
    item_sz = np.dtype(dtype).itemsize * ncomp
    if stride and stride != item_sz:
        out = np.empty((count, ncomp), dtype=dtype)
        for i in range(count):
            out[i] = np.frombuffer(bin_data, dtype=dtype, count=ncomp, offset=off + i * stride)
        return out if ncomp > 1 else out.reshape(-1)
    arr = np.frombuffer(bin_data, dtype=dtype, count=count * ncomp, offset=off).copy()
    return arr.reshape(count, ncomp) if ncomp > 1 else arr


def pad4(data: bytes, pad_byte=b"\x00") -> bytes:
    rem = len(data) % 4
    return data if rem == 0 else data + pad_byte * (4 - rem)


def write_glb(path: pathlib.Path, primitives: list, materials: list, images_bytes: list):
    """
    primitives: list of dict {pos: (N,3) f32, norm: (N,3) f32, uv: (N,2) f32, idx: (M,) u32, material: int}
    materials: list of glTF material dicts
    images_bytes: list of (mimeType, bytes)
    """
    bin_chunks = []
    buffer_views = []
    accessors = []
    byte_cursor = 0

    def append_bv(raw_bytes: bytes, target=None):
        nonlocal byte_cursor
        aligned = pad4(raw_bytes, b"\x00")
        idx = len(buffer_views)
        bv = {"buffer": 0, "byteOffset": byte_cursor, "byteLength": len(raw_bytes)}
        if target is not None:
            bv["target"] = target
        buffer_views.append(bv)
        bin_chunks.append(aligned)
        byte_cursor += len(aligned)
        return idx

    gltf_images = []
    gltf_textures = []
    for mime, img_b in images_bytes:
        bv_idx = append_bv(img_b)
        im_idx = len(gltf_images)
        gltf_images.append({"bufferView": bv_idx, "mimeType": mime})
        gltf_textures.append({"sampler": 0, "source": im_idx})

    gltf_prims = []
    for pr in primitives:
        pos = np.ascontiguousarray(pr["pos"], dtype=np.float32)
        norm = np.ascontiguousarray(pr["norm"], dtype=np.float32)
        uv = np.ascontiguousarray(pr["uv"], dtype=np.float32)
        indices = np.ascontiguousarray(pr["idx"], dtype=np.uint32)
        if len(pos) == 0 or len(indices) == 0:
            continue

        bv_pos = append_bv(pos.tobytes(), 34962)
        acc_pos = len(accessors)
        accessors.append({
            "bufferView": bv_pos,
            "componentType": 5126,
            "count": int(len(pos)),
            "type": "VEC3",
            "min": [float(x) for x in pos.min(axis=0)],
            "max": [float(x) for x in pos.max(axis=0)],
        })

        bv_norm = append_bv(norm.tobytes(), 34962)
        acc_norm = len(accessors)
        accessors.append({
            "bufferView": bv_norm,
            "componentType": 5126,
            "count": int(len(norm)),
            "type": "VEC3",
        })

        bv_uv = append_bv(uv.tobytes(), 34962)
        acc_uv = len(accessors)
        accessors.append({
            "bufferView": bv_uv,
            "componentType": 5126,
            "count": int(len(uv)),
            "type": "VEC2",
        })

        if len(pos) < 65535:
            idx_arr = indices.astype(np.uint16)
            comp_type = 5123
        else:
            idx_arr = indices.astype(np.uint32)
            comp_type = 5125
        bv_idx = append_bv(idx_arr.tobytes(), 34963)
        acc_idx = len(accessors)
        accessors.append({
            "bufferView": bv_idx,
            "componentType": comp_type,
            "count": int(len(idx_arr)),
            "type": "SCALAR",
        })

        gltf_prims.append({
            "attributes": {"POSITION": acc_pos, "NORMAL": acc_norm, "TEXCOORD_0": acc_uv},
            "indices": acc_idx,
            "material": pr["material"],
        })

    bin_blob = b"".join(bin_chunks)
    gltf = {
        "asset": {"version": "2.0", "generator": "TopRacing-4.0-AutomotiveDNA"},
        "scene": 0,
        "scenes": [{"nodes": [0]}],
        "nodes": [{"name": path.stem, "mesh": 0}],
        "meshes": [{"name": path.stem, "primitives": gltf_prims}],
        "materials": materials,
        "buffers": [{"byteLength": len(bin_blob)}],
        "bufferViews": buffer_views,
        "accessors": accessors,
    }
    if gltf_images:
        gltf["samplers"] = [{"magFilter": 9729, "minFilter": 9987, "wrapS": 10497, "wrapT": 10497}]
        gltf["images"] = gltf_images
        gltf["textures"] = gltf_textures

    json_bytes = pad4(json.dumps(gltf, separators=(",", ":")).encode("utf-8"), b" ")
    total_len = 12 + 8 + len(json_bytes) + 8 + len(bin_blob)
    header = struct.pack("<4sII", b"glTF", 2, total_len)
    j_hdr = struct.pack("<II", len(json_bytes), 0x4E4F534A)
    b_hdr = struct.pack("<II", len(bin_blob), 0x004E4942)
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_bytes(header + j_hdr + json_bytes + b_hdr + bin_blob)


# =============================================================================
# MESH GEOMETRY & SMOOTHING UTILITIES
# =============================================================================

def compute_smooth_normals(pos: np.ndarray, tris: np.ndarray) -> np.ndarray:
    v0 = pos[tris[:, 0]]
    v1 = pos[tris[:, 1]]
    v2 = pos[tris[:, 2]]
    fn = np.cross(v1 - v0, v2 - v0)  # area-weighted face normals
    vn = np.zeros_like(pos, dtype=np.float64)
    np.add.at(vn, tris[:, 0], fn)
    np.add.at(vn, tris[:, 1], fn)
    np.add.at(vn, tris[:, 2], fn)
    lens = np.linalg.norm(vn, axis=1, keepdims=True)
    vn = np.where(lens > 1e-10, vn / np.maximum(lens, 1e-10), np.array([0.0, 1.0, 0.0]))
    return vn.astype(np.float32)


def taubin_fair_welded(pos: np.ndarray, tris: np.ndarray, mask: np.ndarray, iters=5, lam=0.40, mu=-0.42):
    """Crease-preserving Taubin fairing with spatial welding so UV seams never split."""
    q = np.round(pos * 5000.0).astype(np.int64)
    _, inv, counts = np.unique(q, axis=0, return_inverse=True, return_counts=True)
    n_u = len(counts)
    u_pos = np.zeros((n_u, 3), dtype=np.float64)
    np.add.at(u_pos, inv, pos)
    u_pos /= counts[:, None]

    # Welded triangles
    wt = inv[tris]
    valid = (wt[:, 0] != wt[:, 1]) & (wt[:, 1] != wt[:, 2]) & (wt[:, 2] != wt[:, 0])
    wt = wt[valid]

    # Compute face normals and detect sharp feature edges (dihedral > 28 deg)
    v0, v1, v2 = u_pos[wt[:, 0]], u_pos[wt[:, 1]], u_pos[wt[:, 2]]
    fn = np.cross(v1 - v0, v2 - v0)
    fn_len = np.linalg.norm(fn, axis=1, keepdims=True)
    fn = fn / np.maximum(fn_len, 1e-10)

    # Identify sharp vertices by checking minimum dot product of adjacent faces at each vertex
    # Vectorized via mean normal consistency
    v_n_sum = np.zeros((n_u, 3), dtype=np.float64)
    v_n_cnt = np.zeros(n_u, dtype=np.float64)
    for k in range(3):
        np.add.at(v_n_sum, wt[:, k], fn)
        np.add.at(v_n_cnt, wt[:, k], 1.0)
    mean_n = v_n_sum / np.maximum(v_n_cnt[:, None], 1.0)
    coherence = np.linalg.norm(mean_n, axis=1)  # ~1.0 on smooth panels, <0.90 on sharp creases

    # Restrict fairing to mask vertices with smooth normal coherence & away from boundaries
    u_mask = np.zeros(n_u, dtype=bool)
    u_mask[inv[mask]] = True
    smoothable = u_mask & (coherence > 0.91) & (v_n_cnt >= 3)

    # Build edge lists for Laplacian
    e_a = np.concatenate([wt[:, 0], wt[:, 1], wt[:, 2], wt[:, 1], wt[:, 2], wt[:, 0]])
    e_b = np.concatenate([wt[:, 1], wt[:, 2], wt[:, 0], wt[:, 0], wt[:, 1], wt[:, 2]])
    deg = np.zeros(n_u, dtype=np.float64)
    np.add.at(deg, e_a, 1.0)
    deg = np.maximum(deg, 1.0)

    for _ in range(iters):
        for w in (lam, mu):
            nbr_sum = np.zeros((n_u, 3), dtype=np.float64)
            np.add.at(nbr_sum, e_a, u_pos[e_b])
            avg = nbr_sum / deg[:, None]
            delta = avg - u_pos
            u_pos[smoothable] += w * delta[smoothable]

    return u_pos[inv].astype(np.float32)


def make_wheel_well_mesh(hub_x, hub_y, hub_z, is_left, radius=0.382, depth=0.32, outer_x_fn=None):
    """Build a closed matte-black 3D wheel arch liner + inner backing plate tucked strictly inside fender width."""
    segs = 26
    angles = np.linspace(-0.12 * math.pi, 1.12 * math.pi, segs + 1)
    sign = -1.0 if is_left else 1.0
    default_outer = abs(hub_x) + 0.095
    x_inner = sign * (abs(hub_x) - depth)

    verts = []
    uvs = []
    tris = []

    # Outer cylindrical arch liner (inward-facing normals toward wheel, clamped strictly inside outer body skin!)
    for i, a in enumerate(angles):
        cy = hub_y + math.sin(a) * radius
        cz = hub_z + math.cos(a) * radius
        xo = outer_x_fn(cz) if outer_x_fn is not None else default_outer
        x_outer = sign * max(abs(hub_x) - 0.05, xo)
        verts.append([x_outer, cy, cz])
        uvs.append([i / segs, 0.0])
        verts.append([x_inner, cy, cz])
        uvs.append([i / segs, 1.0])

    for i in range(segs):
        a0, b0 = 2 * i, 2 * i + 1
        a1, b1 = 2 * (i + 1), 2 * (i + 1) + 1
        if is_left:
            tris.append([a0, b0, b1])
            tris.append([a0, b1, a1])
        else:
            tris.append([a0, b1, b0])
            tris.append([a0, a1, b1])

    # Inner flat bulkhead backing disc closing view into chassis
    c_idx = len(verts)
    verts.append([x_inner, hub_y, hub_z])
    uvs.append([0.5, 0.5])
    ring_start = len(verts)
    for i, a in enumerate(angles):
        cy = hub_y + math.sin(a) * (radius * 1.02)
        cz = hub_z + math.cos(a) * (radius * 1.02)
        verts.append([x_inner, cy, cz])
        uvs.append([0.5 + 0.4 * math.cos(a), 0.5 + 0.4 * math.sin(a)])
    for i in range(segs):
        p0 = ring_start + i
        p1 = ring_start + i + 1
        if is_left:
            tris.append([c_idx, p1, p0])
        else:
            tris.append([c_idx, p0, p1])

    pos = np.array(verts, dtype=np.float32)
    tri_arr = np.array(tris, dtype=np.uint32)
    norm = compute_smooth_normals(pos, tri_arr)
    uv_arr = np.array(uvs, dtype=np.float32)
    return pos, norm, uv_arr, tri_arr


def merge_parts(parts):
    """Merge list of (pos, norm, uv, tris) into one (pos, norm, uv, tris)."""
    if not parts:
        return (
            np.zeros((0, 3), np.float32),
            np.zeros((0, 3), np.float32),
            np.zeros((0, 2), np.float32),
            np.zeros((0, 3), np.uint32),
        )
    all_p, all_n, all_u, all_t = [], [], [], []
    off = 0
    for p, n, u, t in parts:
        if len(p) == 0 or len(t) == 0:
            continue
        all_p.append(p.astype(np.float32))
        all_n.append(n.astype(np.float32))
        all_u.append(u.astype(np.float32))
        all_t.append(t.astype(np.uint32) + off)
        off += len(p)
    if not all_p:
        return (
            np.zeros((0, 3), np.float32),
            np.zeros((0, 3), np.float32),
            np.zeros((0, 2), np.float32),
            np.zeros((0, 3), np.uint32),
        )
    return np.vstack(all_p), np.vstack(all_n), np.vstack(all_u), np.vstack(all_t)


def subset_mesh(pos, norm, uv, tris):
    """Compact vertices referenced by a triangle subset."""
    if len(tris) == 0:
        return (
            np.zeros((0, 3), np.float32),
            np.zeros((0, 3), np.float32),
            np.zeros((0, 2), np.float32),
            np.zeros((0,), np.uint32),
        )
    uniq, inv = np.unique(tris.reshape(-1), return_inverse=True)
    return pos[uniq], norm[uniq], uv[uniq], inv.astype(np.uint32)


def reencode_image(raw_bytes: bytes, max_dim: int, quality: int = 88) -> tuple:
    im = Image.open(io.BytesIO(raw_bytes))
    if im.mode != "RGB":
        im = im.convert("RGB")
    w, h = im.size
    if max(w, h) > max_dim:
        sc = max_dim / max(w, h)
        im = im.resize((max(64, int(w * sc)), max(64, int(h * sc))), Image.Resampling.LANCZOS)
    buf = io.BytesIO()
    im.save(buf, format="JPEG", quality=quality, optimize=True)
    return "image/jpeg", buf.getvalue(), im


# =============================================================================
# PART A: SURGICAL UPGRADE OF EXISTING AI GLBs 0-4
# =============================================================================

EXISTING_SPECS = [
    # (filename, targetLen, zF, zR, xF, xR, yF, yR, cabYMin, rCut)
    ("gt3.glb",      4.50, -1.22,  1.185, 0.792, 0.808, 0.340, 0.345, 0.76, 0.355),
    ("supercar.glb", 4.48, -1.13,  1.365, 0.785, 0.810, 0.330, 0.340, 0.68, 0.350),
    ("gtr.glb",      4.46, -1.31,  1.200, 0.725, 0.745, 0.335, 0.340, 0.80, 0.340),
    ("jdm.glb",      4.38, -1.275, 1.220, 0.765, 0.772, 0.325, 0.330, 0.74, 0.350),
    ("hypercar.glb", 4.54, -1.24,  1.480, 0.800, 0.800, 0.335, 0.345, 0.66, 0.352),
]


def process_existing_car(spec):
    name, target_len, zF, zR, xF, xR, yF, yR, cab_y_min, r_cut = spec
    src = RAW_DIR / name
    gltf, bin_data = read_glb(src)
    pr = gltf["meshes"][0]["primitives"][0]

    pos_raw = get_accessor_array(gltf, bin_data, pr["attributes"]["POSITION"]).astype(np.float32)
    uv = get_accessor_array(gltf, bin_data, pr["attributes"]["TEXCOORD_0"]).astype(np.float32)
    idx = get_accessor_array(gltf, bin_data, pr["indices"]).astype(np.uint32).reshape(-1, 3)

    # Rotate into native world.js frame: Ry(-pi/2) -> (-z, y, x), scale to targetLen, ground minY=0.04
    pos = np.column_stack([-pos_raw[:, 2], pos_raw[:, 1], pos_raw[:, 0]])
    mn, mx = pos.min(axis=0), pos.max(axis=0)
    sz = mx - mn
    scale = target_len / max(float(sz[0]), float(sz[2]), 0.001)
    pos *= scale
    mn, mx = pos.min(axis=0), pos.max(axis=0)
    ctr = (mn + mx) * 0.5
    pos[:, 0] -= ctr[0]
    pos[:, 1] -= mn[1] - 0.04
    pos[:, 2] -= ctr[2]

    # Load and optimize embedded images (baseColor -> 1024px JPG, normal/rough -> 512px JPG)
    images_out = []
    base_img = None
    src_mat = gltf["materials"][0]
    pbr = src_mat.get("pbrMetallicRoughness", {})
    base_tex_idx = pbr.get("baseColorTexture", {}).get("index", 0)
    norm_tex_idx = src_mat.get("normalTexture", {}).get("index", None)
    mr_tex_idx = pbr.get("metallicRoughnessTexture", {}).get("index", None)

    def load_img_bytes(tex_idx):
        if tex_idx is None:
            return None
        im_def = gltf["images"][gltf["textures"][tex_idx]["source"]]
        bv = gltf["bufferViews"][im_def["bufferView"]]
        off = bv.get("byteOffset", 0)
        return bin_data[off : off + bv["byteLength"]]

    base_raw = load_img_bytes(base_tex_idx)
    b_mime, b_bytes, base_img = reencode_image(base_raw, 1024, quality=90)
    images_out.append((b_mime, b_bytes))
    out_base_idx = 0

    out_norm_idx = None
    norm_raw = load_img_bytes(norm_tex_idx)
    if norm_raw:
        nm, nb, _ = reencode_image(norm_raw, 512, quality=84)
        out_norm_idx = len(images_out)
        images_out.append((nm, nb))

    out_mr_idx = None
    mr_raw = load_img_bytes(mr_tex_idx)
    if mr_raw:
        mm, mb, _ = reencode_image(mr_raw, 512, quality=84)
        out_mr_idx = len(images_out)
        images_out.append((mm, mb))

    # 1. Sample UV color BEFORE excision so outer painted fender lips stay 100% intact!
    arr_img = np.asarray(base_img, dtype=np.float32) / 255.0
    ih, iw = arr_img.shape[:2]
    all_tri_uv = uv[idx].mean(axis=1)
    all_px_x = np.clip((all_tri_uv[:, 0] % 1.0) * (iw - 1), 0, iw - 1).astype(np.int32)
    all_px_y = np.clip((all_tri_uv[:, 1] % 1.0) * (ih - 1), 0, ih - 1).astype(np.int32)
    all_rgb = arr_img[all_px_y, all_px_x]
    all_cmax = all_rgb.max(axis=1)
    all_cmin = all_rgb.min(axis=1)
    all_sat = np.where(all_cmax > 1e-4, (all_cmax - all_cmin) / np.maximum(all_cmax, 1e-4), 0.0)
    is_dark_wheel_px = (all_cmax < 0.36) & (all_sat < 0.35)

    # Excise fused static wheel cylinders while protecting bright painted outer fender lips
    tri_c = pos[idx].mean(axis=1)  # (T, 3)
    dF = np.sqrt((tri_c[:, 1] - yF) ** 2 + (tri_c[:, 2] - zF) ** 2)
    dR = np.sqrt((tri_c[:, 1] - yR) ** 2 + (tri_c[:, 2] - zR) ** 2)
    core_f = (dF < r_cut * 0.82) & (np.abs(tri_c[:, 0]) > xF - 0.28) & (np.abs(tri_c[:, 0]) < xF + 0.085)
    core_r = (dR < r_cut * 0.82) & (np.abs(tri_c[:, 0]) > xR - 0.28) & (np.abs(tri_c[:, 0]) < xR + 0.085)
    outer_f = (dF < r_cut) & (np.abs(tri_c[:, 0]) > xF - 0.28) & (tri_c[:, 1] < yF + 0.33) & is_dark_wheel_px
    outer_r = (dR < r_cut) & (np.abs(tri_c[:, 0]) > xR - 0.28) & (tri_c[:, 1] < yR + 0.33) & is_dark_wheel_px
    keep_mask = ~(core_f | core_r | outer_f | outer_r)
    idx_kept = idx[keep_mask]

    # Smoothly snap excised wheel-arch boundary vertices onto clean circular arch radius (eliminates arch notches)
    edges_0 = np.sort(np.vstack([idx_kept[:, [0, 1]], idx_kept[:, [1, 2]], idx_kept[:, [2, 0]]]), axis=1)
    uniq_e, e_cnt = np.unique(edges_0, axis=0, return_counts=True)
    bnd_verts_0 = np.unique(uniq_e[e_cnt == 1])
    for w_y, w_z, w_x in [(yF, zF, xF), (yR, zR, xR)]:
        dy = pos[bnd_verts_0, 1] - w_y
        dz = pos[bnd_verts_0, 2] - w_z
        dist = np.sqrt(dy * dy + dz * dz)
        near = (dist > r_cut * 0.72) & (dist < r_cut + 0.032) & (np.abs(pos[bnd_verts_0, 0]) > w_x - 0.16) & (pos[bnd_verts_0, 1] > 0.16)
        v_sel = bnd_verts_0[near]
        if len(v_sel):
            ang = np.arctan2(pos[v_sel, 1] - w_y, pos[v_sel, 2] - w_z)
            tgt_y = w_y + np.sin(ang) * (r_cut + 0.004)
            tgt_z = w_z + np.cos(ang) * (r_cut + 0.004)
            pos[v_sel, 1] = pos[v_sel, 1] * 0.35 + tgt_y * 0.65
            pos[v_sel, 2] = pos[v_sel, 2] * 0.35 + tgt_z * 0.65

    # 2. Crease-preserving Taubin surface fairing on upper/side coachwork away from wheel rims
    fair_vert_mask = pos[:, 1] > 0.24
    pos = taubin_fair_welded(pos, idx_kept, fair_vert_mask, iters=5, lam=0.40, mu=-0.42)
    norm = compute_smooth_normals(pos, idx_kept)

    # 3. Sample UV baseColor at every kept triangle centroid for semantic material separation
    tri_c = pos[idx_kept].mean(axis=1)
    tri_n = norm[idx_kept].mean(axis=1)
    rgb = all_rgb[keep_mask]
    cmax = all_cmax[keep_mask]
    sat = all_sat[keep_mask]
    val = cmax

    # Semantic classification: 0=BodyPaint, 1=CabinGlass, 2=CarbonTrim, 3=HeadlampLens, 4=TaillampLens
    mat_id = np.zeros(len(idx_kept), dtype=np.int32)

    # CarbonTrim: lower aero splitter/skirts/diffuser, underbody pan, dark vents & grilles
    is_carbon = (
        (tri_c[:, 1] < 0.24)
        | ((val < 0.22) & (sat < 0.34))
        | ((tri_c[:, 2] > 1.85) & (tri_c[:, 1] < 0.56) & (val < 0.34))
        | ((tri_c[:, 2] < -1.85) & (tri_c[:, 1] < 0.44) & (val < 0.36))
    )
    mat_id[is_carbon] = 2

    # CabinGlass: greenhouse windows (dark/tinted low-chroma faces in upper cabin band)
    in_cab_box = (
        (tri_c[:, 1] > cab_y_min)
        & (tri_c[:, 1] < pos[:, 1].max() - 0.04)
        & (tri_c[:, 2] > -1.20)
        & (tri_c[:, 2] < 1.38)
    )
    is_glass = in_cab_box & (val < 0.42) & (sat < 0.35) & (np.abs(tri_n[:, 1]) < 0.88)
    mat_id[is_glass] = 1

    # HeadlampLens: front nose lamp clusters
    is_headlamp = (
        (tri_c[:, 2] < -1.68)
        & (tri_c[:, 1] > 0.38)
        & (tri_c[:, 1] < 0.82)
        & (np.abs(tri_c[:, 0]) > 0.42)
        & (tri_n[:, 2] < -0.25)
        & (val > 0.58)
        & (sat < 0.26)
    )
    mat_id[is_headlamp] = 3

    # TaillampLens: rear red lamp lenses
    is_taillamp = (
        (tri_c[:, 2] > 1.76)
        & (tri_c[:, 1] > 0.50)
        & (tri_c[:, 1] < 0.96)
        & (np.abs(tri_c[:, 0]) > 0.16)
        & (tri_n[:, 2] > 0.25)
        & (rgb[:, 0] > rgb[:, 1] * 1.38)
        & (rgb[:, 0] > rgb[:, 2] * 1.38)
        & (rgb[:, 0] > 0.28)
    )
    mat_id[is_taillamp] = 4

    # 4. Build 4 fitted 3D matte-black inner wheel wells (kept on dedicated WheelWell material 5!)
    well_parts = []
    for hx, hy, hz, is_l in [
        (-xF, yF, zF, True),
        (xF, yF, zF, False),
        (-xR, yR, zR, True),
        (xR, yR, zR, False),
    ]:
        well_parts.append(make_wheel_well_mesh(hx, hy, hz, is_l, radius=r_cut + 0.014, depth=0.33))

    # Build 6 glTF primitives: 0=BodyPaint, 1=CabinGlass, 2=CarbonTrim (keeps UV atlas!), 3=HeadlampLens, 4=TaillampLens, 5=WheelWell
    prims = []
    for m_idx in range(5):
        sub_tris = idx_kept[mat_id == m_idx]
        sp, sn, su, si = subset_mesh(pos, norm, uv, sub_tris)
        if len(sp):
            prims.append({"pos": sp, "norm": sn, "uv": su, "idx": si, "material": m_idx})
    mp, mn_arr, mu_arr, mt = merge_parts(well_parts)
    if len(mp):
        prims.append({"pos": mp, "norm": mn_arr, "uv": mu_arr, "idx": mt.reshape(-1), "material": 5})

    body_pbr = {"baseColorTexture": {"index": out_base_idx}, "metallicFactor": 0.65, "roughnessFactor": 0.20}
    if out_mr_idx is not None:
        body_pbr["metallicRoughnessTexture"] = {"index": out_mr_idx}
    body_mat = {"name": "BodyPaint", "pbrMetallicRoughness": body_pbr}
    if out_norm_idx is not None:
        body_mat["normalTexture"] = {"index": out_norm_idx, "scale": 0.35}

    # Keep baseColorTexture on CabinGlass & CarbonTrim on 0-4 so UV atlas borders have ZERO polygon sawtooth!
    materials = [
        body_mat,
        {
            "name": "CabinGlass",
            "pbrMetallicRoughness": {"baseColorTexture": {"index": out_base_idx}, "metallicFactor": 0.18, "roughnessFactor": 0.04},
        },
        {
            "name": "CarbonTrim",
            "pbrMetallicRoughness": {"baseColorTexture": {"index": out_base_idx}, "metallicFactor": 0.25, "roughnessFactor": 0.46},
        },
        {
            "name": "HeadlampLens",
            "pbrMetallicRoughness": {"baseColorFactor": [0.95, 0.96, 1.0, 1.0], "metallicFactor": 0.1, "roughnessFactor": 0.08},
            "emissiveFactor": [1.0, 0.97, 0.9],
        },
        {
            "name": "TaillampLens",
            "pbrMetallicRoughness": {"baseColorFactor": [0.75, 0.04, 0.04, 1.0], "metallicFactor": 0.1, "roughnessFactor": 0.12},
            "emissiveFactor": [0.85, 0.04, 0.03],
        },
        {
            "name": "WheelWell",
            "pbrMetallicRoughness": {"baseColorFactor": [0.05, 0.05, 0.06, 1.0], "metallicFactor": 0.05, "roughnessFactor": 0.90},
        },
    ]

    out_path = OUT_DIR / name
    write_glb(out_path, prims, materials, images_out)
    tot_tris = sum(len(p["idx"]) // 3 for p in prims)
    print(f"  [0-4] {name:14s} -> {out_path.stat().st_size/1048576:.2f} MB | {tot_tris:5d} tris | wheel_tris_removed={int((~keep_mask).sum())} | prims={len(prims)}")


# =============================================================================
# PART B: BICUBIC-SPLINE LOFTED MULTI-MATERIAL GLBs FOR VEHICLES 5-9
# =============================================================================

def make_box_part(cx, cy, cz, sx, sy, sz, rx=0.0, ry=0.0, rz=0.0):
    """Sculpted beveled-looking box helper with clean normals & UVs."""
    hx, hy, hz = sx * 0.5, sy * 0.5, sz * 0.5
    faces = [
        # (normal, 4 corners CCW)
        ([0, 0, 1],  [[-hx, -hy, hz], [hx, -hy, hz], [hx, hy, hz], [-hx, hy, hz]]),
        ([0, 0, -1], [[hx, -hy, -hz], [-hx, -hy, -hz], [-hx, hy, -hz], [hx, hy, -hz]]),
        ([1, 0, 0],  [[hx, -hy, hz], [hx, -hy, -hz], [hx, hy, -hz], [hx, hy, hz]]),
        ([-1, 0, 0], [[-hx, -hy, -hz], [-hx, -hy, hz], [-hx, hy, hz], [-hx, hy, -hz]]),
        ([0, 1, 0],  [[-hx, hy, hz], [hx, hy, hz], [hx, hy, -hz], [-hx, hy, -hz]]),
        ([0, -1, 0], [[-hx, -hy, -hz], [hx, -hy, -hz], [hx, -hy, hz], [-hx, -hy, hz]]),
    ]
    pos, norm, uv, tris = [], [], [], []
    base = 0
    for n, corners in faces:
        for i, c in enumerate(corners):
            pos.append(c)
            norm.append(n)
            uv.append([(i in (1, 2)) * 1.0, (i >= 2) * 1.0])
        tris.append([base, base + 1, base + 2])
        tris.append([base, base + 2, base + 3])
        base += 4
    pos = np.array(pos, np.float32)
    norm = np.array(norm, np.float32)
    # Apply Euler XYZ rotation
    if rx or ry or rz:
        cx_, sx_ = math.cos(rx), math.sin(rx)
        cy_, sy_ = math.cos(ry), math.sin(ry)
        cz_, sz_ = math.cos(rz), math.sin(rz)
        Rx = np.array([[1, 0, 0], [0, cx_, -sx_], [0, sx_, cx_]], np.float32)
        Ry = np.array([[cy_, 0, sy_], [0, 1, 0], [-sy_, 0, cy_]], np.float32)
        Rz = np.array([[cz_, -sz_, 0], [sz_, cz_, 0], [0, 0, 1]], np.float32)
        R = Rz @ Ry @ Rx
        pos = pos @ R.T
        norm = norm @ R.T
    pos += np.array([cx, cy, cz], np.float32)
    return pos, norm, np.array(uv, np.float32), np.array(tris, np.uint32)


def make_cyl_part(cx, cy, cz, r_top, r_bot, h, segs=16, axis="z"):
    """Cylinder aligned along x, y, or z."""
    verts, uvs, tris = [], [], []
    for j, y_off in enumerate([-h * 0.5, h * 0.5]):
        r = r_bot if j == 0 else r_top
        for i in range(segs + 1):
            a = (i / segs) * 2.0 * math.pi
            px, pz = r * math.cos(a), r * math.sin(a)
            if axis == "y":
                v = [px, y_off, pz]
            elif axis == "z":
                v = [px, pz, y_off]
            else:
                v = [y_off, px, pz]
            verts.append(v)
            uvs.append([i / segs, float(j)])
    ring = segs + 1
    for i in range(segs):
        a0, a1 = i, i + 1
        b0, b1 = ring + i, ring + i + 1
        tris.append([a0, b0, b1])
        tris.append([a0, b1, a1])
    # End caps
    for cap_j, y_off in [(0, -h * 0.5), (1, h * 0.5)]:
        r = r_bot if cap_j == 0 else r_top
        c_idx = len(verts)
        verts.append([0, y_off, 0] if axis == "y" else [0, 0, y_off] if axis == "z" else [y_off, 0, 0])
        uvs.append([0.5, 0.5])
        s_idx = len(verts)
        for i in range(segs + 1):
            a = (i / segs) * 2.0 * math.pi
            px, pz = r * math.cos(a), r * math.sin(a)
            v = [px, y_off, pz] if axis == "y" else [px, pz, y_off] if axis == "z" else [y_off, px, pz]
            verts.append(v)
            uvs.append([0.5 + 0.4 * math.cos(a), 0.5 + 0.4 * math.sin(a)])
        for i in range(segs):
            if cap_j == 0:
                tris.append([c_idx, s_idx + i + 1, s_idx + i])
            else:
                tris.append([c_idx, s_idx + i, s_idx + i + 1])
    pos = np.array(verts, np.float32) + np.array([cx, cy, cz], np.float32)
    t_arr = np.array(tris, np.uint32)
    return pos, compute_smooth_normals(pos, t_arr), np.array(uvs, np.float32), t_arr


def make_tube_arc(points_3d, radius=0.025, segs=10):
    """Swept circular tube along a 3D polyline (roll cage, window pillars, exhausts)."""
    pts = np.asarray(points_3d, dtype=np.float64)
    verts, uvs, tris = [], [], []
    n_p = len(pts)
    for k in range(n_p):
        if k == 0:
            t = pts[1] - pts[0]
        elif k == n_p - 1:
            t = pts[-1] - pts[-2]
        else:
            t = pts[k + 1] - pts[k - 1]
        t = t / max(np.linalg.norm(t), 1e-8)
        up = np.array([0.0, 1.0, 0.0]) if abs(t[1]) < 0.9 else np.array([1.0, 0.0, 0.0])
        b1 = np.cross(t, up)
        b1 /= max(np.linalg.norm(b1), 1e-8)
        b2 = np.cross(t, b1)
        for i in range(segs + 1):
            a = (i / segs) * 2.0 * math.pi
            p = pts[k] + radius * (math.cos(a) * b1 + math.sin(a) * b2)
            verts.append(p)
            uvs.append([i / segs, k / max(1, n_p - 1)])
    ring = segs + 1
    for k in range(n_p - 1):
        for i in range(segs):
            a0, a1 = k * ring + i, k * ring + i + 1
            b0, b1 = (k + 1) * ring + i, (k + 1) * ring + i + 1
            tris.append([a0, b0, b1])
            tris.append([a0, b1, a1])
    pos = np.array(verts, np.float32)
    t_arr = np.array(tris, np.uint32)
    return pos, compute_smooth_normals(pos, t_arr), np.array(uvs, np.float32), t_arr


def make_body_texture(base_rgb=(215, 220, 226), accent_rgb=(40, 44, 52), style="clean"):
    """Generate a clean 1024x1024 metallic panel-seam automotive texture."""
    w, h = 1024, 1024
    img = Image.new("RGB", (w, h), base_rgb)
    draw = ImageDraw.Draw(img)
    # Subtle vertical luminance shading for natural panel definition
    arr = np.asarray(img, dtype=np.float32)
    yy = np.linspace(0.0, 1.0, h)[:, None, None]
    grad = 0.94 + 0.08 * np.sin(yy * math.pi)
    arr = np.clip(arr * grad, 0, 255).astype(np.uint8)
    img = Image.fromarray(arr)
    draw = ImageDraw.Draw(img)

    # Fine crisp automotive panel shutlines (hood seam, door seam, trunk seam)
    seam_col = tuple(max(18, int(c * 0.42)) for c in base_rgb)
    for y_pos in [int(h * 0.27), int(h * 0.45), int(h * 0.74)]:
        draw.line([(0, y_pos), (w, y_pos)], fill=seam_col, width=2)
    # Subtle intake vent detailing near nose/tail UV bands
    if style == "rally":
        draw.rectangle([int(w * 0.42), 0, int(w * 0.58), h], fill=tuple(int(c * 0.95) for c in base_rgb))
    buf = io.BytesIO()
    img.save(buf, format="JPEG", quality=92, optimize=True)
    return "image/jpeg", buf.getvalue()


def loft_automotive_shell(cfg):
    """
    Build a smooth compound-curved automotive lower body + sculpted greenhouse + 3D cockpit
    via scipy CubicSpline longitudinal profiles and superellipse cross-sections.
    Coordinates: -Z nose, +Z tail, +Y up, ground y=0.
    """
    L = cfg["length"]
    z_knots = np.array(cfg["z_knots"]) * (L * 0.5)
    # PchipInterpolator prevents cubic spline overshoot so flat roofs, hoods and sills stay crisp!
    w_spline = PchipInterpolator(z_knots, cfg["half_w"])
    y_bot_s = PchipInterpolator(z_knots, cfg["y_bot"])
    y_belt_s = PchipInterpolator(z_knots, cfg["y_belt"])
    y_top_s = PchipInterpolator(z_knots, cfg["y_top"])
    crown_s = PchipInterpolator(z_knots, cfg["crown"])
    fender_s = PchipInterpolator(z_knots, cfg["fender_ridge"])

    zF, zR = cfg["zF"], cfg["zR"]
    yF, yR = cfg["yF"], cfg["yR"]
    xF, xR = cfg["xF"], cfg["xR"]
    r_arch = cfg["r_arch"]

    nz = 112
    nu = 56  # higher resolution perimeter for razor-smooth coachwork & wheel arch circles!
    zs = np.linspace(-L * 0.5, L * 0.5, nz)
    us = np.linspace(0.0, 1.0, nu + 1)

    grid = np.zeros((nz, nu + 1, 3), dtype=np.float64)
    uv_grid = np.zeros((nz, nu + 1, 2), dtype=np.float64)

    for iz, z in enumerate(zs):
        t_z = (z + L * 0.5) / L  # 0 at nose, 1 at tail
        hw = max(0.28, float(w_spline(z)))
        yb = float(y_bot_s(z))
        ym = float(y_belt_s(z))
        yt = float(y_top_s(z))
        cr = float(crown_s(z))
        fr = float(fender_s(z))

        # Sculpted wheel-arch haunch flare bump around front & rear axles
        flare_f = math.exp(-((z - zF) / 0.44) ** 2) * cfg["flare_w"]
        flare_r = math.exp(-((z - zR) / 0.48) ** 2) * (cfg["flare_w"] * 1.25)
        hw_eff = hw + flare_f + flare_r

        # Nose & tail smooth rounded closure caps
        end_taper = 1.0
        if iz == 0 or iz == nz - 1:
            end_taper = 0.06
        elif iz == 1 or iz == nz - 2:
            end_taper = 0.68
        elif iz == 2 or iz == nz - 3:
            end_taper = 0.90

        for iu, u in enumerate(us):
            # Map u in [0, 1] -> angle theta in [-pi/2, 3*pi/2], symmetric left/right
            # u=0: bottom center (0, yb), u=0.25: right belt (+hw, ym), u=0.5: top center (0, yt), u=0.75: left belt (-hw, ym)
            s_side = 1.0 if u <= 0.5 else -1.0
            q = (u * 2.0) if u <= 0.5 else (1.0 - u) * 2.0  # 0=bottom, 0.5=belt, 1.0=top center

            if q <= 0.16:
                # Flat undertray floor
                f = q / 0.16
                x = s_side * hw_eff * 0.86 * f * end_taper
                y = yb + 0.015 * (f ** 2)
            elif q <= 0.52:
                # Sculpted lower body flank with tumblehome & coke-bottle hip curve
                f = (q - 0.16) / 0.36  # 0 at rocker, 1 at beltline
                bulge = math.sin(f * math.pi) * (0.045 + flare_f * 0.55 + flare_r * 0.65)
                x = s_side * (hw_eff * (0.86 + 0.14 * math.sin(f * math.pi * 0.65)) + bulge) * end_taper
                y = yb + 0.015 + (ym - yb - 0.015) * (f ** 0.92)
            else:
                # Upper shoulder / hood / deck curving cleanly to center crown
                f = (q - 0.52) / 0.48  # 0 at beltline, 1 at center crown
                ang = f * math.pi * 0.5
                x = s_side * hw_eff * math.cos(ang) * end_taper
                # Optional pontoon fender ridge (classic/concept/muscle)
                ridge = math.sin(f * math.pi) ** 1.4 * fr * (0.4 + 0.6 * (flare_f + flare_r) / max(0.02, cfg["flare_w"] + 0.02))
                y = ym + (yt - ym) * (math.sin(ang) ** 0.82) + cr * (math.sin(ang) ** 2.2) + ridge

            # Recessed door/hood panel-gap seam pinch
            if abs(z - cfg["hood_seam_z"]) < 0.025 and y > ym - 0.05:
                y -= 0.008
            if abs(z - cfg["door_seam_z"]) < 0.025 and y > yb + 0.08:
                x *= 0.992

            grid[iz, iu] = [x, y, z]
            uv_grid[iz, iu] = [u, t_z]

    # Build triangles and cleanly excise wheel-arch openings!
    verts = grid.reshape(-1, 3).astype(np.float32)
    uvs = uv_grid.reshape(-1, 2).astype(np.float32)
    tris = []
    stride = nu + 1
    for iz in range(nz - 1):
        for iu in range(nu):
            a = iz * stride + iu
            b = (iz + 1) * stride + iu
            c = (iz + 1) * stride + (iu + 1)
            d = iz * stride + (iu + 1)
            tris.append([a, c, b])
            tris.append([a, d, c])
    tris = np.array(tris, dtype=np.uint32)

    # Cut open the 4 circular wheel arches cleanly AND snap cut boundary vertices onto exact circles (0 sawtooth!)
    tc = verts[tris].mean(axis=1)
    dF = np.sqrt((tc[:, 1] - yF) ** 2 + (tc[:, 2] - zF) ** 2)
    dR = np.sqrt((tc[:, 1] - yR) ** 2 + (tc[:, 2] - zR) ** 2)
    cut_f = (dF < r_arch) & (np.abs(tc[:, 0]) > xF - 0.24) & (tc[:, 1] < yF + r_arch)
    cut_r = (dR < r_arch) & (np.abs(tc[:, 0]) > xR - 0.24) & (tc[:, 1] < yR + r_arch)
    tris = tris[~(cut_f | cut_r)]

    # Project boundary vertices on the cut wheel openings radially onto the exact smooth arch circle!
    all_e = np.sort(np.vstack([tris[:, [0, 1]], tris[:, [1, 2]], tris[:, [2, 0]]]), axis=1)
    u_e, e_c = np.unique(all_e, axis=0, return_counts=True)
    bnd_v = np.unique(u_e[e_c == 1])
    for w_y, w_z, w_x in [(yF, zF, xF), (yR, zR, xR)]:
        dy = verts[bnd_v, 1] - w_y
        dz = verts[bnd_v, 2] - w_z
        dist = np.sqrt(dy * dy + dz * dz)
        near = (dist < r_arch + 0.08) & (np.abs(verts[bnd_v, 0]) > w_x - 0.24) & (verts[bnd_v, 1] > float(y_bot_s(w_z)) + 0.015)
        vs = bnd_v[near]
        if len(vs):
            ang = np.arctan2(verts[vs, 1] - w_y, verts[vs, 2] - w_z)
            verts[vs, 1] = w_y + np.sin(ang) * r_arch
            verts[vs, 2] = w_z + np.cos(ang) * r_arch

    # Recompute clean outward normals
    norms = compute_smooth_normals(verts, tris)
    # Check winding via average outward dot product from center (0, 0.55, 0)
    center = np.array([0.0, 0.55, 0.0], np.float32)
    v_used = np.unique(tris)
    outward = np.sum((verts[v_used] - center) * norms[v_used])
    if outward < 0:
        tris = tris[:, [0, 2, 1]]
        norms = compute_smooth_normals(verts, tris)

    # Loft sculpted greenhouse (CabinGlass + BodyPaint roof & A/B/C pillars) with zero spline overshoot!
    g_z_knots = np.array(cfg["cab_z"])
    g_w_s = PchipInterpolator(g_z_knots, cfg["cab_w"])
    g_yb_s = PchipInterpolator(g_z_knots, cfg["cab_yb"])
    g_yt_s = PchipInterpolator(g_z_knots, cfg["cab_yt"])

    gnz, gnu = 32, 26
    gzs = np.linspace(g_z_knots[0], g_z_knots[-1], gnz)
    gus = np.linspace(-1.0, 1.0, gnu + 1)
    g_grid = np.zeros((gnz, gnu + 1, 3), dtype=np.float64)
    g_uv = np.zeros((gnz, gnu + 1, 2), dtype=np.float64)
    for iz, z in enumerate(gzs):
        tz = iz / (gnz - 1)
        wb = float(g_w_s(z))
        wt = wb * cfg["tumblehome"]
        yb = float(g_yb_s(z))
        yt = float(g_yt_s(z))
        for iu, u in enumerate(gus):
            au = abs(u)
            sg = -1.0 if u < 0 else 1.0
            if au >= 0.58:
                f = (1.0 - au) / 0.42  # 0 at sill -> 1 at roof rail
                x = sg * (wb + (wt - wb) * (f ** 0.92))
                y = yb + (yt - yb) * (f ** 0.94)
            else:
                f = au / 0.58  # 0 at roof center -> 1 at roof rail
                x = sg * wt * f
                y = yt + 0.028 * (1.0 - f * f)  # subtle automotive roof camber
            g_grid[iz, iu] = [x, y, z]
            g_uv[iz, iu] = [(u + 1.0) * 0.5, tz]

    g_verts = g_grid.reshape(-1, 3).astype(np.float32)
    g_uvs = g_uv.reshape(-1, 2).astype(np.float32)
    roof_tris, glass_tris = [], []
    g_stride = gnu + 1
    for iz in range(gnz - 1):
        tz_mid = (iz + 0.5) / (gnz - 1)
        for iu in range(gnu):
            u_mid = abs((gus[iu] + gus[iu + 1]) * 0.5)
            a = iz * g_stride + iu
            b = (iz + 1) * g_stride + iu
            c = (iz + 1) * g_stride + (iu + 1)
            d = iz * g_stride + (iu + 1)
            is_roof_panel = (u_mid < 0.54) and (tz_mid > cfg["windshield_end"]) and (tz_mid < cfg["rear_glass_start"])
            target_list = roof_tris if is_roof_panel else glass_tris
            target_list.append([a, b, c])
            target_list.append([a, c, d])

    roof_tris = np.array(roof_tris, np.uint32)
    glass_tris = np.array(glass_tris, np.uint32)

    # Ensure outward normals on greenhouse
    g_center = np.array([0.0, float(np.mean(cfg["cab_yb"])), float(np.mean(cfg["cab_z"]))], np.float32)
    for arr_ref, name_tag in [(roof_tris, "r"), (glass_tris, "g")]:
        if len(arr_ref):
            gn = compute_smooth_normals(g_verts, arr_ref)
            uu = np.unique(arr_ref)
            if np.sum((g_verts[uu] - g_center) * gn[uu]) < 0:
                arr_ref[:] = arr_ref[:, [0, 2, 1]]

    rp, rn, ru, ri = subset_mesh(g_verts, compute_smooth_normals(g_verts, roof_tris), g_uvs, roof_tris)
    gp, gn_arr, gu, gi = subset_mesh(g_verts, compute_smooth_normals(g_verts, glass_tris), g_uvs, glass_tris)

    body_parts = [(verts, norms, uvs, tris)]
    if len(rp):
        body_parts.append((rp, rn, ru, ri.reshape(-1, 3)))

    glass_parts = []
    if len(gp):
        glass_parts.append((gp, gn_arr, gu, gi.reshape(-1, 3)))

    # Sculpted A-pillars, B-pillars & C-pillars (BodyPaint / CarbonTrim) + wing mirrors
    carbon_parts = []
    chrome_parts = []
    head_parts = []
    tail_parts = []
    interior_parts = []

    z_wf = float(g_z_knots[0])
    z_wr = float(g_z_knots[-1])
    z_rt_f = z_wf + (z_wr - z_wf) * cfg["windshield_end"]
    z_rt_r = z_wf + (z_wr - z_wf) * cfg["rear_glass_start"]
    w_f = float(g_w_s(z_wf))
    w_rf = float(g_w_s(z_rt_f)) * cfg["tumblehome"]
    w_rr = float(g_w_s(z_rt_r)) * cfg["tumblehome"]
    w_r = float(g_w_s(z_wr))
    yb_f = float(g_yb_s(z_wf))
    yt_f = float(g_yt_s(z_rt_f))
    yt_r = float(g_yt_s(z_rt_r))
    yb_r = float(g_yb_s(z_wr))

    for s in (-1.0, 1.0):
        # A-pillar
        carbon_parts.append(make_tube_arc([[s * w_f * 0.96, yb_f, z_wf + 0.03], [s * w_rf * 0.98, yt_f, z_rt_f]], radius=0.034, segs=8))
        # C-pillar
        body_parts.append(make_tube_arc([[s * w_rr * 0.98, yt_r, z_rt_r], [s * w_r * 0.96, yb_r, z_wr - 0.03]], radius=0.044, segs=8))
        # B-pillar
        z_mid = (z_rt_f + z_rt_r) * 0.5
        carbon_parts.append(make_tube_arc([[s * float(g_w_s(z_mid)) * 0.96, float(g_yb_s(z_mid)), z_mid], [s * float(g_w_s(z_mid)) * cfg["tumblehome"], float(g_yt_s(z_mid)), z_mid]], radius=0.026, segs=6))
        # Sculpted aerodynamic wing mirrors
        m_y = yb_f + 0.06
        m_z = z_wf + 0.24
        m_x = s * (w_f + 0.14)
        carbon_parts.append(make_box_part(s * (w_f + 0.06), m_y - 0.02, m_z, 0.12, 0.035, 0.07))
        body_parts.append(make_box_part(m_x, m_y + 0.02, m_z + 0.02, 0.16, 0.085, 0.12, ry=s * 0.18))

    # 4 Fitted 3D Inner Wheel Wells (strictly tucked inside tapered fender width!) + Contoured 3D Fender-Arch Lip Moldings
    def local_half_w(z_val):
        zc = float(np.clip(z_val, -L * 0.49, L * 0.49))
        ff = math.exp(-((zc - zF) / 0.44) ** 2) * cfg["flare_w"]
        fr = math.exp(-((zc - zR) / 0.48) ** 2) * (cfg["flare_w"] * 1.25)
        return max(0.28, float(w_spline(zc))) + ff + fr

    arch_trim_target = carbon_parts if cfg["id"] in ("rally", "suv", "concept") else body_parts
    for hx, hy, hz, is_l in [
        (-xF, yF, zF, True), (xF, yF, zF, False),
        (-xR, yR, zR, True), (xR, yR, zR, False),
    ]:
        carbon_parts.append(
            make_wheel_well_mesh(
                hx, hy, hz, is_l,
                radius=r_arch + 0.008,
                depth=0.35,
                outer_x_fn=lambda zv: local_half_w(zv) - 0.022,
            )
        )
        s_x = -1.0 if is_l else 1.0
        lip_pts = []
        for a in np.linspace(-0.04 * math.pi, 1.04 * math.pi, 26):
            cz = hz + math.cos(a) * (r_arch + 0.004)
            cy = max(float(y_bot_s(np.clip(cz, -L * 0.49, L * 0.49))) + 0.02, hy + math.sin(a) * (r_arch + 0.004))
            lx = s_x * (local_half_w(cz) + 0.002)
            lip_pts.append([lx, cy, cz])
        arch_trim_target.append(make_tube_arc(lip_pts, radius=0.036, segs=10))

    # Full Visible 3D Interior Cockpit (safely clamped inside roof clearance on low-slung coupes!)
    cab_mid_z = (z_rt_f + z_rt_r) * 0.5
    cab_floor_y = yb_f - 0.28
    roof_clear_y = min(yt_f, yt_r) - 0.09
    seat_h = min(0.46, max(0.24, roof_clear_y - (cab_floor_y + 0.14)))
    seat_cy = cab_floor_y + 0.14 + seat_h * 0.5
    interior_parts.append(make_box_part(0, cab_floor_y, cab_mid_z, w_f * 1.45, 0.06, (z_wr - z_wf) * 0.72))
    # Dashboard & instrument cowl
    interior_parts.append(make_box_part(0, yb_f - 0.06, z_wf + 0.26, w_f * 1.42, 0.20, 0.36))
    interior_parts.append(make_box_part(-0.32, yb_f + 0.05, z_wf + 0.28, 0.34, 0.09, 0.22))
    # Center tunnel console
    interior_parts.append(make_box_part(0, cab_floor_y + 0.12, cab_mid_z, 0.22, 0.20, 1.05))
    # Racing steering column & wheel
    interior_parts.append(make_cyl_part(-0.32, yb_f + 0.01, z_wf + 0.44, 0.032, 0.032, 0.22, 10, axis="z"))
    sw_pts = [[-0.32 + 0.14 * math.cos(a), yb_f + 0.01 + 0.14 * math.sin(a), z_wf + 0.54] for a in np.linspace(0, 2 * math.pi, 17)]
    interior_parts.append(make_tube_arc(sw_pts, radius=0.018, segs=6))
    # 2 Bolstered Racing Bucket Seats (clamped strictly below roof!)
    for sx in (-0.33, 0.33):
        interior_parts.append(make_box_part(sx, cab_floor_y + 0.09, cab_mid_z + 0.10, 0.44, 0.09, 0.46))
        interior_parts.append(make_box_part(sx, seat_cy, cab_mid_z + 0.28, 0.40, seat_h, 0.09, rx=-0.22))
        for bside in (-0.20, 0.20):
            interior_parts.append(make_box_part(sx + bside, seat_cy - 0.03, cab_mid_z + 0.21, 0.055, seat_h * 0.78, 0.16, rx=-0.22))
    # Internal GT Roll Cage Hoop following B-pillars (safely inside roof!)
    cage_z = z_rt_r - 0.12
    cage_w = w_rr * 0.80
    cage_top = roof_clear_y - 0.02
    cage_pts = [
        [-cage_w, cab_floor_y + 0.05, cage_z],
        [-cage_w * 0.94, cage_top - 0.05, cage_z],
        [-cage_w * 0.65, cage_top, cage_z],
        [cage_w * 0.65, cage_top, cage_z],
        [cage_w * 0.94, cage_top - 0.05, cage_z],
        [cage_w, cab_floor_y + 0.05, cage_z],
    ]
    chrome_parts.append(make_tube_arc(cage_pts, radius=0.020, segs=8))

    # Front Splitter, Side Skirts & Rear Venturi Diffuser (CarbonTrim)
    nose_z = -L * 0.5
    tail_z = L * 0.5
    hw_nose = float(w_spline(nose_z + 0.18))
    hw_tail = float(w_spline(tail_z - 0.18))
    y_split = float(y_bot_s(nose_z + 0.15)) + 0.02
    carbon_parts.append(make_box_part(0, y_split, nose_z + 0.12, hw_nose * 2.02, 0.05, 0.44))
    carbon_parts.append(make_box_part(0, float(y_bot_s(tail_z - 0.15)) + 0.08, tail_z - 0.12, hw_tail * 1.84, 0.18, 0.34))
    for fx in np.linspace(-hw_tail * 0.68, hw_tail * 0.68, 5):
        carbon_parts.append(make_box_part(fx, float(y_bot_s(tail_z - 0.15)) + 0.09, tail_z - 0.02, 0.028, 0.16, 0.24))
    # Front dark grille intake
    carbon_parts.append(make_box_part(0, y_split + 0.18, nose_z + 0.04, hw_nose * 1.38, 0.22, 0.10))

    # Twin/Quad Metallic Exhaust Tips (ChromeTrim)
    for ex_x in cfg["exhaust_x"]:
        chrome_parts.append(make_cyl_part(ex_x, float(y_bot_s(tail_z - 0.1)) + 0.13, tail_z - 0.02, 0.052, 0.052, 0.22, 12, axis="z"))

    # Sculpted Headlamps & Taillamps + Class-Specific Signature Hardware
    style = cfg["id"]
    if style == "muscle":
        # Quad round halo headlamps + recessed tri-bar taillamps + hood supercharger bulge + ducktail
        for sx in (-1.0, 1.0):
            for dx in (0.58, 0.74):
                head_parts.append(make_cyl_part(sx * dx, 0.62, nose_z + 0.04, 0.062, 0.062, 0.06, 14, axis="z"))
            for bx in (0.44, 0.56, 0.68):
                tail_parts.append(make_box_part(sx * bx, 0.72, tail_z - 0.02, 0.055, 0.15, 0.05))
        # Metallic supercharger blower scoop rising subtly from hood power dome
        chrome_parts.append(make_box_part(0, float(y_top_s(-1.15)) + 0.06, -1.12, 0.44, 0.12, 0.58))
        carbon_parts.append(make_box_part(0, float(y_top_s(-1.15)) + 0.06, -1.42, 0.38, 0.09, 0.05))
        # Integrated ducktail lip
        body_parts.append(make_box_part(0, float(y_top_s(tail_z - 0.16)) + 0.07, tail_z - 0.12, hw_tail * 1.88, 0.11, 0.22, rx=-0.35))

    elif style == "rally":
        # Sharp WRC headlights + 4-pod front rally fog bank + roof scoop + bi-plane carbon rally wing
        for sx in (-1.0, 1.0):
            head_parts.append(make_box_part(sx * 0.68, 0.64, nose_z + 0.07, 0.30, 0.09, 0.12, ry=sx * -0.22))
            tail_parts.append(make_box_part(sx * 0.70, 0.78, tail_z - 0.05, 0.26, 0.16, 0.09, ry=sx * 0.20))
            # Mudflaps behind rear wheels
            carbon_parts.append(make_box_part(sx * xR, 0.19, zR + 0.38, 0.26, 0.22, 0.025))
        for lx in (-0.36, -0.13, 0.13, 0.36):
            carbon_parts.append(make_cyl_part(lx, 0.60, nose_z - 0.02, 0.078, 0.072, 0.10, 12, axis="z"))
            head_parts.append(make_cyl_part(lx, 0.60, nose_z - 0.065, 0.066, 0.066, 0.02, 12, axis="z"))
        # Roof air intake scoop
        carbon_parts.append(make_box_part(0, yt_f + 0.09, z_rt_f + 0.22, 0.32, 0.10, 0.38))
        # WRC rear hatch bi-plane carbon wing
        w_y = yt_r + 0.10
        carbon_parts.append(make_box_part(0, w_y, tail_z - 0.18, 1.66, 0.045, 0.30, rx=0.14))
        carbon_parts.append(make_box_part(0, w_y - 0.12, tail_z - 0.14, 1.56, 0.035, 0.20, rx=0.10))
        for sx in (-0.82, 0.82):
            carbon_parts.append(make_box_part(sx, w_y - 0.06, tail_z - 0.18, 0.035, 0.28, 0.36))

    elif style == "suv":
        # Dakar Raid SUV: brushed alu skid plates, expedition roof rack + LED bar, rear spare tyre, vertical LED tails
        chrome_parts.append(make_box_part(0, 0.36, nose_z + 0.10, 1.32, 0.18, 0.34, rx=-0.32))
        chrome_parts.append(make_box_part(0, 0.38, tail_z - 0.10, 1.36, 0.16, 0.28, rx=0.28))
        for sx in (-1.0, 1.0):
            head_parts.append(make_box_part(sx * 0.72, 0.84, nose_z + 0.05, 0.32, 0.14, 0.10, ry=sx * -0.15))
            tail_parts.append(make_box_part(sx * 0.78, 0.92, tail_z - 0.04, 0.14, 0.34, 0.08))
            # Roof rack rails
            carbon_parts.append(make_tube_arc([[sx * 0.62, yt_f + 0.08, z_rt_f + 0.05], [sx * 0.62, yt_r + 0.08, z_rt_r - 0.05]], radius=0.024, segs=8))
        # Roof LED expedition bar
        carbon_parts.append(make_box_part(0, yt_f + 0.11, z_rt_f + 0.02, 1.18, 0.065, 0.08))
        head_parts.append(make_box_part(0, yt_f + 0.11, z_rt_f - 0.025, 1.10, 0.042, 0.02))
        # Rear-mounted Dakar spare wheel carrier
        carbon_parts.append(make_cyl_part(0, 0.90, tail_z + 0.06, 0.35, 0.35, 0.22, 18, axis="z"))
        chrome_parts.append(make_cyl_part(0, 0.90, tail_z + 0.16, 0.18, 0.18, 0.04, 14, axis="z"))

    elif style == "classic":
        # 1968 Le Mans Coupe: jewel round headlamps, twin round ruby tails, chrome bumperettes, rear louvers
        for sx in (-1.0, 1.0):
            head_parts.append(make_cyl_part(sx * 0.64, 0.56, nose_z + 0.10, 0.095, 0.095, 0.08, 16, axis="z"))
            chrome_parts.append(make_cyl_part(sx * 0.64, 0.56, nose_z + 0.07, 0.105, 0.105, 0.03, 16, axis="z"))
            for rx_o in (0.46, 0.65):
                tail_parts.append(make_cyl_part(sx * rx_o, 0.66, tail_z - 0.03, 0.065, 0.065, 0.05, 14, axis="z"))
            # Chrome bumperettes
            chrome_parts.append(make_box_part(sx * 0.64, 0.36, nose_z - 0.01, 0.42, 0.065, 0.09))
            chrome_parts.append(make_box_part(sx * 0.64, 0.40, tail_z + 0.01, 0.44, 0.065, 0.09))
        # Rear engine bay cooling louver slats
        for lz in np.linspace(0.85, 1.62, 5):
            carbon_parts.append(make_box_part(0, float(y_top_s(lz)) + 0.015, lz, 0.78, 0.02, 0.08, rx=-0.18))

    elif style == "concept":
        # Futuristic Vision LMP Hyper-Concept: razor full-width DRL & rear C-blade LEDs, sleek tapered spine (zero tall rectangular box!)
        head_parts.append(make_box_part(0, 0.50, nose_z + 0.05, 1.56, 0.032, 0.08))
        tail_parts.append(make_box_part(0, 0.66, tail_z - 0.02, 1.68, 0.034, 0.06))
        for sx in (-1.0, 1.0):
            tail_parts.append(make_box_part(sx * 0.82, 0.58, tail_z - 0.03, 0.036, 0.18, 0.08))
            # Flying-buttress aero arches
            body_parts.append(make_tube_arc([[sx * w_rr * 0.92, yt_r - 0.02, z_rt_r], [sx * 0.78, 0.78, tail_z - 0.25]], radius=0.055, segs=10))
        # Sleek low-profile tapered LMP spine flowing flush from roof edge down into rear aero bridge
        spine_pts = [
            [0.0, yt_r - 0.02, z_rt_r - 0.04],
            [0.0, yt_r - 0.07, z_rt_r + 0.35],
            [0.0, 0.88, z_rt_r + 0.82],
            [0.0, 0.82, tail_z - 0.18],
        ]
        carbon_parts.append(make_tube_arc(spine_pts, radius=0.032, segs=10))
        # Rear active carbon aero bridge + sculpted swan-neck uprights
        carbon_parts.append(make_box_part(0, 0.84, tail_z - 0.16, 1.82, 0.036, 0.24, rx=0.10))
        for sx in (-0.36, 0.36):
            carbon_parts.append(make_tube_arc([[sx, 0.66, tail_z - 0.24], [sx, 0.83, tail_z - 0.16]], radius=0.022, segs=8))

    bp, bn, bu, bt = merge_parts(body_parts)
    gp2, gn2, gu2, gt2 = merge_parts(glass_parts)
    cp, cn, cu, ct = merge_parts(carbon_parts)
    hp, hn, hu, ht = merge_parts(head_parts)
    tp, tn, tu, tt = merge_parts(tail_parts)
    ip, in_, iu, it = merge_parts(interior_parts)
    chp, chn, chu, cht = merge_parts(chrome_parts)

    tex_mime, tex_bytes = make_body_texture(cfg["tex_rgb"], style=style)

    prims = [
        {"pos": bp,  "norm": bn,  "uv": bu,  "idx": bt.reshape(-1),  "material": 0},
        {"pos": gp2, "norm": gn2, "uv": gu2, "idx": gt2.reshape(-1), "material": 1},
        {"pos": cp,  "norm": cn,  "uv": cu,  "idx": ct.reshape(-1),  "material": 2},
        {"pos": hp,  "norm": hn,  "uv": hu,  "idx": ht.reshape(-1),  "material": 3},
        {"pos": tp,  "norm": tn,  "uv": tu,  "idx": tt.reshape(-1),  "material": 4},
        {"pos": ip,  "norm": in_, "uv": iu,  "idx": it.reshape(-1),  "material": 5},
        {"pos": chp, "norm": chn, "uv": chu, "idx": cht.reshape(-1), "material": 6},
    ]

    materials = [
        {
            "name": "BodyPaint",
            "pbrMetallicRoughness": {"baseColorTexture": {"index": 0}, "metallicFactor": 0.72, "roughnessFactor": 0.18},
        },
        {
            "name": "CabinGlass",
            "pbrMetallicRoughness": {"baseColorFactor": [0.05, 0.08, 0.12, 0.68], "metallicFactor": 0.15, "roughnessFactor": 0.05},
            "alphaMode": "BLEND",
        },
        {
            "name": "CarbonTrim",
            "pbrMetallicRoughness": {"baseColorFactor": [0.09, 0.10, 0.12, 1.0], "metallicFactor": 0.25, "roughnessFactor": 0.42},
        },
        {
            "name": "HeadlampLens",
            "pbrMetallicRoughness": {"baseColorFactor": [0.98, 0.98, 1.0, 1.0], "metallicFactor": 0.1, "roughnessFactor": 0.06},
            "emissiveFactor": [1.0, 0.97, 0.92],
        },
        {
            "name": "TaillampLens",
            "pbrMetallicRoughness": {"baseColorFactor": [0.82, 0.04, 0.04, 1.0], "metallicFactor": 0.1, "roughnessFactor": 0.10},
            "emissiveFactor": [0.9, 0.04, 0.03],
        },
        {
            "name": "InteriorDark",
            "pbrMetallicRoughness": {"baseColorFactor": [0.10, 0.10, 0.12, 1.0], "metallicFactor": 0.05, "roughnessFactor": 0.86},
        },
        {
            "name": "ChromeTrim",
            "pbrMetallicRoughness": {"baseColorFactor": [0.84, 0.86, 0.90, 1.0], "metallicFactor": 0.94, "roughnessFactor": 0.16},
        },
    ]

    out_path = OUT_DIR / f"{style}.glb"
    write_glb(out_path, prims, materials, [(tex_mime, tex_bytes)])
    tot_tris = sum(len(p["idx"]) // 3 for p in prims)
    print(f"  [5-9] {out_path.name:14s} -> {out_path.stat().st_size/1024:6.1f} KB | {tot_tris:5d} tris | prims={len(prims)}")


SPLINE_SPECS = [
    {
        "id": "muscle",  # 5: Ironclad 427 (Widebody Fastback Muscle Coupe)
        "length": 4.58, "zF": -1.32, "zR": 1.32, "xF": 0.86, "xR": 0.88, "yF": 0.35, "yR": 0.36, "r_arch": 0.382,
        "z_knots": [-1.0, -0.88, -0.60, -0.26, 0.05, 0.38, 0.64, 0.88, 1.0],
        "half_w":  [0.78,  0.92,  0.96,  0.94, 0.94, 0.97, 1.00, 0.95, 0.84],
        "y_bot":   [0.20,  0.17,  0.17,  0.17, 0.17, 0.17, 0.18, 0.22, 0.26],
        "y_belt":  [0.56,  0.72,  0.79,  0.80, 0.80, 0.84, 0.88, 0.84, 0.74],
        "y_top":   [0.64,  0.80,  0.86,  0.88, 0.86, 0.88, 0.90, 0.86, 0.78],
        "crown":   [0.02,  0.04,  0.06,  0.05, 0.03, 0.03, 0.03, 0.02, 0.01],
        "fender_ridge": [0.0, 0.02, 0.04, 0.02, 0.01, 0.03, 0.05, 0.02, 0.0],
        "flare_w": 0.05, "hood_seam_z": -0.68, "door_seam_z": 0.56,
        "cab_z": [-0.66, -0.10, 0.64, 1.56], "cab_w": [0.85, 0.84, 0.82, 0.74],
        "cab_yb": [0.83, 0.82, 0.85, 0.85], "cab_yt": [0.86, 1.26, 1.25, 0.88],
        "tumblehome": 0.82, "windshield_end": 0.25, "rear_glass_start": 0.66,
        "exhaust_x": [-0.58, -0.44, 0.44, 0.58], "tex_rgb": (228, 228, 232),
    },
    {
        "id": "rally",  # 6: Mistral Rally RS (Widebody WRC Hot-Hatch)
        "length": 4.18, "zF": -1.20, "zR": 1.20, "xF": 0.82, "xR": 0.82, "yF": 0.35, "yR": 0.35, "r_arch": 0.384,
        "z_knots": [-1.0, -0.86, -0.58, -0.25, 0.08, 0.40, 0.66, 0.88, 1.0],
        "half_w":  [0.78,  0.90,  0.94,  0.92, 0.91, 0.93, 0.96, 0.91, 0.82],
        "y_bot":   [0.24,  0.21,  0.21,  0.21, 0.21, 0.21, 0.22, 0.26, 0.30],
        "y_belt":  [0.58,  0.74,  0.80,  0.84, 0.85, 0.87, 0.88, 0.87, 0.78],
        "y_top":   [0.64,  0.80,  0.87,  0.89, 0.90, 0.91, 0.91, 0.89, 0.82],
        "crown":   [0.02,  0.03,  0.04,  0.03, 0.02, 0.02, 0.02, 0.02, 0.01],
        "fender_ridge": [0.0, 0.02, 0.04, 0.02, 0.01, 0.02, 0.04, 0.02, 0.0],
        "flare_w": 0.06, "hood_seam_z": -0.78, "door_seam_z": 0.48,
        "cab_z": [-0.82, -0.22, 1.24, 1.84], "cab_w": [0.85, 0.85, 0.83, 0.78],
        "cab_yb": [0.84, 0.85, 0.87, 0.87], "cab_yt": [0.88, 1.36, 1.35, 0.92],
        "tumblehome": 0.86, "windshield_end": 0.22, "rear_glass_start": 0.80,
        "exhaust_x": [-0.46, 0.46], "tex_rgb": (230, 232, 236),
    },
    {
        "id": "suv",  # 7: Nomad Trail X (Dakar Performance Raid SUV — crisp flat Defender-like roof!)
        "length": 4.56, "zF": -1.34, "zR": 1.34, "xF": 0.88, "xR": 0.88, "yF": 0.42, "yR": 0.42, "r_arch": 0.440,
        "z_knots": [-1.0, -0.88, -0.58, -0.26, 0.08, 0.42, 0.68, 0.90, 1.0],
        "half_w":  [0.86,  0.97,  1.00,  0.98, 0.98, 0.99, 1.01, 0.98, 0.90],
        "y_bot":   [0.36,  0.31,  0.31,  0.31, 0.31, 0.31, 0.32, 0.36, 0.40],
        "y_belt":  [0.78,  0.96,  1.02,  1.04, 1.04, 1.05, 1.06, 1.05, 0.98],
        "y_top":   [0.84,  1.02,  1.06,  1.08, 1.08, 1.08, 1.08, 1.07, 1.00],
        "crown":   [0.02,  0.03,  0.03,  0.03, 0.02, 0.02, 0.02, 0.02, 0.01],
        "fender_ridge": [0.0, 0.02, 0.04, 0.02, 0.01, 0.02, 0.04, 0.02, 0.0],
        "flare_w": 0.055, "hood_seam_z": -0.82, "door_seam_z": 0.56,
        "cab_z": [-0.82, -0.34, 1.66, 2.04], "cab_w": [0.92, 0.92, 0.91, 0.87],
        "cab_yb": [1.02, 1.04, 1.05, 1.04], "cab_yt": [1.06, 1.62, 1.62, 1.14],
        "tumblehome": 0.90, "windshield_end": 0.18, "rear_glass_start": 0.87,
        "exhaust_x": [-0.54, 0.54], "tex_rgb": (224, 226, 230),
    },
    {
        "id": "classic",  # 8: Monza 68 Classic (1968 Le Mans Prototype Coupe)
        "length": 4.36, "zF": -1.22, "zR": 1.22, "xF": 0.80, "xR": 0.82, "yF": 0.335, "yR": 0.34, "r_arch": 0.372,
        "z_knots": [-1.0, -0.86, -0.56, -0.24, 0.04, 0.34, 0.62, 0.86, 1.0],
        "half_w":  [0.68,  0.86,  0.94,  0.89, 0.86, 0.91, 0.96, 0.89, 0.74],
        "y_bot":   [0.20,  0.16,  0.15,  0.15, 0.15, 0.15, 0.16, 0.20, 0.25],
        "y_belt":  [0.46,  0.64,  0.73,  0.68, 0.66, 0.72, 0.78, 0.72, 0.60],
        "y_top":   [0.50,  0.66,  0.71,  0.68, 0.68, 0.72, 0.76, 0.72, 0.64],
        "crown":   [0.01,  0.02,  0.02,  0.02, 0.03, 0.03, 0.03, 0.02, 0.01],
        "fender_ridge": [0.0, 0.05, 0.09, 0.04, 0.01, 0.05, 0.09, 0.04, 0.0],
        "flare_w": 0.055, "hood_seam_z": -0.64, "door_seam_z": 0.50,
        "cab_z": [-0.66, -0.02, 0.56, 1.46], "cab_w": [0.78, 0.78, 0.76, 0.62],
        "cab_yb": [0.66, 0.68, 0.70, 0.70], "cab_yt": [0.70, 1.11, 1.10, 0.74],
        "tumblehome": 0.78, "windshield_end": 0.28, "rear_glass_start": 0.64,
        "exhaust_x": [-0.14, 0.14], "tex_rgb": (228, 228, 228),
    },
    {
        "id": "concept",  # 9: Aether Concept X (Futuristic Vision LMP Hyper-Concept)
        "length": 4.52, "zF": -1.30, "zR": 1.30, "xF": 0.85, "xR": 0.86, "yF": 0.335, "yR": 0.345, "r_arch": 0.378,
        "z_knots": [-1.0, -0.85, -0.58, -0.25, 0.06, 0.38, 0.66, 0.88, 1.0],
        "half_w":  [0.72,  0.93,  0.99,  0.91, 0.88, 0.95, 1.02, 0.97, 0.86],
        "y_bot":   [0.16,  0.13,  0.13,  0.13, 0.13, 0.13, 0.14, 0.18, 0.22],
        "y_belt":  [0.44,  0.60,  0.69,  0.62, 0.60, 0.68, 0.75, 0.72, 0.62],
        "y_top":   [0.48,  0.62,  0.67,  0.64, 0.64, 0.68, 0.74, 0.70, 0.64],
        "crown":   [0.01,  0.02,  0.03,  0.02, 0.03, 0.03, 0.03, 0.02, 0.01],
        "fender_ridge": [0.0, 0.04, 0.08, 0.04, 0.02, 0.05, 0.08, 0.05, 0.0],
        "flare_w": 0.06, "hood_seam_z": -0.76, "door_seam_z": 0.44,
        "cab_z": [-0.88, -0.16, 0.50, 1.38], "cab_w": [0.76, 0.76, 0.72, 0.54],
        "cab_yb": [0.62, 0.64, 0.66, 0.66], "cab_yt": [0.66, 1.07, 1.06, 0.72],
        "tumblehome": 0.74, "windshield_end": 0.32, "rear_glass_start": 0.66,
        "exhaust_x": [-0.22, 0.22], "tex_rgb": (226, 230, 236),
    },
]


def optimize_traffic_glb(name):
    src = RAW_DIR / name
    if not src.exists():
        return
    gltf, bin_data = read_glb(src)
    pr = gltf["meshes"][0]["primitives"][0]
    pos = get_accessor_array(gltf, bin_data, pr["attributes"]["POSITION"]).astype(np.float32)
    uv = get_accessor_array(gltf, bin_data, pr["attributes"]["TEXCOORD_0"]).astype(np.float32)
    idx = get_accessor_array(gltf, bin_data, pr["indices"]).astype(np.uint32).reshape(-1, 3)
    norm = compute_smooth_normals(pos, idx)

    src_mat = gltf["materials"][0]
    pbr = src_mat.get("pbrMetallicRoughness", {})
    base_tex_idx = pbr.get("baseColorTexture", {}).get("index", 0)
    im_def = gltf["images"][gltf["textures"][base_tex_idx]["source"]]
    bv = gltf["bufferViews"][im_def["bufferView"]]
    raw_img = bin_data[bv.get("byteOffset", 0) : bv.get("byteOffset", 0) + bv["byteLength"]]
    mime, jpg_b, _ = reencode_image(raw_img, 768, quality=85)

    mats = [{
        "name": "TrafficBody",
        "pbrMetallicRoughness": {"baseColorTexture": {"index": 0}, "metallicFactor": 0.45, "roughnessFactor": 0.35},
    }]
    prims = [{"pos": pos, "norm": norm, "uv": uv, "idx": idx.reshape(-1), "material": 0}]
    out_path = OUT_DIR / name
    write_glb(out_path, prims, mats, [(mime, jpg_b)])
    print(f"  [trf] {name:18s} -> {out_path.stat().st_size/1024:6.1f} KB | {len(idx):5d} tris")


def main():
    print("=== TOP RACING 4.0 — PROJECT AUTOMOTIVE DNA ===")
    for spec in EXISTING_SPECS:
        process_existing_car(spec)
    for cfg in SPLINE_SPECS:
        loft_automotive_shell(cfg)
    for tname in ("safety-truck.glb", "traffic-sedan.glb"):
        optimize_traffic_glb(tname)
    total_mb = sum(p.stat().st_size for p in OUT_DIR.glob("*.glb")) / 1048576
    print(f"=== COMPLETE: {len(list(OUT_DIR.glob('*.glb')))} GLBs totaling {total_mb:.2f} MB (was 54.11 MB!) ===")


if __name__ == "__main__":
    main()
