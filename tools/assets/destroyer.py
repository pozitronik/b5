import json,struct,pathlib,numpy as np
path=pathlib.Path("web/assets/models/agamemnon.glb")
with path.open("rb") as f:
 f.seek(12);n,k=struct.unpack("<I4s",f.read(8))
 obj=json.loads(f.read(n))
 n,kind=struct.unpack("<I4s",f.read(8))
 raw=f.read(n)
def read(i):
 a=obj['accessors'][i];v=obj['bufferViews'][a['bufferView']]
 return np.frombuffer(raw,dtype={5126:'<f4',5125:'<u4',5123:'<u2'}[a['componentType']],count={'SCALAR':1,'VEC2':2,'VEC3':3,'VEC4':4}[a['type']]*a['count'],offset=v.get('byteOffset',0)+a.get('byteOffset',0)).reshape(a['count'],-1)


# Sample every source triangle densely on a 3 m cubic lattice. Work in
# each mechanism's own rest frame. Store Z,Y,X so X varies fastest.
import cv2,gzip
from scipy.ndimage import distance_transform_edt,gaussian_filter
from skimage.measure import marching_cubes
step=3
def seal(sl):
    kernel=cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(7,7))
    for layer in sl:
        smooth=cv2.morphologyEx(layer,cv2.MORPH_CLOSE,kernel)
        contours,_=cv2.findContours(smooth,cv2.RETR_EXTERNAL,cv2.CHAIN_APPROX_SIMPLE)
        layer[:]=cv2.drawContours(smooth,contours,-1,1,cv2.FILLED)
def build(prefix,lo,hi):
    mask=np.zeros(tuple(((np.array(hi)-lo)//step+1)[::-1]),dtype=np.uint8)
    for node in obj['nodes']:
        if not node['name'].startswith(prefix):continue
        p=obj['meshes'][node['mesh']]['primitives'][0]
        v=(read(p['attributes']['POSITION'])-lo)/step
        tri=v[read(p['indices']).reshape(-1,3)]
        subdivisions=np.maximum(1,np.ceil(np.max(np.ptp(tri,axis=1),axis=1)*1.8)).astype(int)
        for n in np.unique(subdivisions):
            a,b,c=tri[subdivisions==n].transpose(1,0,2)
            i,j=np.tril_indices(n+1)
            for l in range(0,len(a),1000):
                sel=slice(l,l+1000)
                samples=(a[sel,None,:]*(n-i)[None,:,None]+b[sel,None,:]*(i-j)[None,:,None]+c[sel,None,:]*j[None,:,None])/n
                x,y,z=samples.round().astype(int).reshape(-1,3).T
                mask[z,y,x]=1
    print(prefix,mask.shape,'samples',mask.sum())
    bulk=mask.copy()
    for axis in [0,1,2]:
        section=np.moveaxis(mask,axis,0).copy()
        seal(section)
        bulk|=np.moveaxis(section,0,axis)
    if prefix=='Hull':
        # Preserve the model's bow launch tunnel. Surface samples along the
        # local Z axis put the octagonal collar at +/-32.9 by +/-16.3 m,
        # opening into a 90.8 by 70.4 m room with a rear stop near -449 m.
        z,y,x=np.ogrid[:bulk.shape[0],:bulk.shape[1],:bulk.shape[2]]
        z=z*step+lo[2]
        x=np.abs(x*step+lo[0]);y=np.abs(y*step+lo[1])
        lane=(x<32.8)&(y<16.25)&(x+y<41.45)
        room=(x<45.25)&(y<35)&(x+y<67)
        bulk[(lane&(z<=-450))|(room&(z>-514)&(z<=-453))]=0
    # Distance is positive outside. Derive an inset opaque inner shell
    # using the same surveyed envelope as the collision surface.
    d=distance_transform_edt(bulk==0).astype('f')-distance_transform_edt(bulk).astype('f')
    d=(d-np.sign(d)*.5)*step
    vertices,faces,_,_=marching_cubes(gaussian_filter(d,.87),-4.6,step_size=2,allow_degenerate=False)
    vertices=vertices[:,::-1]*step+lo
    print(prefix,'solid',bulk.sum(),'verts',len(vertices),'faces',len(faces),'bounds',vertices.min(0),vertices.max(0))
    assert len(vertices)<65536
    output.write(struct.pack('<3i3I2I',*lo,*mask.shape[::-1],len(vertices),len(faces)))
    output.write(np.clip(np.round(d*2),-127,127).astype('i1').tobytes())
    output.write((vertices*16).round().astype('<i2').tobytes())
    output.write(faces.astype('<u2').tobytes())
with gzip.open('web/assets/models/omega.bin','wb',compresslevel=6) as output:
    build('Hull',[-165,-333,-888],[165,222,888])
    build('Habitat',[-123,-339,-354],[123,339,57])
