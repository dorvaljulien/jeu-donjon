import sys
from PIL import Image
n=int(sys.argv[1]); I=[Image.open(f'.lab/s{i+1}.png').convert('RGB') for i in range(n)]; w,h=I[0].size; a=Image.new('RGB',(2*w,-(-n//2)*h))
for i,x in enumerate(I): a.paste(x,((i%2)*w,(i//2)*h))
s=min(1,1700/a.width); a.resize((int(a.width*s),int(a.height*s))).save('.lab/m.png')
