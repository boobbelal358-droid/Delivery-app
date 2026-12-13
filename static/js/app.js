const API = '';
let customerLocation = null;
let map, customerMarker, driverMarker;

/* ============ تحميل البيانات ============ */
async function loadCategories(){
  const r = await fetch(`${API}/api/categories`);
  const cats = await r.json();
  document.getElementById('categories').innerHTML = cats.map(c=>`
    <div class="card" onclick="loadStores(${c.id},'${c.name}')">
      <span class="card-icon">${c.icon}</span>
      <h3>${c.name}</h3>
      <small>${c.stores_count} متجر متاح</small>
    </div>`).join('');
}

async function loadStores(cid, name){
  const r = await fetch(`${API}/api/stores/${cid}`);
  const stores = await r.json();
  document.getElementById('mainTitle').style.display='none';
  document.getElementById('categories').style.display='none';
  document.getElementById('storesSection').style.display='block';
  document.getElementById('productsSection').style.display='none';
  document.getElementById('storesTitle').textContent=`متاجر ${name}`;
  document.getElementById('stores').innerHTML = stores.length ? stores.map(s=>`
    <div class="card" onclick="loadProducts(${s.id},'${s.name}')">
      <h3>${s.name}</h3>
      <div class="card-meta"><span>📍 ${s.address}</span></div>
      <div class="card-meta"><span>⭐ ${s.rating}</span></div>
    </div>`).join('') :
    `<div class="empty-state" style="grid-column:1/-1"><div class="icon">🏪</div><p>لا توجد متاجر</p></div>`;
}

async function loadProducts(sid, name){
  const r = await fetch(`${API}/api/products/${sid}`);
  const prods = await r.json();
  document.getElementById('storesSection').style.display='none';
  document.getElementById('productsSection').style.display='block';
  document.getElementById('productsTitle').textContent=`منتجات ${name}`;
  document.getElementById('products').innerHTML = prods.length ? prods.map(p=>`
    <div class="card">
      <h3>${p.name}</h3>
      <div class="price">${p.price} ج.م</div>
      <button class="add-btn" onclick="addToCart(${p.id},'${p.name}',${p.price})">🛒 أضف للسلة</button>
    </div>`).join('') :
    `<div class="empty-state" style="grid-column:1/-1"><div class="icon">📦</div><p>لا توجد منتجات</p></div>`;
}

function goBack(){
  document.getElementById('mainTitle').style.display='block';
  document.getElementById('categories').style.display='grid';
  document.getElementById('storesSection').style.display='none';
  document.getElementById('productsSection').style.display='none';
}
function goBackToStores(){
  document.getElementById('storesSection').style.display='block';
  document.getElementById('productsSection').style.display='none';
}

/* ============ السلة ============ */
const getCart = ()=>JSON.parse(localStorage.getItem('cart')||'[]');
const saveCart = c=>{localStorage.setItem('cart',JSON.stringify(c));updateCartUI();};

function addToCart(id,name,price){
  const cart = getCart();
  const f = cart.find(i=>i.product_id===id);
  if(f) f.quantity++; else cart.push({product_id:id,name,price,quantity:1});
  saveCart(cart);
  showToast(`✅ تمت إضافة ${name}`);
}
function changeQty(id,d){
  let cart = getCart();
  const i = cart.find(x=>x.product_id===id);
  if(!i) return;
  i.quantity += d;
  if(i.quantity<=0) cart = cart.filter(x=>x.product_id!==id);
  saveCart(cart);
}
function updateCartUI(){
  const cart = getCart();
  const count = cart.reduce((s,i)=>s+i.quantity,0);
  const total = cart.reduce((s,i)=>s+i.price*i.quantity,0);
  document.getElementById('cartBadge').textContent = count;
  document.getElementById('cartTotal').textContent = total.toFixed(2)+' ج.م';
  const el = document.getElementById('cartItems');
  if(!cart.length){
    el.innerHTML = `<div class="empty-state"><div class="icon">🛒</div><p>سلتك فاضية</p></div>`;
    return;
  }
  el.innerHTML = cart.map(i=>`
    <div class="cart-item">
      <div class="cart-item-info">
        <h4>${i.name}</h4>
        <span>${(i.price*i.quantity).toFixed(2)} ج.م</span>
      </div>
      <div class="qty-controls">
        <button onclick="changeQty(${i.product_id},-1)">−</button>
        <span>${i.quantity}</span>
        <button onclick="changeQty(${i.product_id},1)">+</button>
      </div>
    </div>`).join('');
}

/* ============ فتح/غلق ============ */
function openCart(){
  document.getElementById('overlay').classList.add('active');
  document.getElementById('cartDrawer').classList.add('active');
}
function openCheckout(){
  if(!getCart().length){showToast('⚠️ السلة فاضية');return;}
  closeAll();
  document.getElementById('overlay').classList.add('active');
  document.getElementById('checkoutModal').classList.add('active');
}
function closeAll(){
  ['overlay','cartDrawer','checkoutModal','trackingModal']
    .forEach(id=>document.getElementById(id).classList.remove('active'));
}
document.getElementById('cartBtn').onclick = openCart;

/* التبديل بين كاش وفيزا */
document.querySelectorAll('input[name="payment"]').forEach(r=>{
  r.addEventListener('change',()=>{
    document.getElementById('cardForm').style.display = r.value==='card' ? 'block' : 'none';
  });
});

/* تنسيق رقم البطاقة */
document.getElementById('cardNumber').addEventListener('input',e=>{
  let v = e.target.value.replace(/\s/g,'').replace(/\D/g,'');
  e.target.value = v.match(/.{1,4}/g)?.join(' ') || v;
});
document.getElementById('cardExpiry').addEventListener('input',e=>{
  let v = e.target.value.replace(/\D/g,'');
  if(v.length>=2) v = v.slice(0,2)+'/'+v.slice(2);
  e.target.value = v;
});

/* ============ 📍 تحديد الموقع ============ */
function getMyLocation(){
  const status = document.getElementById('locationStatus');
  if(!navigator.geolocation){
    status.textContent='❌ المتصفح لا يدعم تحديد الموقع';
    status.className='location-status error'; return;
  }
  status.textContent='⏳ جاري تحديد موقعك...';
  status.className='location-status';
  navigator.geolocation.getCurrentPosition(
    async pos=>{
      customerLocation = {lat:pos.coords.latitude, lng:pos.coords.longitude};
      status.textContent = `✅ تم تحديد موقعك بنجاح`;
      status.className='location-status success';
      try{
        const r = await fetch(`https://nominatim.openstreetmap.org/reverse?lat=${customerLocation.lat}&lon=${customerLocation.lng}&format=json&accept-language=ar`);
        const d = await r.json();
        if(d.display_name) document.getElementById('custAddress').value = d.display_name;
      }catch(e){}
    },
    err=>{
      status.textContent = err.code===1 ?
        '❌ من فضلك اسمح للموقع بالوصول' : '❌ فشل تحديد الموقع';
      status.className='location-status error';
    },
    {enableHighAccuracy:true, timeout:10000}
  );
}

/* ============ إرسال الطلب ============ */
async function placeOrder(){
  // ✅ فحص الإنترنت: لو مفيش نت، متبعتش الطلب
  if (!navigator.onLine) {
    return showToast('❌ أنت غير متصل بالإنترنت. يرجى الاتصال لإتمام الطلب.');
  }

  const name = document.getElementById('custName').value.trim();
  const phone = document.getElementById('custPhone').value.trim();
  const address = document.getElementById('custAddress').value.trim();
  const payment = document.querySelector('input[name="payment"]:checked').value;

  if(!name) return showToast('❌ اكتب اسمك');
  if(!phone || phone.length<11) return showToast('❌ رقم هاتف غير صحيح');
  if(!address) return showToast('❌ اكتب عنوانك');
  if(!customerLocation) return showToast('📍 استخدم "موقعي الحالي" أولاً');

  if(payment==='card'){
    const cn = document.getElementById('cardNumber').value.replace(/\s/g,'');
    const ex = document.getElementById('cardExpiry').value;
    const cv = document.getElementById('cardCvv').value;
    if(cn.length<16 || ex.length<5 || cv.length<3)
      return showToast('❌ بيانات البطاقة غير مكتملة');
  }

  const cart = getCart();
  const r = await fetch(`${API}/api/order`,{
    method:'POST',
    headers:{'Content-Type':'application/json'},
    body:JSON.stringify({
      customer_name:name, phone, address, payment_method:payment,
      lat:customerLocation.lat, lng:customerLocation.lng,
      items:cart.map(i=>({product_id:i.product_id, quantity:i.quantity}))
    })
  });
  const data = await r.json();
  if(data.status!=='success') return showToast('❌ حدث خطأ');

  localStorage.removeItem('cart');
  updateCartUI(); closeAll();
  showToast('🎉 تم استلام طلبك!');
  setTimeout(()=>showTracking(data.order_id), 600);
}

/* ============ 🗺️ تتبع الطلب ============ */
async function showTracking(orderId){
  document.getElementById('overlay').classList.add('active');
  document.getElementById('trackingModal').classList.add('active');
  document.getElementById('orderStatus').innerHTML = `
    <div class="step done"><div class="step-icon">✓</div><div class="step-label">تم الطلب</div></div>
    <div class="step done"><div class="step-icon">👨‍🍳</div><div class="step-label">جاري التحضير</div></div>
    <div class="step" id="stepDriver"><div class="step-icon">🛵</div><div class="step-label">في الطريق</div></div>
    <div class="step" id="stepDelivered"><div class="step-icon">🏠</div><div class="step-label">تم التوصيل</div></div>`;

  const r = await fetch(`${API}/api/order/${orderId}`);
  const o = await r.json();

  if(map) map.remove();
  map = L.map('map').setView([o.lat, o.lng], 14);
  L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',{
    attribution:'© OpenStreetMap'
  }).addTo(map);

  customerMarker = L.marker([o.lat,o.lng],{
    icon:L.divIcon({html:'🏠',className:'map-pin',iconSize:[44,44]})
  }).addTo(map).bindPopup('موقعك');

  const dLat = o.lat + 0.012;
  const dLng = o.lng + 0.012;
  driverMarker = L.marker([dLat,dLng],{
    icon:L.divIcon({html:'🛵',className:'map-pin',iconSize:[44,44]})
  }).addTo(map).bindPopup('المندوب في الطريق');

  simulateDriver(dLat,dLng,o.lat,o.lng);

  document.getElementById('trackingInfo').innerHTML = `
    <p><strong>رقم الطلب:</strong> #${o.id}</p>
    <p><strong>الإجمالي:</strong> ${o.total.toFixed(2)} ج.م</p>
    <p><strong>الدفع:</strong> ${o.payment_method==='cash'?'💵 كاش عند الاستلام':'💳 مدفوع بالفيزا'}</p>
    <p><strong>العنوان:</strong> ${o.address}</p>
    <p><strong>رقم المندوب:</strong> 01012345678 📞</p>`;
}

function simulateDriver(sLat,sLng,eLat,eLng){
  let p = 0;
  const t = setInterval(()=>{
    p += 0.02;
    if(p>1){
      clearInterval(t);
      document.getElementById('stepDriver').classList.add('done');
      document.getElementById('stepDelivered').classList.add('done');
      showToast('🎉 وصل طلبك!');
      return;
    }
    const lat = sLat+(eLat-sLat)*p;
    const lng = sLng+(eLng-sLng)*p;
    driverMarker.setLatLng([lat,lng]);
    if(p>0.3) document.getElementById('stepDriver').classList.add('done');
  }, 400);
}

/* ============ Toast ============ */
function showToast(msg){
  let t = document.getElementById('toast');
  if(!t){
    t = document.createElement('div'); t.id='toast';
    t.style.cssText=`position:fixed;bottom:30px;left:50%;transform:translateX(-50%);
      background:#1a1a2e;color:#fff;padding:14px 24px;border-radius:30px;
      font-weight:700;z-index:9999;box-shadow:0 10px 30px rgba(0,0,0,.3);
      transition:.3s;opacity:0;`;
    document.body.appendChild(t);
  }
  t.textContent = msg; t.style.opacity='1';
  clearTimeout(t._tm);
  t._tm = setTimeout(()=>t.style.opacity='0', 2500);
}

/* تشغيل */
loadCategories();
updateCartUI();
