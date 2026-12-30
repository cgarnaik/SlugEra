# hand-traced cut-outs for the beasts the matte could not separate from their glowing panels
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
from scipy import ndimage as nd
D='/private/tmp/claude-501/-Users-chinmaya-Documents-Projects-Own-SlugEra/337b538e-3cdb-4a71-ae55-884a1743d6b4/images/'
def crop(s,b):
    I=Image.open(D+s).convert('RGB'); f=I.width/2576; im=I.crop([round(v*f) for v in b]); return im.resize((im.width*2,im.height*2),Image.LANCZOS)
def poly(size,p): m=Image.new('L',size); ImageDraw.Draw(m).polygon(p,fill=255); return np.asarray(m.filter(ImageFilter.GaussianBlur(1.3)))/255.
def save(n,im,al):
    im=im.convert('RGBA'); im.putalpha(Image.fromarray((al.clip(0,1)*255).astype('uint8')))
    im=im.crop(Image.fromarray(((al>.15)*255).astype('uint8')).getbbox()).transpose(Image.FLIP_LEFT_RIGHT); im.save(f'clean/{n}.png'); im.thumbnail((900,900),Image.LANCZOS); im.save(f'web/{n}.webp',quality=88)
im=crop('4.png',(700,170,1255,470)); R=np.asarray(im)[...,0].astype(float); G=np.asarray(im)[...,1].astype(float)
body=[(152,12),(158,20),(160,75),(180,110),(215,150),(260,150),(264,178),(290,210),(330,245),(350,253),(420,227),(440,232),(500,234),(590,262),(605,266),(640,246),(680,218),(698,193),(701,150),(722,110),(772,92),(772,100),(757,126),(800,106),(880,62),(960,38),(1040,28),(1100,29),(1155,42),(1140,50),(1090,60),(1040,97),(1000,135),(1003,170),(970,185),(957,215),(965,245),(985,275),(990,310),(960,290),(925,280),(895,285),(880,320),(860,345),(820,352),(790,370),(780,395),(740,402),(718,409),(735,435),(765,445),(800,447),(838,468),(800,485),(790,495),(830,530),(870,543),(917,540),(905,553),(885,556),(892,566),(872,579),(830,570),(760,572),(720,547),(690,518),(628,509),(632,535),(660,563),(700,574),(690,591),(650,589),(610,566),(580,542),(571,510),(553,488),(500,480),(430,452),(415,475),(390,486),(355,476),(338,450),(338,420),(345,405),(330,396),(303,380),(270,352),(230,305),(180,250),(150,242),(130,207),(123,150),(117,90),(125,45)]
flame=np.clip((R-165)/50,0,1)*np.maximum(poly(im.size,[(325,250),(340,190),(400,110),(470,100),(470,150),(450,190),(540,120),(622,98),(622,130),(560,180),(520,240)]),poly(im.size,[(770,480),(890,470),(930,395),(1000,380),(1105,430),(1090,442),(1000,440),(960,520),(890,545),(780,585),(690,520)]))
save('form0',im,np.maximum(poly(im.size,body),flame))
im=crop('5.png',(2035,492,2405,770)); m=Image.open('cut/form13.png').getchannel('A'); al=np.clip((np.asarray(m)/255.-.45)/.4,0,1); lab,c=nd.label(al>.3); s=nd.sum(al>.3,lab,range(1,c+1)); al*=nd.binary_dilation(lab==1+s.argmax(),iterations=3)
al[:260]=0; al[:330,560:]=0
shell=[(163,250),(168,205),(190,155),(230,100),(290,55),(360,25),(430,13),(500,17),(570,42),(630,85),(680,145),(708,205),(714,268),(735,300),(735,325),(700,355),(640,370),(560,360),(545,330),(530,300),(420,330),(240,300),(190,300),(150,285),(142,250),(160,232)]
save('form13',im,np.maximum.reduce([al,poly(im.size,shell),poly(im.size,[(100,247),(135,310),(165,325),(165,350),(30,350),(32,310),(65,298)]),poly(im.size,[(217,205),(355,218),(355,300),(217,300)])]))
# leftovers: corner swirl on the dizzy beast, loose vines beside the thorn beast
for n,rects in(('form12',[(.78,.86,1,1)]),('form7',[(0,.84,.115,1),(.8,.5,.97,.77)])):
    a=np.asarray(Image.open(f'clean/{n}.png')).copy(); h,w=a.shape[:2]; print(n,w,h)
for n,s,ox,ps in(('form12',.881,170,[[(465,1062),(560,1040),(602,1042),(634,1005),(632,948),(664,936),(674,968),(702,982),(738,964),(750,935),(750,1064)]]),
                 ('form7',.92,943,[[(1628,805),(1800,805),(1800,985),(1692,985),(1642,950),(1628,900)],[(935,950),(980,985),(1055,1010),(1105,1064),(935,1064)]])):
    im=Image.open(f'clean/{n}.png'); al=np.asarray(im.getchannel('A'))/255.
    for p in ps: al=al*(1-poly(im.size,[((x-ox)/s,(y-538)/s) for x,y in p]))
    im.putalpha(Image.fromarray((al*255).astype('uint8'))); im=im.crop(im.getchannel('A').point(lambda v:255*(v>40)).getbbox()); im.save(f'clean/{n}.png'); im.thumbnail((900,900)); im.save(f'web/{n}.webp',quality=88)
