"""Run from the repository root with Pillow, reportlab and pypdf installed."""
from io import BytesIO
from pathlib import Path
from PIL import Image, ImageOps
from reportlab.pdfgen.canvas import Canvas
from reportlab.lib.utils import ImageReader
from pypdf import PdfReader

out = Path('public/brochures')
out.mkdir(exist_ok=True)
homes = [
    ('studio', 'Cove Studio', '01–05', 'Studio', '1 bath', '550', 'An open living space with a sleeping nook and compact kitchen.'),
    ('marina', 'Marina Suite', '06–14', '1 bedroom', '1 bath', '920', 'A separate bedroom and an open kitchen overlooking the lounge.'),
    ('duo', 'Bay Residence', '15–18', '2 bedrooms', '2 baths', '1,450', 'Two bedrooms flank a central lounge and dining space.'),
    ('trio', 'Sky Residence', '19–22', '3 bedrooms', '3 baths', '2,200', 'A family dining table and kitchen island share the heart of the home.'),
    ('pent', 'Penthouse', '23–24', '4 bedrooms', '4 baths', '6,500', 'The grand salon opens onto a planted terrace with a plunge pool.')
]
navy, cream, gold = '#101E28', '#FFF9ED', '#F8D5A1'
for key, title, floors, beds, baths, area, line in homes:
    path = out / ('union-tower-'+key+'.pdf')
    c = Canvas(str(path), pagesize=(600,800))
    c.setTitle('Union Tower | '+title)
    def text(x,y,s,size=12,color=cream,font='Helvetica'):
        c.setFillColor(color)
        c.setFont(font,size)
        c.drawString(x,800-y,s)
    def picture(file,x,y,w,h):
        with Image.open('public/'+file+'.webp') as img:
            buf=BytesIO()
            ImageOps.fit(img.convert('RGB'),(w*2,h*2)).save(buf,'JPEG',quality=91)
            buf.seek(0)
            c.drawImage(ImageReader(buf),x,800-y-h,w,h)
    def page(n):
        c.setFillColor(navy)
        c.rect(0,0,600,800,fill=1,stroke=0)
        text(32,36,'U N I O N   T O W E R',12,gold)
        text(440,36,'DUBAI MARINA     /     0'+str(n),10)
        text(32,778,'Portfolio concept   /   Illustrative renders and layouts. Dimensions are approximate.',10,gold)
    def room(i):
        return 'tour/'+(['living','bedroom','bath'][i] if key=='marina' else key+'-'+str(i))
    page(1)
    picture(room(0),0,64,600,335)
    text(32,466,title,47,cream,'Times-Roman')
    text(33,502,f'Floors {floors}    /    {beds}    /    {baths}    /    {area} sq ft',14,gold)
    text(33,536,line,13)
    picture(room(1),32,575,263,148)
    picture(room(2),305,575,263,148)
    c.showPage()
    page(2)
    text(32,105,title+'   /   Floor plan',35,cream,'Times-Roman')
    picture('plan' if key=='marina' else 'tour/'+key+'-plan',30,125,540,360)
    text(32,537,'Shared amenities',29,cream,'Times-Roman')
    for i,(file,label) in enumerate([('pool','Infinity pool'),('gym','Fitness studio'),('spa','Spa')]):
        picture('tour/'+file,32+182*i,565,172,115)
        text(32+182*i,705,label,12,gold)
    text(32,739,'Residents also share a waterfront lounge and a private screening room.',12)
    c.showPage()
    c.save()
    pdf=PdfReader(path)
    assert len(pdf.pages)==2 and all(title in p.extract_text() for p in pdf.pages)
    print(path,path.stat().st_size)

