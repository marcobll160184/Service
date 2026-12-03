'use strict';const $=id=>document.getElementById(id);const keys={name:'Hersteller',contact:'Servicekontakt',parts:'Ersatzteilbeschaffung',petrol:'Reparatur · Benzingeräte',electric:'Reparatur · Elektro/Akku',representatives:'Außendienst / Ansprechpartner'};let db,items=[],editing=null,wake=null;const coll=new Intl.Collator('de',{numeric:true,sensitivity:'base'});function msg(t){$('status').textContent=t}function openDB(){return new Promise((ok,no)=>{const r=indexedDB.open('ServiceGuide-local',1);r.onupgradeneeded=()=>r.result.createObjectStore('data');r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error)})}function read(){return new Promise((ok,no)=>{const r=db.transaction('data').objectStore('data').get('manufacturers');r.onsuccess=()=>ok(r.result||[]);r.onerror=()=>no(r.error)})}function save(next){return new Promise((ok,no)=>{const t=db.transaction('data','readwrite');t.objectStore('data').put(next,'manufacturers');t.oncomplete=()=>{items=next;refresh();ok()};t.onerror=()=>no(t.error);t.onabort=()=>no(t.error)})}function fill(el,list){const old=el.value;el.replaceChildren(new Option('Bitte auswählen',''));for(const x of list)el.add(new Option(x.name,x.id));if(list.some(x=>x.id===old))el.value=old}function refresh() {
  items.sort((a, b) => coll.compare(a.name, b.name));
  const query = $('search').value.trim().toLocaleLowerCase('de');
  const matches = items.filter(item => item.name.toLocaleLowerCase('de').includes(query));
  const searching = Boolean(query);
  const results = $('matches');
  const status = $('searchStatus');
  $('pickerLabel').hidden = searching;
  results.hidden = !searching || !matches.length;
  status.hidden = !searching || Boolean(matches.length);
  status.textContent = searching && !matches.length ? 'Keine Hersteller gefunden.' : '';
  fill($('pick'), matches);
  fill($('editpick'), items);
  $('count').textContent = items.length + ' Hersteller gespeichert';
  results.replaceChildren();

  if (searching) {
    for (const item of matches) {
      const button = document.createElement('button');
      button.type = 'button';
      button.textContent = item.name;
      button.setAttribute('aria-controls', 'details');
      button.onclick = () => {
        $('pick').value = item.id;
        updateSelection();
        render();
        $('details').querySelector('h2')?.focus();
      };
      results.append(button);
    }
    if (matches.length === 1) $('pick').value = matches[0].id;
  }
  updateSelection();
  render();
}

function updateSelection() {
  const selected = $('pick').value;
  [...$('matches').children].forEach((button, index) => {
    button.setAttribute('aria-pressed', String($('pick').options[index + 1].value === selected));
  });
}

function render(){const root=$('details');root.replaceChildren();const x=items.find(a=>a.id===$('pick').value);if(!x){if(!$('pickerLabel').hidden)return;root.textContent=items.length?'Bitte Hersteller auswählen.':'Noch keine Daten. JSON-Datei in den Einstellungen importieren.';return}const h=document.createElement('h2');h.textContent=x.name;h.tabIndex=-1;root.append(h);for(const k of Object.keys(keys).slice(1)){if(!x[k]?.trim())continue;const card=document.createElement('article'),heading=document.createElement('div'),title=document.createElement('h3'),p=document.createElement('p'),b=document.createElement('button');b.className='copy';b.textContent='Kopieren';b.onclick=async()=>{try{await navigator.clipboard.writeText(x[k]);msg('Kopiert.')}catch{msg('Kopieren nicht verfügbar.')}};title.textContent=keys[k];p.textContent=x[k];heading.className='card-heading';heading.append(title,b);card.append(heading,p);root.append(card)}}function editor(x){editing=x?.id||null;$('fields').replaceChildren();for(const [k,v] of Object.entries(keys)){const l=document.createElement('label'),e=document.createElement(k==='name'?'input':'textarea');l.textContent=v;e.name=k;e.value=x?.[k]||'';e.required=k==='name';l.append(e);$('fields').append(l)}$('editor').hidden=false;$('editor').scrollIntoView()}function valid(data){if(data.version!==1||!Array.isArray(data.manufacturers))throw Error('Ungültiges Datenbankformat');const ids=new Set();return data.manufacturers.map(x=>{if(typeof x.id!=='string'||ids.has(x.id)||typeof x.name!=='string'||!x.name.trim())throw Error('Ungültiger Herstellereintrag');ids.add(x.id);const y={id:x.id};for(const k of Object.keys(keys)){if(x[k]!=null&&typeof x[k]!=='string')throw Error('Ungültiges Textfeld');y[k]=x[k]||''}return y})}async function lock(){if(!$('awake').checked||document.hidden){if(wake)await wake.release();wake=null;return}try{if(!wake||wake.released)wake=await navigator.wakeLock.request('screen');$('wakeStatus').textContent='Bildschirm-Wachhaltung aktiv';wake.onrelease=()=>{$('wakeStatus').textContent='Bildschirm-Wachhaltung pausiert'}}catch{$('wakeStatus').textContent='Bildschirm-Wachhaltung nicht verfügbar'}}$('toggle').onclick=()=>{const show=$('settings').hidden;$('settings').hidden=!show;$('home').hidden=show;$('toggle').textContent=show?'← Startseite':'⚙ Einstellungen';$('toggle').setAttribute('aria-expanded',String(show));lock()};$('search').oninput=refresh;$('pick').onchange=render;$('add').onclick=()=>editor();$('edit').onclick=()=>{const x=items.find(a=>a.id===$('editpick').value);if(x)editor(x)};$('cancel').onclick=()=>$('editor').hidden=true;$('editor').onsubmit=async e=>{e.preventDefault();const x=Object.fromEntries(new FormData(e.target));x.name=x.name.trim();if(!x.name)return;x.id=editing||crypto.randomUUID();try{await save([...items.filter(a=>a.id!==x.id),x]);$('editor').hidden=true;msg('Gespeichert.')}catch(err){msg(err.message)}};$('remove').onclick=async()=>{const x=items.find(a=>a.id===$('editpick').value);if(x&&confirm(x.name+' löschen?'))try{await save(items.filter(a=>a.id!==x.id));msg('Gelöscht.')}catch(e){msg(e.message)}};$('import').onclick=()=>$('file').click();$('file').onchange=async()=>{try{const next=valid(JSON.parse(await $('file').files[0].text()));if(confirm('Lokale Datenbank durch '+next.length+' Hersteller ersetzen?')){await save(next);msg('Import erfolgreich.')}}catch(e){msg('Import fehlgeschlagen: '+e.message)}finally{$('file').value=''}};$('backup').onclick=()=>{const u=URL.createObjectURL(new Blob([JSON.stringify({version:1,manufacturers:items},null,2)],{type:'application/json'}));const a=document.createElement('a');a.href=u;a.download='ServiceGuide-Sicherung.json';a.click();setTimeout(()=>URL.revokeObjectURL(u),3000)};$('theme').onchange=()=>{document.documentElement.dataset.theme=$('theme').value;localStorage.setItem('sg-theme',$('theme').value)};$('awake').onchange=()=>{localStorage.setItem('sg-awake',String($('awake').checked));lock()};document.addEventListener('visibilitychange',lock);document.addEventListener('pointerdown',lock,{once:true});(async()=>{try{db=await openDB();items=await read();refresh();$('theme').value=localStorage.getItem('sg-theme')||'auto';document.documentElement.dataset.theme=$('theme').value;$('awake').checked=localStorage.getItem('sg-awake')!=='false';lock();if('serviceWorker'in navigator)await navigator.serviceWorker.register('./sw.js')}catch(e){msg('Startfehler: '+e.message)}})();
