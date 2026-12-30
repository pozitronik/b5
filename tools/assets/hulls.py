"""Source selection and shared mesh preparation for the four BadHaircut packs."""
import hashlib
import io
from pathlib import Path
import zipfile

import fast_simplification
import numpy as np
import trimesh


# Match the STL itself, not the timestamped download name. Other variants in
# each ZIP have different origins, part boundaries, or engine positions.
PRINTS = {
    'primus': ('Primus_standard.stl',
               '7d01f29bd9c2e7ad069c7f42dc97d522b63ac9dd16e640e104dc2780e3eb0f36'),
    'gquan': ('Gquan_update_v2_X3.stl',
              '1cb5ae705b396438f2488387086a8a97f1ed02258807d8cf8d992f49a51aca71'),
    'whitestar': ('ISA_Whitestar.stl',
                  '9bf664e4fc4ecdc436b2193e66d01977a22e6bb0af2e00d2e84ab64dd306510f'),
    'sharlin': ('Sharlin_Warcruiser_1.stl',
                'e9d2a2345217ac76511d0a1a2283177891283f64dfbf243fd65e6dbd638d7842'),
}


def read_print(ship):
    source = Path(__file__).resolve().parents[2] / 'private/refs' / ship
    name, digest = PRINTS[ship]
    found = False
    for path in [source / name, *sorted(source.glob('*.zip'))]:
        if not path.is_file():
            continue
        if path.suffix == '.zip':
            with zipfile.ZipFile(path) as archive:
                entry = next((n for n in archive.namelist() if Path(n).name == name), None)
                if not entry:
                    continue
                data = archive.read(entry)
        else:
            data = path.read_bytes()
        found = True
        if hashlib.sha256(data).hexdigest() == digest:
            return trimesh.load(io.BytesIO(data), file_type='stl', process=False)
    if found:
        raise ValueError(f'Unexpected version of {name} in {source}. Check the model and its alignment.')
    raise FileNotFoundError(f'Place the original BadHaircut ZIP or its {name} in {source}')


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


def levels(ship):
    """Rotate into simulator axes before welding. Keep both LODs on the same origin."""
    raw = read_print(ship)
    # The Alliance ships fly along local -Z. The historical cruisers use +Z.
    # ISA_Whitestar is the whole ship, before the V4 axial cut for printing.
    axes, signs, length, target = {
        'whitestar': ([0, 2, 1], [1, -1, 1], 258, 10500),
        'sharlin': ([1, 2, 0], [1, 1, 1], 1600, 10500),
        'gquan': ([0, 2, 1], [1, 1, -1], 1400, 15500),
    }[ship]
    p = (raw.vertices - raw.bounds.mean(axis=0))[:, axes] * signs
    hull = clean(p * (length / np.ptp(p[:, 2])), raw.faces)
    v, f = fast_simplification.simplify(np.array(hull.vertices), hull.faces.astype(np.int32),
                                        target_count=target, agg=7)
    distant = clean(np.clip(v, *hull.bounds), f)
    if ship == 'whitestar':
        # Decimation folds each flat exhaust into a cone. Retain the two
        # thin luminous faces inside the reduced nacelle rims at both LODs.
        caps = (np.abs(hull.vertices[:, 0]) > 51) & (np.abs(hull.vertices[:, 2] - 16.493) < .005)
        planes = hull.submesh([caps[hull.faces].all(axis=1)], append=True, repair=False)
        distant = trimesh.util.concatenate([distant, planes])
    return hull, distant
