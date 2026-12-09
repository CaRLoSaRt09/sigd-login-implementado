const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs');
(async()=>{
 const base='http://localhost:4200';
 for(let i=0;i<120;i++){try{if((await fetch(base)).ok)break}catch{}await new Promise(r=>setTimeout(r,500))}
 const browser=await chromium.launch({headless:true,channel:'chrome'});
 const page=await browser.newPage({viewport:{width:1440,height:1000}});
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto(base);await page.locator('#u').fill('302');
 await page.locator('#pw').fill('Unistmo#2026');await page.locator('form').evaluate(f=>f.requestSubmit());
 await page.waitForURL('**/modulos');
 await page.getByText('Plan de Trabajo',{exact:true}).click();
 await page.waitForURL('**/plan/mi-plan');
 const frame=page.frameLocator('iframe');
 await frame.locator('#app:not([hidden])').waitFor();
 await frame.getByRole('button',{name:'Crear mi plan',exact:true}).click();
 await frame.getByRole('heading',{name:'Docencia',exact:true}).waitFor();
 await frame.locator('#ni').getByRole('button',{name:'Tutorías'}).click();
 await frame.getByRole('heading',{name:'Tutorías',exact:true}).waitFor();
 await frame.locator('#ni').getByRole('button',{name:'Docencia'}).click();
 await frame.getByRole('heading',{name:'Docencia',exact:true}).waitFor();
 fs.mkdirSync('evidence-browser',{recursive:true});
 for(const width of [1440,768,390]){
  await page.setViewportSize({width,height:1000});
  // El marco original anima la barra lateral al cambiar de breakpoint.
  await page.waitForTimeout(400);
  assert.equal(await frame.locator('html').evaluate(el=>el.scrollWidth>innerWidth+1),false,'desborde '+width);
  assert.ok((await frame.getByRole('heading',{name:'Docencia',exact:true}).boundingBox()).x>=0,'título fuera de pantalla '+width);
  const image=await page.screenshot({path:`evidence-browser/plan-${width}.png`});
  if(width===1440||width===390)console.log(`SCREENSHOT_${width}=${image.toString('base64')}`);
 }
 await frame.locator('#menu').click();
 await frame.locator('#ni').getByRole('button',{name:'Tutorías'}).click();
 await frame.getByRole('heading',{name:'Tutorías',exact:true}).waitFor();
 // La navegación de módulos pertenece a Angular; el mismo usuario conserva su sesión.
 await page.setViewportSize({width:1440,height:1000});
 await frame.locator('#mods').getByRole('button',{name:'Informe de Actividades',exact:true}).click();
 await page.waitForURL('**/informe/**');
 await page.goto(base+'/plan/mi-plan');
 await page.frameLocator('iframe').locator('#app:not([hidden])').waitFor();
 await page.frameLocator('iframe').locator('#out').click();
 await page.waitForURL('**/acceso');
 // Alta canónica de contraseña temporal y cambio obligatorio desde el acceso Angular.
 await page.locator('#u').fill('001');await page.locator('#pw').fill('Unistmo#2026');
 await page.locator('form').evaluate(f=>f.requestSubmit());await page.waitForURL('**/admin/**');
 const alta=await page.evaluate(async()=>{
  const csrf=decodeURIComponent(document.cookie.split('; ').find(x=>x.startsWith('csrftoken='))?.split('=')[1]||'');
  const r=await fetch('/api/admin/user',{method:'POST',headers:{'Content-Type':'application/json','X-CSRFToken':csrf},body:JSON.stringify({employee_number:'998',first_name:'Prueba',last_name:'Temporal',email:'temporal998@unistmo.example',password:'Temporal#2026!',role:'teacher',career:'comp'})});
  return r.status;
 });
 assert.equal(alta,201);
 await page.getByRole('button',{name:'Cerrar sesión',exact:true}).click();await page.waitForURL('**/acceso');
 await page.locator('#u').fill('998');await page.locator('#pw').fill('Temporal#2026!');
 await page.locator('form').evaluate(f=>f.requestSubmit());await page.waitForURL('**/cambiar-clave');
 const clave=page.frameLocator('iframe');
 await clave.locator('#np0').fill('Temporal#2026!');await clave.locator('#np1').fill('NuevaClave#2026!');await clave.locator('#np2').fill('NuevaClave#2026!');
 await clave.locator('#cpf').evaluate(f=>f.requestSubmit());await page.waitForURL('**/modulos');
 assert.deepEqual(errors,[]);
 console.log(JSON.stringify({ok:true,checks:['login Angular con CSRF','selector de módulos','Plan sin segundo login','alta de plan','navegación lateral y regreso','1440/768/390 sin desborde y título visible','menú móvil operativo','cambio de módulo en Angular','sesión recuperada al recargar','logout común','alta canónica de usuario','contraseña temporal obligatoria y cambio en navegador'],errors}));
 await browser.close();
})().catch(e=>{console.error(e);process.exit(1)});
