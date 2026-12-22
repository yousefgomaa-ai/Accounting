import sys, numpy as np
from PIL import Image
n=sys.argv[1]
im=np.asarray(Image.open(n+'_raw.jpg').convert('RGB')).astype(float)
r,g,b=im[...,0],im[...,1],im[...,2]
d=g-np.maximum(r,b)
a=np.clip(1-(d-18)/60,0,1)
g2=np.minimum(g,np.maximum(r,b)+3)   # despill
im[...,1]=g2
I=Image.fromarray(np.dstack([im,a*255]).astype(np.uint8),'RGBA'); I=I.crop(I.getbbox()); I.save(n+'.png'); print(n,I.size)
