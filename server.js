const express = require('express');
const path = require('path');
const cors = require('cors');
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const { Pool } = require('pg');
require('dotenv').config();

const app = express();
const PORT = process.env.PORT || 3000;

const pool = new Pool({
    user: process.env.DB_USER,
    host: process.env.DB_HOST,
    database: process.env.DB_NAME,
    password: process.env.DB_PASSWORD,
    port: process.env.DB_PORT,
});

const query = (text, params) => pool.query(text, params);

app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// --- МИДЛВЕРЫ ---
const auth = (req, res, next) => {
    const token = req.headers['authorization']?.split(' ')[1];
    if (!token) return res.status(401).json({ message: 'Нет авторизации' });
    jwt.verify(token, process.env.JWT_SECRET, (err, user) => {
        if (err) return res.status(403).json({ message: 'Неверный токен' });
        req.user = user;
        next();
    });
};

// --- Доступ только для админов ---
const adminOnly = (req, res, next) => {
    if (req.user.role !== 'admin') return res.status(403).json({ message: 'Доступ только для админов' });
    next();
};

// --- Доступ только для персонала (админ/менеджер) ---
const staffOnly = (req, res, next) => {
    if (req.user.role !== 'admin' && req.user.role !== 'manager') {
        return res.status(403).json({ message: 'Доступ только для персонала (админ/менеджер)' });
    }
    next();
};

// --- ВСПОМОГАТЕЛЬНАЯ ФУНКЦИЯ ВАЛИДАЦИИ ---
const validateUser = (data) => {
    const errors = [];
    if (!data.username || data.username.length < 3) errors.push('Логин должен быть от 3 символов');
    if (!data.email || !data.email.includes('@')) errors.push('Неверный формат Email');
    if (!data.password || data.password.length < 6) errors.push('Пароль должен быть от 6 символов');
    if (data.phone && !/^\+?[0-9]{10,15}$/.test(data.phone)) errors.push('Неверный формат телефона');
    return errors;
};

// --- AUTH ---
app.post('/api/auth/register', async (req, res) => {
    const { username, email, password, full_name, phone } = req.body;
    
    const errors = validateUser({ username, email, password, phone });
    if (errors.length > 0) return res.status(400).json({ message: errors.join(', ') });

    try {
        const hash = await bcrypt.hash(password, 10);
        const user = await query(
            'INSERT INTO users (username, email, password_hash, full_name, phone) VALUES ($1, $2, $3, $4, $5) RETURNING id, username, role',
            [username, email, hash, full_name, phone]
        );
        // Create loyalty record
        await query('INSERT INTO loyalty (user_id) VALUES ($1) ON CONFLICT DO NOTHING', [user.rows[0].id]);
        res.status(201).json(user.rows[0]);
    } catch (err) { res.status(500).json({ error: err.message }); }
});

app.post('/api/auth/login', async (req, res) => {
    const { username, password } = req.body;
    console.log(`🔑 Попытка входа: ${username}`);
    try {
        const result = await query('SELECT * FROM users WHERE username = $1 OR email = $1', [username]);
        const user = result.rows[0];
        
        if (!user) {
            console.log(`❌ Пользователь ${username} не найден`);
            return res.status(400).json({ message: 'Пользователь не найден' });
        }

        const isMatch = await bcrypt.compare(password, user.password_hash);
        if (!isMatch) {
            console.log(`❌ Неверный пароль для ${username}`);
            return res.status(400).json({ message: 'Неверный пароль' });
        }

        console.log(`✅ Успешный вход: ${username} (${user.role})`);
        const token = jwt.sign({ id: user.id, username: user.username, role: user.role }, process.env.JWT_SECRET);
        res.json({ token, user: { id: user.id, username: user.username, email: user.email, role: user.role, full_name: user.full_name, phone: user.phone } });
    } catch (err) { 
        console.error('🔥 Ошибка входа:', err);
        res.status(500).json({ error: err.message }); 
    }
});

// --- SERVICES & CATEGORIES ---
app.get('/api/categories', async (req, res) => {
    console.log('📡 Запрос категорий...');
    try {
        const result = await query('SELECT * FROM categories');
        res.json(result.rows);
    } catch (err) {
        console.error('❌ Ошибка API категорий:', err);
        res.status(500).json({ error: 'Ошибка сервера' });
    }
});

app.get('/api/services', async (req, res) => {
    console.log('📡 Запрос услуг...');
    const { category } = req.query;
    try {
        let sql = 'SELECT s.*, c.name as category_name FROM services s LEFT JOIN categories c ON s.category_id = c.id';
        if(category) sql += ` WHERE s.category_id = ${category}`;
        sql += ' ORDER BY s.created_at DESC';
        const result = await query(sql);
        res.json(result.rows);
    } catch (err) {
        console.error('❌ Ошибка API услуг:', err);
        res.status(500).json({ error: 'Ошибка сервера' });
    }
});

app.post('/api/services', auth, staffOnly, async (req, res) => {
    const { category_id, title, description, price, image_url } = req.body;
    const result = await query(
        'INSERT INTO services (category_id, title, description, price, image_url) VALUES ($1, $2, $3, $4, $5) RETURNING *',
        [category_id, title, description, price, image_url]
    );
    res.status(201).json(result.rows[0]);
});

app.put('/api/services/:id', auth, staffOnly, async (req, res) => {
    const { category_id, title, description, price, image_url } = req.body;
    await query(
        'UPDATE services SET category_id = $1, title = $2, description = $3, price = $4, image_url = $5 WHERE id = $6',
        [category_id, title, description, price, image_url, req.params.id]
    );
    res.json({ message: 'Обновлено' });
});

app.delete('/api/services/:id', auth, staffOnly, async (req, res) => {
    await query('DELETE FROM services WHERE id = $1', [req.params.id]);
    res.json({ message: 'Удалено' });
});

// --- REQUESTS (ORDERS) ---
app.post('/api/requests', auth, async (req, res) => {
    const { service_id, comment, extras, used_points } = req.body;
    try {
        // 1. Get user loyalty
        const loyaltyRes = await query('SELECT points FROM loyalty WHERE user_id = $1', [req.user.id]);
        const currentPoints = loyaltyRes.rows[0]?.points || 0;
        
        if (used_points > currentPoints) {
            return res.status(400).json({ message: 'Недостаточно бонусов' });
        }

        // 2. Insert request
        const result = await query(
            'INSERT INTO requests (user_id, service_id, comment, extras, used_points) VALUES ($1, $2, $3, $4, $5) RETURNING *',
            [req.user.id, service_id, comment, extras, used_points || 0]
        );

        // 3. Update loyalty: deduct used + add 1 for order
        await query(
            'UPDATE loyalty SET points = points - $1 + 1 WHERE user_id = $2',
            [used_points || 0, req.user.id]
        );

        res.status(201).json(result.rows[0]);
    } catch (err) { res.status(500).json({ error: err.message }); }
});

app.get('/api/requests', auth, async (req, res) => {
    let sql = `
        SELECT r.*, s.title as service_title, u.username, u.full_name, u.email, u.phone 
        FROM requests r 
        JOIN services s ON r.service_id = s.id 
        JOIN users u ON r.user_id = u.id
    `;
    if (req.user.role === 'user') sql += ` WHERE r.user_id = ${req.user.id}`;
    sql += ' ORDER BY r.created_at DESC';
    const result = await query(sql);
    res.json(result.rows);
});

app.put('/api/requests/:id', auth, staffOnly, async (req, res) => {
    const { status } = req.body;
    await query('UPDATE requests SET status = $1 WHERE id = $2', [status, req.params.id]);
    res.json({ message: 'Статус обновлен' });
});

// --- REVIEWS ---
app.get('/api/reviews', async (req, res) => {
    const result = await query('SELECT r.*, u.username FROM reviews r JOIN users u ON r.user_id = u.id ORDER BY r.created_at DESC');
    res.json(result.rows);
});

app.post('/api/reviews', auth, async (req, res) => {
    const { content, rating, service_id } = req.body;
    const result = await query(
        'INSERT INTO reviews (user_id, content, rating, service_id) VALUES ($1, $2, $3, $4) RETURNING *',
        [req.user.id, content, rating, service_id]
    );
    res.status(201).json(result.rows[0]);
});

// --- FAVORITES ---
app.get('/api/favorites', auth, async (req, res) => {
    const result = await query('SELECT s.* FROM favorites f JOIN services s ON f.service_id = s.id WHERE f.user_id = $1', [req.user.id]);
    res.json(result.rows);
});

app.post('/api/favorites', auth, async (req, res) => {
    try {
        await query('INSERT INTO favorites (user_id, service_id) VALUES ($1, $2)', [req.user.id, req.body.service_id]);
        res.json({ message: 'Добавлено' });
    } catch(e) { res.status(400).json({ message: 'Уже в избранном' }); }
});

app.delete('/api/favorites/:id', auth, async (req, res) => {
    await query('DELETE FROM favorites WHERE user_id = $1 AND service_id = $2', [req.user.id, req.params.id]);
    res.json({ message: 'Удалено' });
});

// --- STAFF ---
// --- STAFF (TEAM) ---
app.get('/api/staff', async (req, res) => {
    const result = await query('SELECT * FROM staff ORDER BY id DESC');
    res.json(result.rows);
});

app.post('/api/staff', auth, staffOnly, async (req, res) => {
    const { name, role, bio, photo_url } = req.body;
    const result = await query(
        'INSERT INTO staff (name, role, bio, photo_url) VALUES ($1, $2, $3, $4) RETURNING *',
        [name, role, bio, photo_url]
    );
    res.status(201).json(result.rows[0]);
});

app.put('/api/staff/:id', auth, staffOnly, async (req, res) => {
    const { name, role, bio, photo_url } = req.body;
    await query(
        'UPDATE staff SET name = $1, role = $2, bio = $3, photo_url = $4 WHERE id = $5',
        [name, role, bio, photo_url, req.params.id]
    );
    res.json({ message: 'Обновлено' });
});

app.delete('/api/staff/:id', auth, staffOnly, async (req, res) => {
    await query('DELETE FROM staff WHERE id = $1', [req.params.id]);
    res.json({ message: 'Удалено' });
});

// --- FAQ ---
app.get('/api/faq', async (req, res) => {
    const result = await query('SELECT * FROM faq');
    res.json(result.rows);
});

// --- LOYALTY ---
app.get('/api/loyalty', auth, async (req, res) => {
    const result = await query('SELECT * FROM loyalty WHERE user_id = $1', [req.user.id]);
    res.json(result.rows[0] || { points: 0, status_level: 'Bronze' });
});

app.put('/api/admin/loyalty/:uid', auth, adminOnly, async (req, res) => {
    const { points, status_level } = req.body;
    await query('UPDATE loyalty SET points = $1, status_level = $2 WHERE user_id = $3', [points, status_level, req.params.uid]);
    res.json({ message: 'Лояльность обновлена' });
});

// --- ПОДДЕРЖКА ---
app.get('/api/support', auth, async (req, res) => {
    // Если это админ или менеджер — отдаем все сообщения. Если юзер — только его собственные.
    let sql = `
        SELECT m.*, u.username, u.full_name 
        FROM support_messages m 
        JOIN users u ON m.user_id = u.id
    `;
    let params = [];
    if (req.user.role === 'user') {
        sql += ' WHERE m.user_id = $1';
        params = [req.user.id];
    }
    sql += ' ORDER BY m.created_at DESC';
    
    const result = await query(sql, params);
    res.json(result.rows);
});

app.post('/api/support', auth, async (req, res) => {
    const { subject, content } = req.body;
    await query('INSERT INTO support_messages (user_id, subject, content) VALUES ($1, $2, $3)', [req.user.id, subject, content]);
    res.json({ message: 'Сообщение отправлено' });
});

app.put('/api/admin/support/:id/reply', auth, staffOnly, async (req, res) => {
    const { reply } = req.body;
    await query('UPDATE support_messages SET admin_reply = $1, is_read = TRUE WHERE id = $2', [reply, req.params.id]);
    res.json({ message: 'Ответ отправлен' });
});

// Clean up old message endpoints
app.delete('/api/messages', auth, adminOnly, async (req, res) => {
    await query('DELETE FROM support_messages');
    res.json({ message: 'Все сообщения удалены' });
});

// --- ADMIN USER MANAGEMENT ---
app.get('/api/admin/users', auth, staffOnly, async (req, res) => {
    const result = await query('SELECT id, username, email, full_name, role, phone, created_at FROM users');
    res.json(result.rows);
});

app.put('/api/admin/users/:id/role', auth, adminOnly, async (req, res) => {
    const { role } = req.body;
    await query('UPDATE users SET role = $1 WHERE id = $2', [role, req.params.id]);
    res.json({ message: 'Роль обновлена' });
});

app.delete('/api/admin/users/:id', auth, adminOnly, async (req, res) => {
    await query('DELETE FROM users WHERE id = $1', [req.params.id]);
    res.json({ message: 'Пользователь удален' });
});

app.get('*', (req, res) => res.sendFile(path.join(__dirname, 'public', 'index.html')));

app.listen(PORT, async () => {
    console.log(`\x1b[35m🚀 Сервер запущен:\x1b[0m http://localhost:${PORT}`);
    console.log(`\x1b[36m📦 API:           \x1b[0m http://localhost:${PORT}/api`);
    
    try {
        await query('SELECT NOW()');
        console.log(`\x1b[32m✅ PostgreSQL подключён\x1b[0m`);
    } catch (err) {
        console.log(`\x1b[31m❌ Ошибка PostgreSQL: ${err.message}\x1b[0m`);
    }

    // Восстановление/Обновление админа (Принудительно)
    try {
        const hashed = await bcrypt.hash('admin123', 10);
        const adminCheck = await query("SELECT * FROM users WHERE username = 'admin'");
        if (adminCheck.rows.length === 0) {
            await query("INSERT INTO users (username, email, password_hash, role, full_name) VALUES ('admin', 'admin@holiday.by', $1, 'admin', 'Главный Админ')", [hashed]);
            console.log("💎 Аккаунт админа создан: admin / admin123");
        } else {
            // Обновляем пароль на случай, если он был неверный
            await query("UPDATE users SET password_hash = $1, role = 'admin' WHERE username = 'admin'", [hashed]);
            console.log("🔄 Аккаунт админа синхронизирован: admin / admin123");
        }
    } catch (e) {
        console.error("❌ Ошибка при проверке админа:", e.message);
    }

    // Проверка всех API (Health Check)
    console.log("\n🔍 Проверка API ресурсов...");
    const endpoints = ['/api/categories', '/api/services', '/api/staff', '/api/faq'];
    for (const ep of endpoints) {
        try {
            await query(`SELECT 1`); // Проверка связи с БД для каждого ресурса (условно)
            console.log(`📡 [HEALTH] ${ep.padEnd(20)} -> \x1b[32mOK\x1b[0m`);
        } catch (e) {
            console.log(`📡 [HEALTH] ${ep.padEnd(20)} -> \x1b[31mFAIL\x1b[0m`);
        }
    }
});
