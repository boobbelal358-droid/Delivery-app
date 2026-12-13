let currentStoreId = null;
let currentStoreName = null;

// تحميل المتاجر في شاشة الدخول
async function loadStoresForLogin() {
    const res = await fetch('/api/merchant/stores');
    const stores = await res.json();
    const select = document.getElementById('storeSelect');
    select.innerHTML = '<option value="">-- اختر المتجر --</option>' + 
        stores.map(s => `<option value="${s.id}" data-name="${s.name}">${s.name}</option>`).join('');
}

// تسجيل الدخول
function login() {
    const select = document.getElementById('storeSelect');
    if (!select.value) return alert('اختر متجر أولاً');
    
    currentStoreId = select.value;
    currentStoreName = select.options[select.selectedIndex].getAttribute('data-name');
    
    document.getElementById('loginSection').style.display = 'none';
    document.getElementById('dashboardSection').style.display = 'block';
    document.getElementById('storeNameDisplay').textContent = currentStoreName;
    
    loadMerchantOrders();
    setInterval(loadMerchantOrders, 10000); // تحديث تلقائي
}

function logout() {
    currentStoreId = null;
    document.getElementById('dashboardSection').style.display = 'none';
    document.getElementById('loginSection').style.display = 'block';
}

// إضافة منتج جديد
async function addProduct() {
    const name = document.getElementById('prodName').value;
    const price = document.getElementById('prodPrice').value;
    if (!name || !price) return alert('اكتب اسم المنتج والسعر');

    const res = await fetch('/api/merchant/product', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: name, price: price, store_id: currentStoreId })
    });
    const data = await res.json();
    if (data.status === 'success') {
        alert('✅ تم إضافة المنتج ونشره للعملاء!');
        document.getElementById('prodName').value = '';
        document.getElementById('prodPrice').value = '';
    }
}

// جلب طلبات المتجر
async function loadMerchantOrders() {
    if (!currentStoreId) return;
    const res = await fetch(`/api/merchant/orders/${currentStoreId}`);
    const orders = await res.json();
    const container = document.getElementById('merchantOrders');

    if (orders.length === 0) {
        container.innerHTML = `<div class="empty-state" style="grid-column: 1/-1;"><div class="icon">📭</div><p>لا توجد طلبات جديدة حالياً</p></div>`;
        return;
    }

    container.innerHTML = orders.map(o => `
        <div class="card" style="border-right: 4px solid ${o.status === 'preparing' ? '#3b82f6' : 'var(--primary)'};">
            <h3 style="color: #fff; text-align: right;">طلب #${o.id}</h3>
            <div style="color: #ccc; font-size: 14px; margin-top: 10px;">
                <p>👤 ${o.customer_name}</p>
                <p>📍 ${o.address}</p>
                <p>💰 الحساب: <strong style="color:var(--primary)">${o.total.toFixed(2)} ج.م</strong></p>
            </div>
            ${o.status === 'pending' ? 
                `<button class="btn-primary btn-block btn-accept" style="margin-top: 15px;" onclick="prepareOrder(${o.id})">👨‍🍳 بدء التحضير</button>` : 
                `<div style="margin-top: 15px; text-align: center; color: #3b82f6; font-weight: bold; background: rgba(59,130,246,0.1); padding: 10px; border-radius: 8px;">👨‍🍳 جاري التحضير الآن...</div>`
            }
        </div>
    `).join('');
}

// تغيير حالة الطلب إلى "جاري التحضير"
async function prepareOrder(id) {
    await fetch(`/api/merchant/order/${id}/status`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: 'preparing' })
    });
    alert('تم بدء تحضير الطلب!');
    loadMerchantOrders();
}

// تشغيل شاشة الدخول أول ما الصفحة تفتح
loadStoresForLogin();

