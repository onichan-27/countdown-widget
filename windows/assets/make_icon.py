from PIL import Image, ImageDraw, ImageFont
S=256; im=Image.new('RGBA',(S,S),(0,0,0,0)); d=ImageDraw.Draw(im)
d.rounded_rectangle((8,8,S-8,S-8),radius=56,fill=(255,255,250,255))
d.rounded_rectangle((8,8,S-8,86),radius=56,fill=(211,50,31,255)); d.rectangle((8,60,S-8,86),fill=(211,50,31,255))
for x in (70,186): d.rounded_rectangle((x-9,0,x+9,40),radius=9,fill=(27,27,27,255))
f=ImageFont.truetype('/System/Library/Fonts/Supplemental/Arial Black.ttf',120)
d.text((S//2,176),"7",font=f,fill=(27,27,27,255),anchor='mm')
im.save('icon.png'); im.resize((32,32),Image.LANCZOS).save('tray.png')
