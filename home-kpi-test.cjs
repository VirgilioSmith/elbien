const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const html=fs.readFileSync('index.html','utf8'),source=fs.readFileSync('comercial.js','utf8');
const els={},state={catalogo:[{id:'A',nombre:'Producto A',clasificacionComercial:{macrocategoria:'A',categoria:'B',macronicho:'C',nicho:'D',subnicho:'E'}},{id:'B',nombre:'Producto B',clasificacionComercial:{macrocategoria:'B',categoria:'B',macronicho:'C',nicho:'D',subnicho:'E'}}],ventas:[
{id:'1',fecha:'2026-12-19',total:310,costo_fifo:110,detalle:[{productoId:'A',cantidad:2,precio:100,costo_fifo:70},{productoId:'B',cantidad:1,precio:100,costo_fifo:40}]},
{id:'2',fecha:'2026-11-10',total:100,costo_fifo:30,detalle:[{productoId:'A',cantidad:1,precio:100,costo_fifo:30}]},
{id:'3',fecha:'2026-11-25',total:200,costo_fifo:80,detalle:[{productoId:'A',cantidad:1,precio:200,costo_fifo:80}]}],
egresos:[{monto:60,fecha:'2026-12-19',clasificacionComercial:{macrocategoria:'A'}},{monto:20,fecha:'2026-12-19'},{monto:20,fecha:'2026-11-11',clasificacionComercial:{macrocategoria:'A'}}]};
const sumBy=(arr,fn=x=>x)=>arr.reduce((s,x)=>s+(Number(fn(x))||0),0);
const P={bad:false,efectivo:1000,inv:500,bienes:300,equipos:100,inversiones:50,activos:1950,pasivos:400,corto:200,largo:150,sinVencimiento:50,patrimonio:1550,endeudamiento:20.51,liquidez:NaN,corte:'2026-12-19',nVencidas:1,nVencer:2,porVencer:200,costo:500,dep:50};
const ctx={state,P,console,Intl,Date,sumBy,esc:x=>String(x??''),rd:n=>'RD$ '+Number(n).toFixed(2),formatMoney:n=>Number(n).toFixed(2),pctTxt:n=>Number(n).toFixed(1)+'%',cents:n=>Math.round(n*100)/100,hoyISO:()=> '2026-12-19',periodo:'2026-12',MESES:['enero','febrero','marzo','abril','mayo','junio','julio','agosto','septiembre','octubre','noviembre','diciembre'],mesLabel:x=>x,getFilteredData:x=>x.filter(v=>v.fecha.startsWith('2026-12')),esEgresoResultado:()=>true,depreciacionesResultado:()=>[],renderAnnual(){},balanceTotales:()=>({...P,activos:1500,pasivos:500,patrimonio:1000,corte:'2026-11-30'}),$id:id=>els[id]??={style:{},dataset:{},hidden:false}};
vm.createContext(ctx);vm.runInContext(source,ctx);
const extract=(a,b)=>html.slice(html.indexOf(a),html.indexOf(b,html.indexOf(a)));
vm.runInContext(extract('let segPath=[]','/* Matriz anual:')+extract('function renderTablaNiveles','document.addEventListener(\'click\', (ev) => {')+extract('function patrimonioDesktop(T){','function irPasivo(id)')+extract('function resumenBalanceCompacto','function abrirActivo()'),ctx);
const run=s=>vm.runInContext(s,ctx);
const cmp=run("dashboardComparison('2026-12','2026-12-19')");
assert.equal(cmp.start,'2026-12-01');assert.equal(cmp.currentEnd,'2026-12-19');assert.equal(cmp.priorStart,'2026-11-03');assert.equal(cmp.priorEnd,'2026-11-21');assert.equal(cmp.stockDate,'2026-11-21');
const calendar=run("dashboardComparison('2026-12','2026-12-19','calendar')");assert.equal(calendar.priorStart,'2026-11-01');assert.equal(calendar.priorEnd,'2026-11-19');assert.equal(calendar.stockDate,'2026-11-19');
const closed=run("dashboardComparison('2026-12','2027-01-01')");assert.equal(closed.actualEnd,'2026-12-31');assert.equal(closed.currentEnd,'2026-12-28');assert.equal(closed.priorEnd,'2026-11-30');assert.equal(closed.stockDate,null);
assert.equal(run("dashboardComparison('2026-03','2026-03-31','calendar').priorEnd"),'2026-02-28');assert.equal(run("dashboardComparison('2026-03','2026-03-31','calendar').currentEnd"),'2026-03-31');
assert.equal(run("dashboardComparison('2026-01','2026-12-19').priorStart"),'2025-12-04');assert.equal(run("dashboardComparison('2026-01','2026-12-19').priorEnd"),'2025-12-31');
assert.equal(run("dashboardComparison('2024-03','2024-03-29').stockDate"),null);
assert.equal(run("dashboardComparison('2024-03','2024-03-28').stockDate"),'2024-02-29');
assert.equal(run("dashboardComparison('2026-03','2026-03-28').stockDate"),'2026-02-28');
assert.equal(run("dashboardComparison('ALL','2026-12-19')"),null);
assert.equal(run("dashboardComparison('2027-01','2026-12-19')"),null);
for (let y=2024;y<=2027;y++)for(let m=1;m<=12;m++){
 const month=y+'-'+String(m).padStart(2,'0'),last=new Date(Date.UTC(y,m,0)).getUTCDate();
 for(let d=1;d<=last;d++){
 const today=month+'-'+String(d).padStart(2,'0'),c=ctx.dashboardComparison(month,today,'comparable');
 assert.equal((Date.parse(c.start)-Date.parse(c.priorStart))/86400000,28);assert.equal((Date.parse(c.currentEnd)-Date.parse(c.priorEnd))/86400000,28);
 assert.equal(c.priorStart.slice(0,7),c.month);assert.equal(c.priorEnd.slice(0,7),c.month);assert.equal(c.stockDate!==null,d<=28);
 }
}
run('renderDashboard()');
assert.equal(els['dash-kpi-scope'].textContent,'');assert.equal(els['dash-kpi-scope'].hidden,true);
assert.equal(els['kpi-ingresos'].innerText,'RD$ 310.00');assert.equal(els['kpi-egresos'].innerText,'RD$ 190.00');assert.equal(els['kpi-neto'].innerText,'RD$ 120.00');
assert(els['kpi-ingresos-sub'].innerHTML.includes('%210.00'));assert(els['kpi-egresos-sub'].innerHTML.includes('%280.00'));assert(els['kpi-neto-sub'].innerHTML.includes('%140.00'));assert(els['kpi-ingresos-sub'].innerHTML.includes('1–19 dic. 26 vs 3–21 nov. 26'));assert(els['kpi-ingresos-sub'].innerHTML.includes('>vs mes anterior</span>'));assert(run("dashboardVariation(10,undefined,undefined)").includes('>Sin comparación mensual</span>'));
state.ventas.push({id:'4',fecha:'2026-11-01',total:70,costo_fifo:20,detalle:[{productoId:'A',cantidad:1,precio:70,costo_fifo:20}]},{id:'5',fecha:'2026-11-20',total:20,costo_fifo:5,detalle:[{productoId:'A',cantidad:1,precio:20,costo_fifo:5}]});
run('renderDashboard()');assert(els['kpi-ingresos-sub'].innerHTML.includes('%158.33'));assert.equal(els['kpi-ingresos'].innerText,'RD$ 310.00');assert.equal(els['dash-compare-range'].textContent,'1–19 dic. 26 vs 3–21 nov. 26');
run("setDashboardComparison('calendar')");assert(els['kpi-ingresos-sub'].innerHTML.includes('%82.35'));assert.equal(els['kpi-ingresos'].innerText,'RD$ 310.00');assert.equal(els['dash-compare-range'].textContent,'1–19 dic. 26 vs 1–19 nov. 26');
assert(run('patrimonioDesktop(P)').includes('19 dic. 26 vs 19 nov. 26'));
state.ventas.splice(-2);run("setDashboardComparison('comparable')");
const realToday=ctx.hoyISO;ctx.hoyISO=()=> '2026-12-31';assert(run('patrimonioDesktop(P)').includes('Sin día comparable'));ctx.hoyISO=realToday;
const originalDep=ctx.depreciacionesResultado;ctx.depreciacionesResultado=(end)=>[{id:'DEP-1',fecha:end,monto:Number(end.slice(8,10))*10}];
assert.equal(run("dashboardIntervalResult('2026-11-03','2026-11-21').egr"),30+20+190);
ctx.depreciacionesResultado=originalDep;
const m=els['tn-wrap'].innerHTML;assert(m.includes('>Unidades</th>'));assert(m.includes('>Ventas</th>'));assert(!m.includes('de las unidades'));const sales=m.match(/<tr><th[^>]+>Ventas<\/th>(.*?)<\/tr>/)[1];assert.equal((sales.match(/>1<\/td>/g)||[]).length,3);assert.equal((sales.match(/>0<\/td>/g)||[]).length,1);
run("segPath=['A'];renderDashboard()");assert.equal(els['dash-kpi-scope'].textContent,'A');assert.equal(els['dash-kpi-scope'].hidden,false);
assert.equal(els['kpi-ingresos'].innerText,'RD$ 200.00');assert.equal(els['kpi-egresos'].innerText,'RD$ 130.00');assert.equal(els['kpi-neto'].innerText,'RD$ 70.00');assert(els['kpi-ingresos-sub'].innerHTML.includes('%100.00'));
state.egresos[0].monto=400;run('renderDashboard()');assert.equal(els['kpi-neto-card'].dataset.resultado,'negativo');
assert(run("dashboardVariation(30,0,'vs noviembre')").includes('<span>—</span>'));assert(run("dashboardVariation(30,0,'vs noviembre')").includes('<span>30</span>'));assert(run("dashboardVariation(2400,2000,'vs noviembre')").includes('<span>%20.00</span><span class="home-var-divider" aria-hidden="true">|</span><span>400</span>'));assert(run("dashboardVariation(1600,2000,'vs noviembre')").includes('<span>%−20.00</span><span class="home-var-divider" aria-hidden="true">|</span><span>−400</span>'));assert(run("dashboardVariation(2401,2000,'vs noviembre')").includes('%20.05'));assert(run("dashboardVariation(30,undefined,'vs noviembre')").includes('<span>—</span>'));assert(run("dashboardVariation(10,-10,'vs noviembre')").includes('%200.00'));
const p=run('patrimonioDesktop(P)');assert(p.includes('RD$ 1950.00'));assert(p.includes('RD$ 400.00'));assert(p.includes('RD$ 1550.00'));assert(p.includes('%30.00'));assert(p.includes('%−20.00'));assert(p.includes('19 dic. 26 vs 21 nov. 26'));assert(!p.includes('Negocio completo'));assert(!p.includes('Posición patrimonial'));assert(p.includes('Ver activos'));assert(p.includes('Ver pasivos'));assert(!p.includes('Endeudamiento'));assert(!p.includes('Corto plazo'));
const bal=run("resumenBalanceCompacto(P,'pasivos',10,true)");assert(bal.includes('Saldo pendiente total'));assert(bal.includes('Sin vencimiento'));assert(bal.includes('Capital pagado'));assert(bal.includes('<details class="balance-simple-details" open>'));
// The five groups reconcile with the existing balance totals. Drilldowns expose individual rows and existing actions.
state.balance={activos:[],pasivos:[{id:'D1',nombre:'Deuda prueba'}]};
ctx.grupoActivo=t=>t==='Equipo'?'Equipos tecnológicos':t==='Inversión'?'Inversiones':'Bienes y propiedades';
ctx.depAcumulada=a=>a.dep||0;ctx.valorActivo=a=>a.valor;ctx.saldoCuenta=c=>c.saldo;ctx.focoFila=()=>'';ctx.nombreCuenta=()=> 'Cuenta prueba';ctx.ACTIVO_REVALUABLES=['Inversión'];
ctx.assets=[{id:'A1',nombre:'Mesa',tipo:'Mobiliario',fecha:'2026-01-01',costo:350,dep:50,valor:300,origen:'existente',tasa:10},{id:'A2',nombre:'Laptop',tipo:'Equipo',fecha:'2026-01-01',costo:100,dep:0,valor:100,deudaId:'D1',tasa:20},{id:'A3',nombre:'Inversión',tipo:'Inversión',fecha:'2026-01-01',costo:50,dep:0,valor:50,valoraciones:[],tasa:0}];
ctx.accounts=[{id:'C1',nombre:'Caja',tipo:'Caja',fecha:'2026-01-01',saldoInicial:100, saldo:1000,movimientos:[]}];
ctx.products=[{keys:['Macro','Cat','MacroNicho','Nicho','Sub','Producto A'],q:5,a:500,bad:false}];
ctx.groups=run('datosDirectorioActivos(P,assets,accounts,products)');
assert.equal(ctx.groups.length,5);assert.equal(ctx.groups.reduce((n,g)=>n+g.valor,0),P.activos);
const overview=run('tablaGruposActivos(P,groups)');assert.equal((overview.body.match(/<tr>/g)||[]).length,5);assert(overview.foot.includes('RD$ 1950.00'));assert(overview.head.includes('Valor actual'));assert(!overview.body.includes('Ver detalle financiero'));
const cash=run('tablaDetalleActivo(groups[0],P)');assert(cash.body.includes('Caja'));assert(cash.body.includes('historialCuenta'));assert(cash.body.includes('abrirTransferencia'));
const inv=run('tablaDetalleActivo(groups[1],P)');assert(inv.body.includes('Producto A'));assert(inv.body.includes('RD$ 500.00'));assert(inv.head.includes('Unidades'));
assert(run('tablaDetalleActivo(groups[3],P)').body.includes('irPasivo'));
assert(run('tablaDetalleActivo(groups[4],P)').body.includes('abrirValoracion'));
const assetKpis=run('indicadoresActivos(P)');assert.equal((assetKpis.match(/<dt>/g)||[]).length,3);assert(assetKpis.includes('Activos totales'));assert(assetKpis.includes('Patrimonio neto'));assert(assetKpis.includes('RD$ 1950.00'));assert(assetKpis.includes('RD$ 400.00'));assert(assetKpis.includes('RD$ 1550.00'));assert(!run('indicadoresActivos({...P,bad:true})').includes('RD$ 1950.00'));
assert(overview.head.includes('Tasa anual'));assert(overview.body.includes('10%'));assert(overview.body.includes('20%'));assert(overview.body.includes('0%'));
assert(!cash.head.includes('Tasa anual'));assert(!inv.head.includes('Tasa anual'));assert(run('tablaDetalleActivo(groups[3],P)').head.includes('Tasa anual'));assert(run('tablaDetalleActivo(groups[3],P)').body.includes('20%'));assert(run('tablaDetalleActivo(groups[4],P)').body.includes('0%'));
assert(run("tasasGrupoActivo({dep:5,items:[{tasa:10},{tasa:20},{tasa:10}]})").includes('10%–20%'));
assert(run("tasasGrupoActivo({dep:0,items:[{tasa:null},{tasa:10}]})").includes('10%*'));
assert.equal(run("tasaActivoTxt(tasaActivo({tasa:''}))"),'—');assert.equal(run("tasaActivoTxt(tasaActivo({tasa:12.75}))"), (12.75).toLocaleString('es-DO',{maximumFractionDigits:2})+'%');
const unknown=run('tablaGruposActivos({...P,bad:true},datosDirectorioActivos({...P,bad:true},assets,accounts,products))');assert(!unknown.foot.includes('RD$ 1950.00'));assert(unknown.foot.includes('—'));
const empty=run('tablaDetalleActivo({...groups[2],items:[],valor:0},P)');assert(empty.body.includes('No hay registros'));
const actHtml=html.slice(html.indexOf('id="view-activos"'),html.indexOf('id="view-proveedores"'));assert(!actHtml.includes('activos-posicion'));assert(!actHtml.includes('activos-kpis'));assert(actHtml.includes('activos-volver'));assert(actHtml.includes('activos-indicadores'));
assert(html.indexOf('id="nav-pasivos"')<html.indexOf('id="nav-activos"'));assert(html.indexOf('id="nav-activos"')<html.indexOf('id="nav-inventario"'));assert(html.indexOf('id="nav-inventario"')<html.indexOf('id="nav-ventas"'));
assert(!html.includes('--nav-w:184px'));assert(html.includes('body.nav-collapsed { --nav-w:76px; }'));assert(html.includes('id="inv-search"'));assert(html.includes('id="inv-stock-status"'));assert(html.includes('#pos-procesar:disabled'));
console.log('PASS: variaciones de flujo y saldo, mes parcial comparable, año y febrero, base cero, segmentación, ventas sin duplicar, resúmenes plegables y orden del menú.');
