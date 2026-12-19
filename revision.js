/* Motor de Vive, adaptado a Pasivos de empeiría.
 * Fuente: VirgilioSmith/vive_la_vida, src/lib/finanzas/reglas.js @ 6f8ac04a719fd7ad808cdab67130ab83f42d5c04.
 * Las proyecciones son puras: nunca crean movimientos. */
const VivePasivos = (()=>{
'use strict';
  /* ---------- Números y redondeo ---------- */
  const num = (v) => (Number.isFinite(+v) ? +v : 0);
  /* Regla única de redondeo: dos decimales, mitad hacia arriba, solo al producir un importe. */
  const rnd = (v) => Math.round((num(v) + Number.EPSILON) * 100) / 100;

  /* ---------- Fechas (AAAA-MM-DD, sin zona horaria: son fechas de calendario) ---------- */
  const ZONA = 'America/Santo_Domingo';
  const pad = (n) => String(n).padStart(2, '0');
  const fechaTexto = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const fechaObj = (s) => {
    const [y, m, d] = String(s).slice(0, 10).split('-').map(Number);
    return new Date(y, m - 1, d || 1);
  };
  /* Fecha de hoy en la zona del producto, independiente de la zona del dispositivo. */
  let fmtHoy = null;
  const hoy = (ahora = new Date()) => {
    const p = (fmtHoy || (fmtHoy = new Intl.DateTimeFormat('en-CA', { timeZone: ZONA, year: 'numeric', month: '2-digit', day: '2-digit' }))).format(ahora);
    return p;
  };
  /* Día del mes limitado al último día válido (29, 30 y 31 en meses cortos y bisiestos). */
  const diaEnMes = (anio, mes, dia) =>
    fechaTexto(new Date(anio, mes - 1, Math.min(Math.max(1, dia), new Date(anio, mes, 0).getDate())));
  const masMeses = (s, n) => {
    const d = fechaObj(s);
    return diaEnMes(d.getFullYear(), d.getMonth() + 1 + n, d.getDate());
  };
  const diferenciaDias = (a, b) => Math.round((fechaObj(a) - fechaObj(b)) / 86400000);

  /* ---------- Tarjetas: ciclo ---------- */
  /* Corte que cierra la fecha s: el del mismo mes si aún no pasó, si no el del mes siguiente. */
  const corteQueCierra = (s, dia) => {
    const d = fechaObj(s), y = d.getFullYear(), m = d.getMonth() + 1;
    const corte = diaEnMes(y, m, dia);
    return s <= corte ? corte : diaEnMes(y, m + 1, dia);
  };
  /* Último corte ocurrido en o antes de s. */
  const ultimoCorte = (s, dia) => {
    const d = fechaObj(s), y = d.getFullYear(), m = d.getMonth() + 1;
    const c = diaEnMes(y, m, dia);
    return c <= s ? c : diaEnMes(y, m - 1, dia);
  };
  /* Fecha de pago de un corte: primer día de pago posterior al corte. */
  const fechaDePago = (corte, diaPago) => {
    const d = fechaObj(corte), y = d.getFullYear(), m = d.getMonth() + 1;
    const mismo = diaEnMes(y, m, diaPago);
    return mismo > corte ? mismo : diaEnMes(y, m + 1, diaPago);
  };
  /* Pago mínimo: porcentaje del facturado con un piso opcional; nunca supera lo facturado. */
  const pagoMinimo = (facturado, pct, piso = 0) => {
    const f = Math.max(0, num(facturado));
    return rnd(Math.min(f, Math.max(rnd(f * Math.max(0, num(pct)) / 100), Math.max(0, num(piso)))));
  };
  /* Interés estimado (informativo) si el saldo facturado no se paga en la fecha de pago:
     saldo × tasa anual / 365 × días de atraso. No se registra como movimiento. */
  /* Interés mensual orientativo sobre el saldo facturado: saldo × tasa anual / 12 (informativo, no se registra). */
  const interesTarjetaMensual = (facturado, tasaAnualPct) => rnd(Math.max(0, num(facturado)) * Math.max(0, num(tasaAnualPct)) / 1200);
  const interesTarjetaEstimado = (saldoImpago, tasaAnualPct, dias) =>
    rnd(Math.max(0, num(saldoImpago)) * Math.max(0, num(tasaAnualPct)) / 36500 * Math.max(0, Math.floor(num(dias))));
  /* Comisión por avance: se cobra sobre el efectivo recibido. */
  const avanceDeEfectivo = (efectivo, pct) => {
    const neto = rnd(efectivo), comision = rnd(neto * Math.max(0, num(pct)) / 100);
    return { neto, comision, total: rnd(neto + comision) };
  };

  /* ---------- Préstamos: cuota nivelada y amortización ---------- */
  const cuotaNivelada = (capital, tasaAnualPct, periodosPorMes, cuotas) => {
    const p = Math.max(0, num(capital)), n = Math.max(1, Math.floor(cuotas));
    const r = Math.max(0, num(tasaAnualPct)) / 1200 / periodosPorMes;
    return r === 0 ? p / n : p * r / (1 - Math.pow(1 + r, -n));
  };
  const amortizacion = ({ capital, tasaAnualPct, periodosPorMes, cuotas, seguroPorPeriodo = () => 0, cargoPorPeriodo = () => 0 }) => {
    const p = Math.max(0, num(capital)), n = Math.min(1200, Math.max(1, Math.floor(cuotas)));
    const r = Math.max(0, num(tasaAnualPct)) / 1200 / periodosPorMes;
    const pago = cuotaNivelada(p, tasaAnualPct, periodosPorMes, n);
    let saldo = p; const filas = [];
    for (let i = 0; i < n && saldo > 0.005; i++) {
      const interes = rnd(saldo * r);
      const capitalPago = i === n - 1 ? rnd(saldo) : rnd(Math.min(saldo, Math.max(0, pago - interes)));
      saldo = rnd(Math.max(0, saldo - capitalPago));
      const seguro = seguroPorPeriodo(i), cargo = cargoPorPeriodo(i);
      filas.push({ periodo: i + 1, capital: capitalPago, interes, seguro, cargo, pago: rnd(capitalPago + interes + seguro + cargo), saldo });
    }
    return { cuota: rnd(pago), filas, interesTotal: rnd(filas.reduce((a, f) => a + f.interes, 0)) };
  };
  /* Un mes de seguro o cargo repartido entre periodos (quincenal: la primera mitad redondeada). */
  const repartirMensual = (monto, periodosPorMes, indice = 0) => {
    const mensual = rnd(monto);
    if (periodosPorMes === 1) return mensual;
    const primera = rnd(mensual / 2);
    return indice % 2 === 0 ? primera : rnd(mensual - primera);
  };



  // Calendario mensual/anclado y 15/30 de Vive (v49LoanPeriodDate).
  function fechaCuota(primera, frecuencia, i) {
    const [y,m,d]=primera.split('-').map(Number);
    if(frecuencia!=='quincenal')return diaEnMes(y,m+i,d);
    if(i===0)return primera;
    const dia=m===2&&d===new Date(y,m,0).getDate()?30:d, ciclo=Math.floor(i/2);
    return dia<=15?diaEnMes(y,m+ciclo,i%2?30:dia):diaEnMes(y,m+ciclo+(i%2?1:0),i%2?15:dia);
  }
  const saldo=(d,fecha)=>rnd((d.movimientos||[]).filter(m=>m.fecha<=fecha).reduce((s,m)=>s+(m.tipo==='PAGO'?-num(m.capital):num(m.capital)),0));
  const suma=(xs,k)=>rnd(xs.reduce((s,x)=>s+num(x[k]),0));
  const historial=d=>Array.isArray(d.condicionesVive)?d.condicionesVive:[];
  const vigente=(d,fecha)=>historial(d).filter(x=>x.desde<=fecha).at(-1)||null;
  function nuevaCondicion(d,cfg,desde) {
    const prev=historial(d).at(-1);
    if(prev&&JSON.stringify(prev.reglas)===JSON.stringify(cfg))return false;
    d.condicionesVive=[...historial(d),{desde,creada:new Date().toISOString(),reglas:{...cfg},capitalBase:saldo(d,desde),idsBase:(d.movimientos||[]).filter(m=>m.fecha<=desde).map(m=>m.id)}];
    return true;
  }
  function costosOrigen(monto, costos) {
    const solicitado=rnd(monto);
    const partes=costos.map(x=>({concepto:x.concepto,monto:rnd(x.monto),modo:x.modo}));
    const total=modo=>suma(partes.filter(x=>x.modo===modo),'monto');
    const financiado=total('financiado'),deducido=total('descontado'),directo=total('directo');
    return {solicitado,partes,financiado,deducido,directo,capital:rnd(solicitado+financiado),neto:rnd(solicitado-deducido)};
  }
  function planDeCuotas(capital,r,desdeIndex=0,n=r.cuotas) {
    const per=r.frecuencia==='quincenal'?2:1;
    const out=amortizacion({capital,tasaAnualPct:r.tasa,periodosPorMes:per,cuotas:n,seguroPorPeriodo:i=>repartirMensual(r.seguro,per,i+desdeIndex),cargoPorPeriodo:i=>repartirMensual(r.cargo,per,i+desdeIndex)});
    const filas=out.filas.map((f,i)=>({...f,periodo:i+1+desdeIndex,fecha:fechaCuota(r.primera,r.frecuencia,i+desdeIndex)}));
    return {...out,filas,seguro:suma(filas,'seguro'),cargos:suma(filas,'cargo'),total:suma(filas,'pago')};
  }
  function planPactado(capital,r,indice,restantes){
    if(!(r.cuotaPactada>0))return planDeCuotas(capital,r,indice,restantes);
    const per=r.frecuencia==='quincenal'?2:1,b=Number(r.cuotaPactada), filas=[];
    let actual=rnd(capital),error='';
    for(let i=0;i<1200&&actual>0;i++){
      const k=indice+i,interes=rnd(actual*r.tasa/1200/per);
      if(b-interes<=0){error='La cuota pactada no cubre el interés del período.';break;}
      let cap=rnd(Math.min(actual,b-interes));if(cap<=0){error='La cuota pactada no amortiza capital.';break;}
      if(i+1===restantes&&actual-cap<=1)cap=actual;
      actual=rnd(actual-cap);const seguro=repartirMensual(r.seguro,per,k),cargo=repartirMensual(r.cargo,per,k);
      filas.push({periodo:k+1,fecha:fechaCuota(r.primera,r.frecuencia,k),capital:cap,interes,seguro,cargo,pago:rnd(cap+interes+seguro+cargo),saldo:actual});
    }
    if(actual>0&&!error)error='La cuota no amortiza todo el saldo dentro del horizonte máximo.';
    return {filas,cuota:b,interesTotal:suma(filas,'interes'),seguro:suma(filas,'seguro'),cargos:suma(filas,'cargo'),total:suma(filas,'pago'),saldoPendiente:actual,error};
  }
  function prestamo(d,fecha) {
    const cur=vigente(d,fecha);if(!cur||cur.reglas.tipo!=='prestamo')return null;
    const origin=historial(d).find(x=>x.reglas.tipo==='prestamo');
    const original=planDeCuotas(origin.capitalBase,origin.reglas), pactado=planDeCuotas(cur.capitalBase,cur.reglas);
    const actual=saldo(d,fecha);
    // Cuotas vencidas del calendario (estimadas), no afirmar morosidad bancaria.
    const vencidas=pactado.filas.filter(x=>x.fecha<=fecha);
    const capitalEsperado=suma(vencidas,'capital'), capitalReal=rnd(cur.capitalBase-actual);
    const indice=vencidas.length, restantes=Math.max(1,cur.reglas.cuotas-indice);
    const proxima=actual>0?(pactado.filas.find(x=>x.fecha>fecha)?.fecha||fechaCuota(cur.reglas.primera,cur.reglas.frecuencia,indice)):null;
    const proyectado=actual>0?planPactado(actual,cur.reglas,indice,restantes):{filas:[],cuota:0,interesTotal:0,seguro:0,cargos:0,total:0};
    return {original,pactado,proyectado,actual,proxima,capitalEsperado,capitalReal,desfase:rnd(Math.max(0,capitalEsperado-capitalReal)),vigencia:cur.desde,vencimiento:pactado.filas.at(-1)?.fecha||null};
  }
  function tarjeta(d,fecha) {
    const cur=vigente(d,fecha), inicial=historial(d).find(x=>x.reglas.tipo==='tarjeta');
    if(!cur||!inicial||cur.reglas.tipo!=='tarjeta')return null;
    const base=inicial.desde, ids=new Set(inicial.idsBase||[]), ms=(d.movimientos||[]).filter(m=>m.fecha<=fecha);
    const baseMs=ms.filter(m=>m.fecha<base||(m.fecha===base&&ids.has(m.id)));
    const saldoBase=Math.max(0,rnd(baseMs.reduce((s,m)=>s+(m.tipo==='PAGO'?-num(m.capital):num(m.capital)),0)));
    const r0=inicial.reglas, rc=cur.reglas;
    const billed=Math.min(saldoBase,Math.max(0,num(r0.facturado)));
    const prev=ultimoCorte(base,r0.corte), uncut=corteQueCierra(base,r0.corte);
    const later=ms.filter(m=>m.fecha>base||(m.fecha===base&&!ids.has(m.id))).sort((a,b)=>a.fecha.localeCompare(b.fecha)||String(a.creadoEn||'').localeCompare(String(b.creadoEn||'')));
    // Saldo declarado al activar el plan y cargos/pagos de capital posteriores (FIFO de Vive).
    function replay(hasta){
      const lots=[];
      const add=(monto,cut,due)=>{if(monto>0)lots.push({cut,due,remaining:rnd(monto)});};
      add(billed,prev,fechaDePago(prev,r0.pago));
      add(rnd(saldoBase-billed),uncut,fechaDePago(uncut,r0.pago));
      for(const m of later.filter(m=>m.fecha<=hasta)){
        if(m.tipo!=='PAGO'){const r=vigente(d,m.fecha)?.reglas||r0,cut=corteQueCierra(m.fecha,r.corte);add(num(m.capital),cut,fechaDePago(cut,r.pago));}
        else {let pago=num(m.capital);for(const x of lots){const u=Math.min(x.remaining,pago);x.remaining=rnd(x.remaining-u);pago=rnd(pago-u);if(pago<=0)break;}}
      }
      return lots;
    }
    const lots=replay(fecha);
    const cerrados=lots.filter(x=>x.cut<=fecha&&x.remaining>0), facturado=suma(cerrados,'remaining'), actual=saldo(d,fecha), abierto=rnd(Math.max(0,actual-facturado));
    const dueMap={};for(const x of cerrados)dueMap[x.due]=rnd((dueMap[x.due]||0)+x.remaining);
    const fechaPago=Object.keys(dueMap).sort()[0]||null;
    const ultimo=ultimoCorte(fecha,rc.corte), siguiente=corteQueCierra(fecha===ultimo?diaSiguiente(fecha):fecha,rc.corte);
    // El mínimo se fija sobre el saldo al corte, luego se descuentan abonos reales posteriores.
    // En un saldo importado, el importe facturado declarado es la referencia inicial, no un estado histórico reconstruido.
    const corteBase=ultimo<base?base:ultimo, reglaCorte=vigente(d,ultimo)?.reglas||r0;
    const facturadoAlCorte=ultimo<base?billed:suma(replay(ultimo).filter(x=>x.cut<=ultimo),'remaining');
    const pagadoDespues=suma(later.filter(m=>m.tipo==='PAGO'&&(m.fecha>corteBase||(ultimo<base&&m.fecha===base))),'capital');
    const minimoOriginal=pagoMinimo(facturadoAlCorte,reglaCorte.minimo,reglaCorte.piso), minimo=rnd(Math.min(facturado,Math.max(0,minimoOriginal-pagadoDespues)));
    return {actual,facturado,abierto,ultimo,siguiente,fechaPago,dueMap,minimo,minimoOriginal,facturadoAlCorte,interesMes:rc.tasa==null?null:interesTarjetaMensual(facturado,rc.tasa),interesAtraso:rc.tasa==null?null:rnd(Object.entries(dueMap).reduce((a,[due,m])=>a+interesTarjetaEstimado(m,rc.tasa,Math.max(0,diferenciaDias(fecha,due))),0)),pagoSiguiente:fechaDePago(siguiente,rc.pago),base,cuadre:rnd(facturado+abierto-actual)};
  }
  function diaSiguiente(s){const d=fechaObj(s);d.setDate(d.getDate()+1);return fechaTexto(d);}
  return {rnd,diaEnMes,corteQueCierra,ultimoCorte,fechaDePago,pagoMinimo,interesTarjetaMensual,interesTarjetaEstimado,cuotaNivelada,amortizacion,repartirMensual,fechaCuota,saldo,historial,vigente,nuevaCondicion,costosOrigen,planDeCuotas,prestamo,tarjeta};
})();
/* Integración de condiciones y proyecciones de Vive con el diario real de Pasivos. */
const valorPas = id=>$id(id)?.value||'';
const numeroPas = id=>Number(valorPas(id)||0);
const inputPas=(label,id,tipo,value,attrs='')=>`<label class="text-xs font-bold text-slate-500">${label}<input id="${id}" type="${tipo}" value="${esc(value??'')}" class="input-premium" ${attrs}></label>`;
const selectPas=(label,id,op,value)=>`<label class="text-xs font-bold text-slate-500">${label}<select id="${id}" class="input-premium">${op.map(([v,t])=>`<option value="${v}" ${v===value?'selected':''}>${t}</option>`).join('')}</select></label>`;
const montoAttrs='min="0" step="0.01"';
function camposPlanPasivo(tipo,d={}){
  const g=grupoPasivo(tipo),card=g==='Tarjetas de crédito',loan=['Préstamos','Financiamientos'].includes(g);
  if(!card&&!loan)return '';
  const v=VivePasivos.vigente(d,hoyISO())?.reglas, registrado=!!d.id;
  const heading=card?'Ciclo de tarjeta':'Condiciones del préstamo';
  const modes=[['financiado','Sumado al capital'],['descontado','Descontado del desembolso'],['directo','Pagado directamente']];
  const orig=loan&&!registrado?`<div class="grid sm:grid-cols-2 gap-3">${selectPas('Modalidad de registro','pas-origen',[['saldo','Saldo existente / capital pendiente'],['nuevo','Nuevo contrato (monto solicitado)']],'saldo')}<p class="text-xs self-end text-slate-500">En un contrato nuevo puedes desglosar sus costos iniciales.</p></div><div id="pas-costos" hidden class="space-y-3"><div class="grid sm:grid-cols-2 gap-3">${inputPas('Gastos de cierre (%)','pas-cierre','number',0,'min="0" max="100" step="0.01"')}${selectPas('Aplicación de gastos de cierre','pas-cierre-modo',modes,'financiado')}${inputPas('Gastos administrativos (DOP)','pas-admin','number',0,montoAttrs)}${selectPas('Aplicación de gastos administrativos','pas-admin-modo',modes,'financiado')}${inputPas('Seguro único (DOP)','pas-seguro-unico','number',0,montoAttrs)}${selectPas('Aplicación del seguro único','pas-seguro-modo',modes,'financiado')}</div><div id="pas-costos-resumen" class="pas-preview"></div></div>`:'';
  const cardFields=`${inputPas('Día de corte','pas-dia-corte','number',v?.corte??d.diaCorte,'min="1" max="31" step="1"')}${inputPas('Día límite de pago','pas-dia-pago','number',v?.pago,'min="1" max="31" step="1"')}${inputPas('Pago mínimo (%)','pas-min-pct','number',v?.minimo??5,'min="0" max="100" step="0.01"')}${inputPas('Piso del pago mínimo (DOP)','pas-min-piso','number',v?.piso??0,montoAttrs)}${inputPas('Límite de crédito (opcional, DOP)','pas-limite','number',v?.limite??'',montoAttrs)}${!v?inputPas('Del saldo inicial, importe ya facturado (DOP)','pas-facturado','number',0,montoAttrs):''}${inputPas('Próximo pago manual (sin ciclo configurado)','pas-proximo','date',d.proximoPago)}`;
  const loanFields=`${selectPas('Frecuencia','pas-frecuencia',[['mensual','Mensual'],['quincenal','Quincenal (15/30)']],v?.frecuencia||'mensual')}${inputPas(v||!registrado?'Primera cuota del plan':'Primera cuota pendiente','pas-proximo','date',v?.primera??d.proximoPago)}${inputPas('Número de cuotas del plan','pas-cuotas','number',v?.cuotas??d.cuotas,'min="1" max="1200" step="1"')}${inputPas('Seguro mensual (DOP)','pas-seguro','number',v?.seguro??0,montoAttrs)}${inputPas('Otros cargos mensuales (DOP)','pas-cargo','number',v?.cargo??0,montoAttrs)}${inputPas('Cuota pactada capital + interés (opcional, DOP)','pas-cuota-pactada','number',v?.cuotaPactada??'',montoAttrs)}`;
  return `<section class="space-y-3"><h4 class="font-black text-sm text-slate-800">${heading}</h4>${orig}<div class="grid sm:grid-cols-2 gap-3">${card?cardFields:loanFields}</div><p class="text-xs text-slate-500">${card?'Corte inclusivo; fecha de pago posterior al corte. Los días 29–31 se ajustan al último día del mes. Indica ambos días para activar el cálculo.':'Indica primera cuota, frecuencia, tasa y número de cuotas para proyectar con el método de Vive. El seguro mensual y los cargos se reparten por quincena. Para deudas existentes, usa las condiciones de las cuotas pendientes.'} Los cálculos son estimados; no generan movimientos.</p></section>`;
}
function reglasPasivoFormulario(fecha,d=null){
  const tipo=d?.tipo||valorPas('pas-tipo'),g=grupoPasivo(tipo),card=g==='Tarjetas de crédito',loan=['Préstamos','Financiamientos'].includes(g);
  const proximo=valorPas('pas-proximo')||null, dia=valorPas('pas-dia-corte'), pago=valorPas('pas-dia-pago'), cuotas=valorPas('pas-cuotas'),tasaTxt=valorPas(d?'detalle-pas-tasa':'pas-tasa'),tasa=tasaTxt===''?null:Number(tasaTxt);
  const prev=d?VivePasivos.vigente(d,hoyISO())?.reglas:null;
  const int=(v,a,b)=>Number.isInteger(+v)&&+v>=a&&+v<=b;
  const n=(v,max=Infinity)=>Number.isFinite(+v)&&+v>=0&&+v<=max;
  const invalid=error=>({error});
  if(proximo&&(!fechaVencimientoValida(proximo)||proximo<fecha))return invalid('Revisa la fecha del próximo pago.');
  if(tasa!==null&&!n(tasa,500))return invalid('Indica una tasa anual válida de 0 a 500%.');
  let reglas=null;
  if(card&&(dia||pago)){
    if(!int(dia,1,31)||!int(pago,1,31))return invalid('Indica ambos días de corte y de pago (1 a 31).');
    const minimo=numeroPas('pas-min-pct'),piso=numeroPas('pas-min-piso'),limite=valorPas('pas-limite')?numeroPas('pas-limite'):null,facturado=prev?.facturado??numeroPas('pas-facturado'),base=d?saldoDeuda(d):numeroPas('pas-monto');
    if(!n(minimo,100)||!n(piso)||(limite!==null&&(!n(limite)||limite===0))||!n(facturado)||(!prev&&facturado>base))return invalid('Revisa pago mínimo e importe ya facturado: este no puede superar el saldo.');
    reglas={tipo:'tarjeta',corte:+dia,pago:+pago,minimo,piso,facturado,tasa,limite};
  }
  if(loan&&(proximo||cuotas)){
    if(!proximo||!int(cuotas,1,1200)||tasa===null)return invalid('Para calcular cuotas, indica primera cuota, número de cuotas y tasa anual (0 si no hay interés).');
    const seguro=numeroPas('pas-seguro'),cargo=numeroPas('pas-cargo'),cuotaPactada=valorPas('pas-cuota-pactada')?numeroPas('pas-cuota-pactada'):null,frecuencia=valorPas('pas-frecuencia')||'mensual';
    if(!n(seguro)||!n(cargo)||(cuotaPactada!==null&&(!n(cuotaPactada)||cuotaPactada<=0))||!['mensual','quincenal'].includes(frecuencia))return invalid('Revisa la frecuencia, seguros y cargos.');
    reglas={tipo:'prestamo',primera:proximo,cuotas:+cuotas,tasa,frecuencia,seguro,cargo,cuotaPactada};
    if(d&&JSON.stringify(prev)!==JSON.stringify(reglas)&&proximo<hoyISO())return invalid('Para activar o revisar un plan, indica la primera cuota pendiente desde hoy; el histórico se conserva.');
  }
  if(prev&&!reglas)return invalid('Conserva las condiciones completas del plan vigente.');
  return {reglas,extra:{proximoPago:proximo,diaCorte:dia?+dia:null,cuotas:cuotas?+cuotas:null},tasa};
}
function leerPlanPasivo(fecha){
  const p=reglasPasivoFormulario(fecha);if(p.error){showToast(p.error,'error');return null;}return p.extra;
}
function origenPasivoFormulario(){
  const monto=numeroPas('pas-monto'),nuevo=valorPas('pas-origen')==='nuevo';
  if(!nuevo)return {nuevo:false,capital:cents(monto),neto:cents(monto),directo:0,partes:[]};
  const pct=numeroPas('pas-cierre'),admin=numeroPas('pas-admin'),seguro=numeroPas('pas-seguro-unico');
  if(![pct,admin,seguro].every(x=>Number.isFinite(x)&&x>=0)||pct>100||monto<=0)return {error:'Revisa monto solicitado y costos iniciales.'};
  const parts=[{concepto:'Gastos de cierre',monto:cents(monto*pct/100),modo:valorPas('pas-cierre-modo')},{concepto:'Gastos administrativos',monto:admin,modo:valorPas('pas-admin-modo')},{concepto:'Seguro inicial',monto:seguro,modo:valorPas('pas-seguro-modo')}];
  if(parts.some(x=>!['financiado','descontado','directo'].includes(x.modo)))return {error:'Revisa la aplicación de los costos.'};
  const o=VivePasivos.costosOrigen(monto,parts);
  if(o.neto<=0)return {error:'Los costos descontados deben ser menores que el monto solicitado.'};
  const cash=!$id('pas-cuenta-wrap')?.classList.contains('hidden')&&valorPas('pas-cuenta');
  if(!cash&&o.deducido>0)return {error:'Elige la cuenta del desembolso para registrar costos descontados.'};
  return {...o,nuevo:true};
}
function aplicarPlanPasivo(d,p,desde){
  if(p?.reglas)VivePasivos.nuevaCondicion(d,p.reglas,desde);
}
const fechaPas = v=>v?esc(v.split('-').reverse().join('/')):'—';
const vPas = (label,amount)=>`<span>${label}<strong>${amount}</strong></span>`;
function resumenVivePasivo(d,fecha=hoyISO()){
  const loan=VivePasivos.prestamo(d,fecha),card=VivePasivos.tarjeta(d,fecha),id=esc(d.id);
  if(card){
    const regla=VivePasivos.vigente(d,fecha)?.reglas,limite=regla?.limite;
    const dues=Object.entries(card.dueMap).sort().map(([f,a])=>vPas('Fecha límite '+fechaPas(f),rd(a))).join('');
    return `<div class="pas-preview"><strong>Ciclo de tarjeta · al ${fechaPas(fecha)}</strong>${vPas('Saldo facturado pendiente',rd(card.facturado))}${vPas('Consumos sin facturar',rd(card.abierto))}${limite>0?vPas('Límite / crédito disponible',rd(limite)+' / '+rd(Math.max(0,limite-card.actual))):''}${vPas('Saldo al último corte',rd(card.facturadoAlCorte))}${vPas('Pago mínimo pendiente estimado',rd(card.minimo))}${vPas('Último corte',fechaPas(card.ultimo))}${vPas('Próximo corte / fecha límite',fechaPas(card.siguiente)+' / '+fechaPas(card.pagoSiguiente))}${dues}${card.interesMes!==null?vPas('Interés mensual estimado',rd(card.interesMes)):''}${card.interesAtraso>0?vPas('Interés de atraso estimado (base 365)',rd(card.interesAtraso)):''}<p>Facturación calculada con los movimientos reales y el saldo declarado. Contrasta el mínimo y la fecha límite con el estado bancario. No se generan cargos automáticamente.</p></div>`;
  }
  if(loan){
    const o=d.origenVive;
    return `<div class="pas-preview"><strong>Plan de cuotas · al ${fechaPas(fecha)}</strong>${o?vPas('Monto solicitado / capital contratado',rd(o.solicitado)+' / '+rd(o.capital))+vPas('Costos financiados / descontados / pagados',rd(o.financiado)+' / '+rd(o.deducido)+' / '+rd(o.directo))+(d.cuentaDesembolso?vPas('Desembolso neto',rd(o.neto)):''):''}${vPas('Cuota original (capital + interés)',rd(loan.original.cuota))}${vPas('Próxima cuota proyectada (incl. costos)',loan.proyectado.filas.length?rd(loan.proyectado.filas[0].pago):'—')}${vPas('Próxima fecha del calendario',fechaPas(loan.proxima))}${vPas('Capital de referencia esperado al corte',rd(loan.capitalEsperado))}${vPas('Reducción real desde la vigencia',rd(loan.capitalReal))}${vPas('Intereses futuros estimados',rd(loan.proyectado.interesTotal))}${loan.proyectado.error?'<p class="pas-error">'+esc(loan.proyectado.error)+'</p>':''}${loan.desfase>0?vPas('Diferencia pendiente vs. plan (estimada)',rd(loan.desfase)):''}<p>El saldo real se mantiene intacto. La proyección usa la cuota pactada si se informó; de lo contrario recalcula las cuotas restantes según el saldo registrado; no certifica morosidad.</p><button type="button" class="secondary-action" data-id="${id}" onclick="verAmortizacionPasivo(this.dataset.id)">Ver amortización</button></div>`;
  }
  if(d.origenVive){const o=d.origenVive;return `<div class="pas-preview"><strong>Desglose del contrato</strong>${vPas('Solicitado / financiado',rd(o.solicitado)+' / '+rd(o.capital))}${vPas('Costos financiados / descontados / pagados',rd(o.financiado)+' / '+rd(o.deducido)+' / '+rd(o.directo))}</div>`;}
  return '';
}
function verAmortizacionPasivo(id){
  const d=state.balance.pasivos.find(x=>x.id===id),l=d&&VivePasivos.prestamo(d,hoyISO());if(!l)return;
  const tabla=(t,p)=>`<details class="balance-rules" ${t==='Proyección restante'?'open':''}><summary>${t} · ${p.filas.length} cuotas · ${rd(p.total)}</summary><div class="overflow-auto custom-scrollbar max-h-[36vh]"><table class="w-full refine-table text-left whitespace-nowrap"><thead><tr><th>Cuota</th><th>Fecha</th><th class="money">Capital</th><th class="money">Interés</th><th class="money">Seguro</th><th class="money">Cargos</th><th class="money">Pago</th><th class="money">Saldo</th></tr></thead><tbody>${p.filas.map(f=>`<tr><td>${f.periodo}</td><td>${fechaPas(f.fecha)}</td>${['capital','interes','seguro','cargo','pago','saldo'].map(k=>`<td class="money">${rd(f[k])}</td>`).join('')}</tr>`).join('')||'<tr><td colspan="8">Sin cuotas pendientes.</td></tr>'}</tbody></table></div></details>`;
  abrirModal('Amortización · '+d.nombre,`<div class="space-y-3"><p class="text-xs text-slate-500">Proyección financiera según condiciones registradas. No contabiliza pagos. Los seguros y cargos se mantienen separados del capital.</p>${tabla('Plan registrado original',l.original)}${VivePasivos.historial(d).length>1?tabla('Plan de la vigencia actual',l.pactado):''}${l.proyectado.error?'<p class="pas-error">'+esc(l.proyectado.error)+'</p>':''}${tabla('Proyección restante',l.proyectado)}<details class="balance-rules"><summary>Historial de condiciones</summary>${VivePasivos.historial(d).map(x=>`<p class="text-xs py-2">${fechaPas(x.desde)} · ${x.reglas.cuotas} cuotas ${esc(x.reglas.frecuencia)} · tasa ${pctTxt(x.reglas.tasa)} · saldo base ${rd(x.capitalBase)}</p>`).join('')}</details><div class="flex gap-2"><button type="button" class="secondary-action" data-id="${esc(id)}" onclick="detallePasivo(this.dataset.id)">← Detalle</button><button type="button" class="secondary-action" data-id="${esc(id)}" onclick="historialPasivo(this.dataset.id)">Historial real</button></div></div>`,'max-w-4xl');
}
function detallePasivo(id){
  const d=state.balance.pasivos.find(x=>x.id===id);if(!d)return;
  abrirModal('Detalle · '+d.nombre,`<form class="space-y-4" onsubmit="guardarDetallePasivo(event)"><input id="detalle-pas-id" type="hidden" value="${esc(d.id)}"><p class="text-sm text-slate-500">${esc(d.tipo)} · ${esc(d.proveedorNombre||d.entidad||'Sin acreedor')} · apertura ${esc(d.fecha)}</p><div class="pas-preview">${vPas('Saldo actual',rd(saldoDeuda(d)))}</div>${resumenVivePasivo(d)}<div class="grid sm:grid-cols-2 gap-3">${inputPas('Vencimiento total','detalle-pas-vence','date',fechaVencimientoValida(d.vencimiento)?d.vencimiento:'',`min="${esc(d.fecha)}"`)}${inputPas('Tasa anual (%)','detalle-pas-tasa','number',d.tasaAnual,'min="0" max="500" step="0.01"')}</div>${camposPlanPasivo(d.tipo,d)}<p class="text-xs text-slate-500">Los cambios de condiciones crean una vigencia sin modificar los pagos, el capital ni la caja de períodos anteriores.</p><div class="flex gap-2"><button type="submit" class="${BTN_DARK} flex-1">Guardar datos</button><button type="button" data-id="${esc(d.id)}" onclick="historialPasivo(this.dataset.id)" class="secondary-action">Historial real</button></div></form>`,'max-w-2xl');
}
function guardarDetallePasivo(e){
  e.preventDefault();const d=state.balance.pasivos.find(x=>x.id===$id('detalle-pas-id').value);if(!d)return;
  const vencimiento=valorPas('detalle-pas-vence')||null;
  if(vencimiento&&(!fechaVencimientoValida(vencimiento)||vencimiento<d.fecha))return showToast('El vencimiento debe ser posterior o igual a la apertura.','error');
  const p=reglasPasivoFormulario(d.fecha,d);if(p.error)return showToast(p.error,'error');
  if(p.reglas?.tipo==='prestamo'&&vencimiento&&vencimiento<VivePasivos.fechaCuota(p.reglas.primera,p.reglas.frecuencia,p.reglas.cuotas-1))return showToast('El vencimiento total no puede preceder la última cuota del plan.','error');
  Object.assign(d,{vencimiento,tasaAnual:p.tasa},p.extra);aplicarPlanPasivo(d,p,hoyISO());
  persistir();cerrarModal();renderAll();renderPasivos();showToast('Condiciones actualizadas sin modificar movimientos.');
}
function previsualizarMovimientoPasivo(){
  const preview=$id('dm-preview'), submit=$id('dm-submit');if(!preview||!submit)return false;
  const d=state.balance.pasivos.find(x=>x.id===$id('dm-id').value),tipo=$id('dm-tipo').value,fecha=$id('dm-fecha').value, capitalTxt=$id('dm-capital').value, capital=Number(capitalTxt), interes=tipo==='PAGO'?Number($id('dm-interes').value):0;
  const seguro=tipo==='PAGO'?numeroPas('dm-seguro'):0,comision=tipo==='PAGO'?numeroPas('dm-comision'):0;
  const cId=$id('dm-cuenta')?.value||'',c=cuentasBal().find(x=>x.id===cId), total=cents(cents(capital)+cents(interes)+cents(seguro)+cents(comision));
  let error='';
  if(!d||!['PAGO','CARGO'].includes(tipo))error='Movimiento no válido.';
  else if(!fechaBalanceValida(fecha)||fecha<d.fecha)error='Selecciona una fecha válida desde la apertura hasta hoy.';
  else if(capitalTxt===''||!Number.isFinite(capital)||!Number.isFinite(interes)||![seguro,comision].every(x=>Number.isFinite(x)&&x>=0)||capital<0||interes<0||total<=0||(tipo==='CARGO'&&cents(capital)<=0))error='Indica un importe mayor que cero y no negativo.';
  else if(tipo==='PAGO'&&saldoDeuda(d)<=0&&capital>0)error='La obligación ya está liquidada. Solo se pueden registrar intereses, seguros o comisiones.';
  const m={tipo,fecha,capital:cents(capital),interes:cents(interes),creadoEn:new Date().toISOString()};
  if(!error&&!deudaMovValido(d,m))error='El abono excede el capital disponible en esa fecha o dejaría un saldo histórico negativo.';
  if(!error&&tipo==='PAGO'&&cId&&(!c||!cuentaMovValido(c,[{tipo:'EGRESO',fecha,monto:total,creadoEn:m.creadoEn}])))error='La cuenta no tiene fondos suficientes en esa fecha o aún no estaba abierta.';
  const valid=d&&fechaBalanceValida(fecha)&&fecha>=d.fecha, amount=Number.isFinite(capital)?cents(capital):0, int=Number.isFinite(interes)?cents(interes):0;
  const sal=valid?saldoDeuda(d,fecha):null;
  preview.innerHTML=`<strong>Antes de guardar · ${esc(fecha||'sin fecha')}</strong><span>${tipo==='PAGO'?'Reducción de capital':'Aumento de capital'} <b>${rd(amount)}</b></span>${tipo==='PAGO'?`<span>Intereses <b>${rd(int)}</b></span><span>Seguro <b>${rd(seguro||0)}</b></span><span>Comisiones / cargos <b>${rd(comision||0)}</b></span>`:''}<span>Saldo de deuda a esa fecha <b>${sal==null||error?'—':rd(cents(sal+(tipo==='PAGO'?-amount:amount)))}</b></span><span>Efecto en cuenta <b>${tipo==='PAGO'&&c?'− '+rd(cents(amount+int+cents(seguro)+cents(comision))):'Sin movimiento de cuenta'}</b></span>${tipo==='PAGO'&&d&&saldoDeuda(d)<=0?'<p>Capital liquidado. Solo costos financieros reales; no se reabre la deuda.</p>':''}${error?`<p class="pas-error" role="alert">${esc(error)}</p>`:''}`;
  submit.disabled=!!error;return !error;
}
function validarRegistroPasivo(){
  const f=$id('pas-reg-feedback'),b=$id('pas-reg-submit');if(!f||!b)return true;
  const nombre=valorPas('pas-nombre').trim(),fecha=valorPas('pas-fecha'),v=valorPas('pas-vence'),m=valorPas('pas-monto'),t=valorPas('pas-tasa'),tipo=valorPas('pas-tipo'),cid=$id('pas-cuenta-wrap').classList.contains('hidden')?'':valorPas('pas-cuenta');
  let err='';
  if(!nombre)err='Indica el nombre de la obligación.';
  else if(!fechaBalanceValida(fecha))err='Selecciona una fecha de apertura válida.';
  else if(v&&(!fechaVencimientoValida(v)||v<fecha))err='El vencimiento no puede ser anterior a la apertura.';
  else if(m===''||!Number.isFinite(+m)||+m<0)err='Indica un capital inicial válido (puede ser cero).';
  else if(t!==''&&(!Number.isFinite(+t)||+t<0||+t>500))err='La tasa debe estar entre 0 y 500%.';
  else if((state.balance.pasivos||[]).some(x=>x.nombre.toLowerCase()===nombre.toLowerCase()&&x.tipo===tipo&&x.fecha===fecha))err='Ya existe una obligación con el mismo nombre, tipo y fecha.';
  else if(cid&&+m>0){const c=cuentasBal().find(x=>x.id===cid);if(!c||fecha<c.fecha)err='La fecha es anterior a la apertura de la cuenta.';}
  const p=reglasPasivoFormulario(fecha),o=origenPasivoFormulario();
  if(!err&&p.error)err=p.error;if(!err&&o.error)err=o.error;
  if(!err&&p.reglas?.tipo==='prestamo'&&v&&v<VivePasivos.fechaCuota(p.reglas.primera,p.reglas.frecuencia,p.reglas.cuotas-1))err='El vencimiento total no puede preceder la última cuota del plan.';
  const panel=$id('pas-costos');if(panel)panel.hidden=valorPas('pas-origen')!=='nuevo';
  const preview=$id('pas-costos-resumen');if(preview)preview.innerHTML=o.error?'<p class="pas-error">'+esc(o.error)+'</p>':o.nuevo?vPas('Capital financiado',rd(o.capital))+vPas('Desembolso neto (si se recibe en cuenta)',rd(o.neto))+vPas('Costos pagados directamente',rd(o.directo))+'<p>Los costos iniciales registrados son gastos financieros reales; no se duplican en las cuotas.</p>':'';
  if(!err&&cid&&o.nuevo){const c=cuentasBal().find(x=>x.id===cid);if(!c||!cuentaMovValido(c,[{tipo:'INGRESO',fecha,monto:o.neto,creadoEn:new Date().toISOString()},...(o.directo?[{tipo:'EGRESO',fecha,monto:o.directo,creadoEn:new Date(Date.now()+1).toISOString()}]:[])]))err='Revisa los fondos para los costos pagados directamente.';}
  f.textContent=err||(!v?'Sin vencimiento total informado. Los planes y ciclos se consultan por separado.':'Datos listos para guardar.');f.style.color=err?'#dc2626':'';b.disabled=!!err;return !err;
}
function resumenFechaPasivo(d,fecha){
  if(saldoDeuda(d,fecha)<=0)return '';
  const card=VivePasivos.tarjeta(d,fecha);
  if(card)return `<p class="text-xs text-slate-500 mt-1">Corte: ${fechaPas(card.siguiente)}<br>${card.fechaPago?'Pago pendiente: '+fechaPas(card.fechaPago):'Ciclo abierto'}${card.fechaPago?' · '+rd(card.dueMap[card.fechaPago]):''}</p>`;
  const loan=VivePasivos.prestamo(d,fecha);
  return loan&&loan.proxima?`<p class="text-xs text-slate-500 mt-1">Cuota proyectada: ${fechaPas(loan.proxima)} · ${rd(loan.proyectado.filas[0]?.pago||0)}</p>`:'';
}
