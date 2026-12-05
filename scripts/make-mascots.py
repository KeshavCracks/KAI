"""Generate the open-source edition's original geometric mascot files (requires Pillow)."""
from pathlib import Path
from PIL import Image, ImageDraw
p=Path(__file__).resolve().parents[1]/'public/assets/bots'
colors={'overall':('#ed8a62','#f5e0c1'),'fitness':('#90a978','#f7ddc4'),'nutrition':('#edbd64','#eaf0c2'),'skincare':('#af90c6','#f4dbe7'),'sleep':('#719fbf','#d9e8f4')}
for n,(fg,bg) in colors.items():
 for pose in ('','-wink','-delight','-focus','-avatar'):
  im=Image.new('RGB',(360,360),bg);d=ImageDraw.Draw(im);ink='#262d29'
  d.ellipse((79,275,282,302),fill='#fff0da')
  if n=='fitness':d.polygon([(177,54),(303,260),(56,260)],fill=fg)
  elif n=='nutrition':
   for x,y in ((180,105),(247,156),(223,228),(135,228),(112,156)):d.ellipse((x-61,y-61,x+61,y+61),fill=fg)
  elif n=='skincare':
   d.rounded_rectangle((68,71,292,283),80,fill=fg);d.rounded_rectangle((133,159,227,314),47,fill=bg)
  elif n=='sleep':d.rounded_rectangle((97,56,263,284),65,fill=fg);d.rounded_rectangle((86,133,277,214),28,fill=fg,outline='#516c7e',width=5)
  else:d.rounded_rectangle((79,71,281,279),64,fill=fg);d.ellipse((110,111,249,231),fill='#f6b28c')
  for j,x in enumerate((151,210)):
   yy=139 if n=='skincare' else 172
   if j and pose=='-wink':d.line((x-7,yy+5,x+8,yy+5),fill=ink,width=5)
   else:d.ellipse((x-7,yy-2,x+8,yy+14),fill=ink)
  if pose=='-delight' and n!='skincare':d.arc((161,187,199,212),20,160,fill=ink,width=5)
  if pose=='-avatar':im.thumbnail((96,96),Image.Resampling.LANCZOS)
  im.save(p/f'{n}{pose}.webp',quality=86)
