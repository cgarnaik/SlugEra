# cut chosen creatures out of the user's two sheets (coordinates measured on the 2576px view)
import sys
from PIL import Image
from rembg import remove, new_session
D='/private/tmp/claude-501/-Users-chinmaya-Documents-Projects-Own-SlugEra/337b538e-3cdb-4a71-ae55-884a1743d6b4/images/'
A,B=Image.open(D+'4.png').convert('RGB'),Image.open(D+'5.png').convert('RGB'); f=A.width/2576
print(A.size,B.size)
F={0:(700,170,1255,470),1:(765,490,1240,775),2:(730,790,1225,1075),3:(755,1095,1230,1378),4:(1925,175,2460,430),5:(2000,485,2460,770),6:(2010,820,2460,1065),7:(1975,1100,2418,1378),
8:(845,180,1160,465),9:(745,515,1235,770),10:(810,820,1200,1072),11:(785,1115,1225,1370),12:(2045,178,2375,465),13:(2035,492,2405,770),14:(2020,835,2420,1072)}
S={2:(140,880,355,1070),8:(185,270,335,465),10:(150,893,350,1070),12:(1400,278,1558,465),13:(1390,595,1560,765)}
ses=new_session('isnet-general-use')
for kind,boxes in(('form',F),('slug',S)):
    for k,b in boxes.items():
        im=(A if k<8 else B).crop([round(v*f) for v in b]); im=im.resize((im.width*2,im.height*2),Image.LANCZOS)
        remove(im,session=ses,post_process_mask=False).save(f'cut/{kind}{k}.png')
