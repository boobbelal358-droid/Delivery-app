from flask import Flask, render_template, request, jsonify, redirect, url_for
from models import db, Category, Store, Product, Order, OrderItem, User
from flask_login import LoginManager, login_user, logout_user, login_required, current_user
from werkzeug.security import generate_password_hash, check_password_hash

app = Flask(__name__)
app.config['SQLALCHEMY_DATABASE_URI'] = 'sqlite:///delivery.db'
app.config['SQLALCHEMY_TRACK_MODIFICATIONS'] = False
app.secret_key = 'super_secret_key_123'
db.init_app(app)

login_manager = LoginManager()
login_manager.init_app(app)
login_manager.login_view = 'merchant_login'

@login_manager.user_loader
def load_user(user_id):
    return User.query.get(int(user_id))

# ==========================================
# 1. البيانات التجريبية (Seed Data)
# ==========================================
def seed_data():
    # إنشاء حساب المدير (إنت) لو مش موجود
    if not User.query.filter_by(username='admin').first():
        admin = User(
            username='admin', 
            password_hash=generate_password_hash('admin123'), 
            role='admin', 
            is_approved=True
        )
        db.session.add(admin)
        db.session.commit()

    if Category.query.first(): return
    
    cats = [('صيدليات','💊'),('جزارة','🥩'),('سوبر ماركت','🛒'),('مطاعم','🍔'),('ملابس','👕')]
    for name, icon in cats:
        db.session.add(Category(name=name, icon=icon))
    db.session.commit()

    stores = [('صيدلية',1,'شارع التحرير',4.8),('جزارة',2,'مدينة نصر',4.6),
              ('سوبر ماركت',3,'شارع الجيش',4.9),('مطعم',4,'وسط البلد',4.9),('متجر ملابس',5,'سيتي ستارز',4.4)]
    for n,c,a,r in stores:
        db.session.add(Store(name=n, category_id=c, address=a, rating=r))
    db.session.commit()

    products = [('باراسيتامول 500mg',25,1),('فيتامين C',60,1),('لحم بقري كيلو',350,2),
                ('دجاج بلدي كيلو',120,2),('برجر دوبل',85,4),('شاورما فراخ',65,4),
                ('تيشيرت قطن',250,5),('بنطلون جينز',450,5)]
    for n,p,s in products:
        db.session.add(Product(name=n, price=p, store_id=s))
    db.session.commit()

    sm_products = [
        ('أرز 1 كيلو (قطاعي)', 25, 3, 'retail'),('سكر 1 كيلو (قطاعي)', 30, 3, 'retail'),
        ('زيت 1 لتر (قطاعي)', 70, 3, 'retail'),('كرتونة أرز 10 كيلو (جملة)', 220, 3, 'wholesale'),
        ('كرتونة سكر 10 كيلو (جملة)', 270, 3, 'wholesale'),('كرتونة زيت 12 لتر (جملة)', 750, 3, 'wholesale'),
    ]
    for name, price, sid, ptype in sm_products:
        db.session.add(Product(name=name, price=price, store_id=sid, product_type=ptype))
    db.session.commit()

# ==========================================
# 2. مسارات العملاء (مختصرة)
# ==========================================
@app.route('/')
def home(): return render_template('index.html')

@app.route('/api/categories')
def get_categories():
    return jsonify([{'id':c.id,'name':c.name,'icon':c.icon,'stores_count':len(c.stores)} for c in Category.query.all()])

@app.route('/api/stores/<int:cid>')
def get_stores(cid):
    return jsonify([{'id':s.id,'name':s.name,'address':s.address,'rating':s.rating} for s in Store.query.filter_by(category_id=cid).all()])

@app.route('/api/products/<int:sid>')
def get_products(sid):
    return jsonify([{'id':p.id,'name':p.name,'price':p.price, 'type': getattr(p, 'product_type', 'retail')} for p in Product.query.filter_by(store_id=sid).all()])

@app.route('/api/order', methods=['POST'])
def create_order():
    data = request.json
    total = 0
    items_data = []
    for item in data['items']:
        p = Product.query.get(item['product_id'])
        if p:
            total += p.price * item['quantity']
            items_data.append((p.id, item['quantity'], p.price))
    order = Order(customer_name=data['customer_name'], phone=data.get('phone'),
        address=data['address'], lat=data.get('lat'), lng=data.get('lng'),
        payment_method=data.get('payment_method','cash'), total=total)
    db.session.add(order)
    db.session.commit()
    for pid, qty, price in items_data:
        db.session.add(OrderItem(order_id=order.id, product_id=pid, quantity=qty, price=price))
    db.session.commit()
    return jsonify({'order_id':order.id, 'total':total, 'status':'success'})

@app.route('/api/order/<int:oid>')
def get_order(oid):
    o = Order.query.get_or_404(oid)
    return jsonify({'id':o.id,'customer_name':o.customer_name,'phone':o.phone,
                    'address':o.address,'lat':o.lat,'lng':o.lng,
                    'total':o.total,'payment_method':o.payment_method,'status':o.status})

# ==========================================
# 3. مسارات المندوب (مختصرة)
# ==========================================
@app.route('/driver')
def driver_page(): return render_template('driver.html')

@app.route('/api/driver/orders')
def get_driver_orders():
    orders = Order.query.filter(Order.status.in_(['pending', 'accepted'])).all()
    return jsonify([{'id': o.id, 'customer_name': o.customer_name, 'phone': o.phone,
        'address': o.address, 'lat': o.lat, 'lng': o.lng,
        'total': o.total, 'payment_method': o.payment_method, 'status': o.status} for o in orders])

@app.route('/api/driver/accept/<int:oid>', methods=['POST'])
def accept_order(oid):
    o = Order.query.get_or_404(oid)
    o.status = 'accepted'
    db.session.commit()
    return jsonify({'status': 'success'})

@app.route('/api/driver/deliver/<int:oid>', methods=['POST'])
def deliver_order(oid):
    o = Order.query.get_or_404(oid)
    o.status = 'delivered'
    db.session.commit()
    return jsonify({'status': 'success'})

# ==========================================
# 4. مسارات التاجر
# ==========================================
@app.route('/merchant/login', methods=['GET', 'POST'])
def merchant_login():
    if request.method == 'POST':
        username = request.form.get('username')
        password = request.form.get('password')
        user = User.query.filter_by(username=username).first()
        
        if user and check_password_hash(user.password_hash, password):
            # لو الحساب تاجر ولسه موافقش عليه، نمنعه
            if user.role == 'merchant' and not user.is_approved:
                return render_template('merchant.html', error='حسابك قيد المراجعة من الإدارة. يرجى الانتظار حتى يتم تفعيله.')
            
            login_user(user)
            # لو الحساب أدمن، نوديه صفحة الأدمن، لو تاجر نوديه لوحة التحكم
            if user.role == 'admin':
                return redirect(url_for('admin_page'))
            return redirect(url_for('merchant_page'))
        else:
            return render_template('merchant.html', error='اسم المستخدم أو كلمة المرور غير صحيحة')
    return render_template('merchant.html')

@app.route('/merchant/register', methods=['POST'])
def merchant_register():
    store_name = request.form.get('store_name')
    username = request.form.get('username')
    password = request.form.get('password')
    if User.query.filter_by(username=username).first():
        return render_template('merchant.html', error='اسم المستخدم موجود بالفعل')
    
    new_store = Store(name=store_name, category_id=4, address='غير محدد', rating=5.0)
    db.session.add(new_store)
    db.session.commit()
    
    # التاجر بيتسجل بـ is_approved = False
    new_user = User(username=username, password_hash=generate_password_hash(password), 
                    role='merchant', store_id=new_store.id, is_approved=False)
    db.session.add(new_user)
    db.session.commit()
    return render_template('merchant.html', success='تم إنشاء الحساب! يرجى الانتظار حتى توافق الإدارة على متجرك.')

@app.route('/merchant/logout')
@login_required
def merchant_logout():
    logout_user()
    return redirect(url_for('merchant_login'))

@app.route('/merchant')
@login_required
def merchant_page():
    if current_user.role != 'merchant' or not current_user.is_approved: 
        return redirect(url_for('merchant_login'))
    return render_template('merchant.html', store_name=current_user.store.name)

@app.route('/api/merchant/product', methods=['POST'])
@login_required
def add_product():
    if not current_user.is_approved: return jsonify({'status': 'error', 'message': 'غير مصرح'}), 403
    data = request.json
    new_product = Product(name=data['name'], price=float(data['price']), store_id=current_user.store_id)
    db.session.add(new_product)
    db.session.commit()
    return jsonify({'status': 'success', 'message': 'تم إضافة المنتج'})

@app.route('/api/merchant/orders')
@login_required
def get_merchant_orders():
    orders = Order.query.join(OrderItem).join(Product).filter(
        Product.store_id == current_user.store_id, Order.status.in_(['pending', 'preparing'])
    ).distinct().all()
    return jsonify([{'id': o.id, 'customer_name': o.customer_name, 'phone': o.phone,
        'address': o.address, 'total': o.total, 'status': o.status} for o in orders])

@app.route('/api/merchant/order/<int:oid>/status', methods=['POST'])
@login_required
def update_order_status(oid):
    data = request.json
    o = Order.query.get_or_404(oid)
    o.status = data['status']
    db.session.commit()
    return jsonify({'status': 'success'})

# ==========================================
# 5. لوحة تحكم الأدمن (إنت)
# ==========================================
@app.route('/admin')
@login_required
def admin_page():
    if current_user.role != 'admin': return "غير مصرح لك بالدخول", 403
    # جلب التجار اللي مستنيين موافقة
    pending_merchants = User.query.filter_by(role='merchant', is_approved=False).all()
    return render_template('admin.html', pending=pending_merchants)

@app.route('/api/admin/approve/<int:user_id>', methods=['POST'])
@login_required
def approve_merchant(user_id):
    if current_user.role != 'admin': return jsonify({'status': 'error'}), 403
    user = User.query.get(user_id)
    if user:
        user.is_approved = True
        db.session.commit()
        return jsonify({'status': 'success'})
    return jsonify({'status': 'error'}), 404

# ==========================================
# 6. التشغيل
# ==========================================
if __name__ == '__main__':
    with app.app_context():
        db.create_all()
        seed_data()
    app.run(debug=True)
