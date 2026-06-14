// --- ГЛОБАЛЬНОЕ СОСТОЯНИЕ ---
let state = {
    user: JSON.parse(localStorage.getItem('user')) || null,
    token: localStorage.getItem('token') || null,
    currentPage: 'home',
    currentAdminTab: 'requests',
    currentProfileTab: 'orders',
    categories: [],
    services: [],
    selectedCategory: null,
    reviews: [],
    staff: [],
    faq: [],
    favorites: [],
    myRequests: [],
    allRequests: [],
    adminUsers: [],
    messages: [],
    loyalty: { points: 0, status_level: 'Bronze' }
};

const API = '/api';

// --- ИНИЦИАЛИЗАЦИЯ ---
document.addEventListener('DOMContentLoaded', async () => {
    console.log('🚀 Инициализация приложения...');
    try {
        await fetchCategories();
        console.log('✅ Категории загружены:', state.categories.length);
    } catch (e) {
        console.error('❌ Ошибка загрузки категорий:', e);
    }
    
    updateUI();
    handleRouting();
    attachGlobalEvents();
    startBalloons();
    
    if(state.user) {
        fetchLoyalty();
    }
    console.log('✨ Приложение готово!');
});

function attachGlobalEvents() {
    document.querySelectorAll('.nav-link').forEach(l => l.onclick = (e) => navigateTo(e.target.dataset.page));
    document.getElementById('auth-form').onsubmit = handleAuth;
    document.getElementById('booking-form').onsubmit = handleBooking;
    document.getElementById('admin-service-form').onsubmit = handleAddService;
    document.getElementById('admin-staff-form').onsubmit = handleAddStaff;
    document.getElementById('auth-switch').onclick = (e) => {
        e.preventDefault();
        showAuth(document.getElementById('modal-title').textContent === 'Вход' ? 'register' : 'login');
    };
}

// --- CORE LOGIC ---
async function handleRouting() {
    const main = document.getElementById('content');
    main.innerHTML = '<div class="hero"><h2>Загрузка...</h2></div>';

    document.querySelectorAll('.nav-link').forEach(l => l.classList.toggle('active', l.dataset.page === state.currentPage));

    switch(state.currentPage) {
        case 'home': renderHome(); break;
        case 'services': await fetchServices(); renderServices(); break;
        case 'staff': await fetchStaff(); renderStaff(); break;
        case 'faq': await fetchFAQ(); renderFAQ(); break;
        case 'profile': 
            if(!state.user) return navigateTo('home');
            await fetchProfileData();
            renderProfile(); 
            break;
        case 'admin':
            if(state.user?.role !== 'admin') return navigateTo('home');
            await fetchAdminData();
            renderAdmin();
            break;
    }
}

function navigateTo(page) {
    state.currentPage = page;
    handleRouting();
}

// --- AUTH ---
function showAuth(type) {
    show('auth-modal');
    const isLogin = type === 'login';
    document.getElementById('modal-title').textContent = isLogin ? 'Вход' : 'Регистрация';
    document.getElementById('reg-fields').classList.toggle('hidden', isLogin);
}

async function handleAuth(e) {
    e.preventDefault();
    const isLogin = document.getElementById('modal-title').textContent === 'Вход';
    const payload = {
        username: document.getElementById('auth-username').value,
        password: document.getElementById('auth-password').value
    };
    if(!isLogin) {
        payload.full_name = document.getElementById('reg-full-name').value;
        payload.email = document.getElementById('reg-email').value;
        payload.phone = document.getElementById('reg-phone').value;
    }

    const res = await fetch(`${API}/auth/${isLogin ? 'login' : 'register'}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
    });
    const data = await res.json();
    if(res.ok) {
        if(isLogin) {
            state.user = data.user;
            state.token = data.token;
            localStorage.setItem('user', JSON.stringify(data.user));
            localStorage.setItem('token', data.token);
            hide('auth-modal');
            fireConfetti();
            updateUI();
            navigateTo('home');
        } else {
            alert('Регистрация успешна! Теперь войдите.');
            showAuth('login');
        }
    } else {
        alert(data.message || 'Произошла ошибка при авторизации');
    }
}

function logout() {
    state.user = null; state.token = null;
    localStorage.clear();
    updateUI();
    navigateTo('home');
    location.reload();
}

function updateUI() {
    if(state.user) {
        hide('auth-buttons');
        show('user-info');
        show('profile-link');
        document.getElementById('display-name').textContent = state.user.full_name || state.user.username;
        if(state.user.role === 'admin' || state.user.role === 'manager') show('admin-link');
    } else {
        show('auth-buttons');
        hide('user-info');
        hide('profile-link');
        hide('admin-link');
    }
}

async function fetchCategories() {
    try {
        const res = await fetch(`${API}/categories`);
        if (!res.ok) throw new Error('Ошибка сервера');
        state.categories = await res.json();
    } catch (e) {
        console.error('fetchCategories error:', e);
        state.categories = [];
    }
}

async function fetchServices() {
    try {
        const url = state.selectedCategory ? `${API}/services?category=${state.selectedCategory}` : `${API}/services`;
        const res = await fetch(url);
        state.services = await res.json();
    } catch (e) {
        console.error('fetchServices error:', e);
    }
}
async function fetchStaff() {
    const res = await fetch(`${API}/staff`);
    state.staff = await res.json();
}
async function fetchFAQ() {
    const res = await fetch(`${API}/faq`);
    state.faq = await res.json();
}
async function fetchProfileData() {
    const headers = { 'Authorization': `Bearer ${state.token}` };
    const [reqs, favs, loy] = await Promise.all([
        fetch(`${API}/requests`, { headers }).then(r => r.json()),
        fetch(`${API}/favorites`, { headers }).then(r => r.json()),
        fetch(`${API}/loyalty`, { headers }).then(r => r.json())
    ]);
    state.myRequests = reqs;
    state.favorites = favs;
    state.loyalty = loy;
}
async function fetchAdminData() {
    // Получение данных для админ-панели
    const headers = { 'Authorization': `Bearer ${state.token}` };
    const [reqs, users] = await Promise.all([
        fetch(`${API}/requests`, { headers }).then(r => r.json()),
        fetch(`${API}/admin/users`, { headers }).then(r => r.json())
    ]);
    state.allRequests = reqs;
    state.adminUsers = users;
}
async function fetchLoyalty() {
    if(!state.token) return;
    const res = await fetch(`${API}/loyalty`, { headers: { 'Authorization': `Bearer ${state.token}` } });
    state.loyalty = await res.json();
}

// --- RENDERING ---
function renderHome() {
    document.getElementById('content').innerHTML = `
        <div class="hero">
            <h1 style="font-size: 6rem;">HOLIDAY<br><span style="color:var(--primary)">NEON</span></h1>
            <p style="font-size: 1.5rem; color: var(--text-dim); max-width: 800px; margin: 0 auto 40px;">
                Мы не просто организуем праздники. Мы создаем новую реальность в Могилеве. Свадьбы, корпоративы, шоу — на грани фантастики.
            </p>
            <div style="display: flex; gap: 20px; justify-content: center;">
                <button class="btn btn-primary" onclick="navigateTo('services')">Посмотреть Услуги</button>
                <button class="btn btn-outline" onclick="navigateTo('staff')">Наша Команда</button>
            </div>
        </div>
        <div class="grid" style="margin-top: 50px;">
            <div class="card"><h3>1000+</h3><p>Успешных ивентов</p></div>
            <div class="card"><h3>50+</h3><p>Артистов и ведущих</p></div>
            <div class="card"><h3>100%</h3><p>Гарантия вау-эффекта</p></div>
        </div>
    `;
}

function renderServices() {
    let html = `
        <h2 style="margin: 40px 0 20px;">Наши Услуги</h2>
        <div class="categories-bar">
            <button class="cat-btn ${!state.selectedCategory ? 'active' : ''}" onclick="filterCat(null)">Все</button>
            ${state.categories.map(c => `<button class="cat-btn ${state.selectedCategory == c.id ? 'active' : ''}" onclick="filterCat(${c.id})">${c.icon} ${c.name}</button>`).join('')}
        </div>
        <div class="grid">
    `;
    state.services.forEach(s => {
        const isFav = state.favorites.some(f => f.id === s.id);
        html += `
            <div class="card" onclick="showServiceDetails(${s.id})" style="cursor:pointer;">
                <img src="${s.image_url}" alt="${s.title}">
                <div style="display: flex; justify-content: space-between; align-items: flex-start;">
                    <h3 style="margin-bottom: 10px;">${s.title}</h3>
                    <button onclick="event.stopPropagation(); toggleFavorite(${s.id})" style="background: none; border: none; font-size: 20px; cursor: pointer;">${isFav ? '❤️' : '🤍'}</button>
                </div>
                <p style="color: var(--text-dim); font-size: 14px; margin-bottom: 20px; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden;">${s.description}</p>
                <div style="display: flex; justify-content: space-between; align-items: center;">
                    <span style="font-weight: 800; color: var(--secondary); font-size: 1.1rem;">${s.price}</span>
                    <button class="btn btn-primary btn-sm" onclick="event.stopPropagation(); showServiceDetails(${s.id})">Подробнее</button>
                </div>
            </div>
        `;
    });
    document.getElementById('content').innerHTML = html + '</div>';
}

function showServiceDetails(id) {
    const s = state.services.find(x => x.id === id);
    if(!s) return;
    
    show('service-details-modal');
    document.getElementById('sd-image').style.backgroundImage = `url(${s.image_url})`;
    document.getElementById('sd-title').textContent = s.title;
    document.getElementById('sd-category').textContent = s.category_name || 'Праздник';
    document.getElementById('sd-desc').textContent = s.description;
    document.getElementById('sd-price').textContent = s.price;
    
    document.getElementById('sd-order-btn').onclick = () => {
        hide('service-details-modal');
        openBooking(s.id, s.title);
    };
}

function filterCat(id) {
    state.selectedCategory = id;
    renderServices();
    fetchServices().then(() => renderServices());
}

async function toggleFavorite(id) {
    if(!state.user) return showAuth('login');
    const isFav = state.favorites.some(f => f.id === id);
    const method = isFav ? 'DELETE' : 'POST';
    const res = await fetch(`${API}/favorites${isFav ? '/' + id : ''}`, {
        method,
        headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${state.token}` },
        body: isFav ? null : JSON.stringify({ service_id: id })
    });
    if(res.ok) {
        await fetchProfileData();
        renderServices();
    }
}

function renderStaff() {
    let html = '<h2 style="margin: 40px 0;">Наши Звезды</h2><div class="grid">';
    state.staff.forEach(p => {
        html += `
            <div class="card" style="text-align: center;">
                <div style="width: 120px; height: 120px; background: var(--bg-darker); border-radius: 50%; margin: 0 auto 20px; border: 2px solid var(--primary); display: flex; align-items: center; justify-content: center; font-size: 50px;">👤</div>
                <h3>${p.name}</h3>
                <p style="color: var(--primary); font-weight: 700;">${p.role}</p>
                <p style="color: var(--text-dim); margin-top: 10px; font-size: 14px;">${p.bio}</p>
                <div style="margin-top: 15px; color: gold;">${'★'.repeat(Math.round(p.rating))}</div>
            </div>
        `;
    });
    document.getElementById('content').innerHTML = html + '</div>';
}

function renderFAQ() {
    let html = `
        <h2 style="margin: 40px 0;">Помощь и Поддержка</h2>
        <div style="display: grid; grid-template-columns: 1.5fr 1fr; gap: 30px;">
            <div>
                ${state.faq.map(f => `
                    <div class="card" style="margin-bottom: 15px;">
                        <h3 style="color: var(--secondary); margin-bottom: 10px;">${f.question}</h3>
                        <p>${f.answer}</p>
                    </div>
                `).join('')}
            </div>
            <div class="card">
                <h3>Задать вопрос админу</h3>
                <form id="support-form" style="margin-top: 20px;">
                    <div class="form-group">
                        <input type="text" id="sup-subject" placeholder="Тема запроса (например: Свадьба 20.08)" required>
                    </div>
                    <div class="form-group">
                        <textarea id="sup-content" placeholder="Ваше сообщение..." required style="height: 120px;"></textarea>
                    </div>
                    <button type="submit" class="btn btn-primary" style="width: 100%;">Отправить</button>
                </form>
            </div>
        </div>
    `;
    document.getElementById('content').innerHTML = html;
    if(document.getElementById('support-form')) {
        document.getElementById('support-form').onsubmit = async (e) => {
            e.preventDefault();
            if(!state.user) return showAuth('login');
            const res = await fetch(`${API}/support`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${state.token}` },
                body: JSON.stringify({ 
                    subject: document.getElementById('sup-subject').value,
                    content: document.getElementById('sup-content').value 
                })
            });
            if(res.ok) { alert('Сообщение отправлено! Админ скоро ответит.'); document.getElementById('support-form').reset(); fireConfetti(); }
        };
    }
}

// --- PROFILE ---
function renderProfile() {
    document.getElementById('content').innerHTML = `
        <h2 style="margin: 40px 0;">Личный Кабинет</h2>
        <div class="profile-grid">
            <div class="side-menu">
                <div style="text-align: center; margin-bottom: 25px;">
                    <div style="width: 80px; height: 80px; background: var(--primary); border-radius: 50%; margin: 0 auto 15px; display: flex; align-items: center; justify-content: center; font-size: 30px;">👤</div>
                    <h3 id="prof-name">${state.user.full_name}</h3>
                    <p style="color: var(--text-dim); font-size: 12px;">Уровень: <span style="color:var(--secondary)">${state.loyalty.status_level}</span></p>
                    <p style="color: var(--primary); font-weight: 800;">${state.loyalty.points} Бонусов</p>
                </div>
                <button class="side-btn ${state.currentProfileTab === 'orders' ? 'active' : ''}" onclick="switchProfileTab('orders')">📦 Мои Заказы</button>
                <button class="side-btn ${state.currentProfileTab === 'favs' ? 'active' : ''}" onclick="switchProfileTab('favs')">❤️ Избранное</button>
                <button class="side-btn ${state.currentProfileTab === 'messages' ? 'active' : ''}" onclick="switchProfileTab('messages')">📩 Ответы Админа</button>
                <button class="side-btn ${state.currentProfileTab === 'settings' ? 'active' : ''}" onclick="switchProfileTab('settings')">⚙️ Настройки</button>
                <button class="side-btn" onclick="logout()" style="color: var(--accent); margin-top: 20px;">🚪 Выход</button>
            </div>
            <div id="profile-content"></div>
        </div>
    `;
    renderProfileTab();
}

function switchProfileTab(tab) {
    state.currentProfileTab = tab;
    renderProfile();
}

async function renderProfileTab() {
    const cont = document.getElementById('profile-content');
    if(state.currentProfileTab === 'orders') {
        // Рендерим историю заказов
        if(state.myRequests.length === 0) html += '<p style="color:var(--text-dim); margin-top:20px;">Вы еще ничего не заказывали.</p>';
        state.myRequests.forEach(r => {
            html += `
                <div class="card" style="margin-top: 15px;">
                    <div style="display: flex; justify-content: space-between;">
                        <h4>${r.service_title}</h4>
                        <span class="badge ${r.status === 'pending' ? 'badge-neon' : 'badge-cyan'}">${r.status}</span>
                    </div>
                    <p style="font-size: 13px; color: var(--text-dim); margin: 5px 0;">${new Date(r.created_at).toLocaleString()}</p>
                    <p style="font-size: 14px; margin-top: 10px;"><strong>Опции:</strong> ${r.extras || 'Нет'}</p>
                    <p style="font-style: italic; color: var(--text-dim); margin-top: 5px;">"${r.comment}"</p>
                </div>
            `;
        });
        cont.innerHTML = html;
    } else if(state.currentProfileTab === 'favs') {
        let html = '<h3>Избранные услуги</h3><div class="grid" style="grid-template-columns: 1fr 1fr; margin-top: 20px;">';
        state.favorites.forEach(s => {
            html += `
                <div class="card">
                    <img src="${s.image_url}" style="height: 150px;">
                    <h4>${s.title}</h4>
                    <button class="btn btn-outline btn-sm" style="width: 100%; margin-top: 10px;" onclick="navigateTo('services')">Смотреть</button>
                </div>
            `;
        });
        cont.innerHTML = html + '</div>';
    } else if(state.currentProfileTab === 'messages') {
        // Загружаем только сообщения текущего пользователя
        const res = await fetch(`${API}/support`, { headers: { 'Authorization': `Bearer ${state.token}` } }); 
        let html = '<h3>Ваши обращения</h3>';
        const myMsgs = await res.json();
        if(!Array.isArray(myMsgs) || myMsgs.length === 0) html += '<p style="color:var(--text-dim); margin-top:20px;">У вас пока нет обращений.</p>';
        else {
            myMsgs.forEach(m => {
                html += `
                    <div class="card" style="margin-top: 15px; border-left: 4px solid ${m.admin_reply ? 'var(--secondary)' : 'var(--primary)'}">
                        <div style="display: flex; justify-content: space-between;">
                            <strong>Тема: ${m.subject || 'Без темы'}</strong>
                            <span style="font-size: 11px; color: var(--text-dim);">${new Date(m.created_at).toLocaleDateString()}</span>
                        </div>
                        <p style="margin-top: 10px;">${m.content}</p>
                        ${m.admin_reply ? `
                            <div style="margin-top: 15px; padding: 10px; background: var(--bg-darker); border-radius: 8px; border-top: 2px solid var(--secondary);">
                                <strong style="color: var(--secondary);">Ответ Админа:</strong>
                                <p style="margin-top: 5px;">${m.admin_reply}</p>
                            </div>
                        ` : '<p style="margin-top: 10px; color: var(--primary); font-size: 12px;">Ожидание ответа...</p>'}
                    </div>
                `;
            });
        }
        cont.innerHTML = html;
    } else {
        cont.innerHTML = `
            <h3>Настройки профиля</h3>
            <div class="card" style="margin-top: 20px; max-width: 500px;">
                <div class="form-group"><label>Имя</label><input type="text" value="${state.user.full_name}" readonly></div>
                <div class="form-group"><label>Email</label><input type="text" value="${state.user.email}" readonly></div>
                <div class="form-group"><label>Телефон</label><input type="text" value="${state.user.phone}" readonly></div>
                <button class="btn btn-primary" onclick="alert('В разработке')">Сохранить</button>
            </div>
        `;
    }
}

// --- ADMIN ---
function renderAdmin() {
    document.getElementById('content').innerHTML = `
        <h2 style="margin: 40px 0;">Панель Управления</h2>
        <div class="categories-bar" style="margin-bottom: 30px;">
            <button class="cat-btn ${state.currentAdminTab === 'requests' ? 'active' : ''}" onclick="switchAdminTab('requests')">Заявки</button>
            <button class="cat-btn ${state.currentAdminTab === 'services' ? 'active' : ''}" onclick="switchAdminTab('services')">Услуги</button>
            <button class="cat-btn ${state.currentAdminTab === 'staff' ? 'active' : ''}" onclick="switchAdminTab('staff')">Команда</button>
            <button class="cat-btn ${state.currentAdminTab === 'users' ? 'active' : ''}" onclick="switchAdminTab('users')">Пользователи</button>
            <button class="cat-btn ${state.currentAdminTab === 'chat' ? 'active' : ''}" onclick="switchAdminTab('chat')">Сообщения</button>
        </div>
        <div id="admin-content"></div>
    `;
    renderAdminTab();
}

function switchAdminTab(tab) {
    state.currentAdminTab = tab;
    renderAdmin();
}

function renderAdminTab() {
    const cont = document.getElementById('admin-content');
    if(state.currentAdminTab === 'requests') {
        let html = '<table class="admin-table"><thead><tr><th>ID</th><th>Клиент / Контакты</th><th>Праздник</th><th>Опции</th><th>Статус</th><th>Действие</th></tr></thead><tbody>';
        state.allRequests.forEach(r => {
            html += `
                <tr>
                    <td>#${r.id}</td>
                    <td>
                        <strong>${r.full_name}</strong><br>
                        <span style="font-size:11px; color:var(--text-dim)">${r.email}</span><br>
                        <span style="font-size:11px; color:var(--secondary)">${r.phone}</span>
                    </td>
                    <td>${r.service_title}</td>
                    <td><span style="font-size:11px;">${r.extras || '-'}</span></td>
                    <td><span class="badge ${r.status === 'pending' ? 'badge-neon' : 'badge-cyan'}">${r.status}</span></td>
                    <td>
                        <select onchange="updateStatus(${r.id}, this.value)" style="background:var(--bg); color:white; border:1px solid var(--primary); padding:5px; border-radius:5px;">
                            <option value="pending" ${r.status === 'pending' ? 'selected' : ''}>Ждет</option>
                            <option value="approved" ${r.status === 'approved' ? 'selected' : ''}>Одобрить</option>
                            <option value="completed" ${r.status === 'completed' ? 'selected' : ''}>Готово</option>
                        </select>
                    </td>
                </tr>
            `;
        });
        cont.innerHTML = html + '</tbody></table>';
    } else if(state.currentAdminTab === 'services') {
        let html = '<button class="btn btn-primary btn-sm" onclick="openAddServiceModal()">+ Добавить Услугу</button><div class="grid" style="margin-top: 20px;">';
        state.services.forEach(s => {
            html += `
                <div class="card" style="padding: 10px; display: flex; gap: 15px; align-items: center;">
                    <img src="${s.image_url}" style="width: 80px; height: 80px; margin: 0; border-radius: 8px; object-fit: cover;">
                    <div style="flex: 1;">
                        <h4 style="font-size: 14px;">${s.title}</h4>
                        <p style="font-size: 12px; color: var(--primary);">${s.price}</p>
                    </div>
                    <div style="display: flex; flex-direction: column; gap: 5px;">
                        <button class="btn btn-outline btn-sm" onclick="openEditServiceModal(${s.id})" style="padding: 5px 10px;">Редактировать</button>
                        <button class="btn btn-outline btn-sm" onclick="deleteService(${s.id})" style="color:var(--accent); border-color:var(--accent); padding: 5px 10px;">Удалить</button>
                    </div>
                </div>
            `;
        });
        cont.innerHTML = html + '</div>';
    } else if(state.currentAdminTab === 'staff') {
        let html = '<button class="btn btn-primary btn-sm" onclick="openAddStaffModal()">+ Добавить в Команду</button><div class="grid" style="margin-top: 20px;">';
        state.staff.forEach(p => {
            html += `
                <div class="card" style="padding: 10px; display: flex; gap: 15px; align-items: center;">
                    <img src="${p.photo_url || ''}" style="width: 60px; height: 60px; border-radius: 50%; object-fit: cover; background: var(--bg-darker);">
                    <div style="flex: 1;">
                        <h4 style="font-size: 14px;">${p.name}</h4>
                        <p style="font-size: 12px; color: var(--primary);">${p.role}</p>
                    </div>
                    <div style="display: flex; flex-direction: column; gap: 5px;">
                        <button class="btn btn-outline btn-sm" onclick="openEditStaffModal(${p.id})" style="padding: 5px 10px;">Изм.</button>
                        <button class="btn btn-outline btn-sm" onclick="deleteStaff(${p.id})" style="color:var(--accent); border-color:var(--accent); padding: 5px 10px;">Х</button>
                    </div>
                </div>
            `;
        });
        cont.innerHTML = html + '</div>';
    } else if(state.currentAdminTab === 'users') {
        let html = '<table class="admin-table"><thead><tr><th>ID</th><th>Username / Имя</th><th>Роль</th><th>Лояльность (Баллы / Уровень)</th><th>Действие</th></tr></thead><tbody>';
        state.adminUsers.forEach(u => {
            html += `
                <tr>
                    <td>${u.id}</td>
                    <td>
                        <strong>${u.username}</strong><br>
                        <span style="font-size:11px; color:var(--text-dim)">${u.full_name}</span>
                    </td>
                    <td>
                        ${state.user.role === 'admin' ? `
                        <select onchange="updateUserRole(${u.id}, this.value)" style="background:var(--bg); color:white; border:1px solid var(--secondary); padding:5px; border-radius:5px;">
                            <option value="user" ${u.role === 'user' ? 'selected' : ''}>User</option>
                            <option value="manager" ${u.role === 'manager' ? 'selected' : ''}>Manager</option>
                            <option value="admin" ${u.role === 'admin' ? 'selected' : ''}>Admin</option>
                        </select>` : u.role}
                    </td>
                    <td>
                        <div style="display: flex; gap: 5px; align-items: center;">
                            <input type="number" id="pts-${u.id}" value="${u.points || 0}" style="width: 60px; padding: 4px; font-size: 12px;">
                            <select id="lvl-${u.id}" style="padding: 4px; font-size: 12px; background: var(--bg); color: white;">
                                <option value="Bronze" ${u.status_level === 'Bronze' ? 'selected' : ''}>Bronze</option>
                                <option value="Silver" ${u.status_level === 'Silver' ? 'selected' : ''}>Silver</option>
                                <option value="Gold" ${u.status_level === 'Gold' ? 'selected' : ''}>Gold</option>
                                <option value="Platinum" ${u.status_level === 'Platinum' ? 'selected' : ''}>Platinum</option>
                            </select>
                            <button onclick="updateLoyalty(${u.id})" class="btn btn-primary btn-sm" style="padding: 4px 8px;">💾</button>
                        </div>
                    </td>
                    <td>
                        ${state.user.role === 'admin' ? `<button class="btn btn-outline btn-sm" style="color:var(--accent)" onclick="deleteUser(${u.id})">Удалить</button>` : '-'}
                    </td>
                </tr>
            `;
        });
        cont.innerHTML = html + '</tbody></table>';
    } else if(state.currentAdminTab === 'chat') {
        renderAdminSupportMessages();
    }
}

async function renderAdminSupportMessages() {
    const res = await fetch(`${API}/support`, { headers: { 'Authorization': `Bearer ${state.token}` } });
    const msgs = await res.json();
    let html = `<h3>Сообщения от пользователей</h3><div style="margin-top:20px;">`;
    msgs.forEach(m => {
        html += `
            <div class="card" style="margin-bottom: 15px; border-left: 4px solid ${m.admin_reply ? 'var(--secondary)' : 'var(--primary)'};">
                <div style="display: flex; justify-content: space-between;">
                    <div>
                        <strong style="color: var(--secondary);">ТЕМА: ${m.subject}</strong><br>
                        <strong>${m.full_name} (@${m.username})</strong>
                    </div>
                    <span style="font-size: 12px; color: var(--text-dim);">${new Date(m.created_at).toLocaleString()}</span>
                </div>
                <p style="margin-top: 10px; font-size: 14px;">${m.content}</p>
                
                ${m.admin_reply ? `
                    <div style="margin-top: 15px; padding: 10px; background: var(--bg-darker); border-radius: 8px; border: 1px solid var(--secondary);">
                        <strong style="color: var(--secondary);">Ваш ответ:</strong>
                        <p>${m.admin_reply}</p>
                    </div>
                ` : `
                    <div style="margin-top: 15px; display: flex; gap: 10px;">
                        <input type="text" id="reply-${m.id}" placeholder="Введите ответ..." style="flex: 1; padding: 8px;">
                        <button class="btn btn-primary btn-sm" onclick="sendReply(${m.id})">Ответить</button>
                    </div>
                `}
            </div>
        `;
    });
    document.getElementById('admin-content').innerHTML = html + '</div>';
}

async function sendReply(id) {
    const reply = document.getElementById(`reply-${id}`).value;
    if(!reply) return;
    const res = await fetch(`${API}/admin/support/${id}/reply`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${state.token}` },
        body: JSON.stringify({ reply })
    });
    if(res.ok) { fireConfetti(); renderAdminSupportMessages(); }
}

// --- ACTIONS ---
async function updateStatus(id, status) {
    const res = await fetch(`${API}/requests/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${state.token}` },
        body: JSON.stringify({ status })
    });
    if(res.ok) { fireConfetti(); await fetchAdminData(); renderAdminTab(); }
}

async function handleAddService(e) {
    e.preventDefault();
    const id = document.getElementById('as-id').value;
    const payload = {
        category_id: document.getElementById('as-category').value,
        title: document.getElementById('as-title').value,
        description: document.getElementById('as-desc').value,
        price: document.getElementById('as-price').value,
        image_url: document.getElementById('as-img').value
    };
    
    const url = id ? `${API}/services/${id}` : `${API}/services`;
    const method = id ? 'PUT' : 'POST';

    const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${state.token}` },
        body: JSON.stringify(payload)
    });
    if(res.ok) { 
        hide('admin-service-modal'); 
        fireConfetti(); 
        await fetchServices(); 
        renderAdminTab(); 
    }
}

function openAddServiceModal() {
    document.getElementById('asm-title').textContent = 'Добавить Услугу';
    document.getElementById('as-id').value = '';
    document.getElementById('admin-service-form').reset();
    show('admin-service-modal');
}

function openEditServiceModal(id) {
    const s = state.services.find(x => x.id === id);
    if(!s) return;
    document.getElementById('asm-title').textContent = 'Редактировать Услугу';
    document.getElementById('as-id').value = s.id;
    document.getElementById('as-category').value = s.category_id;
    document.getElementById('as-title').value = s.title;
    document.getElementById('as-desc').value = s.description;
    document.getElementById('as-price').value = s.price;
    document.getElementById('as-img').value = s.image_url;
    show('admin-service-modal');
}

async function deleteService(id) {
    if(confirm('Удалить услугу?')) {
        await fetch(`${API}/services/${id}`, { method: 'DELETE', headers: { 'Authorization': `Bearer ${state.token}` } });
        await fetchServices();
        renderAdminTab();
    }
}

async function deleteUser(id) {
    if(confirm('Удалить пользователя?')) {
        await fetch(`${API}/admin/users/${id}`, { method: 'DELETE', headers: { 'Authorization': `Bearer ${state.token}` } });
        await fetchAdminData();
        renderAdminTab();
    }
}

async function updateUserRole(id, role) {
    const res = await fetch(`${API}/admin/users/${id}/role`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${state.token}` },
        body: JSON.stringify({ role })
    });
    if(res.ok) { fireConfetti(); await fetchAdminData(); renderAdminTab(); }
}

async function handleAddStaff(e) {
    e.preventDefault();
    const id = document.getElementById('asf-id').value;
    const payload = {
        name: document.getElementById('asf-name').value,
        role: document.getElementById('asf-role').value,
        bio: document.getElementById('asf-bio').value,
        photo_url: document.getElementById('asf-photo').value
    };
    const url = id ? `${API}/staff/${id}` : `${API}/staff`;
    const method = id ? 'PUT' : 'POST';
    const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${state.token}` },
        body: JSON.stringify(payload)
    });
    if(res.ok) { hide('admin-staff-modal'); fireConfetti(); await fetchStaff(); renderAdminTab(); }
}

function openAddStaffModal() {
    document.getElementById('astm-title').textContent = 'Добавить в Команду';
    document.getElementById('asf-id').value = '';
    document.getElementById('admin-staff-form').reset();
    show('admin-staff-modal');
}

function openEditStaffModal(id) {
    const p = state.staff.find(x => x.id === id);
    if(!p) return;
    document.getElementById('astm-title').textContent = 'Редактировать Команду';
    document.getElementById('asf-id').value = p.id;
    document.getElementById('asf-name').value = p.name;
    document.getElementById('asf-role').value = p.role;
    document.getElementById('asf-bio').value = p.bio;
    document.getElementById('asf-photo').value = p.photo_url || '';
    show('admin-staff-modal');
}

async function deleteStaff(id) {
    if(confirm('Удалить из команды?')) {
        await fetch(`${API}/staff/${id}`, { method: 'DELETE', headers: { 'Authorization': `Bearer ${state.token}` } });
        await fetchStaff();
        renderAdminTab();
    }
}

async function updateLoyalty(uid) {
    const points = document.getElementById(`pts-${uid}`).value;
    const status_level = document.getElementById(`lvl-${uid}`).value;
    const res = await fetch(`${API}/admin/loyalty/${uid}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${state.token}` },
        body: JSON.stringify({ points, status_level })
    });
    if(res.ok) { fireConfetti(); alert('Бонусы обновлены!'); }
}

function openBooking(id, title) {
    if(!state.user) return showAuth('login');
    show('booking-modal');
    document.getElementById('booking-service-id').value = id;
    document.getElementById('booking-service-title').textContent = title;
    
    // Set points
    document.getElementById('booking-available-points').textContent = state.loyalty.points;
    document.getElementById('booking-spend-points').max = state.loyalty.points;
}

async function handleBooking(e) {
    e.preventDefault();
    const used_points = parseInt(document.getElementById('booking-spend-points').value) || 0;
    const extras = Array.from(document.querySelectorAll('input[name="extras"]:checked')).map(c => c.value).join(', ');
    const res = await fetch(`${API}/requests`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${state.token}` },
        body: JSON.stringify({
            service_id: document.getElementById('booking-service-id').value,
            comment: document.getElementById('booking-comment').value,
            used_points,
            extras
        })
    });
    if(res.ok) { fireConfetti(); hide('booking-modal'); navigateTo('profile'); }
    else { const d = await res.json(); alert(d.message); }
}

// --- CHAT SYSTEM REMOVED (Replaced by FAQ Support Form) ---

// --- EFFECTS ---
function fireConfetti() {
    confetti({ particleCount: 150, spread: 70, origin: { y: 0.6 }, colors: ['#bc13fe', '#00f3ff', '#ffffff'] });
}
function startBalloons() {
    setInterval(() => {
        const b = document.createElement('div');
        b.className = 'balloon';
        b.style.left = Math.random() * 100 + 'vw';
        b.style.backgroundColor = ['#bc13fe', '#00f3ff', '#ff0055'][Math.floor(Math.random() * 3)];
        b.style.opacity = '0.4';
        document.body.appendChild(b);
        setTimeout(() => b.remove(), 10000);
    }, 3000);
}
function show(id) { document.getElementById(id).classList.remove('hidden'); }
function hide(id) { document.getElementById(id).classList.add('hidden'); }
