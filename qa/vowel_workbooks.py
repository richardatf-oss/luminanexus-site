"""Render every page of regenerated workbooks and check recall count, page bounds, font and samples."""
from pathlib import Path
import fitz,json
from PIL import Image,ImageDraw
output=Path('../curriculum-print-qa');output.mkdir(exist_ok=True)
for track,count_pages in [('Aleph',56),('Bet',88),('Gimel',47)]:
 path=Path(f'public/downloads/{track}_Track_Printable.pdf');doc=fitz.open(path);src=json.load(open(f'docs/curriculum/{track.lower()}-track.json'))['lessons'];count=0;fonts=set();outside=[]
 for i,p in enumerate(doc):
  if 'Vowel warm-up:' in p.get_text():count+=1
  for block in p.get_text('dict')['blocks']:
   for line in block.get('lines',[]):
    for span in line['spans']:
     fonts.add(span['font']);x0,y0,x1,y1=span['bbox'];
     if x0<0 or y0<0 or x1>p.rect.width+1 or y1>p.rect.height+1:outside.append((i+1,span['text'][:60]))
  pix=p.get_pixmap(matrix=fitz.Matrix(.25,.25),alpha=False);assert pix.width and pix.height
 assert len(doc)==count_pages,(track,len(doc));assert count==sum(bool(l['vowel_recall']) for l in src);assert not outside,outside[:8];assert any('FrankRuhlLibre' in f for f in fonts)
 print(track,len(doc),'pages:',count,'pointed lesson recall pages; all render, no outside-page text spans, Frank Ruhl Libre embedded',flush=True)
 picks={'Aleph':[2,8,42,46],'Bet':[2,3,11,73,75],'Gimel':[2,5,30,40]}[track];tiles=[]
 for i in picks:
  p=doc[i];pix=p.get_pixmap(matrix=fitz.Matrix(.85,.85),alpha=False);im=Image.frombytes('RGB',[pix.width,pix.height],pix.samples);im.thumbnail((400,540));tiles.append((i+1,im))
 sheet=Image.new('RGB',(410*len(tiles),570),'#d6dde5');d=ImageDraw.Draw(sheet)
 for k,(n,im) in enumerate(tiles):sheet.paste(im,(410*k+5,20));d.text((410*k+8,2),f'{track} p{n}',fill='#192c43')
 sheet.save(output/f'{track}-contact.png')
 chart=doc[2].get_pixmap(matrix=fitz.Matrix(1.4,1.4),alpha=False);Image.frombytes('RGB',[chart.width,chart.height],chart.samples).save(output/f'{track}-chart.png')
