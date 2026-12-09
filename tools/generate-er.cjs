// Conceptual y Mermaid derivados del contrato; las láminas físicas conservan la fuente original.
const fs=require('node:fs'),path=require('node:path');
const {instance}=require(process.env.VIZ_JS||'@viz-js/viz');
const root=path.resolve(__dirname,'..'),out=path.join(root,'modelo','integracion');
fs.mkdirSync(out,{recursive:true});
const schema=JSON.parse(fs.readFileSync(path.join(root,'src/schema.json'),'utf8'));
const by=Object.fromEntries(schema.tables.map(t=>[t.name,t]));
const groups=[
 ['01_identidad','Identidad, adscripción y autoridad',['universities','campuses','careers','users','teachers','teacher_categories','affiliations','roles','role_assignments']],
 ['02_documentos','Plan, informe y trazabilidad',['periods','catalog_versions','documents','work_plans','activity_reports','document_versions','document_sections','activity_records','field_values','evidence','reviews','review_visits']],
];
const escape=x=>String(x).replace(/[&<>]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;'}[c]));
(async()=>{
 const viz=await instance();const qa=[];
 for(const[id,title,names]of groups){
  let dot=`digraph G { graph [rankdir=LR, bgcolor="white", pad=.35, nodesep=.6, ranksep=1.15, splines=polyline, fontname="Arial", label="SIGD | ${title}\nModelo conceptual de integración | Identidad única; documentos por periodo", labelloc=t, fontsize=20]; node [shape=plain,fontname="Arial"]; edge [fontname="Arial",fontsize=9,color="#62788A",arrowsize=.75,dir=both];\n`;
  for(const n of names){const t=by[n];dot+=`"${n}" [label=<<TABLE BORDER="1" COLOR="#8CA8BD" CELLBORDER="0" CELLSPACING="0" CELLPADDING="8"><TR><TD BGCOLOR="#183E56"><FONT COLOR="white" POINT-SIZE="13"><B>${escape(t.label)}</B></FONT></TD></TR><TR><TD><FONT POINT-SIZE="10">${n}</FONT></TD></TR><TR><TD ALIGN="LEFT"><FONT POINT-SIZE="10">PK id : texto estable</FONT></TD></TR></TABLE>>];\n`;}
  let edges=0;
  for(const name of names)for(const c of by[name].columns){if(!c.ref||!names.includes(c.ref)||c.ref===name)continue;
   const unique=by[name].unique.some(u=>u.length===1&&u[0]===c.name);
   dot+=`"${c.ref}" -> "${name}" [arrowtail="${c.required?'teetee':'odottee'}",arrowhead="${unique?'odottee':'odotcrow'}",label="${c.name}",style="${c.required?'solid':'dashed'}"];\n`;edges++;
  }
  dot+='}\n';fs.writeFileSync(path.join(out,id+'.dot'),dot);
  fs.writeFileSync(path.join(out,id+'.svg'),viz.renderString(dot,{format:'svg'}));
  const geometry=JSON.parse(viz.renderString(dot,{format:'json'}));
  let overlaps=0;const nodes=geometry.objects.filter(o=>o.pos&&o.width);
  for(let i=0;i<nodes.length;i++)for(let j=i+1;j<nodes.length;j++){const a=nodes[i],b=nodes[j],[ax,ay]=a.pos.split(',').map(Number),[bx,byy]=b.pos.split(',').map(Number);if(Math.abs(ax-bx)<(Number(a.width)+Number(b.width))*36-1&&Math.abs(ay-byy)<(Number(a.height)+Number(b.height))*36-1)overlaps++;}
  qa.push({id,title,entities:names.length,relationships:edges,overlappingNodes:overlaps,bounds:geometry.bb});
 }
 let mmd='erDiagram\n';
 for(const t of schema.tables){mmd+=`  ${t.name} {\n`;for(const c of t.columns)mmd+=`    ${c.type} ${c.name}${c.name==='id'?' PK':c.ref?' FK':''}\n`;mmd+='  }\n';}
 for(const t of schema.tables)for(const c of t.columns)if(c.ref){const unique=t.unique.some(u=>u.length===1&&u[0]===c.name);mmd+=`  ${c.ref} ${c.required?'||':'|o'}--${unique?'o|':'o{'} ${t.name} : "${c.name}"\n`;}
 fs.writeFileSync(path.join(out,'SIGD_ER_COMPLETO.mmd'),mmd);
 fs.writeFileSync(path.join(out,'qa-conceptual.json'),JSON.stringify({tables:schema.tables.length,foreignKeys:schema.tables.reduce((n,t)=>n+t.columns.filter(c=>c.ref).length,0),diagrams:qa},null,2));
 console.log(JSON.stringify(qa));
})();
