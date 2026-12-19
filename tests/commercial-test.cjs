const assert=require('assert'), fs=require('fs'),vm=require('vm');
const html=fs.readFileSync('index.html','utf8');
const source=fs.readFileSync('comercial.js','utf8');
const start={catalogo:[
 {id:'P1',nombre:'Producto A',nicho:'Macro A',grupo:'Igual',categoria:'Último',precio:100,costo:30},
 {id:'P2',nombre:'Producto B',nicho:'Macro B',grupo:'Igual',categoria:'Último',precio:50,costo:20},
 {id:'P3',nombre:'Producto C',nicho:'Macro A',grupo:'Otra',categoria:'Último',precio:70,costo:25}],
 taxonomia:{'Macro A':{'Igual':['Último','No usado'],'Otra':['Último']},'Sin productos':{'Sin productos grupo':['No usado']}},
 ventas:[{id:'V1',fecha:'2026-12-19',total:270,costo_fifo:80,detalle:[{productoId:'P1',cantidad:2,precio:100,costo_fifo:60},{productoId:'P2',cantidad:1,precio:50,costo_fifo:20}]}],
 compras:[{id:'L1',productoId:'P1',cantidad:10,cantidad_restante:8,costo:30}],
 egresos:[{id:'E1',nicho:'Macro A',monto:16,fecha:'2026-12-19',categoria_gasto:'Gastos operativos'},{id:'E2',nicho:'',monto:5,fecha:'2026-12-19',categoria_gasto:'Gastos operativos'}],
 egresosAnulados:[{id:'EA1',nicho:'Macro B',monto:3}],campanas:[{id:'C1',nicho:'Macro A',nombre:'Campaña'}],anuncios:[{id:'AD1',campanaId:'C1'}],
 metasDiarias:{'2026-12-19':{global:3,productos:{P1:2,P2:1}}},metasGlobales:{'2026-12':{global:30,productos:{P1:20}}},
 balance:{activos:[],pasivos:[],cuentas:[]}};
const old=structuredClone(start),els={};
const ctx={state:start,console,Intl,Date,sumBy:(a,f=x=>x)=>a.reduce((s,x)=>s+(Number(f(x))||0),0),esc:x=>String(x??''), $id:n=>els[n]??=( {innerHTML:'',innerText:'',textContent:'',classList:{toggle(){}}}),formatMoney:n=>String(n),rd:n=>String(n),pctTxt:n=>n+'%',hoyISO:()=> '2026-12-19',depreciacionesResultado:()=>[],esEgresoResultado:()=>true,categoriaEjecutiva:e=>e.categoria_gasto,fechaLocal:d=>d.toISOString().slice(0,10),document:{addEventListener(){}},periodo:'ALL',getFilteredData:x=>x};
vm.createContext(ctx);vm.runInContext(source+'\nthis.C=Comercial;',ctx);const C=ctx.C;
const clone=x=>JSON.parse(JSON.stringify(x));
C.migrate(start);
assert.deepEqual(clone(C.full(start.catalogo[0])),['Macro A','Igual','Último',C.pending,C.pending]);
assert.deepEqual(clone(C.pathOf(start.egresos[0])),['Macro A']);assert.equal(C.pathOf(start.egresos[1]).length,0);
assert.equal(start.catalogo[0].clasificacionComercialAnterior.nicho,'Macro A');assert(!('grupo' in start.catalogo[0]));assert(!('taxonomia' in start));assert(start.taxonomiaComercialAnterior['Sin productos']);
assert.deepEqual(clone(start.ventas),old.ventas);assert.deepEqual(clone(start.compras),old.compras);assert.deepEqual(clone(start.metasDiarias),old.metasDiarias);assert.deepEqual(clone(start.metasGlobales),old.metasGlobales);assert.deepEqual(clone(start.anuncios),old.anuncios);assert.deepEqual(clone(start.balance),old.balance);
assert.equal(start.egresos[0].monto,old.egresos[0].monto);assert.equal(start.campanas[0].id,'C1');
const snapshot=JSON.stringify(start);C.migrate(start);assert.equal(JSON.stringify(start),snapshot);
assert(C.valid(start,['Macro A','Igual','No usado']));assert(!C.valid(start,['Macro B','Igual','No usado']));
C.ensurePath(start,['Macro A','Igual','Último','Nicho nuevo','Subnicho nuevo']);
assert(C.valid(start,['Macro A','Igual','Último','Nicho nuevo','Subnicho nuevo'],true));assert(!C.valid(start,['Macro B','Igual','Último','Nicho nuevo','Subnicho nuevo'],true));
assert.deepEqual(clone(C.children(start,['Macro A','Igual','Último'])).sort(),[C.pending,'Nicho nuevo'].sort());
const extract=(a,b)=>html.slice(html.indexOf(a),html.indexOf(b,html.indexOf(a)));
vm.runInContext(extract('let segPath=[]','function renderDashboard()')+extract('const annualNum=v=>','function annualInventory')+extract('function renderTablaNiveles','document.addEventListener(\'click\', (ev) => {'),ctx);
const run=s=>vm.runInContext(s,ctx);
assert.equal(run('filterVentasByHierarchy(state.ventas)[0].total'),270);
run("segPath=['Macro A']");assert.equal(run('filterVentasByHierarchy(state.ventas)[0].total'),200);assert.equal(run('opexDelNodo(state.egresos)[0].monto'),16);
run("segPath=['Macro A','Igual']");assert.equal(run('filterVentasByHierarchy(state.ventas)[0].total'),200);assert.equal(run('opexDelNodo(state.egresos).length'),0);
run("segPath=['Macro B','Igual','Último',Comercial.pending,Comercial.pending]");assert.equal(run('filterVentasByHierarchy(state.ventas)[0].total'),50);assert.equal(run('nivelActual()'),'producto');
run("segPath=[];renderTablaNiveles(state.ventas,state.egresos)");
assert(els['tn-wrap'].innerHTML.includes('270'));assert(els['tn-wrap'].innerHTML.includes('101'));assert(els['tn-titulo'].innerText.includes('Macrocategoría'));
const annual=run("annualEntries('2026-12-19')");
assert.equal(annual.reduce((n,x)=>n+x.i,0),270);assert.equal(annual.reduce((n,x)=>n+x.e,0),101);assert(annual.every(x=>x.keys.length===7));
assert(annual.some(x=>x.keys[0]==='Macro A'&&x.keys[1]==='Igual'));assert(annual.some(x=>x.keys[0]==='Macro A'&&x.keys[1]==='Sin asignación comercial'));
console.log('PASS: migración idempotente, taxonomías sin productos, registro histórico intacto, cinco niveles con dependencia, montos y relaciones conservados, filtros y matriz anual conciliados.');
