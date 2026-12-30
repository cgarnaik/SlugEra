# one sheet per character: 7 cells (stand, run a, run b, hit, win, gun arm, portrait). All coordinates are pixels of the source sheet.
import os, numpy as np
from PIL import Image, ImageDraw, ImageFilter
from scipy import ndimage as nd
from seg import R
from holes import parts, M
W,H,Z,OUT=124,104,4,3; GUN=(20,52)                      # cell size, working scale, final scale, where the gun's pivot sits in its cell
REAL={(3,2):[2],(3,3):[1],(4,4):[1]}                    # holes that are true gaps between limbs
C=[dict(name='marksman',feet=200,at=(735,452,533,1085,1232),piv=(746,143),gun=[(746,133),(754,133),(754,116),(800,116),(800,158),(756,158),(756,151),(746,151)],run=[(465,140),(492,136),(492,166),(465,166)]),
   dict(name='juggernaut',feet=314,at=(733,452,534,1085,1232),piv=(720,277),gun=[(712,268),(735,261),(756,259),(757,249),(776,249),(778,257),(802,252),(802,288),(770,286),(756,288),(751,298),(738,298),(732,291),(714,287)],run=[(468,253),(494,250),(494,282),(464,282)],patch=(1209,1256)),
   dict(name='outlaw',feet=428,at=(732,452,614,1085,1232),piv=(736,373),gun=[(734,366),(751,364),(751,350),(802,350),(802,384),(734,384)],run=[(467,379),(492,370),(492,396),(463,396)],patch=(1214,1248)),
   dict(name='engineer',feet=543,at=(880,452,533,1085,1232),piv=(886,497),gun=[(884,488),(898,487),(898,476),(936,476),(936,510),(884,506)],run=[(468,483),(490,483),(490,503),(466,503)],patch=(1220,1247)),
   dict(name='warrior',feet=660,at=(737,455,537,1085,1236),piv=(737,613),gun=[(729,606),(738,596),(760,589),(802,583),(802,606),(787,624),(766,622),(752,611),(744,621),(729,621)],run=[(467,604),(494,598),(494,624),(465,624)],patch=(1216,1253))]
def poly(size,p,o): m=Image.new('L',size); ImageDraw.Draw(m).polygon([((x-o[0])*Z,(y-o[1])*Z) for x,y in p],fill=255); return np.asarray(m.filter(ImageFilter.GaussianBlur(1)))/255.
def pose(r,i):
    c,full,holes,h=parts(r,i); keep=full.copy()
    for j in REAL.get((r,i),[]): keep&=~nd.binary_dilation(holes==j,iterations=1)
    al=np.clip((nd.gaussian_filter(nd.binary_erosion(keep,iterations=1).astype(float),1.5)-.25)/.6,0,1)
    a=np.asarray(c).astype(float).copy(); a[...,3]=al*255; return a,R[r][i]
def cell(a,box,ax,ay,px=W/2,py=H-2):
    out=Image.new('RGBA',(W*Z,H*Z)); im=Image.fromarray(a.clip(0,255).astype('uint8')); t=Image.new('RGBA',out.size); t.paste(im,(round((box[0]-ax+px)*Z),round((box[1]-ay+py)*Z))); out.alpha_composite(t); return out
os.makedirs('out',exist_ok=True); show=Image.new('RGBA',(7*W*2,5*H*2),(232,190,140,255))
for r,c in enumerate(C):
    P=[pose(r,i) for i in range(5)]
    if r==3: P[1]=P[2]; c['at']=(880,533,533,1085,1232)  # the first run frame holds a flask, so use the clean one
    if r==3:                                              # turn the panel around the glowing slug into a soft glow
        a,b=P[4]; yy,xx=np.mgrid[0:a.shape[0],0:a.shape[1]]; X=b[0]+xx/Z; Y=b[1]+yy/Z; z=(X>1249.5)&(Y<474); a[z,3]*=np.clip((17-np.hypot(X-1259,(Y-459)*.85))/7,0,1)[z]; a,b=P[0]; a[:,int((934-b[0])*Z):,3]=0
    if r==4:                                              # legs from the idle pose: the win pose has a mark over one leg
        a,b=P[4]; a[int((612-b[1])*Z):,int((1210-b[0])*Z):int((1262-b[0])*Z),3]=0; a[int((624-b[1])*Z):,:,3]=0; s=np.asarray(M).astype(float); y0=612-98
        leg=s[y0*Z:(664-98)*Z,(286-250)*Z:(350-250)*Z].copy(); yy,xx=np.mgrid[0:leg.shape[0],0:leg.shape[1]]; X=286+xx/Z; Y=612+yy/Z; leg[...,3]*=((X>299)|(Y>634))&((X<337)|(Y>637))
        x=int((286+915-b[0])*Z); t=a[int((612-b[1])*Z):int((612-b[1])*Z)+leg.shape[0],x:x+leg.shape[1]]; on=leg[...,3]>t[...,3]; t[on]=leg[on]
    a,b=P[0]; g=poly((a.shape[1],a.shape[0]),c['gun'],b); gun=a.copy(); gun[...,3]*=g; body=a.copy(); body[...,3]*=1-g
    cells=[cell(body,b,c['at'][0],c['feet'])]
    if 'patch' in c:                                      # what the gun was covering, borrowed from the win pose
        w,wb=P[4]; w=w.copy(); xs=wb[0]+np.arange(w.shape[1])/Z; w[...,3]*=(xs>c['patch'][0])&(xs<c['patch'][1]); u=cell(w,wb,c['at'][4],c['feet'])
        gm=np.zeros_like(a); gm[...,3]=nd.maximum_filter(g,9)*255; m=np.asarray(cell(gm,b,c['at'][0],c['feet']).getchannel('A'))/255.; u=np.asarray(u).copy(); u[...,3]=(u[...,3]*m).astype('uint8'); u=Image.fromarray(u); u.alpha_composite(cells[0]); cells[0]=u
    for i in (1,2):
        q,qb=P[i]; q=q.copy(); dx=c['at'][i]-(455 if r==4 else 452); q[...,3]*=1-poly((q.shape[1],q.shape[0]),[(x+dx,y) for x,y in c['run']],qb); cells.append(cell(q,qb,c['at'][i],c['feet']))
    cells+=[cell(*P[i],c['at'][i],c['feet']) for i in (3,4)]+[cell(gun,b,*c['piv'],*GUN),cell(a,b,c['at'][0]+14,c['feet'])]
    sheet=Image.new('RGBA',(7*W*OUT,H*OUT))
    for i,k in enumerate(cells): k=k.resize((W*OUT,H*OUT),Image.LANCZOS); sheet.paste(k,(i*W*OUT,0)); show.alpha_composite(k.resize((W*2,H*2)),(i*W*2,r*H*2))
    sheet.save(f'out/{c["name"]}.webp',quality=90); sheet.save(f'out/{c["name"]}.png')
    print(c['name'],'pivot from feet centre',c['piv'][0]-c['at'][0],c['feet']-c['piv'][1])
show.convert('RGB').save('show.png')
