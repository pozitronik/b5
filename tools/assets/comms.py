"""Derive the local film's call portraits and level meter samples.

Run from the project folder with Python 3 and FFmpeg. Uses only the selected
episode cut. No speech recognition, upload or network access at build time.
"""
from array import array
import json
import math
from pathlib import Path
import subprocess
import tempfile

source=Path('private/refs/S02E22.mp4')
out=Path('private/assets/textures')
out.mkdir(parents=True,exist_ok=True)
signals=Path('private/assets/sounds/night-signals.json')
signals.parent.mkdir(parents=True,exist_ok=True)
# Four expressions from adjacent source frames. Crop rectangles are in
# 256 x 192 viewing units. Each row stays inside one unbroken camera take.
faces=[
    (145,94,188,[4137,4129,4124,4131]),  # Sheridan
    (94,86,83,[807,793,796,805]),        # Ivanova
    (163,76,144,[641,636,639,640]),      # Corwin
    (117,94,173,[3302,3305,3298,3307]),  # Na'Kal
    (147,82,148,[1561,1562,1563,1564]),  # Lantz
    (100,108,99,[2207,2211,2213,2216]),  # Mollari taking the call
    (104,94,184,[4248,4249,4251,4246]), # Zeta leader
    (95,81,160,[4976,4974,4978,4980]),  # Same pilot, emergency lighting
]
# Follow Mollari's own performance while he listens. The two monitor
# shots and the close-up have different crops. Retain the original
# frame numbers so the blinks and change of gaze stay on their cues.
reactions=[
    (100,108,99,[2219,2223,2228,2231,2233,2236,2240,2247]),
    (118,91,143,[2496,2502,2504,2506,2508,2511,2516,2518,
                 2521,2525,2537,2547,2553,2564,2586,2616]),
    (103,112,94,[2772,2774,2776,2778,2780,2783,2786,2790,2803,2816,2825,2838])
]
for x,y,size,frames in reactions:
    assert len(frames)%4==0
    faces.extend((x,y,size,frames[i:i+4]) for i in range(0,len(frames),4))

# Two distinct takes. Use the lead-in, speech and fade of each call,
# keeping the exact source frames even for the pauses between syllables.
sheridan=[]
for first,after,x,y,size in [(4638,4666,138,93,184),(6402,6434,151,90,176)]:
    assert (after-first)%4==0
    sheridan.append(dict(first=first,after=after,tile=4*len(faces)))
    for n in range(first,after,4):
        faces.append((x,y,size,list(range(n,n+4))))
scramble=dict(first=1174,after=1307,columns=12,rows=12)

def listening():
    indices={f:4*r+c for r,face in enumerate(faces) if r==5 or 8<=r<sheridan[0]['tile']//4
             for c,f in enumerate(face[3])}
    # During the reverse shots on Sheridan hold a listening expression.
    poses={**indices,2251:indices[2207],2319:indices[2211],2321:indices[2207],
           2434:indices[2211],2437:indices[2207]}
    return sorted(poses.items())

# Seconds on the supplied edit, not on a broadcast or disc timecode.
# Keep the radio tails separate from subsequent replies. Indistinct
# background PA and crowd calls do not have an identifiable speaker.
calls=[
    (.42,3.71,0),(4.39,4.85,2),(6.41,9.34,0),(9.71,11,3),
    (11.24,13.62,0),(13.91,14.63,3),(14.58,15.28,1),
    (25.67,29.04,2),(29.32,31.47,0),(32.08,34.75,1),(35.19,36.82,2),
    (37.02,37.46,0),(38.22,41.23,0),(43.1,44.56,0),(45.06,47.46,0),(47.72,48.58,1),
    (55.38,55.97,4),(56.99,59.84,4),(59.77,63.43,0),(63.65,66.92,4),
    (67.17,67.74,0),(68.31,71.21,0),(71.79,72.98,1),(73.27,73.72,0),
    (87.51,88.99,0),(93.07,93.84,5),(94.01,95.69,0),(96.3,98.16,0),
    (98.69,103.88,0),(104.29,108.73,0),(109.26,111.26,0),(112.32,115.98,0),
    (116.84,117.37,0),(121.61,126.79,0),
    (134.37,136.94,0),(137.32,138.82,3),(139.09,140.11,0),
    (150.56,153.9,2),(154.36,157.31,2),(157.63,158.81,0),
    (159.13,161.91,2),(163.29,164,2),(164.27,165.96,0),(166.18,166.91,1),
    (169.98,172.57,0),(173.43,176.3,0),(176.54,177.87,6),(178.54,179.37,6),
    (180.22,181.02,0),(181.97,183.6,2),(188.09,190.19,1),(190.96,191.91,0),
    (192.21,193.24,2),(193.61,194.36,0),(198.09,199.03,0),
    (206.64,209.63,7),(213.94,215.08,2),(216.03,217.49,2),(217.68,218.37,1),
    (230.13,231.39,0),(232.03,232.63,0),(233,234.83,1),
    (258.24,259.91,1),(260.3,262.45,0),(262.66,263.17,1),(267.13,267.99,0)
]

def ff(*args):
    return subprocess.check_output(['ffmpeg','-nostdin','-loglevel','error','-y',*args])

def portraits():
    def pixel(p):
        return round(p*2.8125)*2
    with tempfile.TemporaryDirectory() as tmp:
        base=Path(tmp)
        for row,(x,y,size,frames) in enumerate(faces):
            left=pixel(max(0,min(256-size,x-size/2)))
            top=pixel(max(0,min(192-size,y-size/2)))
            r=pixel(size)
            for col,num in enumerate(frames):
                vf=f'crop={r}:{r}:{left}:{top},scale=224:224:flags=lanczos'
                ff('-ss',str(num*1001/24000-.003),'-i',source,'-an','-frames:v','1',
                   '-vf',vf,base/f'{row*4+col}.png')
        ff('-i',base/'%d.png','-vf',f'tile=4x{len(faces)}','-frames:v','1',
           '-c:v','libwebp','-quality','92',out/'night-comms.webp')

def ready_room():
    # One contact sheet keeps the monitor frame-locked to the same clock as
    # the cameras. The inset adds no playback controls or second soundtrack.
    first=scramble['first']
    count=scramble['after']-first
    layout=f"{scramble['columns']}x{scramble['rows']}"
    ff('-ss',str(first*1001/24000-.003),'-i',source,'-an','-frames:v','1',
       '-vf',f'trim=end_frame={count},scale=384:288:flags=lanczos,eq=gamma=1.67:contrast=1.04,tile={layout}:nb_frames={count}',
       '-c:v','libwebp','-quality','90',out/'night-scramble.webp')

def levels():
    # Use the centre channel to reduce the effect of music and explosions.
    # Only a four-bit meter reading 12 times per second survives here.
    pcm=array('h',ff('-i',source,'-vn','-af','pan=mono|c0=FC,highpass=f=230,lowpass=f=3200',
                      '-ar','12000','-f','s16le','-'))
    result=dict(mollari=dict(poses=listening(),disconnect=2839),
                sheridan=sheridan,scramble=scramble,calls=[])
    for start,end,face in calls:
        assert end>start and 0<=face<len(faces)
        bins=[]
        for n in range(math.ceil((end-start)*12)):
            j=round(start*12000)+n*1000
            chunk=pcm[j:min(j+1000,round(end*12000))]
            bins.append(10*math.log10(1+sum(x*x for x in chunk)/max(1,len(chunk))))
        peak=sorted(bins)[int(len(bins)*.9)]
        seq=''.join(format(max(0,min(15,round((v-peak+22)*.64))),'x') for v in bins)
        result['calls'].append([start,end,face,seq])
    signals.write_text(json.dumps(result,separators=(',',':'))+'\n',encoding='utf8',newline='\n')

if __name__=='__main__':
    portraits()
    ready_room()
    levels()
    print(len(faces),'portrait rows and',len(calls),'timed transmissions')
