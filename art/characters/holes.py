import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage as nd
from seg import R
M=Image.open('matte.png')
def parts(r,i):
    b=R[r][i]; c=M.crop([(b[0]-250)*4,(b[1]-98)*4,(b[2]-250)*4,(b[3]-98)*4]); al=np.asarray(c.getchannel('A'))/255.; m=np.asarray(Image.open(f'm{r}{i}.png'))/255.
    solid=(al>.5)|nd.binary_opening(m>.75,iterations=2); solid=nd.binary_closing(np.pad(solid,8),iterations=3)[8:-8,8:-8]
    lab,n=nd.label(nd.binary_fill_holes(solid)); s=nd.sum(solid,lab,range(1,n+1)); full=np.isin(lab,1+np.flatnonzero(s>s.max()*.02))
    holes,h=nd.label(full&~solid); return c,full,holes,h
if __name__=='__main__':
    out=Image.new('RGBA',(5*500,5*440),(232,190,140,255)); d=ImageDraw.Draw(out)
    for r in range(5):
        for i in range(5):
            c,full,holes,h=parts(r,i); a=np.asarray(c).copy(); a[...,3]=full*255; tags=[]
            for j in range(1,h+1):
                z=holes==j
                if z.sum()<90: continue
                a[z]=(255,0,255,255); y,x=nd.center_of_mass(z); tags.append((j,x,y))
            out.alpha_composite(Image.fromarray(a),(i*500+4,r*440+2))
            for j,x,y in tags: d.text((i*500+x+12,r*440+y-6),str(j),fill=(255,255,255),stroke_width=3,stroke_fill=(0,0,0),font_size=24)
    out.convert('RGB').save('holes.png')
