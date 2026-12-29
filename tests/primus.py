"""Run python -m tests.primus with the optional geometry packages installed."""
import unittest

import numpy as np
import trimesh

from tools.assets.primus import SWATCHES, model
from tools.assets.prints import RayMeshIntersector, smooth


def first_surfaces(rays, axes, start):
    """Report where rays from the bow or stern hit metal, in ship-local metres."""
    origins = np.array([(x, y, start) for x, y in axes], dtype=float)
    directions = np.tile([0., 0., -np.sign(start)], (len(axes), 1))
    hits, indices, _ = rays.intersects_location(origins, directions, multiple_hits=False)
    depths = np.full(len(axes), np.nan)
    depths[indices] = hits[:, 2]
    return depths


class Primus(unittest.TestCase):
    def test_meshes(self):
        for detail in (True, False):
            with self.subTest(detailed=detail):
                hull = model(detail)
                # The source is a collection of open shells. Exercise the
                # actual surface and the packed grid instead of solid volume.
                self.assertTrue(np.isfinite(hull.vertices).all())
                self.assertTrue(hull.nondegenerate_faces().all())
                np.testing.assert_allclose(hull.bounds.mean(axis=0), 0, atol=.001)
                np.testing.assert_allclose(hull.extents, [411.547, 131.743, 735], atol=.02)
                self.assertTrue(74000 <= len(hull.faces) <= 74246 if detail else len(hull.faces) < 16000)

                # Surface IDs must survive hard-edge splitting. Rounding to
                # the packed 16-bit grid must preserve even the lance tips.
                mesh = smooth(hull)
                ids = mesh.vertex_attributes['finish']
                self.assertEqual(set(ids), set(range(len(SWATCHES))))
                self.assertTrue((np.linalg.norm(mesh.vertex_normals, axis=1) > .99).all())
                self.assertTrue((np.ptp(ids[mesh.faces], axis=1) == 0).all())
                p = np.round(65535 * (mesh.vertices - mesh.bounds[0]) / mesh.extents)
                self.assertTrue((trimesh.triangles.area(p[mesh.faces]) > 0).all())

                rays = RayMeshIntersector(hull)
                # The hangar has open space all the way back to its bulkhead.
                bow = [(0, 0), (-51.039, 2.962), (51.039, 2.962)]
                np.testing.assert_allclose(first_surfaces(rays, bow, 400),
                                           [68.50, 367.5, 367.5], atol=.02)
                # Probe the annular muzzle faces outside the open bores.
                for side in (-1, 1):
                    guns = [(side*(x+.39), 23.662) for x in (34.488, 45.151)]
                    guns.extend((side*(x+.52), y) for x in (67.47, 81.687) for y in (-34.572, 34.572))
                    np.testing.assert_allclose(first_surfaces(rays, guns, 400),
                                               [88.753]*2 + [-15.0]*4, atol=.01 if detail else .16)
                    fins = [(side*74.797, y) for y in (-65.15, 65.15)]
                    np.testing.assert_allclose(first_surfaces(rays, fins, 400), -64.35, atol=.1)
                    # Each drive recess is open aft, a measurable distance
                    # between the lit back wall and the machined rim.
                    stern = [(side*x, y) for x, y in ((60.681, 0), (60.681, 2.85),
                                                      (83.30, 0), (83.30, 2.53))]
                    np.testing.assert_allclose(first_surfaces(rays, stern, -400),
                                               [-174.716, -186.218, -151.876, -157.92], atol=.01)


if __name__ == '__main__':
    unittest.main()
