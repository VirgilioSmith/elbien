/* Revisión de experiencia y validación. Los campos de planificación no generan movimientos. */
function camposPlanPasivo(tipo,d={}){
  const g=grupoPasivo(tipo), card=g==='Tarjetas de crédito', loan=['Préstamos','Financiamientos'].includes(g);
  if(!card&&!loan)return '';
  return `<div class="grid sm:grid-cols-2 gap-3">${card?`<label class="text-xs font-bold text-slate-500">Día de corte (opcional)<input id="pas-dia-corte" type="number" min="1" max="31" step="1" value="${esc(d.diaCorte||'')}" class="input-premium"></label>`:''}<label class="text-xs font-bold text-slate-500">Próximo pago (opcional)<input id="pas-proximo" type="date" value="${esc(d.proximoPago||'')}" class="input-premium"></label>${loan?`<label class="text-xs font-bold text-slate-500">Número de cuotas (opcional)<input id="pas-cuotas" type="number" min="1" max="1200" step="1" value="${esc(d.cuotas||'')}" class="input-premium"></label>`:''}</div><p class="text-xs text-slate-500 mt-2">Datos de referencia; no crean pagos, intereses ni proyecciones. Próximo pago no equivale al vencimiento total.</p>`;
}
function leerPlanPasivo(fecha){
  const proximo=$id('pas-proximo')?.value||null, dia=$id('pas-dia-corte')?.value||'', cuotas=$id('pas-cuotas')?.value||'';
  if((proximo&&(!fechaVencimientoValida(proximo)||proximo<fecha))||(dia&&(!Number.isInteger(+dia)||+dia<1||+dia>31))||(cuotas&&(!Number.isInteger(+cuotas)||+cuotas<1||+cuotas>1200))){showToast('Revisa la fecha del próximo pago, el día de corte o las cuotas.','error');return null;}
  return {proximoPago:proximo,diaCorte:dia?+dia:null,cuotas:cuotas?+cuotas:null};
}
function detallePasivo(id){
  const d=state.balance.pasivos.find(x=>x.id===id);if(!d)return;
  abrirModal('Detalle · '+d.nombre,`<form class="space-y-4" onsubmit="guardarDetallePasivo(event)"><input id="detalle-pas-id" type="hidden" value="${esc(d.id)}"><p class="text-sm text-slate-500">${esc(d.tipo)} · ${esc(d.proveedorNombre||d.entidad||'Sin acreedor')} · apertura ${esc(d.fecha)}</p><div class="pas-preview"><span>Saldo actual <strong>${rd(saldoDeuda(d))}</strong></span><span>Tasa anual informativa <strong>${d.tasaAnual==null?'Sin informar':pctTxt(d.tasaAnual)}</strong></span></div><label class="block text-xs font-bold text-slate-500">Vencimiento total<input id="detalle-pas-vence" type="date" min="${esc(d.fecha)}" value="${fechaVencimientoValida(d.vencimiento)?esc(d.vencimiento):''}" class="input-premium"><small>Sin fecha, el saldo permanece sin clasificación de plazo.</small></label>${camposPlanPasivo(d.tipo,d)}<p class="text-xs text-slate-500">Editar estos datos no modifica capital, caja ni movimientos registrados. La fecha informada se usa para clasificar el saldo consultado.</p><div class="flex gap-2"><button type="submit" class="${BTN_DARK} flex-1">Guardar datos</button><button type="button" data-id="${esc(d.id)}" onclick="historialPasivo(this.dataset.id)" class="secondary-action">Historial</button></div></form>`,'max-w-xl');
}
function guardarDetallePasivo(e){
  e.preventDefault();const d=state.balance.pasivos.find(x=>x.id===$id('detalle-pas-id').value);if(!d)return;
  const vencimiento=$id('detalle-pas-vence').value||null;
  if(vencimiento&&(!fechaVencimientoValida(vencimiento)||vencimiento<d.fecha))return showToast('El vencimiento debe ser posterior o igual a la apertura.','error');
  const extra=leerPlanPasivo(d.fecha);if(!extra)return;
  Object.assign(d,{vencimiento},extra);persistir();cerrarModal();renderAll();renderPasivos();showToast('Datos actualizados sin modificar los movimientos.');
}
function previsualizarMovimientoPasivo(){
  const preview=$id('dm-preview'), submit=$id('dm-submit');if(!preview||!submit)return false;
  const d=state.balance.pasivos.find(x=>x.id===$id('dm-id').value),tipo=$id('dm-tipo').value,fecha=$id('dm-fecha').value, capitalTxt=$id('dm-capital').value, capital=Number(capitalTxt), interes=tipo==='PAGO'?Number($id('dm-interes').value):0;
  const cId=$id('dm-cuenta')?.value||'',c=cuentasBal().find(x=>x.id===cId), total=cents(capital+interes);
  let error='';
  if(!d||!['PAGO','CARGO'].includes(tipo))error='Movimiento no válido.';
  else if(!fechaBalanceValida(fecha)||fecha<d.fecha)error='Selecciona una fecha válida desde la apertura hasta hoy.';
  else if(capitalTxt===''||!Number.isFinite(capital)||!Number.isFinite(interes)||capital<0||interes<0||total<=0||(tipo==='CARGO'&&cents(capital)<=0))error='Indica un importe mayor que cero y no negativo.';
  else if(tipo==='PAGO'&&saldoDeuda(d)<=0&&capital>0)error='La obligación ya está liquidada. Solo se pueden registrar intereses o comisiones.';
  const m={tipo,fecha,capital:cents(capital),interes:cents(interes),creadoEn:new Date().toISOString()};
  if(!error&&!deudaMovValido(d,m))error='El abono excede el capital disponible en esa fecha o dejaría un saldo histórico negativo.';
  if(!error&&tipo==='PAGO'&&cId&&(!c||!cuentaMovValido(c,[{tipo:'EGRESO',fecha,monto:total,creadoEn:m.creadoEn}])))error='La cuenta no tiene fondos suficientes en esa fecha o aún no estaba abierta.';
  const valid=d&&fechaBalanceValida(fecha)&&fecha>=d.fecha, amount=Number.isFinite(capital)?cents(capital):0, int=Number.isFinite(interes)?cents(interes):0;
  const sal=valid?saldoDeuda(d,fecha):null;
  preview.innerHTML=`<strong>Antes de guardar · ${esc(fecha||'sin fecha')}</strong><span>${tipo==='PAGO'?'Reducción de capital':'Aumento de capital'} <b>${rd(amount)}</b></span>${tipo==='PAGO'?`<span>Intereses / comisiones <b>${rd(int)}</b></span>`:''}<span>Saldo de deuda a esa fecha <b>${sal==null||error?'—':rd(cents(sal+(tipo==='PAGO'?-amount:amount)))}</b></span><span>Efecto en cuenta <b>${tipo==='PAGO'&&c?'− '+rd(cents(amount+int)):'Sin movimiento de cuenta'}</b></span>${tipo==='PAGO'&&d&&saldoDeuda(d)<=0?'<p>Capital liquidado. Solo intereses o comisiones reales; no se reabre la deuda.</p>':''}${error?`<p class="pas-error" role="alert">${esc(error)}</p>`:''}`;
  submit.disabled=!!error;return !error;
}
function validarRegistroPasivo(){
  const f=$id('pas-reg-feedback'),b=$id('pas-reg-submit');if(!f||!b)return true;
  const nombre=$id('pas-nombre').value.trim(),fecha=$id('pas-fecha').value,v=$id('pas-vence').value,m=$id('pas-monto').value,t=$id('pas-tasa').value, tipo=$id('pas-tipo').value, cid=$id('pas-cuenta-wrap').classList.contains('hidden')?'':$id('pas-cuenta').value;
  let err='';
  if(!nombre)err='Indica el nombre de la obligación.';
  else if(!fechaBalanceValida(fecha))err='Selecciona una fecha de apertura válida.';
  else if(v&&(!fechaVencimientoValida(v)||v<fecha))err='El vencimiento no puede ser anterior a la apertura.';
  else if(m===''||!Number.isFinite(+m)||+m<0)err='Indica un capital inicial válido (puede ser cero).';
  else if(t!==''&&(!Number.isFinite(+t)||+t<0||+t>500))err='La tasa debe estar entre 0 y 500%.';
  else if((state.balance.pasivos||[]).some(x=>x.nombre.toLowerCase()===nombre.toLowerCase()&&x.tipo===tipo&&x.fecha===fecha))err='Ya existe una obligación con el mismo nombre, tipo y fecha.';
  else if(cid&&+m>0){const c=cuentasBal().find(x=>x.id===cid);if(!c||fecha<c.fecha)err='La fecha es anterior a la apertura de la cuenta.';}
  const prox=$id('pas-proximo')?.value,dia=$id('pas-dia-corte')?.value,cuotas=$id('pas-cuotas')?.value;
  if(!err&&((prox&&(!fechaVencimientoValida(prox)||prox<fecha))||(dia&&(!Number.isInteger(+dia)||+dia<1||+dia>31))||(cuotas&&(!Number.isInteger(+cuotas)||+cuotas<1||+cuotas>1200))))err='Revisa el próximo pago, día de corte o número de cuotas.';
  f.textContent=err||(!v?'Sin vencimiento informado: el saldo no se clasificará hasta completar la fecha.':'Datos listos para guardar.');f.style.color=err?'#dc2626':'';b.disabled=!!err;return !err;
}
