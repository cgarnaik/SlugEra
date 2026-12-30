# lift the characters off the blue blueprint background: the art has closed dark outlines, so a colour fill is exact
import sys, numpy as np
from PIL import Image, ImageFilter
from scipy import ndimage as nd
Z=4
def matte(path):
    A=Image.open(path).convert('RGB'); A=A.crop((250,98,1310,668)); big=A.resize((A.width*Z,A.height*Z),Image.LANCZOS); a=np.asarray(big).astype(float); r,g,b=a[...,0],a[...,1],a[...,2]
    blue=(b-r>16)&(b-g>3)&(b-g<42)&(g-r>4)&(b>48)&(b<205)
    lab,n=nd.label(blue); size=nd.sum(blue,lab,range(1,n+1)); bg=lab==1+size.argmax()
    # pockets between limbs: same colour as the background next to them
    ref=np.stack([nd.gaussian_filter(np.where(bg,c,0),40)/np.maximum(nd.gaussian_filter(bg.astype(float),40),1e-3) for c in (r,g,b)],-1)
    near=(np.abs(a-ref).max(-1)<26)&blue&~bg; l2,m=nd.label(nd.binary_opening(near,iterations=2)); s2=nd.sum(near,l2,range(1,m+1)); bg|=nd.binary_dilation(np.isin(l2,1+np.flatnonzero(s2>500)),iterations=3)&blue
    fg=~bg; fg=nd.binary_opening(fg,iterations=3); l3,q=nd.label(fg); s3=nd.sum(fg,l3,range(1,q+1)); fg=np.isin(l3,1+np.flatnonzero(s3>400))
    al=np.clip((nd.gaussian_filter(nd.binary_erosion(fg,iterations=1).astype(float),1.6)-.25)/.6,0,1)
    out=big.convert('RGBA'); out.putalpha(Image.fromarray((al*255).astype('uint8'))); return out
if __name__=='__main__':
    m=matte(sys.argv[1]); m.save('matte.png')
    p=Image.new('RGBA',m.size,(232,190,140,255)); p.alpha_composite(m); p=p.convert('RGB')
    p.crop((0,0,430*Z,570*Z)).resize((1290,1710)).save('mL.png'); p.crop((420*Z,0,1060*Z,570*Z)).resize((1920,1710)).save('mR.png')
