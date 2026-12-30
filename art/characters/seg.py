import sys, os
os.environ['OMP_NUM_THREADS']='2'
from PIL import Image
from rembg import remove, new_session
# source boxes per row: aim, run a, run b, hit, win
R=[[(690,102,802,204),(402,104,488,204),(484,104,570,204),(1040,102,1125,204),(1190,102,1290,204)],
   [(688,214,800,318),(402,216,494,318),(487,216,576,318),(1028,216,1135,318),(1172,212,1284,318)],
   [(686,332,800,434),(398,338,488,434),(564,338,652,434),(1024,352,1144,434),(1168,332,1292,434)],
   [(842,444,939,546),(406,444,482,546),(488,444,566,546),(1042,444,1136,546),(1182,440,1274,546)],
   [(690,556,802,664),(400,564,492,664),(486,564,570,664),(1030,556,1130,664),(1170,556,1284,664)]]
if __name__=='__main__':
    A=Image.open(sys.argv[1]).convert('RGB'); r=int(sys.argv[2]); s=new_session('isnet-general-use')
    for i,b in enumerate(R[r]):
        im=A.crop(b); im=im.resize((im.width*4,im.height*4),Image.LANCZOS); remove(im,session=s).getchannel('A').save(f'm{r}{i}.png')
