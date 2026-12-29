"""Prepare the local Primus_standard.stl from the BadHaircut pack.

The print has independent shells for the bridge, fittings, wings and engines.
Identify those before removing sub-pixel parts and simplifying the distant mesh.
All locations are metres in the simulator's +Y dorsal, +Z forward frame.
"""
import hashlib
import io
from pathlib import Path
import zipfile

import fast_simplification
import numpy as np
import trimesh

SOURCE = Path(__file__).resolve().parents[2] / 'private/refs/primus'
NAME = 'Primus_standard.stl'
# The shell and hardpoint measurements below are specific to this mesh.
DIGEST = '7d01f29bd9c2e7ad069c7f42dc97d522b63ac9dd16e640e104dc2780e3eb0f36'
CREDIT = ('Centauri Primus Battleship by BadQueenCreations (BadHaircut), '
          'high-resolution model by Fabio Passaro. CC BY-NC-SA. '
          'Scaled, oriented, cleaned and coloured for the Babylon 5 simulator. '
          'https://cults3d.com/en/3d-model/game/centauri-primus-battleship-badhaircut')

# Per-shell finishes read by nightPaint.js. The GLB carries a flat approximation.
(WING, WINE, PEARL, IRON, DRIVE, BARREL, GOLD, LANCE, FIN, BAY, BRIDGE,
 DECK, DOME, SPINE, PORT, VENT) = range(16)
SWATCHES = ('99425f', '893650', 'bbb4b2', '524a52', '797381', '383035', 'c79852',
            'a04561', 'a44b65', '713043', 'aab1b4', 'aca6a4', '8e3c5b', '8a394e',
            '33272c', '766b70')


def read_print():
    paths = [SOURCE / NAME, *sorted(SOURCE.glob('*.zip'))]
    for path in paths:
        if not path.is_file():
            continue
        if path.suffix == '.zip':
            with zipfile.ZipFile(path) as archive:
                entry = next((n for n in archive.namelist() if Path(n).name == NAME), None)
                if not entry:
                    continue
                data = archive.read(entry)
        else:
            data = path.read_bytes()
        if hashlib.sha256(data).hexdigest() == DIGEST:
            return trimesh.load(io.BytesIO(data), file_type='stl', process=False)
    raise FileNotFoundError(f'Place the original BadHaircut ZIP or its {NAME} in {SOURCE}')


def clean(vertices, faces):
    # Weld on the same 16-bit grid that will be displayed. A few microscopic
    # facets collapse during packing and would otherwise spoil adjacent normals.
    size = np.ptp(vertices, axis=0)
    low = vertices.min(axis=0)
    q = np.rint((vertices - low) * 65535 / size)
    keys, inv = np.unique(q, axis=0, return_inverse=True)
    m = trimesh.Trimesh(keys * size / 65535 + low, inv.reshape(-1)[faces], process=False)
    m.update_faces(m.unique_faces() & m.nondegenerate_faces())
    m.remove_unreferenced_vertices()
    return m


def coating(low, high):
    """Use extents instead of STL triangle order. Mirror the finish across both axes."""
    x, y, z = (low + high) / 2
    x, y = abs(x), abs(y)
    w, h, length = high - low
    if w > 250:                         # shoulder fairing and curved forward rim
        return DECK
    if w > 160:                         # raised crosspiece above / below the bay
        return BRIDGE
    if low[2] < -300:
        return SPINE
    if low[2] > 230:
        return BARREL
    if 48 < x < 90 and low[2] < -155 and w > 15:
        return DRIVE
    if w > 115 and z < -60:
        return WINE
    if h > 40 and w < 6 and x > 70:
        return FIN
    if x > 90 and w > 40:
        return WING
    if x > 146 and length > 180:
        return WINE
    if x > 142 and length > 30:
        return IRON
    if length > 240:                   # prongs and their inset window rails
        return LANCE if w > 10 else PORT
    if 72 < x < 77 and length > 150:
        return WINE
    if w > 90 and z > 0:
        return BAY
    if 56 < w < 77 and 10 < z < 60:
        return DOME
    if x < 16 and 85 < z < 125 and y > 10:
        return GOLD
    if y > 20 and length > 11 and 32 < x < 85:
        if (z > 76 or -30 < z < -23) and h < 4:
            return BARREL
        if h > 9:
            return VENT
        return IRON
    if h < 2 and w + length > 12:
        return VENT
    if x < 44 and z < -15 and length > 17:
        return PEARL
    return IRON


def model(detailed=True):
    raw = read_print()
    p = (raw.vertices - raw.bounds.mean(axis=0))[:, [1, 2, 0]] * [-1, 1, -1]
    hull = clean(p * (735 / np.ptp(p[:, 2])), raw.faces)
    shell = trimesh.graph.connected_component_labels(hull.edges, node_count=len(hull.vertices))
    low = np.full((shell.max()+1, 3), np.inf)
    high = -low
    np.minimum.at(low, shell, hull.vertices)
    np.maximum.at(high, shell, hull.vertices)
    zones = np.array([coating(a, b) for a, b in zip(low, high)], dtype='u1')
    finish = zones[shell]
    if not detailed:
        # Decimate the same outline instead of using the wider OBJ in the ZIP.
        # Keep the exhaust lips, antenna tips and long tail at full precision.
        main = (high - low).max(axis=1) >= 13
        keep = main[shell[hull.faces[:, 0]]]
        pieces, labels = [], []
        for zone in np.unique(finish):
            select = keep & (finish[hull.faces[:, 0]] == zone)
            if not select.any():
                continue
            part = hull.submesh([select], append=True, repair=False)
            if zone not in (DRIVE, SPINE) and len(part.faces) > 150:
                ratio = .22 if zone != BARREL else .15
                v, f = fast_simplification.simplify(np.array(part.vertices),
                    part.faces.astype(np.int32), target_count=int(len(part.faces)*ratio), agg=7)
                part = clean(np.clip(v, *part.bounds), f)
            pieces.append(part)
            labels.append(np.full(len(part.vertices), zone, dtype='u1'))
        hull = trimesh.util.concatenate(pieces)
        finish = np.concatenate(labels)
    hull.vertex_attributes['finish'] = finish
    return hull


def export(path):
    # Use physically based materials for viewers without the simulation shader.
    from .prints import smooth
    hull = smooth(model())
    labels = hull.vertex_attributes['finish'][hull.faces[:, 0]]
    scene = trimesh.Scene(metadata={'credit': CREDIT})
    for i, color in enumerate(SWATCHES):
        if not (labels == i).any():
            continue
        part = hull.submesh([labels == i], append=True, repair=False)
        material = trimesh.visual.material.PBRMaterial(
            name='Primus-%02d' % i, baseColorFactor=list(bytes.fromhex(color))+[255],
            roughnessFactor=.43, metallicFactor=.76 if i == GOLD else .27, doubleSided=True)
        part.visual = trimesh.visual.TextureVisuals(material=material)
        scene.add_geometry(part, geom_name=material.name)
    path.parent.mkdir(exist_ok=True, parents=True)
    path.write_bytes(scene.export(file_type='glb', include_normals=True))


if __name__ == '__main__':
    export(Path('dist/local/Primus.glb'))
