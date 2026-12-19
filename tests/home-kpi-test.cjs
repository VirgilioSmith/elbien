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
vm.runInContext(extract('let segPath=[]','/* Matriz anual:')+extract('function renderTablaNiveles','document.addEventListener(\'click\', (ev) => {')+extract('function patrimonioDesktop(T){','function irPasivo(id)')+extract('function resumenBalanceCompacto','function presentarActivosDirectorio'),ctx);
const run=s=>vm.runInContext(s,ctx);
const cmp=run("dashboardComparison('2026-12','2026-12-19')");assert.equal(cmp.cutoff,'2026-11-19');assert.equal(cmp.close,'2026-11-30');assert.equal(run("dashboardComparison('2026-03','2026-03-31').cutoff"),'2026-02-28');assert.equal(run("dashboardComparison('2026-01','2026-12-19').close"),'2025-12-31');assert.equal(run("dashboardComparison('ALL','2026-12-19')"),null);
run('renderDashboard()');
assert.equal(els['kpi-ingresos'].innerText,'RD$ 310.00');assert.equal(els['kpi-egresos'].innerText,'RD$ 190.00');assert.equal(els['kpi-neto'].innerText,'RD$ 120.00');
assert(els['kpi-ingresos-sub'].innerHTML.includes('+210.0%'));assert(els['kpi-egresos-sub'].innerHTML.includes('+280.0%'));assert(els['kpi-neto-sub'].innerHTML.includes('+140.0%'));assert(els['kpi-ingresos-sub'].innerHTML.includes('1–19 nov.'));
const m=els['tn-wrap'].innerHTML;assert(m.includes('>Unidades</th>'));assert(m.includes('>Ventas</th>'));assert(!m.includes('de las unidades'));const sales=m.match(/<tr><th[^>]+>Ventas<\/th>(.*?)<\/tr>/)[1];assert.equal((sales.match(/>1<\/td>/g)||[]).length,3);assert.equal((sales.match(/>0<\/td>/g)||[]).length,1);
run("segPath=['A'];renderDashboard()");
assert.equal(els['kpi-ingresos'].innerText,'RD$ 200.00');assert.equal(els['kpi-egresos'].innerText,'RD$ 130.00');assert.equal(els['kpi-neto'].innerText,'RD$ 70.00');assert(els['kpi-ingresos-sub'].innerHTML.includes('+100.0%'));
state.egresos[0].monto=400;run('renderDashboard()');assert.equal(els['kpi-neto-card'].dataset.resultado,'negativo');
assert(run("dashboardVariation(30,0,'vs noviembre')").includes('—'));assert(run("dashboardVariation(10,-10,'vs noviembre')").includes('+200.0%'));
const p=run('patrimonioDesktop(P)');assert(p.includes('RD$ 1950.00'));assert(p.includes('RD$ 400.00'));assert(p.includes('RD$ 1550.00'));assert(p.includes('+30.0%'));assert(p.includes('−20.0%'));assert(p.includes('vs cierre nov.'));assert(p.includes('Ver activos'));assert(p.includes('Ver pasivos'));assert(!p.includes('Endeudamiento'));assert(!p.includes('Corto plazo'));
const bal=run("resumenBalanceCompacto(P,'pasivos',10,true)");assert(bal.includes('Saldo pendiente total'));assert(bal.includes('Sin vencimiento'));assert(bal.includes('Capital pagado'));assert(bal.includes('<details class="balance-simple-details" open>'));
const asset=run("resumenBalanceCompacto(P,'activos')");assert(asset.includes('Activos totales'));assert(asset.includes('Depreciación acumulada'));
assert(html.indexOf('id="nav-pasivos"')<html.indexOf('id="nav-activos"'));assert(html.indexOf('id="nav-activos"')<html.indexOf('id="nav-inventario"'));assert(html.indexOf('id="nav-inventario"')<html.indexOf('id="nav-ventas"'));
assert(html.includes('id="inv-search"'));assert(html.includes('id="inv-stock-status"'));assert(html.includes('#pos-procesar:disabled'));
console.log('PASS: variaciones de flujo y saldo, mes parcial comparable, año y febrero, base cero, segmentación, ventas sin duplicar, resúmenes plegables y orden del menú.');
