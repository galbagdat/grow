/**
 * ICU Kazakhstan — Операционный дашборд. Общий сервер данных.
 * ======================================================================
 * Единая live-база для всей команды на основе Google-таблицы.
 * Все открывают один и тот же дашборд с любого компьютера/сервера,
 * а данные (задачи, курсы, ресурсы, статусы) хранятся в ОДНОЙ таблице
 * и видны всем. Доступ разграничен ролями.
 *
 * КАК ПОДКЛЮЧИТЬ (один раз, ~5 минут):
 *  1. Создайте новую Google-таблицу: откройте sheets.new
 *  2. Меню: Расширения → Apps Script
 *  3. Удалите пример-код, вставьте ВЕСЬ этот файл, сохраните (Cmd/Ctrl+S)
 *  4. «Развернуть» (Deploy) → «Новое развёртывание» (New deployment)
 *       Тип (шестерёнка) → «Веб-приложение» (Web app)
 *       «Запуск от имени» (Execute as): Я / Me
 *       «У кого есть доступ» (Who has access): Все / Anyone
 *       «Развернуть» → разрешите доступ к своему аккаунту
 *  5. Скопируйте «URL веб-приложения» (заканчивается на /exec)
 *  6. Вставьте этот URL в строку  const API_URL = "..."  в файле
 *     icu-dashboard/index.html — и дашборд станет общим для всех.
 *
 *  Таблица и данные хранятся ТОЛЬКО в вашем Google-аккаунте.
 *  При первом открытии листы заполняются стартовыми данными автоматически.
 *
 *  ВАЖНО: после правок кода делайте «Развернуть → Управление развёртываниями
 *  → (карандаш) → Новая версия», чтобы изменения вступили в силу.
 * ====================================================================== */

var SHEETS = { tasks: 'Tasks', courses: 'Courses', resources: 'Resources', members: 'Members', log: 'Log' };

/** Матрица прав по ролям.
 *   view   — видеть данные (все роли)
 *   edit   — менять статусы задач/курсов/ресурсов
 *   crud   — добавлять / редактировать / удалять задачи, курсы, ресурсы
 *   members— управлять командой (роли, PIN) и сбрасывать данные
 */
var CAPS = {
  admin:   { edit: true,  crud: true,  members: true  },  // Президент — полный доступ
  editor:  { edit: true,  crud: true,  members: false },  // Директора — операции/филиалы/техническое
  viewer:  { edit: false, crud: false, members: false }   // Наблюдатель — только просмотр
};

/* ---------- стартовые данные (заполняются один раз, если листы пустые) ---------- */
var SEED_MEMBERS = [
  // имя,         роль,     PIN (поменяйте!),  активен
  ['Галия',      'admin',  '2026',  true],   // Президент
  ['Саният',     'editor', '1111',  true],   // Операционный директор
  ['Дания',      'editor', '2222',  true],   // Управляющий директор (филиалы)
  ['Маржан',     'editor', '3333',  true],   // Технический директор
  ['Гость',      'viewer', '0000',  true]    // Только просмотр
];

var SEED_TASKS = [
 [1,'A. Аудит и систематизация','Получить доступы к GetCourse (действующие + архивные продукты)','Маржан','Высокий','11.08','В работе','Блокирует аудит и реестр курсов'],
 [2,'A. Аудит и систематизация','Полный аудит продуктов GetCourse — свести реестр курсов','Саният','Высокий','14.08','Ожидает доступов','См. вкладку «Реестр курсов»'],
 [3,'A. Аудит и систематизация','Свести базу клиентов/выпускников в единый список','Саният + Маржан','Высокий','18.08','Запланировано','AmoCRM + CRM GetCourse + чаты WhatsApp'],
 [4,'A. Аудит и систематизация','Загрузить все сайты, домены и материалы в Google Drive','Маржан','Средний','13.08','В работе','Чтобы информация не терялась'],
 [5,'A. Аудит и систематизация','Получить и упаковать материалы курса «Коучинг в воспитании детей»','Саният','Средний','15.08','Получено','Контент прогрева, презентации, чек-листы'],
 [6,'B. Воронка и рассылки','Построить воронку рассылок: первичное → курсы → вступление в ассоциацию','Саният','Высокий','22.08','Запланировано','Сейчас рассылок нет — строим с нуля'],
 [7,'B. Воронка и рассылки','Наполнить рассылки: мероприятия, дорожная карта, upsell, закон/реестр','Саният','Высокий','25.08','Запланировано','Единый контент-набор'],
 [8,'B. Воронка и рассылки','Отдельная рассылка прошедшим курс «Менторинг»','Саният','Средний','08.09','Запланировано','После настройки автосертификата'],
 [9,'C. Дорожная карта','Дорожная карта студента ICU — визуальная схема (9 этапов)','Саният','Высокий','08.08','Выполнено','Готово: HTML + PNG'],
 [10,'C. Дорожная карта','Встроить ссылки на оплату этапов в дорожную карту','Саният + Маржан','Высокий','20.08','Запланировано','Воронка непрерывных продаж'],
 [11,'C. Дорожная карта','Раздать карту: новым ученикам на старте + рассылка текущим','Саният','Средний','25.08','Запланировано','Контент для рассылок'],
 [12,'D. Курсы и программы','Пересобрать курс «Менторинг»: ядро + актуализированный блок продвижения','Саният','Высокий','29.08','Запланировано','Съёмка через ИИ; блоки Коучинг/Командный вынести'],
 [13,'D. Курсы и программы','Настроить ДЗ + автоматический сертификат в курсе «Менторинг»','Саният + Маржан','Средний','05.09','Запланировано','Способ добрать доп. часы'],
 [14,'D. Курсы и программы','Лендинги доп. курсов (ИИ) + видео-описания + ссылки оплаты','Саният','Высокий','05.09','Запланировано','Убрать барьер входа'],
 [15,'D. Курсы и программы','Запустить Executive-курс (2 модуля × 3 дня)','Саният','Высокий','30.09','Запланировано','Якорный платный продукт; программа готова'],
 [16,'D. Курсы и программы','Переработать архивные курсы («Прорыв», казахский) через ИИ','Саният','Низкий','31.10','Запланировано','Новые доп. продукты из старого контента'],
 [17,'E. Мероприятия и тренеры','Уточнить и собрать актуальный план мероприятий, график, ссылки','Саният','Высокий','14.08','Запланировано','Основа для рассылок и промо'],
 [18,'E. Мероприятия и тренеры','Задание мастер-коучам: лекция (Zoom, мин. 2 ч) + домашнее задание','Саният → тренеры','Высокий','10.09','Запланировано','Закрыть часы по закону + PR'],
 [19,'E. Мероприятия и тренеры','QR-код Telegram (@coachunion_kz) во все презентации тренеров','Саният → тренеры','Средний','12.09','Запланировано','Единый канал вовлечения'],
 [20,'F. Архив и платформа','Выгрузка архива курсов (видео, презентации) на сервер','Маржан','Низкий','30.09','Запланировано','Архив не удаляем'],
 [21,'F. Архив и платформа','Концепция закрытой платформы/личного кабинета (модель подписки)','Саният + Маржан','Средний','26.09','Запланировано','Видео, кейсы, тесты, сообщество'],
 [22,'F. Архив и платформа','Оценка тех. базы платформы: доработка Гид-курса vs отдельная','Маржан','Средний','30.09','Запланировано','Долгосрочный продукт удержания'],
 [23,'G. Легитимность','Контент о законе/реестре (легитимность профессии) для рассылок','Саният','Средний','22.08','Запланировано','Аргумент ценности членства'],
 [24,'G. Легитимность','Внесение выпускников в реестр специалистов Enbek.kz','Саният + Маржан','Средний','30.09','Запланировано','Этап 3 дорожной карты'],
 [25,'H. Филиалы и регионы','Организация и координация работы филиалов/регионов','Дания','Высокий','текущее','В процессе','Зона управляющего директора'],
 [26,'H. Филиалы и регионы','Координация потоков и чатов по регионам через руководителей','Дания','Средний','текущее','В процессе','Работа через руководителей']
];

var SEED_COURSES = [
 ['Профессиональный коуч (базовая программа)','рус','Действующий','Базовая','Флагман — поддерживать и продвигать','Саният','Высокий'],
 ['Менторинг','рус','Архив','Доп. часы','Пересобрать: ядро + актуализир. продвижение, съёмка через ИИ','Саният','Высокий'],
 ['— блок «Коучинг»','рус','Архив','Отдельный','Вынести как самостоятельный мини-продукт','Саният','Низкий'],
 ['— блок «Командный коучинг»','рус','Архив','Отдельный','Вынести как самостоятельный мини-продукт','Саният','Низкий'],
 ['Коучинг в воспитании детей','рус','Действующий','Специализация','Материалы получены — упаковать, лендинг','Саният','Средний'],
 ['NLP Practitioner','рус','Действующий','Специализация','Лендинг + промо (сайт nlp-k)','Саният','Средний'],
 ['Executive Coaching','рус','Новый','Специализация','Запустить: 2 модуля × 3 дня; программа готова','Саният','Высокий'],
 ['Team Coaching','рус','В план','Специализация','Включить в линейку специализаций','Саният','Низкий'],
 ['Прорыв (мотивационный)','рус','Архив','Мотивация','Переработать через ИИ как доп. продукт','Саният','Низкий'],
 ['Курс на казахском языке','каз','Архив','—','Переработать через ИИ; аудитория каз.','Саният','Низкий'],
 ['Ментальный коучинг','рус','Действующий','Специализация','Проверить/исправить домен, затем промо','Маржан','Средний']
];

var SEED_RES = [
 ['Сайт (главный)','coachunion.kz','Маржан','Загрузить в Google Drive'],
 ['Сайт (курсы)','course.coachunion.kz','Маржан','Загрузить в Google Drive'],
 ['Лендинг','course.coachunion.kz/chld — воспитание детей','Маржан','Проверить, связать с курсом'],
 ['Лендинг','course.coachunion.kz/education — образование','Маржан','Проверить, связать с курсом'],
 ['Лендинг','course.coachunion.kz/nlp-k — NLP','Маржан','Проверить, связать с курсом'],
 ['Промо','promo.coachunion.kz','Маржан','Загрузить в Google Drive'],
 ['Домен (правка)','Ментальный коучинг — проблема с доменом','Маржан','Исправить домен, прислать ссылку'],
 ['Telegram','@coachunion_kz — анонсы и мероприятия','Саният','QR во все презентации; проверить доступы'],
 ['CRM','GetCourse (действующая CRM)','Маржан + Саният','Свести базу клиентов/выпускников'],
 ['CRM (архив)','AmoCRM — старые лиды','Саният','Выгрузить в единый список'],
 ['Мессенджеры','Чаты по потокам (WhatsApp)','Дания','В регионах — через руководителей'],
 ['Хранилище','Google Drive — единое хранилище','Маржан','Загрузить все сайты, домены, материалы']
];

/* ====================== HTTP ====================== */

function doGet(e) {
  ensureSeed();
  return json({ ok: true, state: buildState() });
}

function doPost(e) {
  var lock = LockService.getScriptLock();
  try { lock.waitLock(15000); } catch (err) { return json({ ok: false, error: 'Сервер занят, попробуйте ещё раз' }); }
  try {
    ensureSeed();
    var req = {};
    try { req = JSON.parse(e.postData.contents); } catch (err) { return json({ ok: false, error: 'Некорректный запрос' }); }
    var action = req.action;

    if (action === 'login') {
      var m = findMember(req.name);
      if (m && String(m.pin) === String(req.pin) && m.active !== false) {
        logAction(m.name, 'login', '');
        return json({ ok: true, name: m.name, role: m.role });
      }
      return json({ ok: false, error: 'Неверное имя или PIN' });
    }

    // Любое изменение требует авторизации
    var me = auth(req);
    if (!me) return json({ ok: false, error: 'Сессия недействительна — войдите заново' });
    var cap = CAPS[me.role] || CAPS.viewer;

    switch (action) {
      case 'setStatus':
        if (!cap.edit) return deny();
        updateTaskStatus(req.id, req.status, me.name); break;
      case 'saveTask':
        if (!cap.crud) return deny();
        saveTask(req.task, me.name); break;
      case 'deleteTask':
        if (!cap.crud) return deny();
        deleteTaskById(req.id); break;
      case 'saveCourse':
        if (!cap.crud) return deny();
        saveRow(SHEETS.courses, req.index, req.row); break;
      case 'deleteCourse':
        if (!cap.crud) return deny();
        deleteRowByIndex(SHEETS.courses, req.index); break;
      case 'saveResource':
        if (!cap.crud) return deny();
        saveRow(SHEETS.resources, req.index, req.row); break;
      case 'deleteResource':
        if (!cap.crud) return deny();
        deleteRowByIndex(SHEETS.resources, req.index); break;
      case 'addMember':
        if (!cap.members) return deny();
        upsertMember(req.member); break;
      case 'removeMember':
        if (!cap.members) return deny();
        removeMember(req.name2); break;
      case 'reset':
        if (!cap.members) return deny();
        resetAll(); break;
      default:
        return json({ ok: false, error: 'Неизвестное действие' });
    }
    logAction(me.name, action, JSON.stringify(req).slice(0, 200));
    return json({ ok: true, state: buildState() });
  } finally {
    lock.releaseLock();
  }
}

function deny() { return json({ ok: false, error: 'Недостаточно прав для этого действия' }); }

/* ====================== состояние ====================== */

function buildState() {
  return {
    tasks: readTasks(),
    courses: readSheet(SHEETS.courses),
    resources: readSheet(SHEETS.resources),
    members: readMembersPublic(),   // без PIN
    updatedAt: new Date().toISOString()
  };
}

function readTasks() {
  var rows = readSheet(SHEETS.tasks);
  return rows.map(function (r) {
    return { id: Number(r[0]), dir: r[1], task: r[2], own: r[3], prio: r[4], due: r[5], status: r[6], note: r[7], updatedBy: r[8] || '', updatedAt: r[9] || '' };
  });
}

function updateTaskStatus(id, status, who) {
  var sh = sheet(SHEETS.tasks); var data = sh.getDataRange().getValues();
  for (var i = 1; i < data.length; i++) {
    if (Number(data[i][0]) === Number(id)) {
      sh.getRange(i + 1, 7).setValue(status);        // Статус
      sh.getRange(i + 1, 9).setValue(who);           // Кто изменил
      sh.getRange(i + 1, 10).setValue(new Date());   // Когда
      return;
    }
  }
}

function saveTask(t, who) {
  var sh = sheet(SHEETS.tasks); var data = sh.getDataRange().getValues();
  var id = Number(t.id);
  if (id) { // редактирование
    for (var i = 1; i < data.length; i++) {
      if (Number(data[i][0]) === id) {
        sh.getRange(i + 1, 1, 1, 10).setValues([[id, t.dir, t.task, t.own, t.prio, t.due, t.status, t.note, who, new Date()]]);
        return;
      }
    }
  }
  // добавление
  var maxId = 0;
  for (var j = 1; j < data.length; j++) { maxId = Math.max(maxId, Number(data[j][0]) || 0); }
  sh.appendRow([maxId + 1, t.dir, t.task, t.own, t.prio, t.due, t.status || 'Запланировано', t.note, who, new Date()]);
}

function deleteTaskById(id) {
  var sh = sheet(SHEETS.tasks); var data = sh.getDataRange().getValues();
  for (var i = data.length - 1; i >= 1; i--) {
    if (Number(data[i][0]) === Number(id)) { sh.deleteRow(i + 1); return; }
  }
}

/* Универсальные операции по индексу строки (0-based среди строк данных) для курсов/ресурсов */
function saveRow(name, index, row) {
  var sh = sheet(name);
  if (index === null || index === undefined || index < 0) { sh.appendRow(row); return; }
  sh.getRange(index + 2, 1, 1, row.length).setValues([row]);
}
function deleteRowByIndex(name, index) {
  var sh = sheet(name);
  if (index === null || index === undefined || index < 0) return;
  sh.deleteRow(index + 2);
}

/* ====================== участники / роли ====================== */

function readMembersPublic() {
  return readSheet(SHEETS.members).map(function (r) { return { name: r[0], role: r[1], active: r[3] !== false }; })
    .filter(function (m) { return m.active; });
}
function findMember(name) {
  var rows = readSheet(SHEETS.members);
  for (var i = 0; i < rows.length; i++) { if (String(rows[i][0]) === String(name)) return { name: rows[i][0], role: rows[i][1], pin: rows[i][2], active: rows[i][3] !== false }; }
  return null;
}
function auth(req) {
  var m = findMember(req.name);
  if (m && String(m.pin) === String(req.pin) && m.active) return m;
  return null;
}
function upsertMember(mem) {
  var sh = sheet(SHEETS.members); var data = sh.getDataRange().getValues();
  for (var i = 1; i < data.length; i++) {
    if (String(data[i][0]) === String(mem.name)) {
      sh.getRange(i + 1, 1, 1, 4).setValues([[mem.name, mem.role, mem.pin, mem.active !== false]]);
      return;
    }
  }
  sh.appendRow([mem.name, mem.role, mem.pin, mem.active !== false]);
}
function removeMember(name) {
  var sh = sheet(SHEETS.members); var data = sh.getDataRange().getValues();
  for (var i = data.length - 1; i >= 1; i--) { if (String(data[i][0]) === String(name)) { sh.deleteRow(i + 1); return; } }
}

/* ====================== инициализация / сброс ====================== */

function ensureSeed() {
  seedSheet(SHEETS.members, ['Имя', 'Роль', 'PIN', 'Активен'], SEED_MEMBERS);
  seedSheet(SHEETS.tasks, ['ID', 'Направление', 'Задача', 'Ответственный', 'Приоритет', 'Срок', 'Статус', 'Комментарий', 'Кто изменил', 'Когда'], SEED_TASKS);
  seedSheet(SHEETS.courses, ['Курс', 'Язык', 'Статус', 'Категория', 'Решение', 'Ответственный', 'Приоритет'], SEED_COURSES);
  seedSheet(SHEETS.resources, ['Тип', 'Название / ссылка', 'Ответственный', 'Статус / действие'], SEED_RES);
  var log = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(SHEETS.log);
  if (!log) { log = SpreadsheetApp.getActiveSpreadsheet().insertSheet(SHEETS.log); log.appendRow(['Время', 'Пользователь', 'Действие', 'Детали']); log.setFrozenRows(1); }
}

function seedSheet(name, header, rows) {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sh = ss.getSheetByName(name);
  if (!sh) { sh = ss.insertSheet(name); }
  if (sh.getLastRow() === 0) {
    sh.appendRow(header);
    sh.setFrozenRows(1);
    if (rows && rows.length) { sh.getRange(2, 1, rows.length, rows[0].length).setValues(rows); }
  }
}

/** Полный сброс к стартовым данным (доступно роли admin из интерфейса). */
function resetAll() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  [SHEETS.tasks, SHEETS.courses, SHEETS.resources].forEach(function (n) { var s = ss.getSheetByName(n); if (s) ss.deleteSheet(s); });
  ensureSeed();
}

/* ====================== утилиты ====================== */

function sheet(name) { ensureSeed(); return SpreadsheetApp.getActiveSpreadsheet().getSheetByName(name); }
function readSheet(name) {
  var sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(name);
  if (!sh) return [];
  var v = sh.getDataRange().getValues();
  return v.slice(1).filter(function (r) { return r.join('') !== ''; });
}
function logAction(user, action, detail) {
  try { SpreadsheetApp.getActiveSpreadsheet().getSheetByName(SHEETS.log).appendRow([new Date(), user, action, detail]); } catch (e) {}
}
function json(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}
