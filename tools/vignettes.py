# Assemble les photos des dossiers en une planche 5 x 2 : web/assets/dossiers.webp
from PIL import Image, ImageEnhance
W,H=464,220; o=Image.new('RGB',(W*5,H*2))
for k in range(10):
    i=Image.open(f'.lab/v_n{k+1}.jpg').convert('RGB'); w,h=i.size; c=min(w/W,h/H); a=int(W*c),int(H*c); i=i.crop(((w-a[0])//2,(h-a[1])//2,(w+a[0])//2,(h+a[1])//2)).resize((W,H),Image.LANCZOS); o.paste(ImageEnhance.Contrast(i).enhance(1.06),(k%5*W,k//5*H))
o.save('web/assets/dossiers.webp',quality=80,method=6)
