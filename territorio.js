/* empeiría — ubicación comercial y analítica territorial. No modifica los registros históricos. */
const Territorio = (() => {
  const norm = s => String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim().replace(/\s+/g,' ').toLocaleLowerCase('es');
  const names = territoryShapes.map(f=>f.name).sort((a,b)=>a.localeCompare(b,'es'));
  const province = s => names.find(n=>norm(n)===norm(s)) || (norm(s)==='baoruco'?'Bahoruco':'');
  const cities = ['Santo Domingo Este','Santo Domingo Norte','Santo Domingo Oeste','Boca Chica','Los Alcarrizos','Pedro Brand','San Antonio de Guerra'];
  const detailed = p => ['Santo Domingo','Distrito Nacional'].includes(p);
  const clean = s => String(s ?? '').trim().replace(/\s+/g,' ').slice(0,100);
  function location(o={}){
    let p=province(o.provincia), c=clean(o.ciudad), s=clean(o.sector);
    if(p==='Santo Domingo' && norm(c)==='distrito nacional')p='Distrito Nacional';
    if(p==='Distrito Nacional')c='Distrito Nacional';
    if(p==='Santo Domingo') c=cities.find(x=>norm(x)===norm(c))||'';
    if(!detailed(p)){s='';c=p==='La Altagracia'?clean(c):'';}
    return {provincia:p,ciudad:c,sector:s};
  }
  function saleLocation(v){
    if(Object.prototype.hasOwnProperty.call(v,'provincia'))return location(v);
    // Solo coincidencias exactas con antiguos destinos; no propagar el perfil actual hacia el pasado.
    const old=norm(v.lugarEnvio), p=province(old), c=cities.find(x=>norm(x)===old);
    if(p)return location({provincia:p});
    if(c)return location({provincia:'Santo Domingo',ciudad:c});
    if(old==='punta cana')return location({provincia:'La Altagracia',ciudad:'Punta Cana'});
    return location();
  }
  const label = loc => [loc.provincia,loc.ciudad!==loc.provincia?loc.ciudad:'',loc.sector].filter(Boolean).join(' · ')||'Sin ubicación';
  const complete = l => !!l.provincia && (!detailed(l.provincia)||!!(l.ciudad&&l.sector));
  function shipment(v){
    if(v.envio===true||v.envio==='Si'||v.envio==='Sí')return true;
    if(v.envio===false||v.envio==='No')return false;
    if(['Envio','Contraentrega'].includes(v.tipoEntrega))return true;
    if(['Pickup','Local'].includes(v.tipoEntrega))return false;
    return null;
  }
  function fields(prefix, data={}){
    const l=location(data), opts=names.map(n=>'<option '+(n===l.provincia?'selected ':'')+'value="'+esc(n)+'">'+esc(n)+'</option>').join('');
    return '<div class="ter-fields" data-ter-fields="'+prefix+'"><label>Provincia<select id="'+prefix+'-provincia" class="input-premium" onchange="Territorio.change(\''+prefix+'\')"><option value="">Sin informar</option>'+opts+'</select></label><label id="'+prefix+'-city-wrap">Ciudad<select id="'+prefix+'-ciudad-select" class="input-premium" onchange="Territorio.edited(\''+prefix+'\')"></select><input id="'+prefix+'-ciudad" maxlength="100" class="input-premium" placeholder="Ej. Punta Cana" oninput="Territorio.edited(\''+prefix+'\')"></label><label id="'+prefix+'-sector-wrap">Sector<input id="'+prefix+'-sector" maxlength="100" class="input-premium" placeholder="Ej. San Isidro" value="'+esc(l.sector)+'" oninput="Territorio.edited(\''+prefix+'\')"></label></div>';
  }
  function read(prefix){
    const p=$id(prefix+'-provincia')?.value||'';
    return location({provincia:p,ciudad:detailed(p)?$id(prefix+'-ciudad-select')?.value:$id(prefix+'-ciudad')?.value,sector:$id(prefix+'-sector')?.value});
  }
  function configure(prefix, l={}){
    const p=$id(prefix+'-provincia');if(!p)return;
    const v=location(l), sel=$id(prefix+'-ciudad-select'), inp=$id(prefix+'-ciudad'), sector=$id(prefix+'-sector');
    p.value=v.provincia;
    $id(prefix+'-city-wrap').hidden=!(detailed(v.provincia)||v.provincia==='La Altagracia');
    $id(prefix+'-sector-wrap').hidden=!detailed(v.provincia);
    sel.hidden=!detailed(v.provincia);inp.hidden=v.provincia!=='La Altagracia';
    const options=v.provincia==='Distrito Nacional'?['Distrito Nacional']:cities;
    sel.innerHTML='<option value="">Selecciona ciudad</option>'+options.map(n=>'<option value="'+esc(n)+'">'+esc(n)+'</option>').join('');
    sel.value=v.ciudad; inp.value=v.provincia==='La Altagracia'?v.ciudad:'';sector.value=v.sector;
    sel.disabled=v.provincia==='Distrito Nacional';
  }
  function change(prefix){configure(prefix,{provincia:$id(prefix+'-provincia').value});edited(prefix);}
  function edited(prefix){if(prefix==='vent')updatePosStatus();}
  function selectedClient(){const id=$id('vent-cliente')?.value;return state.clientes.find(c=>c.id===id);}
  function updatePosStatus(){
    const c=selectedClient(), l=read('vent'), profile=location(c||{}), saved=complete(profile), same=JSON.stringify(l)===JSON.stringify(profile);
    const note=$id('vent-ter-note'), wrap=$id('vent-save-location-wrap');
    if(note)note.textContent=c?(saved&&same?'Ubicación del cliente registrada.':saved?'Ubicación de esta orden; el perfil no cambia.':'Completa la ubicación que falta en el perfil.'):'Ubicación de esta orden.';
    if(wrap){wrap.hidden=!c||same; if(!wrap.hidden&&saved)$id('vent-save-location').checked=false;}
  }
  function posClient(){
    const c=selectedClient();configure('vent',c||{});
    const chk=$id('vent-save-location');if(chk)chk.checked=!!c&&!complete(location(c));
    updatePosStatus();
  }
  function fromEnvio(){
    const yes=$id('vent-envio').value==='Si', t=$id('vent-tipo-entrega');
    if(t){if(!yes)t.value='Pickup';else if(t.value==='Pickup')t.value='Envio';}
    toggleEnvio();
  }
  function fromModalidad(){
    $id('vent-envio').value=$id('vent-tipo-entrega').value==='Pickup'?'No':'Si';
    toggleEnvio();
  }
  function resetPos(){if($id('vent-envio'))$id('vent-envio').value='No';fromEnvio();posClient();}
  function validate(l, required){
    if(required&&!l.provincia)return 'Selecciona la provincia.';
    if(l.provincia==='Santo Domingo'&&!l.ciudad)return 'Selecciona la ciudad de Santo Domingo.';
    if(required&&detailed(l.provincia)&&!l.sector)return 'Indica el sector.';
    return '';
  }
  const num=n=>Number.isFinite(Number(n))?Number(n):0;
  const metrics={ingresos:'Ingresos',ganancia:'Ganancia comercial',cantidad:'Cantidad',clientes:'Clientes únicos'};
  function aggregate(records){
    const r={ingresos:0,ganancia:0,cantidad:0,clientes:0,costo:0,producto:0,envios:0,noEnvio:0,sinEnvio:0,ventas:0,anonimas:0,clientesSet:new Set()};
    for(const v of records){
      const total=num(v.total), costo=num(v.costo_fifo), producto=total-num(v.costoEnvio);
      r.ingresos+=total;r.costo+=costo;r.producto+=producto;r.ganancia+=v.ganancia!=null?num(v.ganancia):producto-costo;
      r.cantidad+=(v.detalle||[]).reduce((a,d)=>a+num(d.cantidad),0);r.ventas++;
      const e=shipment(v);if(e===true)r.envios++;else if(e===false)r.noEnvio++;else r.sinEnvio++;
      if(v.clienteId)r.clientesSet.add(v.clienteId);
      else if(v.cliente&&norm(v.cliente)!=='consumidor final'){
        const match=state.clientes.find(c=>norm(c.nombre)===norm(v.cliente));
        r.clientesSet.add(match?.id||'legacy:'+norm(v.cliente));
      }else r.anonimas++;
    }
    r.clientes=r.clientesSet.size;return r;
  }
  let metric='ingresos', selected='', delivery='ALL', localCity='';
  const format=(m,n)=>['ingresos','ganancia','costo'].includes(m)?rd(n):new Intl.NumberFormat('es-DO',{maximumFractionDigits:0}).format(n);
  const pct=(a,b)=>b?new Intl.NumberFormat('es-DO',{style:'percent',maximumFractionDigits:1}).format(a/b):'—';
  const choose=p=>{if(selected!==p)localCity='';selected=p;render();};
  // A linear intensity scale computed only from observations in the active filter.
  const shades=['#e0e7ff','#a5b4fc','#818cf8','#4f46e5','#312e81'];
  const losses=['#ffe4e6','#fda4af','#fb7185','#e11d48','#9f1239'];
  const band=(v,max)=>Math.max(0,Math.min(4,Math.ceil(5*Math.abs(v)/max)-1));
  function concentration(records,m){
    return {max:Math.max(0,...records.filter(x=>x.r.ventas).map(x=>x.r[m])),lossMax:Math.max(0,...records.filter(x=>x.r.ventas).map(x=>-x.r[m]))};
  }
  function paint(v,count,scale){
    if(!count)return 'var(--ter-no-sales)';
    if(v===0)return 'var(--ter-zero)';
    return v<0?losses[band(v,scale.lossMax||Math.abs(v))]:shades[band(v,scale.max||v)];
  }
  function intensity(v,scale){const max=v<0?scale.lossMax:scale.max;return max?Math.min(100,100*Math.abs(v)/max):0;}
  function localBreakdown(records,p){
    const cs=new Map();
    const addCity=(key,name)=>{if(!cs.has(key))cs.set(key,{key,n:name,records:[],groups:new Map()});return cs.get(key);};
    (p==='Distrito Nacional'?['Distrito Nacional']:cities).forEach(n=>addCity(norm(n),n));
    for(const v of records){
      const l=saleLocation(v), c=addCity(l.ciudad?norm(l.ciudad):'__unknown_city',l.ciudad||'Ciudad sin informar');
      c.records.push(v);const key=l.sector?norm(l.sector):'__unknown_sector';
      if(!c.groups.has(key))c.groups.set(key,{key,n:l.sector||'Sector sin informar',records:[]});
      c.groups.get(key).records.push(v);
    }
    return [...cs.values()].map(c=>({...c,r:aggregate(c.records),sectors:[...c.groups.values()].map(v=>({...v,r:aggregate(v.records)}))}));
  }
  function legend(scale,m){
    const ranges=['≤20%','≤40%','≤60%','≤80%','≤100%'];
    const swatches=(palette,max,negative=false)=>'<div class="ter-scale-group"><div class="ter-scale-label"><span>'+(negative?'Pérdida · mayor magnitud':'Intensidad · mayor concentración')+'</span><b>'+(negative?'−':'')+format(m,max)+'</b></div><div class="ter-scale-bands">'+palette.map((c,i)=>'<div title="'+(i*20)+'–'+((i+1)*20)+'% '+(negative?'de la mayor pérdida':'del máximo positivo')+'"><i style="background:'+c+'"></i><span>'+ranges[i]+'</span></div>').join('')+'</div></div>';
    return '<div class="ter-legend" aria-label="Escala de intensidad">'+(scale.max>0?swatches(shades,scale.max):'<span class="ter-muted">Sin valores positivos en este filtro</span>')+(scale.lossMax>0?swatches(losses,scale.lossMax,true):'')+'<div class="ter-legend-status"><span><i class="ter-no-sales"></i>Sin ventas</span><span><i class="ter-zero"></i>Valor 0 con ventas</span></div></div>';
  }
  function localPanel(records,p){
    const groups=localBreakdown(records,p), all=aggregate(records);
    const ordered=groups.slice().sort((a,b)=>Number(b.r.ventas>0)-Number(a.r.ventas>0)||b.r[metric]-a.r[metric]||a.n.localeCompare(b.n,'es'));
    const active=groups.find(g=>g.key===localCity);
    const sectorRows=(active?[active]:ordered).flatMap(c=>c.sectors.map(x=>({...x,city:c.n}))).sort((a,b)=>b.r[metric]-a.r[metric]||a.city.localeCompare(b.city,'es')||a.n.localeCompare(b.n,'es'));
    const cityScale=concentration(groups,metric), secScale=concentration(sectorRows,metric);
    const tracked=records.filter(v=>{const l=saleLocation(v);return l.ciudad&&l.sector;}).length;
    const bar=(r,sc)=>'<div class="ter-local-intensity"><span><i style="width:'+intensity(r[metric],sc)+'%;background:'+paint(r[metric],r.ventas,sc)+'"></i></span><b>'+format(metric,r[metric])+'</b></div>';
    const metricsCells=r=>'<td>'+format('ingresos',r.ingresos)+'</td><td>'+format('ganancia',r.ganancia)+'</td><td>'+format('cantidad',r.cantidad)+'</td><td>'+format('clientes',r.clientes)+'</td><td>'+pct(r.ingresos,all.ingresos)+'</td><td>'+r.envios+' / '+r.ventas+'</td>';
    return `<section id="ter-local-detail" class="ter-table-panel ter-local-panel" tabindex="-1" aria-label="Detalle por ciudad y sector"><div class="ter-panel-head ter-local-head"><div><h3>${esc(p)} · Ciudad y sector</h3><p class="ter-muted">${all.ventas} ventas · ${tracked} con ciudad y sector informados · ${pct(tracked,all.ventas)} de cobertura local</p></div><div class="ter-local-controls"><label>Métrica <select id="ter-local-metric" class="input-premium">${Object.entries(metrics).map(([k,l])=>'<option value="'+k+'" '+(metric===k?'selected':'')+'>'+l+'</option>').join('')}</select></label><button type="button" id="ter-local-fix" class="secondary-action" ${tracked===all.ventas?'disabled':''}>Completar detalle (${all.ventas-tracked})</button><button type="button" id="ter-local-back" class="secondary-action">Volver al mapa</button></div></div>
      <div class="ter-local-grid"><section class="ter-city-panel"><div class="ter-local-subhead"><h4>Distribución por ciudad</h4><button type="button" data-city="" class="ter-local-all" aria-pressed="${!active}">Todas</button></div><p class="ter-muted">${metrics[metric]} · intensidad relativa a la ciudad líder</p><div class="ter-city-list">${ordered.map(c=>`<button type="button" data-city="${esc(c.key)}" aria-pressed="${active?.key===c.key}" class="ter-city-row"><span><strong>${esc(c.n)}</strong><small>${c.r.ventas?c.r.ventas+' ventas · '+pct(c.r.ingresos,all.ingresos)+' de ingresos · '+c.sectors.filter(x=>x.key!=='__unknown_sector').length+' sectores':'Sin ventas'}</small></span>${bar(c.r,cityScale)}</button>`).join('')}</div></section>
      <section class="ter-sector-panel"><div class="ter-local-subhead"><h4>${active?'Sectores · '+esc(active.n):'Sectores de todas las ciudades'}</h4><span>${sectorRows.length} grupos</span></div><p class="ter-muted">Ordenado por ${metrics[metric].toLowerCase()} · participación sobre ingresos de ${esc(p)}</p><div class="ter-table-scroll ter-sector-scroll" tabindex="0" aria-label="Detalle de sectores"><table><thead><tr><th>Sector / barrio</th><th>Ciudad</th><th>Ingresos</th><th>Ganancia</th><th>Cantidad</th><th>Clientes</th><th>Part. ingresos</th><th>Envíos / ventas</th></tr></thead><tbody>${sectorRows.length?sectorRows.map(x=>`<tr><td><div class="ter-sector-name"><strong>${esc(x.n)}</strong><div class="ter-sector-track" title="${esc(metrics[metric])}: ${esc(format(metric,x.r[metric]))}"><i style="width:${intensity(x.r[metric],secScale)}%;background:${paint(x.r[metric],x.r.ventas,secScale)}"></i></div></div></td><td>${esc(x.city)}</td>${metricsCells(x.r)}</tr>`).join(''):'<tr><td colspan="8" class="ter-empty-cell">No hay ventas en esta selección.</td></tr>'}</tbody></table></div></section></div>
      <p class="ter-muted">Los sectores se agrupan por ciudad y nombre registrado (sin distinguir mayúsculas o acentos). Los datos sin detalle se muestran por separado; no se asignan ubicaciones por inferencia. Clientes únicos pueden repetirse entre zonas.</p></section>`;
  }
  // Solo nuevas demostraciones: ubicaciones sintéticas reproducibles, sin tocar datos personales ni demos guardadas.
  function seedDemo(){
    const demoLocs=[
      {provincia:'Santo Domingo',ciudad:'Santo Domingo Este',sector:'San Isidro'},
      {provincia:'Santo Domingo',ciudad:'Santo Domingo Este',sector:'Ciudad Juan Bosch'},
      {provincia:'Santo Domingo',ciudad:'Santo Domingo Norte',sector:'Villa Mella'},
      {provincia:'Distrito Nacional',sector:'Kennedy'},
      {provincia:'Distrito Nacional',sector:'Luperón'},
      {provincia:'Puerto Plata'}, {provincia:'Pedernales'}, {provincia:'Santiago'},
      {provincia:'La Altagracia',ciudad:'Punta Cana'}, {provincia:'San Pedro de Macorís'},
      ...names.filter(n=>!detailed(n)).map(provincia=>({provincia}))
    ];
    state.clientes.forEach((c,i)=>Object.assign(c,location(demoLocs[i%demoLocs.length])));
    state.ventas.forEach((v,i)=>{
      const client=state.clientes.find(c=>c.id===v.clienteId);
      const l=client?location(client):i%13===0?location():location(demoLocs[(i*7+3)%demoLocs.length]);
      Object.assign(v,l,{envio:shipment(v),lugarEnvio:l.provincia?label(l):''});
    });
  }
  function render(){
    const host=$id('territorio-content');if(!host)return;
    const rows=getFilteredData(state.ventas,'fecha').filter(v=>!v.anulada&&String(v.fecha).slice(0,10)<=hoyISO()&&(delivery==='ALL'||shipment(v)===(delivery==='Si'?true:delivery==='No'?false:null)));
    const buckets=new Map(names.map(n=>[n,[]]));const unknown=[];
    rows.forEach(v=>{const p=saleLocation(v).provincia;(buckets.get(p)||unknown).push(v);});
    const all=aggregate(rows), by=names.map(n=>({n,r:aggregate(buckets.get(n))})), missing=aggregate(unknown);
    const mapped=by.reduce((a,b)=>a+b.r.ventas,0), scale=concentration(by,metric);
    const ranking=by.slice().sort((a,b)=>Number(b.r.ventas>0)-Number(a.r.ventas>0)||b.r[metric]-a.r[metric]||a.n.localeCompare(b.n,'es'));
    const located=ranking.filter(b=>b.r.ventas);
    const scoped=selected?(selected==='__unknown'?unknown:buckets.get(selected)||[]):rows, focus=aggregate(scoped);
    const leaders=Object.keys(metrics).map(m=>{
      const candidate=by.filter(b=>b.r.ventas&&(m!=='clientes'||b.r.clientes>0)).sort((a,b)=>b.r[m]-a.r[m]||a.n.localeCompare(b.n,'es'))[0];
      const tied=candidate&&by.filter(b=>b.r.ventas&&(m!=='clientes'||b.r.clientes>0)&&b.r[m]===candidate.r[m]).length;
      return '<div class="ter-kpi"><span>'+metrics[m]+'</span><strong>'+format(m,focus[m])+'</strong><small>'+(!candidate?'Sin líder provincial':'Líder nacional: '+esc(candidate.n)+(tied>1?' · '+tied+' empatadas':'')+' · '+format(m,candidate.r[m]))+'</small></div>';
    }).join('');
    const map=territoryShapes.map(f=>{const b=by.find(x=>x.n===f.name), r=b.r, text=f.name+' · '+metrics[metric]+': '+format(metric,r[metric])+(r.ventas?' · '+r.ventas+' ventas':' · Sin ventas');return '<path d="'+f.path+'" fill="'+paint(r[metric],r.ventas,scale)+'" fill-rule="evenodd" data-prov="'+esc(f.name)+'" data-zone="map" role="button" tabindex="0" aria-label="'+esc(text)+'" aria-pressed="'+(selected===f.name)+'" class="ter-province '+(selected===f.name?'is-selected':'')+'"><title>'+esc(text)+'</title></path>';}).join('');
    const itemRow=(n,r)=>'<tr class="'+(n===selected?'ter-selected-row':'')+'"><td><button type="button" class="ter-link" data-zone="table" data-prov="'+esc(n)+'" aria-pressed="'+(n===selected)+'"><i class="ter-table-dot" style="background:'+(n==='__unknown'?'var(--ter-no-sales)':paint(r[metric],r.ventas,scale))+'"></i>'+esc(n==='__unknown'?'Sin ubicación':n)+'</button>'+(!r.ventas?'<small class="ter-row-status">Sin ventas</small>':'')+'</td><td>'+format('ingresos',r.ingresos)+'</td><td>'+format('costo',r.costo)+'</td><td>'+format('ganancia',r.ganancia)+'</td><td>'+format('cantidad',r.cantidad)+'</td><td>'+format('clientes',r.clientes)+'</td><td>'+pct(r.ganancia,r.producto)+'</td><td>'+pct(r.ingresos,all.ingresos)+'</td><td>'+r.envios+' / '+r.ventas+'</td></tr>';
    const detailGroups=new Map();
    if(selected==='La Altagracia')scoped.forEach(v=>{const l=saleLocation(v), key=l.ciudad||'Destino sin informar';if(!detailGroups.has(key))detailGroups.set(key,[]);detailGroups.get(key).push(v);});
    host.innerHTML=`<div class="ter-top"><div><h2>${selected?esc(selected==='__unknown'?'Sin ubicación':selected):'República Dominicana'}</h2><p>${esc(periodo==='ALL'?'Histórico global':mesLabel(periodo))} · ${selected?'Selección provincial':'Alcance nacional'} · ${rows.length} ventas del filtro</p></div><div class="ter-controls"><label>Envío <select id="ter-delivery" class="input-premium"><option value="ALL">Todos</option><option value="Si">Sí</option><option value="No">No</option><option value="unknown">Sin informar</option></select></label><button type="button" class="secondary-action" id="ter-clear" ${selected?'':'disabled'}>Vista nacional</button></div></div>
      <div class="ter-coverage" aria-label="Cobertura territorial"><div><small>Ventas con provincia · ${mapped} de ${rows.length}</small><strong>${pct(mapped,rows.length)} asignadas</strong><div class="ter-coverage-track"><i style="width:${rows.length?100*mapped/rows.length:0}%"></i></div></div><div><small>Ingresos con provincia · ${format('ingresos',all.ingresos-missing.ingresos)}</small><strong>${pct(all.ingresos-missing.ingresos,all.ingresos)} de ingresos</strong><div class="ter-coverage-track"><i style="width:${all.ingresos?Math.max(0,Math.min(100,100*(all.ingresos-missing.ingresos)/all.ingresos)):0}%"></i></div></div><button type="button" id="ter-fix" class="secondary-action" ${missing.ventas?'':'disabled'}>Corregir ubicación (${missing.ventas})</button><p class="ter-muted">${missing.ventas} ventas sin provincia · ${format('ingresos',missing.ingresos)} sin asignar. La intensidad y los líderes se calculan solo con ventas ubicadas, dentro del período y filtro de envío.</p></div>
      <div class="ter-kpis">${leaders}</div>
      <section class="ter-main"><div class="ter-map-panel"><div class="ter-panel-head"><h3>Distribución provincial</h3><div class="ter-metrics" aria-label="Métrica del mapa">${Object.entries(metrics).map(([k,l])=>'<button type="button" data-metric="'+k+'" aria-pressed="'+(metric===k)+'">'+l+'</button>').join('')}</div></div>
      <div id="ter-map-anchor" class="ter-map" aria-label="Mapa interactivo de las 31 provincias y el Distrito Nacional"><svg viewBox="0 0 924 ${territoryMapHeight}" role="group" aria-label="Selecciona una provincia para ver sus resultados">${map}</svg></div>
      <div class="ter-map-foot"><span id="ter-map-hint" aria-live="polite">${selected&&selected!=='__unknown'?esc(selected)+' · '+format(metric,focus[metric]):'Selecciona una provincia'}</span><span>31 provincias + Distrito Nacional</span></div>${legend(scale,metric)}<a class="ter-credit" href="https://www.amcharts.com/svg-maps/dominican-republic/" target="_blank" rel="noopener noreferrer">Cartografía: amCharts</a></div>
      <aside class="ter-rank"><div class="ter-panel-head"><h3>Ranking provincial · ${metrics[metric]}</h3><span class="ter-muted">${located.length} de 32 con ventas</span></div><div class="ter-rank-list" aria-label="Las 32 demarcaciones" tabindex="0">${ranking.map((b,i)=>'<button type="button" data-zone="rank" data-prov="'+esc(b.n)+'" aria-pressed="'+(b.n===selected)+'" class="ter-rank-row '+(b.n===selected?'active':'')+(!b.r.ventas?' ter-rank-empty':'')+'"><span class="ter-rank-no">'+(b.r.ventas?i+1:'—')+'</span><span><strong>'+esc(b.n)+'</strong><span class="ter-rank-track"><i style="width:'+intensity(b.r[metric],scale)+'%;background:'+paint(b.r[metric],b.r.ventas,scale)+'"></i></span></span><b>'+(b.r.ventas?format(metric,b.r[metric]):'Sin ventas')+'</b></button>').join('')}</div><button type="button" class="ter-unassigned" data-prov="__unknown"><span>Sin ubicación · ${missing.ventas} ventas</span><b>${format(metric,missing[metric])}</b></button></aside></section>
      ${selected&&detailed(selected)?localPanel(scoped,selected):''}
      <div class="ter-logistics"><div><span>Pedidos</span><strong>${focus.ventas}</strong></div><div><span>Envíos</span><strong>${focus.envios}</strong></div><div><span>Sin envío</span><strong>${focus.noEnvio}</strong></div><div><span>Porcentaje de envío</span><strong>${pct(focus.envios,focus.envios+focus.noEnvio)}</strong></div><div><span>Sin estado de envío</span><strong>${focus.sinEnvio}</strong></div><div><span>Ventas anónimas</span><strong>${focus.anonimas}</strong></div></div>
      ${detailGroups.size?'<section class="ter-table-panel"><h3>'+ (selected==='La Altagracia'?'Destino comercial':'Ciudad y sector')+'</h3><div class="ter-table-scroll"><table><thead><tr><th>Ubicación</th><th>Ingresos</th><th>Ganancia</th><th>Cantidad</th><th>Clientes</th><th>Envíos</th></tr></thead><tbody>'+[...detailGroups].sort((a,b)=>aggregate(b[1]).ingresos-aggregate(a[1]).ingresos).map(([k,arr])=>{const r=aggregate(arr);return '<tr><td>'+esc(k)+'</td><td>'+format('ingresos',r.ingresos)+'</td><td>'+format('ganancia',r.ganancia)+'</td><td>'+r.cantidad+'</td><td>'+r.clientes+'</td><td>'+r.envios+'</td></tr>'}).join('')+'</tbody></table></div></section>':''}
      <section class="ter-table-panel"><div class="ter-panel-head"><h3>Detalle provincial</h3><span class="ter-muted">32 demarcaciones · selecciona para explorar</span></div><div class="ter-table-scroll"><table><thead><tr><th>Provincia</th><th>Ingresos</th><th>Costo FIFO</th><th>Ganancia</th><th>Cantidad</th><th>Clientes</th><th>Margen</th><th>Participación</th><th>Envíos / pedidos</th></tr></thead><tbody>${ranking.map(b=>itemRow(b.n,b.r)).join('')}${missing.ventas?itemRow('__unknown',missing):''}</tbody></table></div><p class="ter-muted">Ingresos incluyen el envío cobrado. Ganancia comercial = venta de productos − costo FIFO; no descuenta gastos operativos ni logística no atribuida. Margen sobre venta de productos. Participación sobre ingresos totales del filtro. Clientes únicos identificados; pueden comprar en varias provincias.</p></section>`;
    $id('ter-fix').onclick=()=>listMissing(unknown);
    $id('ter-delivery').value=delivery;
    $id('ter-delivery').onchange=e=>{delivery=e.target.value;render();};
    $id('ter-clear').onclick=()=>{selected='';localCity='';render();};
    if($id('ter-local-fix'))$id('ter-local-fix').onclick=()=>listMissing(scoped.filter(v=>{const l=saleLocation(v);return !l.ciudad||!l.sector;}),'Ventas sin ciudad o sector · '+selected);
    if($id('ter-local-metric'))$id('ter-local-metric').onchange=e=>{metric=e.target.value;render();$id('ter-local-metric')?.focus({preventScroll:true});};
    if($id('ter-local-back'))$id('ter-local-back').onclick=()=>{$id('ter-map-anchor')?.scrollIntoView({block:'center'});host.querySelector('path[data-prov="'+CSS.escape(selected)+'"]')?.focus({preventScroll:true});};
    host.querySelectorAll('[data-city]').forEach(e=>e.onclick=()=>{localCity=e.dataset.city;render();host.querySelector('[data-city="'+CSS.escape(localCity)+'"]')?.focus({preventScroll:true});});
    host.querySelectorAll('[data-metric]').forEach(e=>e.onclick=()=>{metric=e.dataset.metric;render();});
    host.querySelectorAll('[data-prov]').forEach(e=>{
      e.onclick=()=>{const p=e.dataset.prov, zone=e.dataset.zone;choose(p);if(detailed(p)){$id('ter-local-detail')?.scrollIntoView({block:'start'});$id('ter-local-detail')?.focus({preventScroll:true});}else if(zone==='table'){host.querySelector('[data-zone="table"][data-prov="'+CSS.escape(p)+'"]')?.focus({preventScroll:true});}else{host.querySelector('[data-zone="'+zone+'"][data-prov="'+CSS.escape(p)+'"]')?.focus({preventScroll:true});}};
      if(e.tagName.toLowerCase()==='path'){
        const hint=()=>{const b=by.find(x=>x.n===e.dataset.prov);$id('ter-map-hint').textContent=b.n+' · '+metrics[metric]+': '+format(metric,b.r[metric]);};
        e.onpointerenter=hint;e.onfocus=hint;e.onkeydown=ev=>{if(ev.key==='Enter'||ev.key===' '){ev.preventDefault();const p=e.dataset.prov;choose(p);if(detailed(p)){$id('ter-local-detail')?.scrollIntoView({block:'start'});$id('ter-local-detail')?.focus({preventScroll:true});}else host.querySelector('path[data-prov="'+CSS.escape(p)+'"]')?.focus();}};
      }
    });
  }
  function listMissing(rows,title='Ventas sin provincia'){
    const sorted=[...rows].sort((a,b)=>String(b.fecha).localeCompare(String(a.fecha)));
    abrirModal(title+' · '+sorted.length,`<p class="text-sm text-slate-500 mb-3">Completa provincia, ciudad o sector de cada orden utilizando solo datos confirmados. No modifica los importes ni la ubicación del cliente.</p><div class="overflow-auto max-h-[60vh]"><table class="w-full refine-table text-left"><thead><tr><th>Fecha / orden</th><th>Cliente</th><th>Ingreso</th><th>Acción</th></tr></thead><tbody>${sorted.map(v=>`<tr><td>${esc(String(v.fecha).slice(0,10))}<br><small>${esc(v.id)}</small></td><td>${esc(v.cliente||'Consumidor final')}</td><td>${format('ingresos',v.total)}</td><td><button type="button" class="secondary-action" data-id="${esc(v.id)}" onclick="Territorio.editSale(this.dataset.id)">Editar</button></td></tr>`).join('')}</tbody></table></div>`,'max-w-3xl');
  }
  function editSale(id){
    const v=state.ventas.find(x=>x.id===id);if(!v)return;
    abrirModal('Ubicación de la orden', '<form class="space-y-4" onsubmit="Territorio.saveSale(event)"><input id="ter-sale-id" type="hidden" value="'+esc(id)+'">'+fields('ter-sale',saleLocation(v))+'<p class="ter-muted">Solo actualiza la ubicación de esta orden. No modifica el cliente, el inventario ni los importes.</p><button class="'+BTN_DARK+' w-full" type="submit">Guardar ubicación</button></form>','max-w-xl');
    configure('ter-sale',saleLocation(v));
  }
  function saveSale(e){
    e.preventDefault();const v=state.ventas.find(x=>x.id===$id('ter-sale-id').value);if(!v)return;
    const l=read('ter-sale'), error=validate(l,false);if(error)return showToast(error,'error');
    Object.assign(v,l);persistir();cerrarModal();renderAll();showToast('Ubicación de orden actualizada.');
  }
  return {names,concentration,paint,intensity,localBreakdown,seedDemo,location,saleLocation,label,complete,shipment,fields,configure,read,change,edited,selectedClient,posClient,fromEnvio,fromModalidad,resetPos,validate,render,aggregate,editSale,saveSale};
})();
function renderTerritorio(){Territorio.render();}
