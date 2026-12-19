const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const html=fs.readFileSync('index.html','utf8');
const extract=(a,b)=>html.slice(html.indexOf(a),html.indexOf(b,html.indexOf(a)));
const els={},sumBy=(a,f=x=>x)=>a.reduce((s,x)=>s+(Number(f(x))||0),0);
const PASIVO_GRUPOS={'Préstamos':['Préstamo bancario'],'Tarjetas de crédito':['Tarjeta de crédito'],'Financiamientos':['Financiamiento de equipos'],'Cuentas por pagar':['Cuentas por pagar'],'Obligaciones pendientes':['Otras obligaciones']};
const debt=(id,nombre,tipo,vencimiento,movimientos,fecha='2026-01-01')=>({id,nombre,tipo,vencimiento,movimientos,fecha,entidad:'Banco Ágil'});
const m=(tipo,capital,fecha='2026-01-01')=>({tipo,capital,fecha});
const ls=[
debt('D1','Préstamo operativo','Préstamo bancario','2026-12-10',[m('INICIAL',500),m('PAGO',100,'2026-12-01'),m('CARGO',200,'2027-01-01')]),
debt('D2','Tarjeta liquidada','Tarjeta de crédito','2026-12-20',[m('INICIAL',100),m('PAGO',100)]),
debt('D3','Equipo','Financiamiento de equipos','2028-01-01',[m('INICIAL',250)]),
debt('D4','Proveedor pendiente','Cuentas por pagar',null,[m('INICIAL',150)]),
debt('D5','Otra obligación','Otras obligaciones','2027-01-01',[m('INICIAL',80)]),
debt('D6','Futura','Préstamo bancario',null,[m('INICIAL',900,'2027-01-01')],'2027-01-01')];
const T={corte:'2026-12-19',pasivos:880,corto:480,largo:250,sinVencimiento:150,nVencidas:1,nVencer:2,porVencer:480,endeudamiento:22,liquidez:NaN};
const ctx={console,Date,Intl,PASIVO_GRUPOS,grupoPasivo:t=>Object.keys(PASIVO_GRUPOS).find(k=>PASIVO_GRUPOS[k].includes(t)),state:{balance:{pasivos:ls,activos:[{id:'A1',nombre:'Laptop',deudaId:'D3'}],cuentas:[]}},AP:{gPas:'GRUPOS'},T,sumBy,cents:n=>Math.round(n*100)/100,hoyISO:()=> '2026-12-19',corteBalance:()=> '2026-12-19',balanceTotales:()=>T,rd:n=>'RD$ '+n.toFixed(2),pctTxt:n=>n.toFixed(1)+'%',esc:x=>String(x??''),activoIdentidad:n=>n,focoFila:()=>'',nombreCuenta:()=>'',postFoco:()=>{},$id:k=>els[k]??={value:'',hidden:false,classList:{toggle(){}},setAttribute(k,v){this[k]=v;},focus(){}}};
vm.createContext(ctx);
vm.runInContext(extract('function saldoDeuda','function ordenDeuda')+extract('const sumarDias','function saldoCuenta')+extract('const fechaVencimientoValida','/* Totales únicos')+extract("const PAS_GRUPOS_VIEW","function abrirPasivo()"),ctx);
const run=s=>vm.runInContext(s,ctx);ctx.ls=ls.slice(0,-1);
const groups=run("datosDirectorioPasivos(ls,T.corte)");
assert.equal(groups.length,5);assert.equal(groups.reduce((n,g)=>n+g.n,0),5);assert.equal(groups.reduce((n,g)=>n+g.conSaldo,0),4);assert.equal(groups.reduce((n,g)=>n+g.saldo,0),880);
assert.equal(groups[0].cargos,500);assert.equal(groups[0].pagos,100);assert.equal(groups[1].saldo,0);
const kpis=run("indicadoresPasivos(T)");assert.equal((kpis.match(/<dt>/g)||[]).length,4);assert(kpis.includes('RD$ 880.00'));assert(kpis.includes('RD$ 150.00'));
const overview=run("tablaGruposPasivos(ls,T.corte)");assert(overview.foot.includes('RD$ 880.00'));assert(overview.body.includes('Ver detalle de Préstamos'));assert(!overview.body.includes('Abonar'));assert(overview.head.includes('Con saldo'));
ctx.filters={q:'agil',estado:'vencida',plazo:'corto',orden:'saldo'};assert.equal(run("filtrarObligaciones(ls,T.corte,'TODOS',filters).length"),1);
ctx.filters={q:'',estado:'liquidada',plazo:'',orden:'vence'};assert.equal(run("filtrarObligaciones(ls,T.corte,'Tarjetas de crédito',filters)[0].id"),'D2');
const detail=run("tablaDetallePasivos(ls,T.corte)");assert(detail.body.includes('Interés / comisión'));assert(detail.body.includes('Abonar'));assert(detail.body.includes('historialPasivo'));assert(detail.body.includes('Completar fecha'));assert(detail.body.includes('Financia: Laptop'));
assert(detail.foot.includes('RD$ 880.00'));
run('renderPasivos()');assert(els['pasivos-filtros'].hidden);assert(els['pasivos-titulo'].textContent==='Grupos');assert(!els['pasivos-body'].innerHTML.includes('Futura'));
run("setGrupoPasivo('Préstamos')");assert(!els['pasivos-filtros'].hidden);assert(els['pasivos-body'].innerHTML.includes('Préstamo operativo'));assert(!els['pasivos-body'].innerHTML.includes('Tarjeta liquidada'));assert(!els['pasivos-volver'].hidden);
run("setGrupoPasivo('TODOS')");assert(els['pasivos-body'].innerHTML.includes('Tarjeta liquidada'));assert(els['pasivos-todas'].hidden);
els['pas-busqueda'].value='proveedor';run('renderPasivos()');assert(els['pasivos-body'].innerHTML.includes('Proveedor pendiente'));assert(!els['pasivos-body'].innerHTML.includes('Tarjeta liquidada'));assert(els['pasivos-foot'].innerHTML.includes('RD$ 150.00'));
run("setGrupoPasivo('GRUPOS')");assert(els['pasivos-filtros'].hidden);assert.equal(els['pas-busqueda'].value,'');
console.log('PASS: resumen, grupos y saldos conciliados, cuatro KPI, filtros, fecha de corte, acciones y navegación.');
