# Generates the MOT Arete icons: bronze laurel wreath round a marble-white Greek capital A on deep blue.
# Run: python3 make_icons.py   (needs Pillow and the Cinzel font; the PNGs are already included)
import math
from PIL import Image, ImageDraw, ImageFont
BLUE=(29,52,97); BRONZE=(200,161,101); MARBLE=(246,242,232)
FONT="/usr/share/fonts/truetype/sand-box/google/Cinzel/Cinzel-VariableFont_wght.ttf"
def ell(d, cx, cy, a, b, ang, fill):
    pts=[]
    for k in range(36):
        t=2*math.pi*k/36; x=a*math.cos(t); y=b*math.sin(t)
        pts.append((cx+x*math.cos(ang)-y*math.sin(ang), cy+x*math.sin(ang)+y*math.cos(ang)))
    d.polygon(pts, fill=fill)
def icon(S, maskable=False):
    SS=4; N=S*SS
    im=Image.new("RGB",(N,N),BLUE); d=ImageDraw.Draw(im)
    k=0.74 if maskable else 1.0          # maskable icons keep the art inside the safe zone
    c=N/2; u=N*k/100
    r=33*u; cy=c+1.5*u
    for side in (-1,1):
        pts=[]
        for i in range(40):
            phi=math.radians(4+i*(150/40)); pts.append((c+side*r*math.sin(phi), cy+r*math.cos(phi)))
        d.line(pts,fill=BRONZE,width=int(1.2*u))
        for i in range(11):
            phi=math.radians(10+i*13.2)
            x=c+side*r*math.sin(phi); y=cy+r*math.cos(phi)
            tx=side*math.cos(phi); ty=-math.sin(phi)      # direction of travel along the branch (upwards)
            base=math.atan2(ty,tx); nx=-ty; ny=tx
            for sgn in (1,-1):                              # one leaf each side of the stem
                px=x+nx*sgn*2.4*u; py=y+ny*sgn*2.4*u
                ell(d,px+tx*2.2*u,py+ty*2.2*u,4.6*u,1.9*u,base+sgn*0.62,BRONZE)
    f=ImageFont.truetype(FONT,int(46*u))
    try: f.set_variation_by_name('Bold')
    except Exception: pass
    bb=d.textbbox((0,0),"A",font=f)
    w=bb[2]-bb[0]; h=bb[3]-bb[1]
    d.text((c-w/2-bb[0], cy-h/2-bb[1]-1*u),"A",font=f,fill=MARBLE)
    return im.resize((S,S),Image.LANCZOS)
icon(192).save("icons/icon-192.png"); icon(512).save("icons/icon-512.png")
icon(512,True).save("icons/icon-maskable-512.png"); icon(180).save("icons/apple-touch-icon.png"); icon(32).save("icons/favicon-32.png")
print("ok")
