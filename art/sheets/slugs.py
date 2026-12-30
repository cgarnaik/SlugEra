# cut the other ten small slugs out of the two sheets (boxes measured on a 2000px view)
import sys, numpy as np
from PIL import Image
from scipy import ndimage as nd
from rembg import remove, new_session
A,B=(Image.open(p).convert('RGB') for p in sys.argv[1:3]); f=A.width/2000
S={0:(112,203,262,362),1:(118,440,258,598),3:(142,912,282,1066),4:(1105,206,1215,362),5:(1056,442,1220,598),6:(1052,676,1212,833),7:(1068,910,1212,1068),9:(146,446,258,598),11:(146,912,258,1066),14:(1092,680,1214,833)}
ses=new_session('isnet-general-use')
for k,b in S.items():
    im=(A if k<8 else B).crop([round(v*f) for v in b]); im=im.resize((im.width*3,im.height*3),Image.LANCZOS)
    im=remove(im,session=ses); al=np.clip((np.asarray(im.getchannel('A'))/255.-.3)/.4,0,1)
    lab,c=nd.label(al>.3); s=nd.sum(al>.3,lab,range(1,c+1)); al*=nd.binary_dilation(np.isin(lab,1+np.flatnonzero(s>s.max()*.01)),iterations=3)
    im.putalpha(Image.fromarray((al*255).astype('uint8'))); im=im.crop(im.getchannel('A').point(lambda v:255*(v>40)).getbbox()); im.save(f'clean/slug{k}.png')
    n=max(im.size); q=Image.new('RGBA',(n,n)); q.paste(im,((n-im.width)//2,n-im.height)); q.resize((420,420),Image.LANCZOS).save(f'web/slug{k}.webp',quality=88)
