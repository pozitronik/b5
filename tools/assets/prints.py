"""Rebuild the Alliance hulls and station bow from the locally supplied, unpainted STL prints.

Run at the repository root with numpy, scipy, trimesh, embreex and
fast-simplification. Only the compressed model files are needed at runtime.
"""
from pathlib import Path
import argparse
import struct, gzip, io, zipfile
import numpy as np
from scipy import ndimage, sparse
import trimesh
from trimesh.ray.ray_pyembree import RayMeshIntersector
from .hulls import levels

MODELS = Path("web/assets/models")

def smooth(m):
    # Split hard edges while averaging the normals on the organic curves.
    edges=m.face_adjacency[m.face_adjacency_angles<.88]
    g=sparse.coo_matrix((np.ones(len(edges)),edges.T),shape=(len(m.faces),)*2)
    _,labels=sparse.csgraph.connected_components(g,directed=False)
    keys=m.faces+labels[:,None].astype(np.int64)*len(m.vertices)
    verts,indices=np.unique(keys,return_inverse=True)
    mesh=trimesh.Trimesh(m.vertices[verts%len(m.vertices)],indices.reshape(-1,3),process=False)
    if 'finish' in m.vertex_attributes:
        mesh.vertex_attributes['finish']=m.vertex_attributes['finish'][verts%len(m.vertices)]
    return mesh

def skylight(m,rays):
    # Baked hemispherical visibility gives the fins and the layered
    # shoulders relief even with the station's shadow map disabled.
    p,n=np.array(m.vertices),np.array(m.vertex_normals)
    origins=p+n*max(m.extents)*.000047
    total=np.zeros(len(p))
    blocked=np.zeros(len(p))
    for i in range(56):
        y=(i+.5)/28-1
        a=i*2.3999632297
        r=np.sqrt(1-y*y)
        d=np.array([np.cos(a)*r,y,np.sin(a)*r])
        w=np.einsum('ij,j->i',n,d)
        ids=np.flatnonzero(w>0)
        hit=rays.intersects_first(origins[ids],np.broadcast_to(d,(len(ids),3)).copy())>=0
        total[ids]+=w[ids]
        occ=ids[hit]
        blocked[occ]+=w[occ]
    return 1-blocked/np.maximum(total,.001)

def store(buf,m,rays,zones=None):
    mesh=smooth(m)
    p=np.array(mesh.vertices)
    lo,hi=p.min(0),p.max(0)
    pos=np.round(65535*(p-lo)/(hi-lo)).astype('<u2')
    norm=np.round(np.asarray(mesh.vertex_normals)*127).astype('i1')
    ao=np.round(skylight(mesh,rays)*255).astype('u1')
    f=np.asarray(mesh.faces,dtype='<u4')
    if zones is not None:
        # Continuous cylindrical courses on the hull. Unwrap the seam and
        # project the end faces and flat castings on their dominant plane.
        axis=np.argmax(np.abs(mesh.face_normals),axis=1)+1
        axis[(zones==0)&(np.abs(mesh.face_normals[:,2])<.83)]=0
        angle=np.arctan2(p[:,1],p[:,0])/(2*np.pi)
        wrap=(np.ptp(angle[f],axis=1)>.5)[:,None] & (angle[f]<0) & (axis[:,None]==0)
        keys=f.astype(np.int64)+len(p)*(axis[:,None]+4*wrap+8*zones[:,None])
        distinct,indices=np.unique(keys,return_inverse=True)
        ids,chart=distinct%len(p),distinct//len(p)
        zone=chart//8
        u=4*(angle[ids]+(chart%8>=4))
        x,y,z=p[ids].T
        v=(z-700)/20
        # Use smaller sheets on exposed machinery than on the main hull.
        u=np.choose(chart%4,[u,y/25,x/25,x/29])
        v=np.choose(chart%4,[v,(z-700)/14,(z-700)/14,y/14])
        uv=np.rint(np.stack([u,v],1)*4096)
        assert np.max(np.abs(uv))<32767
        pos,norm,ao=pos[ids],norm[ids],ao[ids]
        f=indices.reshape(-1,3).astype('<u4')
        extra=uv.astype('<i2').tobytes()+zone.astype('u1').tobytes()
        p=p[ids]
    print(len(p),'vertices',len(f),'faces',np.round(hi-lo,1),'visibility',ao.mean().round(1))
    buf.write(struct.pack('<II6f',len(p),len(f),*lo,*(hi-lo)))
    buf.write(pos.tobytes())
    buf.write(norm.tobytes())
    buf.write(ao.tobytes())
    buf.write(bytes(-buf.tell()%4))
    buf.write(f.tobytes())
    if 'finish' in mesh.vertex_attributes:
        # Only the Primus uses independently painted components.
        buf.write(mesh.vertex_attributes['finish'].tobytes())
        buf.write(bytes(-buf.tell()%4))
    if zones is not None:
        buf.write(extra)
        buf.write(bytes(-buf.tell()%4))

def collider(buf,m,pitch):
    # Round outward by a fighter's half-span. Preserve passable space
    # between the fins, the nacelles and the open wing loops.
    vox=m.voxelized(pitch=pitch)
    edge=int(np.ceil(6/pitch))
    mask=np.pad(vox.matrix,edge)
    filled=ndimage.binary_fill_holes(ndimage.binary_closing(mask)|mask)
    occupied=ndimage.distance_transform_edt(~filled)*pitch<=6
    grid=occupied.astype('u1')
    buf.write(struct.pack('<3If3f',*grid.shape,pitch,*(vox.translation-pitch*edge)))
    buf.write(grid.tobytes())
    buf.write(bytes(-buf.tell()%4))

def bow_contact(buf,mesh,cap):
    # Surface samples include the inner faces of each diagonal strut.
    # A radial envelope alone would close the gaps between shaft and arms.
    pitch=.5
    pad=4
    vox=mesh.voxelized(pitch)
    mask=vox.matrix
    if cap:
        for k in [0,-1]:
            mask[:,:,k]=ndimage.binary_fill_holes(mask[:,:,k])
    mask=np.pad(mask,pad)
    filled=ndimage.binary_fill_holes(mask)
    occupied=ndimage.binary_dilation(filled,structure=ndimage.iterate_structure(
        ndimage.generate_binary_structure(3,2),2))
    buf.write(struct.pack('<3If3f',*occupied.shape,pitch,*(vox.translation-pitch*pad)))
    buf.write(np.packbits(occupied,bitorder='little').tobytes())
    buf.write(bytes(-buf.tell()%4))

def station_bow(buf):
    """Preserve the print's relative registration and native dimensions.

    0 = pressure shell, 1 = long diagonal castings, 2 = shoulder vanes,
    3 = separate fittings, 4 = nonrotating bearing and its dorsal pier.
    """
    def station_part(name):
        data=archive.read(name+'.stl')
        faces=np.frombuffer(data,offset=84,dtype=[('normal','3f4'),('v','(3,3)f4'),('label','u2')])['v']
        p=faces.reshape(-1,3)[:,[2,0,1]].astype(float)*[1,-1,-1]
        return trimesh.Trimesh(p,np.arange(len(p)).reshape(-1,3))

    with zipfile.ZipFile("private/refs/babylon-5-rotatable-model_files.zip") as archive:
        bow=station_part('gravity_block')
        collar=station_part('front')
    # Cut on existing circular edges. The forward cut omits the printed
    # solid cross and lip so that the player can enter the working port.
    z=bow.triangles[:,:,2]
    bow.update_faces((z.min(1)>632.42)&(z.max(1)<754.021))
    bow.remove_unreferenced_vertices()
    assert len(bow.faces)==54744 and collar.is_watertight
    perimeter=bow.edges_sorted[trimesh.grouping.group_rows(bow.edges_sorted,require_count=1)]
    assert len(perimeter)==120
    assert np.allclose(np.unique(np.round(bow.vertices[perimeter,2],2)),[632.43,754.02])
    labels=trimesh.graph.connected_component_labels(bow.edges,node_count=len(bow.vertices))
    zones=np.full(len(bow.vertices),3,dtype=np.int32)
    for i in np.unique(labels):
        mask=labels==i
        span=np.ptp(bow.vertices[mask,2])
        if span>100: zones[mask]=0
        elif span>65: zones[mask]=1
        elif span>18: zones[mask]=2
    assert (zones==1).sum()==4*1310
    rays=RayMeshIntersector(bow+collar)
    store(buf,bow,rays,zones[bow.faces[:,0]])
    store(buf,collar,rays,np.full(len(collar.faces),4,dtype=np.int32))
    bow_contact(buf,bow,True)
    bow_contact(buf,collar,False)

def store_ship(buf, name, pitch):
    detailed, distant = levels(name)
    for mesh in (detailed, distant):
        store(buf, mesh, RayMeshIntersector(mesh))
    collider(buf, detailed, pitch)


def save(name, buf):
    MODELS.mkdir(parents=True, exist_ok=True)
    out = MODELS / (name + '.bin')
    temp = out.with_suffix('.bin.tmp')
    temp.write_bytes(gzip.compress(buf.getvalue(), compresslevel=6 if name == 'station' else 7, mtime=0))
    temp.replace(out)
    print(out, out.stat().st_size)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    group = parser.add_mutually_exclusive_group()
    group.add_argument('--visitors-only', action='store_true')
    group.add_argument('--station-only', action='store_true')
    args = parser.parse_args()
    if not args.station_only:
        for name, pitch in [('sharlin', 9), ('whitestar', 1.8)]:
            buf = io.BytesIO()
            store_ship(buf, name, pitch)
            save(name, buf)
    if not args.visitors_only:
        buf = io.BytesIO()
        station_bow(buf)
        save('station', buf)
