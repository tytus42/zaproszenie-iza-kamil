import sys; sys.path.insert(0,'/home/claude/klub'); import os; os.chdir('/home/claude/klub')
import sc; from sc import *
O='/home/claude/k3/tex/'; os.makedirs(O,exist_ok=True)
def bake(name,Wp,Hp,layers,seed,amb=True,q=84):
    sc.W=Wp; sc.rng=np.random.default_rng(seed); al=brick(Hp,w=Wp); L=[];T=[]
    for items in layers:
        im=Image.new('L',(Wp*2,Hp*2),0);d=ImageDraw.Draw(im)
        for t,f,s,x,y in items: d.text((x*2,y*2),t,font=ImageFont.truetype(f,s*2),fill=255,anchor='mm')
        big=np.asarray(im).astype(np.float32)/255; M=np.asarray(im.resize((Wp,Hp),Image.LANCZOS)).astype(np.float32)/255
        l=light(M,al[1],46)*al[0]; L.append(l); D=cv2.distanceTransform((big>.5).astype(np.uint8),cv2.DIST_L2,5); T.append(big*(.35+.65*np.clip(D/np.percentile(D[D>0],92),0,1)))
    L=np.dstack(L); L/=np.percentile(L,99.7); L=np.clip(L,0,1)**(1/2.2)
    cv2.imwrite(O+name+'-light.jpg',(L[...,::-1]*255).astype(np.uint8),[cv2.IMWRITE_JPEG_QUALITY,q])
    T=np.dstack(T); ys,xs=np.where(T.max(2)>.02); p=24; b=[max(xs.min()-p,0),max(ys.min()-p,0),min(xs.max()+p,Wp*2),min(ys.max()+p,Hp*2)]
    cv2.imwrite(O+name+'-tube.jpg',(np.clip(T[b[1]:b[3],b[0]:b[2]],0,1)[...,::-1]*255).astype(np.uint8),[cv2.IMWRITE_JPEG_QUALITY,90])
    print(name,'tube box',[b[0]/2/Wp,b[1]/2/Hp,b[2]/2/Wp,b[3]/2/Hp],b[2]-b[0],b[3]-b[1])
    if amb:
        v=np.array([.15,-.75,.65]);v/=np.linalg.norm(v); a=al[0]*np.clip((al[1]*v).sum(2),0,1); a=a/np.percentile(a,99.5)
        M=cv2.resize(T.max(2).astype(np.float32),(Wp,Hp)); s=np.roll(G((M>.2).astype(np.float32),5),(14,6),(0,1)); a*=1-.7*np.clip(s*1.3,0,1)
        cv2.imwrite(O+name+'-amb.jpg',cv2.resize((np.clip(a,0,1)**(1/2.2)*255).astype(np.uint8),(Wp//2,Hp//2),interpolation=cv2.INTER_AREA),[cv2.IMWRITE_JPEG_QUALITY,82])
cx=1000; dy=450
bake('znak',2000,1760,[[('Iza','grape.ttf',330,cx-90,330+dy)],[('Kamil','grape.ttf',330,cx+5,760+dy)],[('&','grape.ttf',230,cx+190,520+dy)]],4)
bake('zzz',1100,900,[[('z','tilt.ttf',150,430,560)],[('z','tilt.ttf',215,545,440)],[('z','tilt.ttf',290,700,290)]],9,amb=False)
