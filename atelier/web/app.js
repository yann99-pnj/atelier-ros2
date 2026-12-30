import RFB from '/novnc/core/rfb.js';
const $=i=>document.getElementById(i),h=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const WS=(location.protocol==='https:'?'wss://':'ws://')+location.host;
const lire=(k,d)=>{try{return localStorage.getItem('atelier-'+k)??d}catch{return d}},garder=(k,v)=>{try{localStorage.setItem('atelier-'+k,v)}catch{}};
// ---------- Terminaux ----------
const T=new Map();let actif=null;
function ouvrir(i){if(T.has(i))return T.get(i);const div=document.createElement('div');div.className='term';$('terms').append(div);
const x=new Terminal({fontFamily:"'JetBrains Mono',Consolas,monospace",fontSize:14,scrollback:4000,theme:{background:'#0f2027',foreground:'#e4f1f4',cursor:'#ffb057'}}),fit=new FitAddon.FitAddon();x.loadAddon(fit);x.open(div);
const t={i,x,fit,div,ws:null,file:[],mort:false};T.set(i,t);
x.attachCustomKeyEventHandler(e=>{if(e.type!=='keydown'||!e.ctrlKey)return true;if(e.key.toLowerCase()==='c'&&x.hasSelection()){navigator.clipboard?.writeText(x.getSelection());x.clearSelection();e.preventDefault();return false}return e.key.toLowerCase()!=='v'});
x.onData(d=>envoyer(t,{e:d}));x.onResize(({cols,rows})=>envoyer(t,{t:[cols,rows]}));lier(t);return t}
function lier(t){const ws=t.ws=new WebSocket(`${WS}/ws/term/${t.i}`);ws.binaryType='arraybuffer';let premier=true;
ws.onopen=()=>{ajuster(t);envoyer(t,{t:[t.x.cols,t.x.rows]})};
ws.onmessage=e=>{if(premier){premier=false;t.x.reset();t.x.write(new Uint8Array(e.data));setTimeout(()=>{t.file.splice(0).forEach(o=>envoyer(t,o))},e.data.byteLength?50:900);t.pret=true;return}t.x.write(new Uint8Array(e.data))};
ws.onclose=()=>{t.pret=false;if(T.get(t.i)===t)setTimeout(()=>T.get(t.i)===t&&lier(t),2500)}}
const envoyer=(t,o)=>{if(t.ws?.readyState===1&&(t.pret||o.t))t.ws.send(JSON.stringify(o));};
const ajuster=t=>{if(!t.div.hidden)try{t.fit.fit()}catch{}};
function montrer(i){const t=ouvrir(i);actif=i;T.forEach(u=>u.div.hidden=u.i!==i);onglets();ajuster(t);t.x.focus();garder('terms',JSON.stringify([...T.keys()].sort()));return t}
const onglets=()=>{$('ongletsTerm').innerHTML=[...T.keys()].sort((a,b)=>a-b).map(i=>`<button role=tab data-term=${i} aria-selected=${i===actif}>Terminal ${i}</button>`).join('')};
$('ongletsTerm').onclick=e=>{const b=e.target.closest('button');if(b)montrer(+b.dataset.term)};
$('plus').onclick=()=>{let i=1;while(T.has(i))i++;if(i<=8)montrer(i)};
$('stop').onclick=()=>{const t=T.get(actif);envoyer(t,{e:'\x03'});t.x.focus()};
const nettoyer=async()=>{const b=$('toutStop');b.disabled=true;b.textContent='Arrêt en cours…';try{await fetch('/api/nettoyer',{method:'POST'})}catch{}b.disabled=false;b.textContent='Tout arrêter'};$('toutStop').onclick=nettoyer;
$('fermer').onclick=async()=>{const t=T.get(actif);T.delete(actif);t.ws.close();t.x.dispose();t.div.remove();await fetch('/api/term/'+t.i,{method:'DELETE'});montrer([...T.keys()][0]||1)};
// Ctrl + C d'abord : le terminal est libéré si un programme y tournait encore (sauf suite d'installation)
const executer=(i,c)=>{const t=montrer(i),va=()=>{if(t.ws?.readyState===1&&t.pret)envoyer(t,{e:c+'\r'});else t.file.push({e:c+'\r'})};if(t.pret&&!/^(cd|construire|rosdep)/.test(c)){envoyer(t,{e:'\x03'});setTimeout(va,400)}else va()};
// ---------- Vues ----------
const INFO={bureau:'Les fenêtres se déplacent comme sur un PC. Clic droit sur le fond : menu.',graphe:'Clique sur un topic pour lire son dernier message.',fichiers:''};
function vue(v){document.querySelectorAll('[data-vue]').forEach(b=>b.setAttribute('aria-selected',b.dataset.vue===v));for(const x of['bureau','graphe','fichiers'])$('v-'+x).hidden=x!==v;garder('vue',v);
if(v==='graphe')dessiner(true);if(v==='fichiers'){lister();ed?.resize()}
$('infoVue').textContent=INFO[v]}
document.querySelectorAll('[data-vue]').forEach(b=>b.onclick=()=>vue(b.dataset.vue));
// ---------- Bureau ----------
let rfb;function bureau(){$('ecran').textContent='';rfb=new RFB($('ecran'),WS+'/ws/vnc',{});rfb.scaleViewport=true;rfb.background='#24405a';rfb.addEventListener('disconnect',()=>setTimeout(bureau,2500))}
// ---------- Graphe ----------
let tout=false,G={noeuds:[],topics:{},pub:[],sub:[]},vu='';
const CACHE=/^\/(rosout|parameter_events)$|\/transition_event$|\/bond$/;
async function rafraichir(){try{const r=await fetch('/api/graphe');G=await r.json();if(!$('v-graphe').hidden)dessiner()}catch{}setTimeout(rafraichir,1200)}
function dessiner(force){const cle=JSON.stringify(G);if(cle===vu&&!force)return;vu=cle;
if(!G.noeuds.length){$('toile').innerHTML='<p>Aucun nœud ne tourne. Lance une étape de la leçon : ses nœuds et ses topics apparaîtront ici en une ou deux secondes.</p>';return}
let pub=G.pub.filter(x=>!CACHE.test(x[1])),sub=G.sub.filter(x=>!CACHE.test(x[0]));
// Au-delà de 12 topics, on ne garde que ceux qui relient vraiment deux nœuds, sans l'horloge
const P=new Set(pub.map(x=>x[1])),Q=new Set(sub.map(x=>x[0])),nb=new Set([...P,...Q]).size;let caches=0;
if(nb>12&&!tout){const ok=t=>P.has(t)&&Q.has(t)&&t!=='/clock'&&!t.includes('/_action/');pub=pub.filter(x=>ok(x[1]));sub=sub.filter(x=>ok(x[0]));caches=nb-new Set(pub.map(x=>x[1])).size}
const tp=[...new Set([...pub.map(x=>x[1]),...sub.map(x=>x[0])])].sort();
const lie=new Set([...pub.map(x=>x[0]),...sub.map(x=>x[1])]);const A=[...new Set(pub.map(x=>x[0]))].sort(),C=[...new Set(sub.map(x=>x[1]))].sort(),seuls=G.noeuds.filter(n=>!lie.has(n));A.push(...seuls);
// chaque colonne est triée selon la position moyenne de ses voisins, pour limiter les croisements
const moy=(l,f)=>l.length?l.reduce((a,b)=>a+f(b),0)/l.length:1e9;for(let k=0;k<3;k++){tp.sort((a,b)=>moy(pub.filter(x=>x[1]===a),x=>A.indexOf(x[0]))-moy(pub.filter(x=>x[1]===b),x=>A.indexOf(x[0])));A.sort((a,b)=>moy(pub.filter(x=>x[0]===a),x=>tp.indexOf(x[1]))-moy(pub.filter(x=>x[0]===b),x=>tp.indexOf(x[1])));C.sort((a,b)=>moy(sub.filter(x=>x[1]===a),x=>tp.indexOf(x[0]))-moy(sub.filter(x=>x[1]===b),x=>tp.indexOf(x[0])))}
const W=230,X=[16,340,664],pas=42,H=Math.max(A.length,tp.length,C.length)*pas+70,y=(l,i)=>52+i*pas,cour=(t,n=27)=>t.length>n?'…'+t.slice(-n+1):t;
const bloc=(l,k,x)=>l.map((n,i)=>`<g class="${k}" data-id="${h(n)}" ${k==='t'?'tabindex=0 role=button':''}><title>${h(n)}</title><rect x=${x} y=${y(l,i)} width=${W} height=34 rx=${k==='t'?17:5} /><text x=${x+W/2} y=${y(l,i)+22} text-anchor=middle>${h(cour(n))}</text></g>`).join('');
const fil=(x1,y1,x2,y2,a,b)=>`<path data-a="${h(a)}" data-b="${h(b)}" marker-end="url(#f)" d="M${x1} ${y1}C${x1+45} ${y1} ${x2-50} ${y2} ${x2-3} ${y2}"/>`;
$('toile').innerHTML=`${nb>12?`<div class=tri><label><input type=checkbox id=tout ${tout?'checked':''}> Tout afficher</label> ${caches?`${caches} topics masqués : l’horloge, le détail des actions et ceux qui ne relient rien.`:''}</div>`:''}<svg width=910 height=${H} role=img aria-label="${A.length} nœuds qui publient, ${tp.length} topics, ${C.length} nœuds qui écoutent"><defs><marker id=f viewBox="0 0 10 10" refX=9 refY=5 markerWidth=7 markerHeight=7 orient=auto><path d="M0 0L10 5L0 10z" style="fill:#8aa0a9;stroke:none"/></marker></defs>
<text class=co x=${X[0]} y=28>Nœuds qui publient</text><text class=co x=${X[1]} y=28>Topics</text><text class=co x=${X[2]} y=28>Nœuds qui écoutent</text>
${pub.map(([n,t])=>fil(X[0]+W,y(A,A.indexOf(n))+17,X[1],y(tp,tp.indexOf(t))+17,n,t)).join('')}${sub.map(([t,n])=>fil(X[1]+W,y(tp,tp.indexOf(t))+17,X[2],y(C,C.indexOf(n))+17,t,n)).join('')}${bloc(A,'n',X[0])}${bloc(tp,'t',X[1])}${bloc(C,'n',X[2])}</svg>`}
$('toile').onmouseover=e=>{const g=e.target.closest('g[data-id]'),id=g?.dataset.id;document.querySelectorAll('#toile path[data-a]').forEach(p=>p.classList.toggle('eteint',!!id&&p.dataset.a!==id&&p.dataset.b!==id))};
const lireTopic=async t=>{$('detail').innerHTML=`<h2>${h(t)}</h2><p>Type : <code>${h(G.topics[t]||'?')}</code></p><p>J’attends un message…</p>`;let m='';try{m=(await(await fetch('/api/message?topic='+encodeURIComponent(t))).json()).texte}catch{}$('detail').innerHTML=`<h2>${h(t)}</h2><p>Type : <code>${h(G.topics[t]||'?')}</code></p>${m?`<pre>${h(m)}</pre>`:'<p>Aucun message en 8 secondes. Le topic existe, mais personne n’y publie en ce moment.</p>'}<button type=button data-relire="${h(t)}">Relire</button>`};
$('toile').onclick=e=>{const g=e.target.closest('g.t');if(g)lireTopic(g.dataset.id)};$('toile').onchange=e=>{if(e.target.id==='tout'){tout=e.target.checked;dessiner(true)}};$('toile').onkeydown=e=>{if(e.key==='Enter'){const g=e.target.closest('g.t');if(g)lireTopic(g.dataset.id)}};
$('detail').onclick=e=>{const t=e.target.dataset.relire;if(t)lireTopic(t)};
// ---------- Fichiers ----------
let ed,F=[],ouvert=null,sale=false;ace.config.set('basePath','/web/lib');
const MODE={py:'python',xml:'xml',xacro:'xml',urdf:'xml',sdf:'xml',world:'xml',yaml:'yaml',yml:'yaml',rviz:'yaml',md:'markdown',cpp:'c_cpp',hpp:'c_cpp',h:'c_cpp',c:'c_cpp',sh:'sh'};
async function lister(){F=await(await fetch('/api/fichiers')).json();arbre()}
function arbre(){const q=$('filtre').value.toLowerCase(),d={};F.filter(f=>f.toLowerCase().includes(q)).forEach(f=>{const i=f.lastIndexOf('/');(d[f.slice(0,i)]||=[]).push(f)});$('arbre').innerHTML=Object.entries(d).map(([k,v])=>`<b>${h(k)}</b>${v.map(f=>`<button type=button data-f="${h(f)}" aria-current=${f===ouvert}>${h(f.split('/').pop())}</button>`).join('')}`).join('')||'<p>Aucun fichier. Crée un paquet avec la leçon 6, ou clique sur « Nouveau fichier ».</p>'}
$('filtre').oninput=arbre;$('arbre').onclick=e=>{const f=e.target.dataset.f;if(f)ouvrirFichier(f)};
const titre=()=>{$('nomFichier').textContent=ouvert?ouvert+(sale?' (non enregistré)':''):'Choisis un fichier à gauche.';$('enregistrer').disabled=!sale};
async function ouvrirFichier(f){if(f===ouvert)return;if(sale)await sauver();const r=await fetch('/api/fichier?f='+encodeURIComponent(f));if(!r.ok){$('nomFichier').textContent=`${f} n’existe pas encore. Fais d’abord l’étape qui le crée.`;return}
if(!ed){ed=ace.edit('editeur',{theme:'ace/theme/textmate',fontSize:14,fontFamily:"'JetBrains Mono',Consolas,monospace",tabSize:4,useSoftTabs:true,useWorker:false,showPrintMargin:false});ed.on('change',()=>{if(!ed.muet){sale=true;titre()}});ed.commands.addCommand({name:'s',bindKey:{win:'Ctrl-S',mac:'Command-S'},exec:sauver})}
ed.muet=true;ed.session.setMode('ace/mode/'+(MODE[f.split('.').pop()]||'text'));ed.setValue((await r.json()).texte,-1);ed.session.getUndoManager().reset();ed.muet=false;ouvert=f;sale=false;titre();arbre()}
async function sauver(){if(!ouvert||!sale)return;const r=await fetch('/api/fichier?f='+encodeURIComponent(ouvert),{method:'PUT',body:JSON.stringify({texte:ed.getValue()})});if(r.ok){sale=false;titre()}else $('nomFichier').textContent='Enregistrement impossible. Garde une copie de ton texte.'}
$('enregistrer').onclick=sauver;addEventListener('beforeunload',e=>{if(sale)e.preventDefault()});
$('nouveau').onclick=()=>{const b=$('nouveau'),i=document.createElement('input');i.type='text';i.placeholder='paquet/dossier/nom.py';i.setAttribute('aria-label','Chemin du nouveau fichier');i.style.cssText='padding:6px 10px;width:100%';b.replaceWith(i);i.focus();const fin=()=>i.isConnected&&i.replaceWith(b);i.onblur=fin;i.onkeydown=async e=>{if(e.key==='Escape')fin();if(e.key==='Enter'&&i.value.trim()){const f=i.value.trim();if(!F.includes(f)){const r=await fetch('/api/fichier?f='+encodeURIComponent(f),{method:'PUT',body:JSON.stringify({texte:''})});if(!r.ok){$('nomFichier').textContent='Nom refusé. Utilise une extension comme .py, .yaml ou .xacro.';return fin()}}fin();await lister();ouvrirFichier(f)}}};
// ---------- Workspaces ----------
const montrerWs=o=>{$('wsListe').innerHTML=o.liste.map(w=>`<option value="${h(w)}" ${w===o.actif?'selected':''}>${h(w)}${w==='ros2_ws'?' (exemples)':''}</option>`).join('');INFO.fichiers='Dossier '+o.actif+'/src';if(!$('v-fichiers').hidden)$('infoVue').textContent=INFO.fichiers};
async function choisirWs(nom,creer){if(sale)await sauver();const r=await fetch('/api/workspaces',{method:'POST',body:JSON.stringify({nom,creer})}),o=await r.json();$('wsErr').textContent=o.erreur||'';if(!r.ok)return false;montrerWs(o);
ouvert=null;sale=false;if(ed){ed.muet=true;ed.setValue('');ed.muet=false}titre();await lister();const t=T.get(actif);if(t?.pret)envoyer(t,{e:'\r'});return true} // Entrée : le terminal affiché rejoint le nouveau workspace
$('wsListe').onchange=e=>choisirWs(e.target.value);
$('wsNouveau').onclick=()=>{$('wsNouveau').hidden=true;$('wsCreer').hidden=false;$('wsNom').focus()};
const finWs=()=>{$('wsNouveau').hidden=false;$('wsCreer').hidden=true;$('wsNom').value=''};
$('wsNom').onkeydown=e=>{if(e.key==='Escape'){$('wsErr').textContent='';finWs()}};$('wsNom').oninput=()=>{$('wsErr').textContent=''};
$('ws').onsubmit=async e=>{e.preventDefault();const n=$('wsNom').value.trim();if(!n){$('wsErr').textContent='Écris un nom, par exemple hrc_ws.';return}if(await choisirWs(n,true)){finWs();vue('fichiers')}};
fetch('/api/workspaces').then(r=>r.json()).then(montrerWs);
// ---------- Leçons ----------
$('choixLecon').innerHTML=LECONS.map((l,i)=>`<option value=${i}>${i+1}. ${h(l.t)}</option>`).join('');
const NV={bureau:'Voir le bureau',graphe:'Voir le graphe',fichiers:'Voir le fichier'};
function lecon(i){const l=LECONS[i];garder('lecon',i);$('choixLecon').value=i;$('lecon').innerHTML=`<h1>${h(l.t)}</h1><p class=pq><b>Pourquoi ?</b> ${l.p}</p><ol class=pas>${l.e.map((e,k)=>`<li><p>${e[0]}</p>${e[1]?`<code class=cmd>${h(e[1])}</code>`:''}<div class=rang>${e[1]?`<button type=button class=lance data-e=${k}>Lancer dans le terminal ${e[2]}</button>`:''}${e[3]?`<button type=button data-v=${k}>${e[3]==='fichiers'?(e[4]?NV.fichiers:'Voir les fichiers'):NV[e[3]]}</button>`:''}</div></li>`).join('')}</ol>${LECONS[i+1]?`<button type=button data-suite=${i+1}>Leçon suivante : ${h(LECONS[i+1].t)}</button>`:''}`;$('lecons').scrollTop=0}
$('choixLecon').onchange=e=>lecon(+e.target.value);
$('lecon').onclick=async e=>{const d=e.target.dataset,l=LECONS[$('choixLecon').value];if(d.suite)return lecon(+d.suite);const k=d.e??d.v;if(k==null)return;const s=l.e[k];if(s[3]){vue(s[3]);if(s[4]){await ouvrirFichier(s[4])}}if(d.e!=null){if(s[1].includes('.launch.py')&&s[1].includes('atelier_demo')){e.target.disabled=true;await nettoyer();e.target.disabled=false}executer(s[2],s[1])}};
$('voirLecons').onclick=()=>{const v=$('lecons').toggleAttribute('hidden');$('voirLecons').setAttribute('aria-pressed',!v);ajuster(T.get(actif))};
$('grand').onclick=()=>{const g=document.body.classList.toggle('grand');$('grand').textContent=g?'Réduire':'Agrandir';$('grand').setAttribute('aria-pressed',g);dispatchEvent(new Event('resize'));ed?.resize()};
// ---------- Taille des terminaux ----------
const hauteur=p=>{p=Math.max(90,Math.min($('travail').clientHeight-260,p));$('terms').style.height=p+'px';ajuster(T.get(actif));ed?.resize()};
$('poignee').onpointerdown=e=>{e.preventDefault();$('poignee').setPointerCapture(e.pointerId);const y=e.clientY,d=$('terms').clientHeight;$('poignee').onpointermove=m=>hauteur(d+y-m.clientY);$('poignee').onpointerup=()=>$('poignee').onpointermove=null};
$('poignee').onkeydown=e=>{const s={ArrowUp:30,ArrowDown:-30}[e.key];if(s){e.preventDefault();hauteur($('terms').clientHeight+s)}};
addEventListener('resize',()=>T.forEach(ajuster));
async function etat(){try{const s=await(await fetch('/api/etat')).json();$('bureauVide').hidden=s.fenetres;$('etat').textContent=(s.charge>1.5?'Machine très chargée : ferme ce qui ne sert pas. ':'')+`${s.disque_libre_go} Go libres`}catch{$('etat').textContent='Connexion perdue. Rouvre le codespace, puis recharge cette page.'}setTimeout(etat,3000)}
// ---------- Départ ----------
let ts=[1];try{ts=JSON.parse(lire('terms','[1]'))}catch{}ts.forEach(ouvrir);montrer(ts[0]||1);lecon(Math.min(+lire('lecon',0)||0,LECONS.length-1));vue(lire('vue','bureau'));bureau();rafraichir();etat();
document.fonts?.ready.then(()=>T.forEach(ajuster));
