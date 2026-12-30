# hand-traced electric slug, and the punch slug's tail: both blend into their blue panels
import sys, numpy as np
from PIL import Image, ImageDraw, ImageFilter
from rembg import remove, new_session
A=Image.open(sys.argv[1]).convert('RGB'); f=A.width/2000
def crop(b): im=A.crop([round(v*f) for v in b]); return im.resize((im.width*4,im.height*4),Image.LANCZOS)
def poly(size,p): m=Image.new('L',size); ImageDraw.Draw(m).polygon(p,fill=255); return np.asarray(m.filter(ImageFilter.GaussianBlur(1.6)))/255.
def save(n,im,al):
    im.putalpha(Image.fromarray((al*255).astype('uint8'))); im=im.crop(im.getchannel('A').point(lambda v:255*(v>40)).getbbox()); im.save(f'clean/{n}.png')
    s=max(im.size); q=Image.new('RGBA',(s,s)); q.paste(im,((s-im.width)//2,s-im.height)); q.resize((420,420),Image.LANCZOS).save(f'web/{n}.webp',quality=88)
im=crop((118,440,258,598))
body=[(237,28),(300,62),(385,122),(398,118),(430,155),(425,172),(500,172),(545,180),(530,155),(512,105),(545,125),(498,20),(530,38),(585,100),(612,178),(620,165),(634,143),(655,180),(664,250),(682,246),(686,290),(672,340),(672,400),(665,450),(635,490),(590,525),(588,548),(615,580),(638,630),(626,664),(600,645),(586,625),(580,692),(610,730),(638,782),(610,788),(560,778),(515,772),(460,784),(405,786),(370,806),(335,819),(318,812),(318,778),(260,770),(216,756),(250,722),(225,718),(150,700),(110,670),(96,640),(118,642),(95,600),(70,535),(100,548),(122,565),(118,500),(95,430),(72,405),(95,408),(106,388),(118,420),(160,465),(185,490),(192,435),(212,480),(222,535),(234,510),(250,560),(252,640),(262,682),(300,640),(318,622),(298,580),(325,590),(345,558),(332,535),(352,535),(345,480),(325,450),(290,430),(268,408),(302,405),(260,375),(228,332),(275,340),(235,300),(205,253),(240,268),(190,145),(240,172),(285,195),(280,176),(330,182),(345,176),(302,142),(330,138),(300,95)]
save('slug1',im.convert('RGBA'),poly(im.size,body))
im=crop((142,912,282,1066)); al=np.asarray(remove(im,session=new_session('isnet-general-use')).getchannel('A'))/255.
al=np.maximum(np.clip((al-.3)/.4,0,1),poly(im.size,[(120,612),(200,618),(200,752),(120,786),(94,783),(98,744),(40,736),(38,726),(80,700),(108,665)]))
save('slug3',im.convert('RGBA'),al)
