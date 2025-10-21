
const state = {
  spaces: [],
  selected: null,
  booking: { date: '', start: '21:00', end: '23:00', people: 2, insurance: false },
  cart: null,
  section: 'explore'
};
function $(s){ return document.querySelector(s); }
function $all(s){ return [...document.querySelectorAll(s)]; }
async function init(){
  const res = await fetch('data.json');
  state.spaces = await res.json();
  renderExplore();
  bind();
  animateOnScroll();
}
function bind(){
  $('#search').addEventListener('input', renderExplore);
  $('#type').addEventListener('change', renderExplore);
  $('#city').addEventListener('change', renderExplore);
  $all('.tabbtn').forEach(btn=>{
    btn.addEventListener('click', ()=>{
      $all('.tabbtn').forEach(b=>b.classList.remove('active'));
      btn.classList.add('active');
      const target = btn.dataset.section;
      showSection(target);
    });
  });
  $('#closeSheet').addEventListener('click', closeSheet);
  ['date','start','end','people'].forEach(id=>{
    $('#'+id).addEventListener('change', e=>{ state.booking[id]=e.target.value; if(state.selected) calcPrice(state.selected); });
  });
  $('#insurance').addEventListener('change', e=>{ state.booking.insurance = e.target.checked; if(state.selected) calcPrice(state.selected); });
  $('#bookBtn').addEventListener('click', onBook);
  $('#closeModal').addEventListener('click', ()=>$('#payBackdrop').style.display='none');
  $('#confirmPay').addEventListener('click', onConfirmPay);
  $('#closeContract').addEventListener('click', ()=>$('#contractBackdrop').style.display='none');
  $('#signContract').addEventListener('click', ()=>{ $('#contractBackdrop').style.display='none'; toast('Contract signed. Access code releases 15 min prior.'); saveBooking(); renderDashboard(); });
}
function showSection(key){
  state.section = key;
  $all('section[data-sec]').forEach(s=> s.style.display = (s.dataset.sec===key?'block':'none'));
  if(key==='explore') renderExplore();
  if(key==='dashboard') renderDashboard();
}
function renderExplore(){
  const wrap = $('#cards');
  const q = ($('#search').value||'').toLowerCase();
  const type = $('#type').value;
  const city = $('#city').value;
  wrap.innerHTML = '';
  const items = state.spaces.filter(s=>
    (!q || s.name.toLowerCase().includes(q) || s.equipment.join(' ').toLowerCase().includes(q)) &&
    (!type || s.type===type) && (!city || s.city===city));
  items.forEach((s,i)=>{
    const el = document.createElement('article');
    el.className = 'card';
    el.style.animationDelay = (i*60)+'ms';
    el.innerHTML = `
      <div class="card-img-wrap">
        <img src="${s.img}" alt="${s.name}"/>
        <div class="card-overlay"></div>
      </div>
      <div class="card-body">
        <div class="row">
          <div>
            <div style="font-weight:800;font-size:18px;">${s.name}</div>
            <div class="small">${s.type} • ${s.city}</div>
          </div>
          <div class="pill">$${s.price_hr}/hr</div>
        </div>
        <div class="small">Off-hours: ${s.offhours}</div>
        <div>${s.equipment.slice(0,4).map(e=>`<span class="tag">${e}</span>`).join('')}</div>
        <div class="row">
          <div class="pill">${s.verified?'Verified ✅':'New'}</div>
          <div class="pill">⭐ ${s.rating.toFixed(1)}</div>
          <div class="pill">Util. ${s.utilization}%</div>
        </div>
        <button class="btn btn-primary" data-id="${s.id}">View & Book</button>
      </div>`;
    el.querySelector('[data-id]').addEventListener('click', ()=>openDetail(s.id));
    wrap.appendChild(el);
    setTimeout(()=> el.classList.add('show'), 10);
  });
}
function openDetail(id){
  const s = state.spaces.find(x=>x.id===id);
  state.selected = s;
  $('#sheet').classList.add('show');
  $('#sheetTitle').textContent = s.name;
  $('#sheetMeta').textContent = `${s.type} • ${s.city} • Host: ${s.host}`;
  $('#sheetImg').src = s.img;
  $('#detailEquip').innerHTML = s.equipment.map(e=>`<span class="tag">${e}</span>`).join('');
  $('#detailRules').innerHTML = s.rules.map(r=>`<li>${r}</li>`).join('');
  $('#detailOff').textContent = s.offhours;
  $('#insBadge').textContent = s.insurance_required ? 'Insurance required' : 'Insurance optional';
  $('#rate').textContent = `$${s.price_hr}/hr`;
  calcPrice(s);
  window.scrollTo({top:0, behavior:'smooth'});
}
function closeSheet(){ $('#sheet').classList.remove('show'); }
function hoursBetween(start,end){
  const [sh,sm] = start.split(':').map(Number);
  const [eh,em] = end.split(':').map(Number);
  let diff = (eh*60+em)-(sh*60+sm);
  if(diff<0) diff += 24*60;
  return Math.max(0, diff/60);
}
function calcPrice(s){
  const hrs = hoursBetween($('#start').value, $('#end').value);
  const base = s.price_hr * hrs;
  const clean = Math.ceil(base*0.07);
  const ins = (s.insurance_required || $('#insurance').checked) ? Math.ceil(Math.max(5, base*0.05)) : 0;
  const fee = Math.ceil(base*0.06);
  const total = base + clean + ins + fee;
  $('#quote').innerHTML = `
    <div class="kpi"><span>Base (${hrs.toFixed(1)} h)</span><b>$${base.toFixed(2)}</b></div>
    <div class="kpi"><span>Cleaning</span><b>$${clean.toFixed(2)}</b></div>
    <div class="kpi"><span>${ins? 'Insurance (partner)' : 'Insurance (optional)'}</span><b>$${ins.toFixed(2)}</b></div>
    <div class="kpi"><span>Platform fee</span><b>$${fee.toFixed(2)}</b></div>
    <div class="kpi"><span>Total</span><b>$${total.toFixed(2)}</b></div>`;
  state.cart = {space: s, total, hrs};
}
function onBook(){
  if(!state.cart){ toast('Pick a date/time first'); return; }
  $('#paySummary').textContent = `${state.selected.name} • ${$('#date').value||'select date'} • ${$('#start').value}-${$('#end').value}`;
  $('#payTotal').textContent = `$${state.cart.total.toFixed(2)}`;
  $('#payBackdrop').style.display='flex';
}
function onConfirmPay(){
  $('#payBackdrop').style.display='none';
  const now = new Date().toLocaleString();
  const s = state.selected;
  $('#contractText').innerHTML = `
    <h3 style="margin:0 0 6px">DayBreak License Agreement</h3>
    <p class="small">Booking #DB-${Date.now().toString().slice(-6)} • Generated ${now}</p>
    <p>This Agreement is between <b>You</b> ("Renter") and <b>${s.host}</b> ("Host") for a temporary, revocable license to use <b>${s.name}</b> on <b>${$('#date').value||'[date]'}</b> ${$('#start').value}-${$('#end').value}.</p>
    <ol>
      <li>Use consistent with a ${s.type}; comply with laws.</li>
      <li>House rules: ${s.rules.join('; ')}.</li>
      <li>${s.insurance_required? 'Insurance required.' : 'Insurance recommended.'} If purchased via partner, certificate is attached.</li>
      <li>Damages may be charged to payment method.</li>
      <li>Access code is time-bound; no sub-licensing.</li>
      <li>This is a license, not a lease.</li>
      <li>Cancellation/overtime per platform policy.</li>
      <li>Good-faith negotiation then arbitration.</li>
    </ol>`;
  $('#contractBackdrop').style.display='flex';
}
function saveBooking(){
  const b = { name: state.selected?.name || 'Space', when: `${$('#date').value||'[date]'} ${$('#start').value}-${$('#end').value}` };
  const arr = JSON.parse(localStorage.getItem('bookings')||'[]'); arr.unshift(b);
  localStorage.setItem('bookings', JSON.stringify(arr));
}
function renderDashboard(){
  const wrap = $('#bookings');
  const arr = JSON.parse(localStorage.getItem('bookings')||'[]');
  wrap.innerHTML = arr.length? arr.map(x=>`<div class="kpi"><b>${x.name}</b><span>${x.when}</span></div>`).join('') : '<div class="small">No bookings yet.</div>';
}
function toast(msg){
  const t = document.createElement('div');
  t.textContent = msg;
  t.style.position='fixed'; t.style.left='50%'; t.style.transform='translateX(-50%)';
  t.style.bottom='90px'; t.style.padding='10px 14px'; t.style.background='rgba(0,0,0,.7)';
  t.style.border='1px solid rgba(255,255,255,.18)'; t.style.color='#fff'; t.style.borderRadius='12px';
  t.style.zIndex='100'; t.style.fontSize='14px';
  document.body.appendChild(t);
  setTimeout(()=>{ t.style.transition='.3s'; t.style.opacity='0'; }, 1400);
  setTimeout(()=> t.remove(), 1800);
}
function animateOnScroll(){
  const io = new IntersectionObserver(entries=>{
    entries.forEach(e=>{ if(e.isIntersecting) e.target.classList.add('show'); });
  }, {rootMargin: '0px 0px -10% 0px', threshold: .1});
  $all('.card').forEach(el=> io.observe(el));
}
init();
