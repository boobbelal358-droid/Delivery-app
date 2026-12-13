let driverMap;
let activeOrderId = null;

async function loadOrders() {
    try {
        const res = await fetch('/api/driver/orders');
        const orders = await res.json();
        const container = document.getElementById('ordersList');

        if (orders.length === 0) {
            container.innerHTML = `<div class="empty-state" style="grid-column: 1/-1;"><div class="icon">☕</div><p>لا توجد طلبات جديدة حالياً</p></div>`;
            return;
        }

        container.innerHTML = orders.map(o => {
            const isAccepted = o.status === 'accepted';
            // بنشيك لو العميل مسجل لوكيشن ولا لأ
            const hasLocation = (o.lat && o.lng); 
            
            return `
            <div class="card order-card">
                <h3 style="color: #fff; text-align: right; margin-bottom: 10px;">طلب #${o.id}</h3>
                <div class="order-details">
                    <p>👤 العميل: <strong>${o.customer_name}</strong></p>
                    <p>📞 الهاتف: <strong>${o.phone}</strong></p>
                    <p>📍 العنوان: ${o.address}</p>
                    <p>💰 الحساب: <strong>${o.total.toFixed(2)} ج.م</strong> (${o.payment_method === 'cash' ? 'كاش 💵' : 'فيزا مدفوعة 💳'})</p>
                </div>
                <button class="btn-primary btn-block ${isAccepted ? 'btn-deliver' : 'btn-accept'}" 
                    style="margin-top: 15px;" 
                    onclick="${isAccepted ? `showMap(${o.id}, '${o.lat}', '${o.lng}')` : `acceptOrder(${o.id})`}">
                    ${isAccepted ? '🗺️ عرض الخريطة والتوصيل' : '✅ قبول الطلب'}
                </button>
            </div>
            `;
        }).join('');
    } catch (error) {
        console.error("Error loading orders:", error);
    }
}

async function acceptOrder(id) {
    try {
        const res = await fetch(`/api/driver/accept/${id}`, { method: 'POST' });
        const data = await res.json();
        
        if (data.status === 'success') {
            alert('تم قبول الطلب! توجه للعميل الآن 🛵');
            loadOrders(); // تحديث القائمة
        } else {
            alert('حدث خطأ أثناء قبول الطلب');
        }
    } catch (error) {
        alert('خطأ في الاتصال بالسيرفر. تأكد أن السيرفر شغال.');
        console.error(error);
    }
}

function showMap(orderId, lat, lng) {
    activeOrderId = orderId;
    document.getElementById('activeOrderMapContainer').style.display = 'block';
    document.getElementById('finishBtn').style.display = 'block';

    if (driverMap) driverMap.remove();
    
    // لو العميل مختارش لوكيشن
    if (!lat || !lng || lat === 'None' || lng === 'None') {
        alert('العميل لم يقم بتحديد موقعه على الخريطة، استخدم العنوان المكتوب.');
        return;
    }

    driverMap = L.map('driverMap').setView([parseFloat(lat), parseFloat(lng)], 15);
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png').addTo(driverMap);
    L.marker([parseFloat(lat), parseFloat(lng)], {
        icon: L.divIcon({html:'🏠',className:'map-pin',iconSize:[44,44]})
    }).addTo(driverMap).bindPopup('موقع العميل').openPopup();
}

async function finishDelivery() {
    if (!activeOrderId) return;
    try {
        await fetch(`/api/driver/deliver/${activeOrderId}`, { method: 'POST' });
        alert('عاش جداً! تم توصيل الطلب بنجاح 🎉');
        document.getElementById('activeOrderMapContainer').style.display = 'none';
        activeOrderId = null;
        loadOrders();
    } catch (error) {
        console.error(error);
    }
}

// تحميل الطلبات أول ما الصفحة تفتح
loadOrders();
setInterval(loadOrders, 10000); 
