const fs=require('node:fs'),path=require('node:path');
const {chromium}=require('playwright');
(async()=>{
 const browser=await chromium.launch({headless:true,...(process.env.CHROME_PATH?{executablePath:process.env.CHROME_PATH}:{channel:'chrome'})});
 for(const id of ['01_identidad','02_documentos']){
  const root=path.resolve(__dirname,'../modelo/integracion');
  const svg=fs.readFileSync(path.join(root,id+'.svg'),'utf8').replace(/^.*?(?=<svg)/s,'');
  const match=svg.match(/width="([\d.]+)pt" height="([\d.]+)pt"/);const w=Number(match[1]),h=Number(match[2]);
  const page=await browser.newPage();
  await page.setContent(`<html><style>@page{size:${w}pt ${h+54}pt;margin:0}body{margin:0;font-family:Arial;color:#183e56}footer{font-size:10pt;padding:10pt 24pt}</style>${svg}<footer>1 = exactamente uno | 0..1 = opcional único | 0..N = cero o muchos. Pata de gallo: extremo hijo.<br>Solo relaciones del subconjunto. Las 58 tablas y 90 FK se detallan en las láminas físicas siguientes.</footer></html>`);
  await page.pdf({path:path.join(root,id+'.pdf'),printBackground:true,preferCSSPageSize:true});
  await page.close();
 }
 await browser.close();
})();
