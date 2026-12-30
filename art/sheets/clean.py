# harden the matte, keep the creature's connected shape, flip beasts to face right, save game-size WebP + full-size PNG
import sys, os, numpy as np
from PIL import Image
from scipy import ndimage as nd
LO={0:.30,5:.45,7:.55,10:.5,12:.8,13:.45}      # matte level treated as background
KEEP={0:.004,1:.002,2:.01,4:.004,5:.004,11:.002}  # also keep detached bits (sparks, lure) above this share of the main shape
ERASE={0:[(.945,0,1,1)],1:[(.2,0,1,.075)],4:[(0,.88,.22,1),(0,.6,.05,.72)],5:[(0,0,.42,.1)],10:[(0,0,.26,.24)]}
os.makedirs('clean',exist_ok=True); os.makedirs('web',exist_ok=True)
for n in [f'form{k}' for k in range(15)]+[f'slug{k}' for k in (2,8,10,12,13)]:
    im=Image.open(f'cut/{n}.png').convert('RGBA'); a=np.asarray(im).copy(); h,w=a.shape[:2]; k=int(n[4:]); form=n[0]=='f'
    al=a[...,3]/255.; lo=LO.get(k,.3) if form else .3
    if form:
        for x0,y0,x1,y1 in ERASE.get(k,[]): al[int(y0*h):int(y1*h),int(x0*w):int(x1*w)]=0
    al=np.clip((al-lo)/(min(.95,lo+.4)-lo),0,1)
    lab,c=nd.label(al>.3); size=nd.sum(al>.3,lab,range(1,c+1)); big=size.max()
    ok=np.isin(lab,1+np.flatnonzero(size>=big*(KEEP.get(k,.5) if form else .5)))
    al*=nd.binary_dilation(ok,iterations=3)
    a[...,3]=(al*255).astype('uint8'); im=Image.fromarray(a).crop(Image.fromarray(((al>.15)*255).astype('uint8')).getbbox())
    if form: im=im.transpose(Image.FLIP_LEFT_RIGHT)
    im.save(f'clean/{n}.png')
    if form: im.thumbnail((900,900),Image.LANCZOS)
    else:
        s=max(im.size); q=Image.new('RGBA',(s,s)); q.paste(im,((s-im.width)//2,s-im.height)); im=q.resize((420,420),Image.LANCZOS)
    im.save(f'web/{n}.webp',quality=88)
