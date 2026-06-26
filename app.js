// ════════════════════════════════════════════════
//  PROTECTION — PBKDF2 + ANTI BRUTE-FORCE
// ════════════════════════════════════════════════

const PWD_HASH  = 'a1da52886f279a8b7aee3f64c1a456937202246ec55464fefd2065e48e6b57e0';
const PWD_SALT  = 'calc-immo-sel-2026';
const PWD_ITER  = 100000;
const DUREE_MS  = 7 * 24 * 60 * 60 * 1000;
const MAX_OPENS = 5;
const MAX_FAILS = 3;
const LOCK_MS   = 10 * 60 * 1000;

let _expireTs = 0;

// ── PBKDF2 ──
async function pbkdf2Hash(password){
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey('raw', enc.encode(password), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits(
    { name:'PBKDF2', salt:enc.encode(PWD_SALT), iterations:PWD_ITER, hash:'SHA-256' },
    key, 256
  );
  return Array.from(new Uint8Array(bits)).map(b=>b.toString(16).padStart(2,'0')).join('');
}

// ── Ouvertures ──
function getOpens(){
  try{ const a=JSON.parse(localStorage.getItem('calc_opens')||'[]'); return a.filter(t=>t>Date.now()-86400000); }catch(e){return [];}
}
function recordOpen(){
  try{ const a=getOpens(); a.push(Date.now()); localStorage.setItem('calc_opens',JSON.stringify(a)); }catch(e){}
}
function opensLeft(){ return Math.max(0, MAX_OPENS - getOpens().length); }

// ── Brute-force ──
function getFS(){ try{ return JSON.parse(sessionStorage.getItem('calc_fails')||'{"c":0,"u":0}'); }catch(e){return{c:0,u:0};} }
function saveFS(s){ try{ sessionStorage.setItem('calc_fails',JSON.stringify(s)); }catch(e){} }

// ── Countdown badge header ──
function pad2(n){ return String(n).padStart(2,'0'); }
function tickCountdown(){
  const left = _expireTs - Date.now();
  if(left <= 0){ _showExpired(); return; }
  const h=pad2(Math.floor(left/3600000)), m=pad2(Math.floor(left%3600000/60000)), s=pad2(Math.floor(left%60000/1000));
  const at=document.getElementById('app-timer'), atx=document.getElementById('app-timer-txt');
  if(at && atx){
    at.style.display='flex'; atx.textContent=h+':'+m+':'+s+' restant';
    const u=left<86400000;
    at.style.background=u?'rgba(255,82,82,0.12)':'rgba(108,99,255,0.1)';
    at.style.borderColor=u?'rgba(255,82,82,0.35)':'rgba(108,99,255,0.25)';
    at.style.color=u?'#fca5a5':'#a5b4fc';
    const d=document.querySelector('.app-timer-dot');
    if(d){d.style.background=u?'#f87171':'#6c63ff';d.style.boxShadow=u?'0 0 6px #f87171':'0 0 6px #6c63ff';}
  }
  setTimeout(tickCountdown, 1000);
}

// ── Affichages ──
function _setBox(h){ document.getElementById('lock-box-content').innerHTML=h; }

function _showExpired(){
  document.getElementById('lock-overlay').classList.remove('hidden');
  const d=new Date(_expireTs).toLocaleDateString('fr-FR',{day:'numeric',month:'long',year:'numeric'});
  _setBox(`<div style="font-size:3rem;margin-bottom:20px">⏰</div>
    <div style="font-size:1.35rem;font-weight:800;color:#ff5252;margin-bottom:10px">Accès expiré</div>
    <div style="font-size:0.84rem;color:#9096b8;line-height:1.8">Ton accès de 7 jours est terminé.<br>
    Il a expiré le <strong style="color:#e8eaf6">${d}</strong>.</div>
    <div style="margin-top:20px;font-size:2.2rem">🔒</div>`);
}

function _showRateLimit(){
  const oldest=Math.min(...getOpens());
  const r=new Date(oldest+86400000).toLocaleTimeString('fr-FR',{hour:'2-digit',minute:'2-digit'});
  _setBox(`<div style="font-size:3rem;margin-bottom:16px">🚫</div>
    <div style="font-size:1.2rem;font-weight:800;color:#f87171;margin-bottom:8px">Limite atteinte</div>
    <div style="font-size:0.82rem;color:#9096b8;line-height:1.8">
    Tu as utilisé tes <strong style="color:#e8eaf6">${MAX_OPENS} ouvertures</strong> du jour.<br>
    Accès disponible à nouveau à <strong style="color:#a5b4fc">${r}</strong>.</div>
    <div style="margin-top:20px;font-size:2rem">⏳</div>`);
}

function _showLockout(untilTs){
  _setBox(`<div style="font-size:3rem;margin-bottom:16px">🛑</div>
    <div style="font-size:1.2rem;font-weight:800;color:#f87171;margin-bottom:8px">Trop de tentatives</div>
    <div style="font-size:0.82rem;color:#9096b8;margin-bottom:8px">Accès bloqué <strong style="color:#e8eaf6">10 minutes</strong>.</div>
    <div class="lockout-timer" id="lk-cd">--:--</div>
    <div style="font-size:0.72rem;color:#48527a">Réessaie après le délai.</div>`);
  (function tick(){
    const left=untilTs-Date.now();
    if(left<=0){ saveFS({c:0,u:0}); _showLoginForm(); return; }
    const el=document.getElementById('lk-cd');
    if(el) el.textContent=pad2(Math.floor(left/60000))+':'+pad2(Math.floor(left%60000/1000));
    setTimeout(tick,1000);
  })();
}

function _showLoginForm(){
  let info='';
  if(_expireTs>Date.now()){
    const left=opensLeft();
    info='Expire le '+new Date(_expireTs).toLocaleDateString('fr-FR',{day:'numeric',month:'long',year:'numeric'});
    if(left<MAX_OPENS) info+=` · ${left} ouverture${left>1?'s':''} restante${left>1?'s':''} aujourd'hui`;
  }
  _setBox(`<div class="lock-icon">🔐</div>
    <div class="lock-title">Accès restreint</div>
    <div class="lock-sub">Outil privé · <strong style="color:#a5b4fc">7 jours</strong> d'accès · <strong style="color:#a5b4fc">5 ouvertures</strong>/jour</div>
    <input class="lock-input" type="password" id="lock-pwd" placeholder="Mot de passe" onkeydown="if(event.key==='Enter')checkPwd()">
    <button class="lock-btn" id="lock-btn" onclick="checkPwd()">Accéder →</button>
    <div class="lock-error" id="lock-err"></div>
    <div class="lock-expire-info">${info}</div>`);
  setTimeout(()=>{ const i=document.getElementById('lock-pwd'); if(i) i.focus(); },80);
}

(function initLock(){
  const overlay=document.getElementById('lock-overlay');
  const now=Date.now();

  // Session active ?
  try{
    if(sessionStorage.getItem('calc_auth')==='USER'){
      const e=parseInt(localStorage.getItem('calc_expire_v3')||'0');
      if(e && now>=e){ _expireTs=e; _showExpired(); return; }
      if(e){ overlay.classList.add('hidden'); _expireTs=e; tickCountdown(); return; }
    }
  }catch(e2){}

  // Expiration déjà enregistrée ?
  try{
    const saved=parseInt(localStorage.getItem('calc_expire_v3')||'0');
    if(saved && now>=saved){ _expireTs=saved; _showExpired(); return; }
    if(saved) _expireTs=saved;
  }catch(e){}

  // Limite ouvertures ?
  if(_expireTs && opensLeft()===0){ _showRateLimit(); return; }

  // Blocage brute-force ?
  const fs=getFS();
  if(fs.u>now){ _showLockout(fs.u); return; }

  _showLoginForm();
})();

async function checkPwd(){
  const input=document.getElementById('lock-pwd');
  const errEl=document.getElementById('lock-err');
  const btn=document.getElementById('lock-btn');
  if(!input||!input.value.trim()) return;

  const fs=getFS();
  if(fs.u>Date.now()){ _showLockout(fs.u); return; }

  if(btn){ btn.disabled=true; btn.innerHTML='<span class="lock-btn-spinner"></span>Vérification…'; }

  try{
    const h=await pbkdf2Hash(input.value.trim());
    if(h===PWD_HASH){
      saveFS({c:0,u:0});
      const now=Date.now();
      let expTs=parseInt(localStorage.getItem('calc_expire_v3')||'0');
      if(!expTs||expTs<=now){ expTs=now+DUREE_MS; localStorage.setItem('calc_expire_v3',expTs.toString()); }
      _expireTs=expTs;
      if(opensLeft()===0){ _showRateLimit(); return; }
      recordOpen();
      try{ sessionStorage.setItem('calc_auth','USER'); }catch(e){}
      document.getElementById('lock-overlay').classList.add('hidden');
      tickCountdown();
    } else {
      const newC=(fs.c||0)+1;
      if(newC>=MAX_FAILS){
        const until=Date.now()+LOCK_MS; saveFS({c:0,u:until}); _showLockout(until);
      } else {
        saveFS({c:newC,u:0});
        const r=MAX_FAILS-newC;
        if(errEl) errEl.textContent=`❌ Mot de passe incorrect — ${r} tentative${r>1?'s':''} restante${r>1?'s':''}`;
        input.value=''; input.focus();
        input.style.borderColor='#ff5252';
        setTimeout(()=>{ input.style.borderColor=''; },1200);
        if(btn){ btn.disabled=false; btn.innerHTML='Accéder →'; }
      }
    }
  }catch(e){
    if(errEl) errEl.textContent='⚠️ Erreur, réessaie.';
    if(btn){ btn.disabled=false; btn.innerHTML='Accéder →'; }
  }
}

// ════════════════════════════════════════════════
//  CORE CALCULATION ENGINE
// ════════════════════════════════════════════════
let state = {};
let charts = {};

function g(id)  { return parseFloat(document.getElementById(id).value) || 0; }
function gs(id) { return parseInt(document.getElementById(id).value)   || 0; }
function fmt(n, dec=0) {
  if (n == null || isNaN(n)) return '—';
  return new Intl.NumberFormat('fr-FR', { minimumFractionDigits: dec, maximumFractionDigits: dec }).format(n);
}
function fmtE(n, dec=0)  { return fmt(n, dec) + ' €'; }
function fmtPct(n, dec=1){ return fmt(n*100, dec) + ' %'; }

function recalcAll() { calcState(); updateCalcFields(); renderPret(); renderCashflow(); renderLongTerme(); renderFiscalite(); renderResume(); }

function calcState() {
  const s = {};
  s.prixAchat      = g('prixAchat');
  s.surface        = g('surface');
  s.tauxNotaire    = g('tauxNotaire') / 100;
  s.travaux        = g('travaux');
  s.apport         = g('apport');
  s.tauxInteret    = g('tauxInteret') / 100;
  s.tauxAssurance  = g('tauxAssurance') / 100;
  s.dureePret      = g('dureePret');
  s.differe        = g('differe');
  s.typeDiffere    = gs('typeDiffere');
  s.loyer          = g('loyer');
  s.vacance        = g('vacance') / 100;
  s.gestion        = g('gestion') / 100;
  s.gli            = g('gli') / 100;
  s.taxeFonciere   = g('taxeFonciere');
  s.chargesCopro   = g('chargesCopro');
  s.assurancePno   = g('assurancePno');
  s.provisionTravaux = g('provisionTravaux');
  s.tmi            = g('tmi') / 100;
  s.ps             = g('ps') / 100;
  s.tauxGlobal     = s.tmi + s.ps;
  s.regimeFiscal   = gs('regimeFiscal');
  s.inflation      = g('inflation') / 100;
  s.revalLoyer     = g('revalLoyer') / 100;
  s.plusvalue      = g('plusvalue') / 100;
  s.revalCharges   = g('revalCharges') / 100;
  s.horizon        = Math.min(30, Math.max(1, gs('horizon')));
  s.fraisRevente   = g('fraisRevente') / 100;

  s.fraisNotaire   = s.prixAchat * s.tauxNotaire;
  s.coutTotal      = s.prixAchat + s.fraisNotaire + s.travaux;
  s.prixM2         = s.surface > 0 ? s.prixAchat / s.surface : 0;
  s.emprunt        = Math.max(0, s.coutTotal - s.apport);

  const tm = Math.pow(1 + s.tauxInteret, 1/12) - 1;
  s.tauxMensuel        = tm;
  const assurMens      = s.emprunt * s.tauxAssurance / 12;
  s.assuranceMensuelle = assurMens;
  const mD = Math.round(s.differe * 12);
  const mT = Math.round(s.dureePret * 12);
  const mR = mT - mD;
  s.moisDiffere = mD; s.moisRemb = mR; s.moisTotal = mT;

  let cap = s.emprunt;
  const amort = [];
  for (let m = 1; m <= mD; m++) {
    const interets = cap * tm;
    if (s.typeDiffere === 1) cap += interets;
    amort.push({ mois:m, phase: s.typeDiffere===1?'Différé total':'Différé partiel', mensHA: s.typeDiffere===2?interets:0, capitalRemb:0, interets, assurance:assurMens, capitalRestant:cap, cumulCapital:0 });
  }
  s.capitalDebRemb = cap;

  let mensRemb = 0;
  if (mR > 0 && tm > 0) mensRemb = cap * tm / (1 - Math.pow(1+tm, -mR));
  else if (mR > 0) mensRemb = cap / mR;
  s.mensRemb = mensRemb;

  const mensDiffereTotal = (s.typeDiffere===2 ? s.emprunt*tm : 0) + assurMens;
  s.mensDiffereTotal = mensDiffereTotal;
  s.mensRembTotal    = mensRemb + assurMens;

  let cumulCap = 0;
  for (let m = mD+1; m <= mT; m++) {
    const interets = cap * tm;
    const capitalRemb = mensRemb - interets;
    cap = Math.max(0, cap - capitalRemb);
    cumulCap += capitalRemb;
    amort.push({ mois:m, phase:'Remboursement', mensHA:mensRemb, capitalRemb, interets, assurance:assurMens, capitalRestant:cap, cumulCapital:cumulCap });
  }
  s.amort = amort;
  s.totalPaye    = amort.reduce((a,r) => a + r.mensHA + r.assurance, 0);
  s.coutCredit   = s.totalPaye - s.emprunt;
  s.coutInterets = amort.reduce((a,r) => a + r.interets, 0);

  const loyerEnc = s.loyer * (1 - s.vacance) * (1 - s.gestion - s.gli);
  s.loyerEncaisse     = loyerEnc;
  const chargeMens    = (s.taxeFonciere + s.chargesCopro + s.assurancePno + s.provisionTravaux) / 12;
  s.chargesMensuelles = chargeMens;
  s.loyerNetAvantPret = loyerEnc - chargeMens;
  s.cfDiffere         = s.loyerNetAvantPret - mensDiffereTotal;
  s.cfRemb            = s.loyerNetAvantPret - s.mensRembTotal;
  s.loyerAnnuelEncaisse = loyerEnc * 12;
  s.chargesAnnuelles    = s.taxeFonciere + s.chargesCopro + s.assurancePno + s.provisionTravaux;
  s.resultatFoncier     = s.loyerAnnuelEncaisse - s.chargesAnnuelles;
  s.loyerAnnuelBrut     = s.loyer * 12;

  const chargesDeduct = s.chargesAnnuelles + s.loyerAnnuelBrut * (s.gestion + s.gli);
  s.chargesDeductibles = chargesDeduct;

  const rembRows = amort.filter(r => r.phase==='Remboursement');
  const interetsMoyens = rembRows.length > 0 ? rembRows.reduce((a,r) => a+r.interets, 0) / rembRows.length * 12 : 0;
  s.interetsMoyens = interetsMoyens;

  function calcImpot(regime) {
    let base;
    if (regime===1)      base = s.loyerAnnuelBrut * 0.70;
    else if (regime===2) base = Math.max(0, s.loyerAnnuelBrut - chargesDeduct - interetsMoyens);
    else                 base = s.loyerAnnuelBrut * 0.50;
    return Math.max(0, base * s.tauxGlobal);
  }
  s.impotMicro  = calcImpot(1); s.impotReel = calcImpot(2); s.impotLmnp = calcImpot(3);
  s.impotAnnuel = calcImpot(s.regimeFiscal);
  s.cfAnnuelDiffere = (s.resultatFoncier - s.impotAnnuel) - (mensDiffereTotal * 12);
  s.cfAnnuelRemb    = (s.resultatFoncier - s.impotAnnuel) - (s.mensRembTotal * 12);
  s.rentaBrute  = s.prixAchat > 0 ? (s.loyer*12) / s.prixAchat : 0;
  s.rentaNette  = s.coutTotal > 0 ? s.resultatFoncier / s.coutTotal : 0;
  s.rentaNetNet = s.coutTotal > 0 ? (s.resultatFoncier - s.impotAnnuel) / s.coutTotal : 0;

  const lt = []; let cfCumul = 0;
  for (let yr = 1; yr <= s.horizon; yr++) {
    const fL = Math.pow(1+s.revalLoyer, yr-1);
    const fC = Math.pow(1+s.revalCharges, yr-1);
    const fV = Math.pow(1+s.plusvalue, yr);
    const loyerA = s.loyerAnnuelEncaisse * fL;
    const chargesA = s.chargesAnnuelles * fC;
    const resFond = loyerA - chargesA;
    let baseImpotA;
    if (s.regimeFiscal===1)      baseImpotA = s.loyerAnnuelBrut*fL*0.70;
    else if (s.regimeFiscal===2) baseImpotA = Math.max(0, s.loyerAnnuelBrut*fL - chargesDeduct*fC - interetsMoyens);
    else                         baseImpotA = s.loyerAnnuelBrut*fL*0.50;
    const impotA = Math.max(0, baseImpotA * s.tauxGlobal);
    const resFondNet = resFond - impotA;
    let annuites, phase;
    if (yr <= s.differe)      { annuites = mensDiffereTotal*12; phase='Différé'; }
    else if (yr <= s.dureePret){ annuites = s.mensRembTotal*12; phase='Remboursement'; }
    else                       { annuites = 0; phase='Libéré'; }
    const cfAnnuel = resFondNet - annuites;
    cfCumul += cfAnnuel;
    const lastMonth = Math.min(yr*12, mT);
    const aRow = amort[lastMonth-1];
    const capitalFin = aRow ? aRow.capitalRestant : 0;
    const valeurAppart = s.prixAchat * fV;
    const patrimoineNet = valeurAppart - capitalFin;
    lt.push({ annee:yr, phase, loyerA, chargesA, resFond, impotA, resFondNet, annuites, cfAnnuel, cfCumul, capitalFin, valeurAppart, patrimoineNet });
  }
  s.lt = lt;
  const ltH = lt[s.horizon-1] || lt[lt.length-1];
  if (ltH) {
    s.valeurHorizon = ltH.valeurAppart; s.capitalHorizon = ltH.capitalFin;
    s.cfCumulHorizon = ltH.cfCumul; s.patrimoineHorizon = ltH.patrimoineNet;
    s.prixVenteNet = s.valeurHorizon * (1-s.fraisRevente);
    s.pvBrute = s.prixVenteNet - s.prixAchat;
    s.abattIR = calcAbattIR(s.horizon); s.abattPS = calcAbattPS(s.horizon);
    const pvIR = Math.max(0, s.pvBrute) * (1-s.abattIR);
    const pvPS = Math.max(0, s.pvBrute) * (1-s.abattPS);
    s.impotIR_pv = pvIR * 0.19; s.impotPS_pv = pvPS * s.ps;
    s.impotPV = s.impotIR_pv + s.impotPS_pv;
    s.prixVenteNetImpot = s.prixVenteNet - s.impotPV;
    s.cashNetRevente = s.prixVenteNetImpot - s.capitalHorizon + s.cfCumulHorizon;
    s.gainNet = s.cashNetRevente - s.apport;
    s.multiple = s.apport > 0 ? (s.apport + s.gainNet) / s.apport : 0;
    s.tri = calcTRI(s.apport, lt, s.prixVenteNetImpot, s.capitalHorizon);
  }
  state = s;
}

function calcAbattIR(n) { if(n<6) return 0; if(n>=22) return 1; return (n-5)*0.06; }
function calcAbattPS(n) { if(n<6) return 0; if(n>=30) return 1; if(n>=22) return 0.2475+0.016+(n-22)*0.09; return (n-5)*0.0165; }
function calcTRI(apport, lt, prixVenteNetImpot, capitalHorizon) {
  const cfs = [-apport];
  lt.forEach((r,i) => { cfs.push(i===lt.length-1 ? r.cfAnnuel+prixVenteNetImpot-capitalHorizon : r.cfAnnuel); });
  let r=0.07;
  for(let iter=0;iter<200;iter++){
    let npv=0, d=0;
    cfs.forEach((c,t)=>{ npv+=c/Math.pow(1+r,t); d-=t*c/Math.pow(1+r,t+1); });
    if(Math.abs(d)<1e-12) break;
    const nr=r-npv/d;
    if(Math.abs(nr-r)<1e-9){r=nr;break;}
    r=Math.max(-0.99,Math.min(10,nr));
  }
  return (r>-0.99&&r<5)?r:null;
}

function updateCalcFields() {
  const s=state;
  document.getElementById('c_fraisNotaire').textContent=fmtE(s.fraisNotaire);
  document.getElementById('c_coutTotal').textContent=fmtE(s.coutTotal);
  document.getElementById('c_prixM2').textContent=fmtE(s.prixM2,0)+'/m²';
  document.getElementById('c_emprunt').textContent=fmtE(s.emprunt);
}

function row(label, val, color='', bold=false) {
  const cls = color ? `style="color:var(--${color==='green'?'green':color==='red'?'red':color==='yellow'?'yellow':'accent'})"` : '';
  return `<div class="summary-row"><span class="key">${label}</span><span class="val" ${cls} ${bold?'style="font-size:1rem;font-weight:700;color:var(--text)"':''}>${val}</span></div>`;
}
function progressRow(label,val,max,display){
  const pct=Math.min(100,Math.max(0,(val/max)*100));
  const color=val>max*0.6?'#00d4aa':val>max*0.3?'#ffd740':'#ff5252';
  return `<div class="progress-row"><div class="progress-label">${label}</div><div class="progress-bar-wrap"><div class="progress-bar" style="width:${pct}%;background:${color}"></div></div><div class="progress-val" style="color:${color}">${display}</div></div>`;
}
function destroyChart(key){if(charts[key]){charts[key].destroy();delete charts[key];}}
const CHART_DEFAULTS={plugins:{legend:{labels:{color:'#9096b8',font:{size:12}}}}};

function renderPret(){
  const s=state;
  document.getElementById('kpi-pret').innerHTML=`
    <div class="kpi"><div class="kpi-label">Capital emprunté</div><div class="kpi-value">${fmtE(s.emprunt)}</div></div>
    <div class="kpi"><div class="kpi-label">Capital en début de remb.</div><div class="kpi-value" style="color:var(--yellow)">${fmtE(s.capitalDebRemb)}</div><div class="kpi-sub">Après différé</div></div>
    <div class="kpi"><div class="kpi-label">Mensualité différé totale</div><div class="kpi-value">${fmtE(s.mensDiffereTotal)}<span style="font-size:0.9rem">/mois</span></div><div class="kpi-sub">Assurance incluse</div></div>
    <div class="kpi"><div class="kpi-label">Mensualité remboursement</div><div class="kpi-value" style="color:var(--accent)">${fmtE(s.mensRembTotal)}<span style="font-size:0.9rem">/mois</span></div><div class="kpi-sub">Capital + intérêts + assurance</div></div>
    <div class="kpi red"><div class="kpi-label">Coût total du crédit</div><div class="kpi-value red">${fmtE(s.coutCredit)}</div><div class="kpi-sub">Intérêts + assurance</div></div>
    <div class="kpi"><div class="kpi-label">Total payé sur le prêt</div><div class="kpi-value">${fmtE(s.totalPaye)}</div></div>`;
  destroyChart('pret-pie'); destroyChart('pret-line');
  charts['pret-pie']=new Chart(document.getElementById('chart-pret-pie'),{type:'doughnut',data:{labels:['Capital remboursé','Intérêts','Assurance'],datasets:[{data:[s.emprunt,s.coutInterets,s.coutCredit-s.coutInterets],backgroundColor:['#6c63ff','#ff6584','#00d4aa'],borderWidth:0}]},options:{...CHART_DEFAULTS,cutout:'65%'}});
  const step=Math.max(1,Math.floor(s.amort.length/60));const lbl=[],data=[];
  for(let i=0;i<s.amort.length;i+=step){lbl.push('M'+(i+1));data.push(+s.amort[i].capitalRestant.toFixed(0));}
  charts['pret-line']=new Chart(document.getElementById('chart-pret-line'),{type:'line',data:{labels:lbl,datasets:[{label:'Capital restant dû',data,borderColor:'#6c63ff',backgroundColor:'rgba(108,99,255,0.1)',fill:true,tension:0.3,pointRadius:0}]},options:{...CHART_DEFAULTS,scales:{x:{ticks:{color:'#9096b8',maxTicksLimit:10},grid:{color:'#2e3245'}},y:{ticks:{color:'#9096b8',callback:v=>fmtE(v)},grid:{color:'#2e3245'}}}}});
  document.querySelector('#table-amort tbody').innerHTML=s.amort.map(r=>`<tr><td>${r.mois}</td><td><span class="badge ${r.phase.includes('Remb')?'badge-green':'badge-blue'}">${r.phase}</span></td><td>${fmtE(r.mensHA,2)}</td><td>${fmtE(r.capitalRemb,2)}</td><td>${fmtE(r.interets,2)}</td><td>${fmtE(r.assurance,2)}</td><td class="${r.capitalRestant<0.01?'text-green':''}">${fmtE(r.capitalRestant,2)}</td></tr>`).join('');
}

function renderCashflow(){
  const s=state;
  const dc=s.cfDiffere>=0?'green':'red'; const rc=s.cfRemb>=0?'green':'red';
  document.getElementById('kpi-cashflow').innerHTML=`
    <div class="kpi ${dc}"><div class="kpi-label">CF mensuel — Phase différé</div><div class="kpi-value ${dc}">${fmtE(s.cfDiffere)}</div><div class="kpi-sub">/mois</div></div>
    <div class="kpi ${rc}"><div class="kpi-label">CF mensuel — Phase remb.</div><div class="kpi-value ${rc}">${fmtE(s.cfRemb)}</div><div class="kpi-sub">/mois</div></div>
    <div class="kpi"><div class="kpi-label">Loyer encaissé mensuel</div><div class="kpi-value">${fmtE(s.loyerEncaisse)}</div><div class="kpi-sub">Après vacance + gestion + GLI</div></div>
    <div class="kpi red"><div class="kpi-label">Charges mensuelles</div><div class="kpi-value red">${fmtE(s.chargesMensuelles)}</div><div class="kpi-sub">Taxe + copro + PNO + travaux</div></div>`;
  const sr=(l,v,c='',b=false)=>row(l,v,c,b);
  document.getElementById('cf-mensuel').innerHTML=sr('Loyer brut mensuel',fmtE(s.loyer))+sr('Loyer encaissé (net frais)',fmtE(s.loyerEncaisse))+sr('Charges mensuelles',fmtE(s.chargesMensuelles),'red')+sr('Loyer net avant prêt',fmtE(s.loyerNetAvantPret))+'<div class="sep"></div>'+sr('Mensualité différé (avec assur.)',fmtE(s.mensDiffereTotal),'red')+sr('Mensualité remboursement',fmtE(s.mensRembTotal),'red')+'<div class="sep"></div>'+sr('CF mensuel DIFFÉRÉ',fmtE(s.cfDiffere),'',true)+sr('CF mensuel REMBOURSEMENT',fmtE(s.cfRemb),'',true);
  document.getElementById('cf-annuel').innerHTML=sr('Loyer annuel encaissé',fmtE(s.loyerAnnuelEncaisse))+sr('Charges annuelles totales',fmtE(s.chargesAnnuelles),'red')+sr('Résultat foncier avant impôt',fmtE(s.resultatFoncier))+sr('Impôt annuel (régime choisi)',fmtE(s.impotAnnuel),'red')+sr('Résultat foncier après impôt',fmtE(s.resultatFoncier-s.impotAnnuel))+'<div class="sep"></div>'+sr('Annuités différé / an',fmtE(s.mensDiffereTotal*12),'red')+sr('Annuités remboursement / an',fmtE(s.mensRembTotal*12),'red')+'<div class="sep"></div>'+sr('CF annuel DIFFÉRÉ',fmtE(s.cfAnnuelDiffere),'',true)+sr('CF annuel REMBOURSEMENT',fmtE(s.cfAnnuelRemb),'',true);
  document.getElementById('cf-ratios').innerHTML=progressRow('Rentabilité brute',s.rentaBrute,0.12,fmtPct(s.rentaBrute))+progressRow('Rentabilité nette (avant impôt)',s.rentaNette,0.08,fmtPct(s.rentaNette))+progressRow('Rentabilité nette-nette (après impôt)',s.rentaNetNet,0.06,fmtPct(s.rentaNetNet));
  destroyChart('cf-loyer'); destroyChart('cf-phases');
  const fraisTotal=s.loyer-s.loyerEncaisse; const loyerNet=s.loyerEncaisse-s.chargesMensuelles;
  charts['cf-loyer']=new Chart(document.getElementById('chart-cf-loyer'),{type:'doughnut',data:{labels:['Loyer net','Charges','Vacance + gestion + GLI'],datasets:[{data:[Math.max(0,loyerNet),s.chargesMensuelles,Math.max(0,fraisTotal)],backgroundColor:['#00d4aa','#ff5252','#ffd740'],borderWidth:0}]},options:{...CHART_DEFAULTS,cutout:'60%'}});
  charts['cf-phases']=new Chart(document.getElementById('chart-cf-phases'),{type:'bar',data:{labels:['Phase différé','Phase remboursement'],datasets:[{label:'Loyer net',data:[s.loyerNetAvantPret,s.loyerNetAvantPret],backgroundColor:'#00d4aa'},{label:'Mensualité prêt',data:[-s.mensDiffereTotal,-s.mensRembTotal],backgroundColor:'#ff5252'}]},options:{...CHART_DEFAULTS,scales:{x:{stacked:true,ticks:{color:'#9096b8'},grid:{color:'#2e3245'}},y:{stacked:true,ticks:{color:'#9096b8',callback:v=>fmtE(v)},grid:{color:'#2e3245'}}}}});
}

function renderLongTerme(){
  const s=state; const lt=s.lt; if(!lt||!lt.length) return;
  const cc=s.cfCumulHorizon>=0?'green':'red'; const gc=s.gainNet>=0?'green':'red';
  document.getElementById('kpi-lt').innerHTML=`
    <div class="kpi ${cc}"><div class="kpi-label">Cash-flow cumulé à ${s.horizon} ans</div><div class="kpi-value ${cc}">${fmtE(s.cfCumulHorizon)}</div></div>
    <div class="kpi green"><div class="kpi-label">Valeur de l'appart à ${s.horizon} ans</div><div class="kpi-value green">${fmtE(s.valeurHorizon)}</div></div>
    <div class="kpi"><div class="kpi-label">Patrimoine net</div><div class="kpi-value" style="color:var(--accent)">${fmtE(s.patrimoineHorizon)}</div><div class="kpi-sub">Bien − dette</div></div>
    <div class="kpi ${gc}"><div class="kpi-label">Gain net total avec revente</div><div class="kpi-value ${gc}">${fmtE(s.gainNet)}</div><div class="kpi-sub">Après impôt PV</div></div>
    <div class="kpi"><div class="kpi-label">Multiple sur apport</div><div class="kpi-value" style="color:var(--accent)">${s.multiple>0?'×'+fmt(s.multiple,2):'—'}</div></div>
    <div class="kpi"><div class="kpi-label">TRI annualisé</div><div class="kpi-value ${s.tri>0?'green':'red'}">${s.tri!==null?fmtPct(s.tri):'—'}</div><div class="kpi-sub">Sur l'apport</div></div>`;
  destroyChart('lt-cf'); destroyChart('lt-patrimoine'); destroyChart('lt-annuel');
  const lbls=lt.map(r=>'An '+r.annee);
  const cfCum=lt.map(r=>+r.cfCumul.toFixed(0)); const patNet=lt.map(r=>+r.patrimoineNet.toFixed(0));
  const loys=lt.map(r=>+r.loyerA.toFixed(0)); const chgs=lt.map(r=>+r.chargesA.toFixed(0)); const cfAnn=lt.map(r=>+r.cfAnnuel.toFixed(0));
  const cfColor=cfCum[cfCum.length-1]>=0?'#00d4aa':'#ff5252';
  charts['lt-cf']=new Chart(document.getElementById('chart-lt-cf'),{type:'line',data:{labels:lbls,datasets:[{label:'CF cumulé',data:cfCum,borderColor:cfColor,backgroundColor:cfColor+'22',fill:true,tension:0.3,pointRadius:3}]},options:{...CHART_DEFAULTS,scales:{x:{ticks:{color:'#9096b8'},grid:{color:'#2e3245'}},y:{ticks:{color:'#9096b8',callback:v=>fmtE(v)},grid:{color:'#2e3245'}}}}});
  charts['lt-patrimoine']=new Chart(document.getElementById('chart-lt-patrimoine'),{type:'line',data:{labels:lbls,datasets:[{label:'Patrimoine net',data:patNet,borderColor:'#6c63ff',backgroundColor:'rgba(108,99,255,0.12)',fill:true,tension:0.3,pointRadius:3}]},options:{...CHART_DEFAULTS,scales:{x:{ticks:{color:'#9096b8'},grid:{color:'#2e3245'}},y:{ticks:{color:'#9096b8',callback:v=>fmtE(v)},grid:{color:'#2e3245'}}}}});
  charts['lt-annuel']=new Chart(document.getElementById('chart-lt-annuel'),{type:'bar',data:{labels:lbls,datasets:[{label:'Loyers encaissés',data:loys,backgroundColor:'#00d4aa88',stack:'a'},{label:'Charges',data:chgs.map(v=>-v),backgroundColor:'#ff525288',stack:'a'},{label:'CF annuel',data:cfAnn,type:'line',borderColor:'#ffd740',backgroundColor:'transparent',tension:0.3,pointRadius:3,yAxisID:'y'}]},options:{...CHART_DEFAULTS,scales:{x:{stacked:true,ticks:{color:'#9096b8'},grid:{color:'#2e3245'}},y:{ticks:{color:'#9096b8',callback:v=>fmtE(v)},grid:{color:'#2e3245'}}}}});
  document.querySelector('#table-lt tbody').innerHTML=lt.map(r=>{
    const c1=r.cfAnnuel>=0?'text-green':'text-red'; const c2=r.cfCumul>=0?'text-green':'text-red';
    return `<tr><td><strong>${r.annee}</strong></td><td><span class="badge ${r.phase==='Différé'?'badge-blue':r.phase==='Remboursement'?'badge-green':''}">${r.phase}</span></td><td>${fmtE(r.loyerA)}</td><td class="text-red">${fmtE(r.chargesA)}</td><td>${fmtE(r.resFond)}</td><td class="text-red">${fmtE(r.impotA)}</td><td class="text-red">${fmtE(r.annuites)}</td><td class="${c1}">${fmtE(r.cfAnnuel)}</td><td class="${c2}">${fmtE(r.cfCumul)}</td><td>${fmtE(r.capitalFin)}</td><td class="text-green">${fmtE(r.valeurAppart)}</td><td style="color:var(--accent)">${fmtE(r.patrimoineNet)}</td></tr>`;
  }).join('');
}

function renderFiscalite(){
  const s=state;
  const bestImpot=Math.min(s.impotMicro,s.impotReel,s.impotLmnp); const saving=s.impotAnnuel-bestImpot;
  const regimes=[{id:1,nom:'Micro-foncier',type:'Location nue',abatt:'Abatt. 30%',impot:s.impotMicro,note:'Simple. Loyers < 15 000 €/an.'},{id:2,nom:'Régime réel',type:'Location nue',abatt:'Charges réelles',impot:s.impotReel,note:'Optimal avec gros travaux ou intérêts.'},{id:3,nom:'LMNP micro-BIC',type:'Location meublée',abatt:'Abatt. 50%',impot:s.impotLmnp,note:'Bail meublé requis. Loyers plus élevés.'}];
  document.getElementById('regime-cards').innerHTML=regimes.map(r=>`<div class="regime-card ${s.regimeFiscal===r.id?'selected':''}" onclick="selectRegime(${r.id})"><h3>${s.regimeFiscal===r.id?'✓ ':''}${r.nom}</h3><div style="font-size:0.78rem;color:var(--text2)">${r.type} · ${r.abatt}</div><div class="regime-impot">${fmtE(r.impot)}<span style="font-size:0.8rem;font-weight:400">/an</span></div><div class="regime-note">${r.note}</div></div>`).join('');
  document.getElementById('fisc-detail').innerHTML=row('Loyer annuel brut',fmtE(s.loyerAnnuelBrut))+row('Charges déductibles',fmtE(s.chargesDeductibles))+row('Intérêts annuels moyens',fmtE(s.interetsMoyens))+row('Taux global (TMI + PS)',fmtPct(s.tauxGlobal))+'<div class="sep"></div>'+row('Base micro-foncier (loyer×70%)',fmtE(s.loyerAnnuelBrut*0.70))+row('Base régime réel',fmtE(Math.max(0,s.loyerAnnuelBrut-s.chargesDeductibles-s.interetsMoyens)))+row('Base LMNP micro-BIC (loyer×50%)',fmtE(s.loyerAnnuelBrut*0.50))+'<div class="sep"></div>'+row('→ Impôt retenu (régime actif)',fmtE(s.impotAnnuel),'red',true)+(saving>1?`<div style="margin-top:12px;padding:12px;background:rgba(255,215,64,0.08);border:1px solid rgba(255,215,64,0.25);border-radius:8px;font-size:0.83rem">⚡ En changeant de régime tu économises <strong>${fmtE(saving)}/an</strong>.</div>`:'');
  document.getElementById('fisc-pv').innerHTML=row('Durée de détention (horizon)',s.horizon+' ans')+row('Plus-value brute',fmtE(s.pvBrute))+row('Abattement IR (exon. à 22 ans)',fmtPct(s.abattIR))+row('Abattement PS (exon. à 30 ans)',fmtPct(s.abattPS))+'<div class="sep"></div>'+row('Impôt IR (19%)',fmtE(s.impotIR_pv),'red')+row('Prélèvements sociaux (17,2%)',fmtE(s.impotPS_pv),'red')+row('→ Impôt total sur plus-value',fmtE(s.impotPV),'red',true)+row('Prix de vente net après impôt PV',fmtE(s.prixVenteNetImpot),'green',true)+`<div style="margin-top:12px;padding:10px;background:rgba(108,99,255,0.07);border-radius:8px;font-size:0.78rem;color:var(--text2)">ℹ️ Exonération totale IR à 22 ans · Exonération totale PS à 30 ans</div>`;
  destroyChart('fisc');
  charts['fisc']=new Chart(document.getElementById('chart-fisc'),{type:'bar',data:{labels:['Micro-foncier','Régime réel','LMNP micro-BIC'],datasets:[{label:'Impôt annuel',data:[s.impotMicro,s.impotReel,s.impotLmnp],backgroundColor:['#6c63ff','#00d4aa','#ffd740'],borderRadius:8}]},options:{...CHART_DEFAULTS,plugins:{...CHART_DEFAULTS.plugins,legend:{display:false}},scales:{x:{ticks:{color:'#9096b8'},grid:{color:'#2e3245'}},y:{ticks:{color:'#9096b8',callback:v=>fmtE(v)},grid:{color:'#2e3245'}}}}});
}

function selectRegime(id){ document.getElementById('regimeFiscal').value=id; recalcAll(); }

function renderResume(){
  const s=state;
  let vClass,vIcon,vTitle,vSub;
  if(s.cfCumulHorizon>=0){vClass='rentable';vIcon='✅';vTitle='Rentable';vSub=`Cash-flow cumulé de <strong>${fmtE(s.cfCumulHorizon)}</strong> à ${s.horizon} ans. Les loyers couvrent le financement.`;}
  else if(s.cfCumulHorizon>=-5000){vClass='moyen';vIcon='⚠️';vTitle='Moyennement rentable';vSub=`Cash-flow cumulé de <strong>${fmtE(s.cfCumulHorizon)}</strong> à ${s.horizon} ans. À la limite de la rentabilité.`;}
  else{vClass='non-rentable';vIcon='❌';vTitle='Pas rentable';vSub=`Cash-flow cumulé de <strong>${fmtE(s.cfCumulHorizon)}</strong> à ${s.horizon} ans. Les loyers ne couvrent pas le financement.`;}
  document.getElementById('verdict-box').className=`verdict-box ${vClass}`;
  document.getElementById('verdict-box').innerHTML=`<div class="verdict-icon">${vIcon}</div><div class="verdict-title">${vTitle}</div><div class="verdict-sub">${vSub}</div><div style="margin-top:12px;font-size:0.8rem;color:var(--text2)">CF cumulé ≥ 0 € → Rentable · entre −5 000 € et 0 € → Moyen · &lt; −5 000 € → Pas rentable</div>`;
  const gc=s.gainNet>=0?'#00d4aa':'#ff5252'; const tc=s.tri>0?'#00d4aa':'#ff5252';
  document.getElementById('resume-kpis').innerHTML=`<div class="kpi"><div class="kpi-label">Gain net total (avec revente)</div><div class="kpi-value" style="color:${gc}">${fmtE(s.gainNet)}</div><div class="kpi-sub">Après impôt PV et remboursement</div></div><div class="kpi"><div class="kpi-label">TRI annualisé sur l'apport</div><div class="kpi-value" style="color:${tc}">${s.tri!==null?fmtPct(s.tri):'—'}</div></div><div class="kpi"><div class="kpi-label">Multiple sur apport</div><div class="kpi-value" style="color:var(--accent)">${s.multiple>0?'×'+fmt(s.multiple,2):'—'}</div></div>`;
  document.getElementById('resume-achat').innerHTML=row("Prix d'achat",fmtE(s.prixAchat))+row("Surface",s.surface+' m²')+row("Prix au m²",fmtE(s.prixM2,0)+'/m²')+row("Frais notaire + travaux",fmtE(s.fraisNotaire+s.travaux))+row("Coût total de l'opération",fmtE(s.coutTotal),'',true)+row("Apport personnel",fmtE(s.apport))+row("Montant emprunté",fmtE(s.emprunt));
  document.getElementById('resume-pret').innerHTML=row("Durée du prêt",s.dureePret+' ans dont '+s.differe+' de différé')+row("Taux d'intérêt",fmtPct(s.tauxInteret))+row("Mensualité différé",fmtE(s.mensDiffereTotal))+row("Mensualité remboursement",fmtE(s.mensRembTotal))+row("Coût total du crédit",fmtE(s.coutCredit),'red',true);
  document.getElementById('resume-revenus').innerHTML=row("Loyer mensuel encaissé",fmtE(s.loyerEncaisse))+row("Loyer annuel encaissé",fmtE(s.loyerAnnuelEncaisse))+row("Charges annuelles",fmtE(s.chargesAnnuelles),'red')+row("Impôt annuel",fmtE(s.impotAnnuel),'red')+row("CF mensuel différé",fmtE(s.cfDiffere),'',true)+row("CF mensuel remboursement",fmtE(s.cfRemb),'',true);
  document.getElementById('resume-horizon').innerHTML=row("Horizon retenu",s.horizon+' ans')+row("Valeur de l'appartement",fmtE(s.valeurHorizon),'green')+row("Capital restant dû",fmtE(s.capitalHorizon))+row("Cash-flow cumulé",fmtE(s.cfCumulHorizon))+row("Prix de vente net (frais agence)",fmtE(s.prixVenteNet))+row("Impôt sur plus-value",fmtE(s.impotPV),'red')+row("Cash net après revente",fmtE(s.prixVenteNetImpot-s.capitalHorizon),'green',true);
  const annuitesCum=s.mensDiffereTotal*s.moisDiffere+s.mensRembTotal*s.moisRemb;
  const coef=s.emprunt>0?annuitesCum/s.emprunt:1.22;
  const maxEmprunt=(s.loyerAnnuelEncaisse-s.chargesAnnuelles-s.impotAnnuel)*s.horizon;
  const maxPrix=Math.round(Math.max(0,(maxEmprunt/coef)+s.apport-s.fraisNotaire*1));
  const ecart=s.prixAchat-maxPrix;
  document.getElementById('resume-conseil').innerHTML=row("Cash-flow cumulé à l'horizon",fmtE(s.cfCumulHorizon),s.cfCumulHorizon>=0?'green':'red')+row("Prix d'achat actuel",fmtE(s.prixAchat))+row("Prix d'achat MAX pour rentabilité",fmtE(maxPrix),'yellow',true)+(ecart>0?`<div style="margin-top:14px;padding:14px;background:rgba(255,215,64,0.08);border:1px solid rgba(255,215,64,0.3);border-radius:10px;font-size:0.88rem;line-height:1.7">💡 Pour atteindre la rentabilité, négocie <strong>${fmtE(ecart)}</strong> de moins, soit un prix ≤ <strong>${fmtE(maxPrix)}</strong>.</div>`:`<div style="margin-top:14px;padding:14px;background:rgba(0,212,170,0.08);border:1px solid rgba(0,212,170,0.3);border-radius:10px;font-size:0.88rem">✅ Le prix actuel est dans la zone de rentabilité.</div>`);
}

function showTab(name,el){
  document.querySelectorAll('.panel').forEach(p=>p.classList.remove('active'));
  document.querySelectorAll('.tab').forEach(t=>t.classList.remove('active'));
  document.getElementById('panel-'+name).classList.add('active');
  el.classList.add('active');
}

recalcAll();
