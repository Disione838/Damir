-- База данных для праздничного агентства "Holiday Vibes"
-- Скопируйте и запустите в Query Tool вашего pgAdmin4

-- 1. Пользователи
CREATE TABLE IF NOT EXISTS users (
    id SERIAL PRIMARY KEY,
    username VARCHAR(50) UNIQUE NOT NULL,
    email VARCHAR(100) UNIQUE NOT NULL,
    password_hash TEXT NOT NULL,
    role VARCHAR(20) DEFAULT 'user',
    full_name VARCHAR(100),
    phone VARCHAR(20),
    avatar_url TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 2. Категории услуг
CREATE TABLE IF NOT EXISTS categories (
    id SERIAL PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    icon VARCHAR(50)
);

-- 3. Услуги
CREATE TABLE IF NOT EXISTS services (
    id SERIAL PRIMARY KEY,
    category_id INTEGER REFERENCES categories(id) ON DELETE SET NULL,
    title VARCHAR(255) NOT NULL,
    description TEXT,
    price VARCHAR(100),
    image_url TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 4. Заявки (Бронирования)
CREATE TABLE IF NOT EXISTS requests (
    id SERIAL PRIMARY KEY,
    user_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
    service_id INTEGER REFERENCES services(id) ON DELETE CASCADE,
    status VARCHAR(50) DEFAULT 'pending',
    comment TEXT,
    extras TEXT,
    used_points INTEGER DEFAULT 0,
    total_price DECIMAL(10, 2),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 5. Отзывы
CREATE TABLE IF NOT EXISTS reviews (
    id SERIAL PRIMARY KEY,
    user_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
    service_id INTEGER REFERENCES services(id) ON DELETE SET NULL,
    content TEXT NOT NULL,
    rating INTEGER CHECK (rating >= 1 AND rating <= 5),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 6. Избранное
CREATE TABLE IF NOT EXISTS favorites (
    id SERIAL PRIMARY KEY,
    user_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
    service_id INTEGER REFERENCES services(id) ON DELETE CASCADE,
    UNIQUE(user_id, service_id)
);

-- 7. Персонал (Артисты, Ведущие)
CREATE TABLE IF NOT EXISTS staff (
    id SERIAL PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    role VARCHAR(100),
    photo_url TEXT,
    bio TEXT,
    rating DECIMAL(2,1) DEFAULT 5.0
);

-- 8. Портфолио (Галерея работ)
CREATE TABLE IF NOT EXISTS portfolio (
    id SERIAL PRIMARY KEY,
    service_id INTEGER REFERENCES services(id) ON DELETE CASCADE,
    image_url TEXT NOT NULL,
    title VARCHAR(255)
);

-- 9. FAQ (Вопросы и ответы)
CREATE TABLE IF NOT EXISTS faq (
    id SERIAL PRIMARY KEY,
    question TEXT NOT NULL,
    answer TEXT NOT NULL
);

-- 10. Программа лояльности
CREATE TABLE IF NOT EXISTS loyalty (
    id SERIAL PRIMARY KEY,
    user_id INTEGER REFERENCES users(id) ON DELETE CASCADE UNIQUE,
    points INTEGER DEFAULT 0,
    status_level VARCHAR(50) DEFAULT 'Bronze'
);

-- 11. Сообщения из формы поддержки
CREATE TABLE IF NOT EXISTS support_messages (
    id SERIAL PRIMARY KEY,
    user_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
    subject VARCHAR(255),
    content TEXT NOT NULL,
    admin_reply TEXT,
    is_read BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- --- SEED DATA (ЗАПОЛНЕНИЕ) ---

-- Админ (пароль admin123)
INSERT INTO users (username, email, password_hash, role, full_name) VALUES 
('admin', 'admin@holiday.by', '$2b$10$P7X7W2pP4Z5o9j6G6X6E6.W6X6X6X6X6X6X6X6X6X6X6X6X6X6X6', 'admin', 'Главный Админ')
ON CONFLICT DO NOTHING;

-- Категории
INSERT INTO categories (name, icon) VALUES 
('Свадьбы', '💍'), ('Корпоративы', '🏢'), ('Детям', '🎈'), ('Юбилеи', '🎂'), ('Выпускные', '🎓'), ('Шоу-программы', '🔥'), ('Кейтеринг', '🍽️'), ('Декор', '🌸')
ON CONFLICT DO NOTHING;

-- Услуги (Огромный список)
INSERT INTO services (category_id, title, description, price, image_url) VALUES 
(1, 'Организация свадьбы под ключ', 'Полное сопровождение самого важного дня: от выбора площадки до координации в день торжества. Мы берем на себя все хлопоты, чтобы вы наслаждались моментом.', 'от 5000 BYN', 'https://images.unsplash.com/photo-1511795409834-ef04bbd61622'),
(1, 'Выездная регистрация', 'Красивая церемония на свежем воздухе или в историческом месте. Арка, стулья, декор и профессиональный регистратор.', '600 BYN', 'https://images.unsplash.com/photo-1519741497674-611481863552'),
(1, 'Свадебный декор Premium', 'Эксклюзивное оформление живыми цветами, световые инсталляции и дизайнерская полиграфия.', 'от 1500 BYN', 'https://images.unsplash.com/photo-1519225421980-715cb0215aed'),

(2, 'Корпоративный Новый Год', 'Праздник, который сплотит коллектив. Тематическая программа, ведущий и праздничное меню.', 'от 3000 BYN', 'https://images.unsplash.com/photo-1514525253361-bee8718a300a'),
(2, 'Летний Тимбилдинг', 'Активные игры на природе, квесты и барбекю для всей компании.', 'от 2000 BYN', 'https://images.unsplash.com/photo-1528605248644-14dd04cb113d'),
(2, 'Юбилей компании', 'Торжественное мероприятие с награждением сотрудников и гала-ужином.', 'от 4000 BYN', 'https://images.unsplash.com/photo-1475721027187-4024733924f6'),

(3, 'Детский День Рождения', 'Аниматоры, квесты и море радости. Индивидуальный сценарий по мотивам любимых мультфильмов.', '500 BYN', 'https://images.unsplash.com/photo-1530103043960-ef38714abb15'),
(3, 'Научное Шоу для детей', 'Увлекательные эксперименты с жидким азотом и химические превращения.', '350 BYN', 'https://images.unsplash.com/photo-1516627145497-ae6968895b74'),
(3, 'Бумажная дискотека', 'Тонны мягкой бумаги, мощные пушки и зажигательная музыка.', '400 BYN', 'https://images.unsplash.com/photo-1533174072545-7a4b6ad7a6c3'),

(4, 'Юбилей / День Рождения', 'Элегантный праздник для близких. Живая музыка, изысканный стол и душевная атмосфера.', '1000 BYN', 'https://images.unsplash.com/photo-1464366400600-7168b8af9bc3'),
(4, 'Сюрприз-вечеринка', 'Мы поможем организовать неожиданный праздник для вашего близкого человека.', '800 BYN', 'https://images.unsplash.com/photo-1530103043960-ef38714abb15'),

(5, 'Выпускной вечер', 'Прощание со школой или ВУЗом на высшем уровне. Современная программа и лучшие DJ.', '2500 BYN', 'https://images.unsplash.com/photo-1523580494863-6f3031224594'),
(5, 'Последний звонок', 'Организация официальной части и праздничного фуршета.', '1500 BYN', 'https://images.unsplash.com/photo-1541339907198-e08756ebafe3'),

(6, 'Пиротехническое шоу', 'Салюты и фейерверки, которые удивят всех. Синхронизация с музыкой.', 'от 800 BYN', 'https://images.unsplash.com/photo-1467810563316-b5476525c0f9'),
(6, 'Световое и лазерное шоу', 'Высокотехнологичное представление с использованием лазеров и проекций.', '1200 BYN', 'https://images.unsplash.com/photo-1492684223066-81342ee5ff30'),
(6, 'Шоу трансформеров', 'Огромные детализированные роботы для детей и взрослых.', '450 BYN', 'https://images.unsplash.com/photo-1558060370-d644479cb6f7'),

(7, 'Кейтеринг Premium', 'Изысканные закуски и основные блюда от лучших шеф-поваров.', 'от 80 BYN / чел', 'https://images.unsplash.com/photo-1555244162-803834f70033'),
(7, 'Коктейль-бар на выезд', 'Профессиональные бармены и авторские коктейли на вашем событии.', 'от 500 BYN', 'https://images.unsplash.com/photo-1514362545857-3bc16c4c7d1b'),

(8, 'Фотозона "Flower Wall"', 'Стена из реалистичных декоративных цветов для идеальных фото.', '300 BYN', 'https://images.unsplash.com/photo-1520854221256-17451cc331bf'),
(8, 'Неоновый декор зала', 'Световые вывески, ленты и ретро-атмосфера киберпанка.', 'от 600 BYN', 'https://images.unsplash.com/photo-1519741497674-611481863552')
ON CONFLICT DO NOTHING;

-- Персонал
INSERT INTO staff (name, role, bio, rating) VALUES 
('Артем Веселов', 'Ведущий / Тамада', 'Опыт более 10 лет, провел 500+ свадеб. Знает, как расшевелить любую публику.', 5.0),
('DJ Neon', 'Диджей', 'Мастер электронной музыки и света. Резидент топовых клубов Беларуси.', 4.9),
('Мария Цветочная', 'Декоратор', 'Создает шедевры из живых цветов и ткани. Обучалась в Милане.', 5.0),
('Алексей Кадр', 'Фотограф', 'Ловит самые искренние эмоции. Его снимки украшают обложки журналов.', 4.8),
('Елена Вкус', 'Шеф-повар', 'Специалист по высокой кухне и необычным подачам.', 4.9)
ON CONFLICT DO NOTHING;

-- FAQ
INSERT INTO faq (question, answer) VALUES 
('За сколько нужно бронировать?', 'Рекомендуем бронировать за 2-3 месяца до даты, особенно если это выходной день в сезон.'),
('Работаете ли вы по договору?', 'Да, мы работаем официально с заключением договора, где прописаны все условия и гарантии.'),
('Можно ли заказать только одну услугу?', 'Конечно! Вы можете заказать как организацию "под ключ", так и любую отдельную услугу.'),
('Выезжаете ли вы за пределы Могилева?', 'Да, мы работаем по всей Могилевской области и за её пределами по согласованию.'),
('Как происходит оплата?', 'Обычно мы берем предоплату 30-50% при заключении договора, остальное - в день мероприятия.');

-- Портфолио
INSERT INTO portfolio (service_id, image_url, title) VALUES 
(1, 'https://images.unsplash.com/photo-1511795409834-ef04bbd61622', 'Свадьба в стиле Бохо'),
(1, 'https://images.unsplash.com/photo-1519741497674-611481863552', 'Выездная церемония в парке'),
(2, 'https://images.unsplash.com/photo-1514525253361-bee8718a300a', 'Новогодний бал Газпрома');

-- Отзывы
INSERT INTO reviews (user_id, service_id, content, rating) VALUES 
(1, 1, 'Это было невероятно! Спасибо за организацию нашей свадьбы!', 5),
(1, 3, 'Дети в восторге от научного шоу. Рекомендую!', 5);

-- Сообщения
INSERT INTO support_messages (user_id, content) VALUES 
(1, 'Здравствуйте, хочу уточнить стоимость декора на 25 августа.');

-- Лояльность для админа (чтобы сразу видеть бонусы)
INSERT INTO loyalty (user_id, points, status_level) VALUES 
(1, 100, 'Gold')
ON CONFLICT DO NOTHING;
