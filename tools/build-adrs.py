from pathlib import Path
import html,json,shutil,sys,re
from reportlab.pdfgen import canvas
from reportlab.lib import colors
from reportlab.lib.pagesizes import letter
from reportlab.lib.styles import ParagraphStyle,getSampleStyleSheet
from reportlab.lib.enums import TA_CENTER,TA_JUSTIFY
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.platypus import SimpleDocTemplate,Paragraph,Spacer,PageBreak,Table,TableStyle,KeepTogether
from reportlab.lib.utils import ImageReader
from PIL import Image
from pypdf import PdfReader,PdfWriter
from adr_content import DOCS

root=Path(__file__).resolve().parents[1]
base=root/'tools'
out=root/'docs/adr';out.mkdir(parents=True,exist_ok=True)
adr=root/'docs/adr';adr.mkdir(parents=True,exist_ok=True)
assets=adr/'assets';assets.mkdir(exist_ok=True)


font=Path('C:/Windows/Fonts/arial.ttf');bold=Path('C:/Windows/Fonts/arialbd.ttf')
if not font.exists():
    font=Path('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf');bold=font.with_name('DejaVuSans-Bold.ttf')
pdfmetrics.registerFont(TTFont('Body',str(font)));pdfmetrics.registerFont(TTFont('BodyBold',str(bold)))
navy=colors.HexColor('#183E56');blue=colors.HexColor('#4474CB');light=colors.HexColor('#EAF0F8')
styles={
 'p':ParagraphStyle('BodyText',fontName='Body',fontSize=10.2,leading=15.2,textColor=navy,alignment=TA_JUSTIFY,spaceAfter=9),
 'h':ParagraphStyle('Section',fontName='BodyBold',fontSize=12,leading=16,textColor=navy,spaceBefore=13,spaceAfter=8,keepWithNext=True),
 'h2':ParagraphStyle('Subsection',fontName='BodyBold',fontSize=10.6,leading=14.4,textColor=navy,spaceBefore=9,spaceAfter=6,keepWithNext=True),
 'bullet':ParagraphStyle('Bullet',fontName='Body',fontSize=10.1,leading=15,textColor=navy,leftIndent=14,firstLineIndent=-10,spaceAfter=7),
 'cell':ParagraphStyle('Cell',fontName='Body',fontSize=8.6,leading=12,textColor=navy),
 'head':ParagraphStyle('Head',fontName='BodyBold',fontSize=8.7,leading=12,textColor=colors.white),
 'cover':ParagraphStyle('Cover',fontName='BodyBold',fontSize=17,leading=23,textColor=navy,alignment=TA_CENTER),
 'center':ParagraphStyle('Center',fontName='Body',fontSize=10.5,leading=16,textColor=navy,alignment=TA_CENTER),
}

def P(text,style='p'):
    return Paragraph(html.escape(text),styles[style])

def cover(c,doc,data):
    c.saveState();w,h=letter
    c.setStrokeColor(colors.HexColor('#C6D2E3'));c.setLineWidth(.8);c.rect(48,54,w-96,h-86,stroke=1,fill=0)
    for color,offset in [('#93D5EF',0),('#617BE6',12),('#323B93',24),('#14284E',36)]:
        c.setFillColor(colors.HexColor(color));p=c.beginPath();p.moveTo(w,h);p.lineTo(w,h-125+offset);p.curveTo(w-90,h-40+offset,w-160,h-20+offset,w-310,h+offset);p.close();c.drawPath(p,stroke=0,fill=1)
    for color,offset in [('#93D5EF',0),('#617BE6',10),('#323B93',20),('#14284E',30)]:
        c.setFillColor(colors.HexColor(color));p=c.beginPath();p.moveTo(0,0);p.lineTo(0,88-offset);p.curveTo(90,70-offset,100,20-offset,250,-offset);p.close();c.drawPath(p,stroke=0,fill=1)
    c.drawImage(ImageReader(Image.open(assets/'Seven_logo.webp')),64,h-135,80,80)
    def center(text,y,style='center',width=452):
        p=P(text,style);_,ph=p.wrap(width,500);p.drawOn(c,(w-width)/2,y-ph);return y-ph
    y=602;y=center('THE SEVEN',y,'cover');y-=16;y=center(data['scope'],y);y-=24
    y=center('REGISTRO DE DECISIÓN ARQUITECTÓNICA',y,'cover');y-=18
    y=center('Identificador '+data['id'],y,'cover');y-=10;y=center('Versión 1.0',y);y-=24
    y=center(data['title'],y,'cover');y-=28;y=center('PROYECTO',y);y-=12
    y=center('Sistema Integral de Gestión Docente (SIGD)',y);y-=9;y=center('Universidad del Istmo · campus Tehuantepec',y);y-=24
    y=center('INFORMACIÓN DEL DOCUMENTO',y);y-=12
    y=center('Fecha: 30/11/2026 · Responsable: The Seven',y);y-=8
    center('Estado: implementado técnicamente; pendiente de ratificación interequipos',y,width=420)
    c.setFillColor(navy);c.setFont('Body',8);c.drawCentredString(w/2,34,'SIGD · Plan de Trabajo · Registro técnico de integración')
    c.restoreState()

def page(c,doc,data):
    c.saveState();w,h=letter
    c.setFillColor(navy);c.setFont('BodyBold',9);c.drawString(52,h-30,'Registro de Decisión Arquitectónica · '+data['id'])
    c.setStrokeColor(colors.HexColor('#D8E0EB'));c.line(52,h-39,w-52,h-39)
    c.setFont('Body',8);c.drawString(52,30,'The Seven · SIGD · 30/11/2026');c.drawRightString(w-52,30,f'Página {doc.page-1}')
    c.restoreState()

names=[]
for data in DOCS:
    slug='ADR-010_Integracion_Django_Plan_PostgreSQL' if data['id']=='ADR-010' else 'ADR-011_Modelo_Entidad_Relacion_SIGD'
    dest=out/(slug+'.pdf')
    story=[Spacer(1,638),PageBreak(),P('Registro de Decisión Arquitectónica (ADR)','h'),P(data['id']+': '+data['title'],'h')]
    story+=[P('Fecha de creación: 30/11/2026. Responsable: The Seven. Versión: 1.0. Estado: implementado técnicamente; pendiente de ratificación interequipos.')]
    md=['# '+data['id']+': '+data['title'],'','- Fecha: 30/11/2026','- Versión: 1.0','- Responsable: The Seven','- Estado: implementado técnicamente; pendiente de ratificación interequipos','']
    for kind,value in data['sections']:
        if kind in ('h','h2','p'):
            story.append(P(value,kind));md+=[('## ' if kind=='h' else '### ' if kind=='h2' else '')+value,'']
        elif kind=='bullets':
            for text in value:
                story.append(P('• '+text,'bullet'));md+=['- '+text]
            md+=['']
        elif kind=='table':
            headers,rows=value
            widths=[88,178,242] if len(headers)==3 else [508/len(headers)]*len(headers)
            table=Table([[P(x,'head') for x in headers]]+[[P(str(x),'cell') for x in row] for row in rows],colWidths=widths,repeatRows=1,hAlign='LEFT')
            table.setStyle(TableStyle([('BACKGROUND',(0,0),(-1,0),navy),('VALIGN',(0,0),(-1,-1),'TOP'),('LEFTPADDING',(0,0),(-1,-1),7),('RIGHTPADDING',(0,0),(-1,-1),7),('TOPPADDING',(0,0),(-1,-1),7),('BOTTOMPADDING',(0,0),(-1,-1),7),('LINEBELOW',(0,0),(-1,0),.6,navy),('LINEBELOW',(0,1),(-1,-1),.4,colors.HexColor('#D5E0EC')),('ROWBACKGROUNDS',(0,1),(-1,-1),[colors.white,colors.HexColor('#F5F8FC')])]))
            story+=[table,Spacer(1,10)]
            md+=['| '+' | '.join(headers)+' |','| '+' | '.join(['---']*len(headers))+' |']+['| '+' | '.join(str(x).replace('|','/') for x in row)+' |' for row in rows]+['']
    doc=SimpleDocTemplate(str(dest),pagesize=letter,rightMargin=52,leftMargin=52,topMargin=54,bottomMargin=54,title=data['id']+': '+data['title'],author='The Seven',subject='SIGD · decisión arquitectónica e integración')
    doc.build(story,onFirstPage=lambda c,d:cover(c,d,data),onLaterPages=lambda c,d:page(c,d,data))
    (adr/(slug+'.md')).write_text('\n'.join(md),encoding='utf8')
    names += [f'docs/adr/{slug}.pdf',f'docs/adr/{slug}.md']
    print(slug,len(PdfReader(dest).pages),'páginas')

model=root/'modelo/integracion'
writer=PdfWriter()
for name in ['01_identidad','02_documentos']:
    reader=PdfReader(model/(name+'.pdf'));writer.add_outline_item('Conceptual: '+name,len(writer.pages));writer.append(reader)
writer.add_outline_item('Modelo relacional completo: 58 tablas y 90 FK',len(writer.pages))
writer.append(PdfReader(root/'modelo/diagrama_relacional/SIGD_Diagrama_Relacional.pdf'))
writer.add_metadata({'/Title':'SIGD · Modelo entidad-relación y relacional de integración','/Author':'The Seven · SIGD','/Subject':'58 tablas, 90 FK; conceptual de identidad y documentos; modelo físico por dominio'})
dest=out/'SIGD_ER_INTEGRADO.pdf'
with dest.open('wb') as f:writer.write(f)
shutil.copyfile(dest,model/'SIGD_ER_INTEGRADO.pdf')
shutil.copyfile(root/'modelo/SIGD_relacional.drawio',model/'SIGD_ER_EDITABLE.drawio')
print('SIGD_ER_INTEGRADO',len(PdfReader(dest).pages),'páginas')
names+=['tools/adr_content.py','docs/adr/assets/Seven_logo.webp','tools/generate-er.cjs']
names+=[str(p.relative_to(root)).replace('\\','/') for p in model.iterdir() if p.suffix in ('.svg','.dot','.mmd','.pdf','.drawio','.json')]
