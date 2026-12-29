"""Build the local S02E22 hulls from the Centauri and Narn archives.
Run from the repository root with the dependencies of tools/assets/prints.py.
The audio is a stereo conversion of the supplied English mix. No video is packaged.
"""
from pathlib import Path
import gzip
import argparse
import io
import subprocess
import zipfile
import numpy as np
import fast_simplification
import trimesh
from .prints import store, RayMeshIntersector, collider
from . import primus

def centauri(buf):
    # The second finish palette and hardpoints are specific to Primus_standard.
    # The second mesh is the distant view, also used for collision sampling.
    buf.write(b'B5P2')
    for detailed in (True,False):
        m=primus.model(detailed)
        store(buf,m,RayMeshIntersector(m))
    collider(buf,m,6)

def narn(buf):
    with zipfile.ZipFile(next(Path('private/refs').glob('narn-regime*.zip'))) as z:
        raw=z.read(next(n for n in z.namelist() if n.endswith('GQuan-RC2.stl')))
    m=trimesh.load(io.BytesIO(raw),file_type='stl')
    v=np.array(m.vertices-m.bounds.mean(axis=0))[:,[0,2,1]]
    v[:,2]*=-1
    v*=1400/np.ptp(v[:,2])
    v,f=fast_simplification.simplify(np.ascontiguousarray(v),m.faces.astype(np.int32),target_count=145000,agg=6)
    m=trimesh.Trimesh(v,f,process=False)
    m.update_faces(m.nondegenerate_faces())
    m.remove_unreferenced_vertices()
    rays=RayMeshIntersector(m)
    store(buf,m,rays)
    v,f=fast_simplification.simplify(np.array(m.vertices),m.faces.astype(np.int32),target_count=15500,agg=7)
    m=trimesh.Trimesh(v,f,process=False)
    store(buf,m,RayMeshIntersector(m))
    collider(buf,m,8)

if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--geometry-only',action='store_true',help='Leave the existing episode sound untouched')
    args=parser.parse_args()
    root=Path('private/assets')
    (root/'models').mkdir(parents=True,exist_ok=True)
    for name,encode in [('primus',centauri),('gquan',narn)]:
        data=io.BytesIO()
        encode(data)
        out=root/'models'/(name+'.bin')
        temp=out.with_suffix('.bin.tmp')
        temp.write_bytes(gzip.compress(data.getvalue(),compresslevel=7,mtime=0))
        temp.replace(out)
    if args.geometry_only:
        raise SystemExit(0)
    (root/'sounds').mkdir(parents=True,exist_ok=True)
    subprocess.run(['ffmpeg','-v','error','-y','-i','private/refs/S02E22.mp4','-vn','-map','0:a:0',
                    '-map_metadata','-1','-ac','2','-ar','48000','-c:a','libmp3lame',
                    '-metadata','title=The Fall of Night - scene audio',
                    '-metadata','album=Babylon 5 - Season 2, Episode 22',
                    '-metadata','copyright=Babylon 5, Warner Bros. Entertainment Inc. and respective rights holders',
                    '-metadata','comment=English mix from the supplied episode excerpt. Dialogue, effects and music synchronized with the fan simulation. See ATTRIBUTION.txt.',
                    '-b:a','192k',root/'sounds/night.mp3'], check=True)
