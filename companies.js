/* =====================================================================
   The companies — الشركات: أرقام التواصل وملفات PDF
   ===================================================================== */
let CO = null;          // الشركة المفتوحة
let coEdit = false;     // وضع التعديل
let coNewFiles = [];    // ملفات PDF جديدة لسه ما اترفعتش
let coDirty = false;
const CO_MAX_MB = 15;

function cacheAll(){ store.set('pc_cache', JSON.stringify({PRODUCTS, SETTINGS, QUOTES, COMPANIES})); }

/* ---------- تنقل ---------- */
function openCompanies(){
  view='companies'; $('cq').value=''; syncSections(); renderCompanies(); window.scrollTo({top:0});
}
function backToCompanies(force){
  if(coEdit && coDirty && !force){
    return askConfirm('في تعديلات ما اتحفظتش — تخرج من غير حفظ؟','أيوه اخرج',()=>{ coDirty=false; backToCompanies(true); });
  }
  CO=null; coEdit=false; coDirty=false; coNewFiles=[]; openCompanies();
}

/* ---------- اللستة ---------- */
function phoneDigits(p){ return String(p||'').replace(/[^\d+]/g,''); }
function waNumber(p){
  let d = String(p||'').replace(/\D/g,'');
  if(d.startsWith('00')) d = d.slice(2);
  if(d.length===11 && d.startsWith('0')) d = '20'+d.slice(1);   // موبايل مصري 01xxxxxxxxx
  return d;
}
function renderCompanies(){
  const q = norm($('cq').value);
  const arr = COMPANIES.filter(c=>{
    if(!q) return true;
    const txt = [c.name, c.notes, ...(c.contacts||[]).flatMap(x=>[x.name,x.role,x.phone])].join(' ');
    return norm(txt).includes(q) || phoneDigits(txt).includes(q.replace(/\D/g,'')||'#');
  }).sort((a,b)=>String(a.name).localeCompare(String(b.name),'ar'));
  let h = `<button class="cat-tile add" onclick="newCompany()"><span class="cat-ic">＋</span><span class="cat-name">إضافة شركة</span></button>`;
  if(!arr.length) h += `<div class="empty">${COMPANIES.length?'مفيش نتايج':'لسه مفيش شركات'}</div>`;
  h += arr.map(c=>{
    const first = (c.contacts||[])[0] || {};
    const sub = [first.name, first.phone].filter(Boolean).join(' • ');
    const nC = (c.contacts||[]).length, nF = (c.files||[]).length;
    return `<button class="cat-tile" onclick="openCompany('${esc(c.id)}')">
      <span class="cat-ic">🏢</span>
      <span class="cat-name">${esc(c.name)}
        <small class="qsub">${esc(sub||'من غير أرقام')}${nC>1?` • +${nC-1}`:''}${nF?` • 📄 ${nF}`:''}</small></span>
      <span class="cat-arrow">‹</span></button>`;
  }).join('');
  $('companyList').innerHTML = `<div class="cat-list">${h}</div>`;
  $('coCount').textContent = COMPANIES.length ? `${COMPANIES.length} شركة` : '';
}

/* ---------- صفحة الشركة ---------- */
function openCompany(id){
  const c = COMPANIES.find(x=>x.id===id); if(!c) return;
  CO = JSON.parse(JSON.stringify(c)); coNewFiles=[]; coDirty=false;
  showCompany(false);
}
function newCompany(){
  CO = { id:'', name:'', contacts:[{name:'',role:'',phone:''}], notes:'', files:[] };
  coNewFiles=[]; coDirty=false; showCompany(true);
}
function showCompany(edit){
  view='company'; coEdit=edit; syncSections();
  $('coTitle').textContent = CO.name || 'شركة جديدة';
  $('coViewBox').classList.toggle('hidden', edit);
  $('coEditBox').classList.toggle('hidden', !edit);
  if(edit) renderCoEdit(); else renderCoView();
  window.scrollTo({top:0});
}
function fileUrl(f){ return `https://drive.google.com/file/d/${encodeURIComponent(f.id)}/view`; }
function fmtSize(b){ b=Number(b)||0; return b>1048576 ? (b/1048576).toFixed(1)+' MB' : Math.max(1,Math.round(b/1024))+' KB'; }
function renderCoView(){
  const c = CO;
  const contacts = (c.contacts||[]).map(x=>{
    const tel = phoneDigits(x.phone), wa = waNumber(x.phone);
    return `<div class="co-contact">
      <div class="co-who"><b>${esc(x.name||'—')}</b>${x.role?`<small>${esc(x.role)}</small>`:''}<span dir="ltr">${esc(x.phone||'')}</span></div>
      ${tel?`<a class="co-btn call" href="tel:${esc(tel)}">📞</a>`:''}
      ${wa?`<a class="co-btn wa" href="https://wa.me/${esc(wa)}" target="_blank" rel="noopener">واتساب</a>`:''}
    </div>`;
  }).join('') || '<div class="empty" style="padding:14px 0">مفيش أرقام متسجلة</div>';
  const files = (c.files||[]).map(f=>`<a class="co-file" href="${fileUrl(f)}" target="_blank" rel="noopener">
      <span class="co-fic">📄</span><span class="co-fname">${esc(f.name)}<small>${fmtSize(f.size)}</small></span><span class="co-open">فتح</span></a>`).join('')
    || '<div class="empty" style="padding:14px 0">مفيش ملفات</div>';
  $('coViewBox').innerHTML = `
    <div class="qcard"><div class="qhead"><b>👤 أرقام التواصل (${(c.contacts||[]).length})</b></div>${contacts}</div>
    <div class="qcard"><div class="qhead"><b>📄 الملفات (${(c.files||[]).length})</b></div>${files}</div>
    ${c.notes?`<div class="qcard"><div class="qhead"><b>📝 ملاحظات</b></div><div style="white-space:pre-wrap;line-height:1.7">${esc(c.notes)}</div></div>`:''}
    <div class="actions qactions">
      <button class="btn pri" onclick="showCompany(true)">✏️ تعديل</button>
      <button class="btn dan" onclick="askDeleteCompany()">حذف</button>
    </div>`;
}

/* ---------- التعديل ---------- */
function renderCoEdit(){
  $('coName').value = CO.name||'';
  $('coNotes').value = CO.notes||'';
  renderCoContacts(); renderCoFiles();
}
function coField(){ CO.name=$('coName').value; CO.notes=$('coNotes').value; coDirty=true; }
function renderCoContacts(){
  if(!CO.contacts.length) CO.contacts.push({name:'',role:'',phone:''});
  $('coContacts').innerHTML = CO.contacts.map((x,i)=>`<div class="co-crow">
      <div class="co-cfields">
        <input class="inp" placeholder="الاسم" value="${esc(x.name)}" oninput="coSetC(${i},'name',this.value)">
        <input class="inp" placeholder="الوظيفة (اختياري)" value="${esc(x.role)}" oninput="coSetC(${i},'role',this.value)">
        <input class="inp" type="tel" dir="ltr" placeholder="رقم الموبايل" value="${esc(x.phone)}" oninput="coSetC(${i},'phone',this.value)">
      </div>
      <button class="co-x" type="button" onclick="coDelC(${i})">✕</button></div>`).join('');
}
function coSetC(i,k,v){ CO.contacts[i][k]=v; coDirty=true; }
function coAddC(){ CO.contacts.push({name:'',role:'',phone:''}); coDirty=true; renderCoContacts();
  const ins=$('coContacts').querySelectorAll('.co-crow'); const last=ins[ins.length-1]; if(last) last.querySelector('input').focus(); }
function coDelC(i){ CO.contacts.splice(i,1); coDirty=true; renderCoContacts(); }
function renderCoFiles(){
  const old = CO.files.map((f,i)=>`<div class="co-file"><span class="co-fic">📄</span><span class="co-fname">${esc(f.name)}<small>${fmtSize(f.size)}</small></span><button class="co-x" type="button" onclick="coDelF(${i})">✕</button></div>`).join('');
  const nw = coNewFiles.map((f,i)=>`<div class="co-file new"><span class="co-fic">🆕</span><span class="co-fname">${esc(f.name)}<small>${fmtSize(f.size)} — هيترفع لما تحفظ</small></span><button class="co-x" type="button" onclick="coDelNF(${i})">✕</button></div>`).join('');
  $('coFiles').innerHTML = (old+nw) || '<div class="hint">مفيش ملفات لسه</div>';
}
function coDelF(i){ CO.files.splice(i,1); coDirty=true; renderCoFiles(); }
function coDelNF(i){ coNewFiles.splice(i,1); renderCoFiles(); }
async function coPickFiles(input){
  const files=[...(input.files||[])]; input.value='';
  for(const f of files){
    if(f.size > CO_MAX_MB*1048576){ toast(`"${f.name}" أكبر من ${CO_MAX_MB} ميجا — صغّره الأول`); continue; }
    const data = await new Promise((res,rej)=>{ const r=new FileReader(); r.onload=()=>res(r.result); r.onerror=rej; r.readAsDataURL(f); });
    coNewFiles.push({ name:f.name, mime:f.type||'application/pdf', size:f.size, data });
  }
  coDirty=true; renderCoFiles();
}

/* ---------- حفظ / حذف ---------- */
async function saveCompany(){
  coField();
  const name = CO.name.trim();
  if(!name){ toast('اكتب اسم الشركة'); $('coName').focus(); return; }
  const dup = COMPANIES.find(x=>x.id!==CO.id && norm(x.name)===norm(name));
  if(dup){ toast('الشركة دي متسجلة قبل كده'); return; }
  if(!CO.id) CO.id = 'C'+Date.now();
  CO.name = name;
  CO.contacts = CO.contacts.map(x=>({name:(x.name||'').trim(), role:(x.role||'').trim(), phone:(x.phone||'').trim()})).filter(x=>x.name||x.phone);
  const payload = { id:CO.id, name:CO.name, contacts:CO.contacts, notes:CO.notes||'', keepFiles:CO.files.map(f=>f.id),
                    newFiles: coNewFiles.map(f=>({name:f.name, mime:f.mime, data:f.data})) };
  const local = JSON.parse(JSON.stringify({ ...CO, updatedAt:new Date().toISOString() }));
  const putLocal = (c)=>{ const i=COMPANIES.findIndex(x=>x.id===c.id); if(i>=0) COMPANIES[i]=c; else COMPANIES.push(c); cacheAll(); };

  if(!coNewFiles.length){
    // من غير ملفات جديدة: الحفظ فوري والرفع في الخلفية
    putLocal(local); coDirty=false; CO=local; showCompany(false); toast('اتحفظ ✅');
    api('saveCompany',{company:payload}).then(j=>{ putLocal(j.company); if(view==='company'&&CO&&CO.id===j.company.id&&!coEdit){ CO=j.company; renderCoView(); } })
      .catch(e=>toast(/أمر غير معروف/.test(e.message)?'لازم تحدّث كود Apps Script الأول (الشركات)':e.message));
    return;
  }
  // فيه ملفات: لازم نستنى الرفع علشان نعرف روابطها
  loading(true);
  try{
    const j = await api('saveCompany',{company:payload});
    putLocal(j.company); CO=JSON.parse(JSON.stringify(j.company)); coNewFiles=[]; coDirty=false;
    showCompany(false); toast('اتحفظ ✅ والملفات اترفعت');
  }catch(e){
    if(/مفيش نت/.test(e.message)){ putLocal(local); coNewFiles=[]; coDirty=false; CO=local; showCompany(false); toast(e.message); }
    else toast(/أمر غير معروف/.test(e.message)?'لازم تحدّث كود Apps Script الأول (الشركات)':(e.message==='Failed to fetch'?'النت ضعيف — جرّب تاني':e.message));
  }finally{ loading(false); }
}
function askDeleteCompany(){
  askConfirm(`تحذف شركة "${CO.name}" وكل ملفاتها؟`,'أيوه احذف', ()=>{
    const id=CO.id;
    COMPANIES=COMPANIES.filter(x=>x.id!==id); cacheAll(); coDirty=false; backToCompanies(true); toast('اتحذفت');
    api('deleteCompany',{id}).catch(()=>{});
  });
}
window.addEventListener('offline-synced', ()=>{ try{ loadAll(); }catch(e){} });
