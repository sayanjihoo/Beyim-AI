/**
 * Қадам AI · Сауалнама / Опрос — creates a Google Form in YOUR Google account.
 *
 * How to run:
 *   1. Open https://script.google.com → «Новый проект».
 *   2. Delete everything in the editor, paste this whole file, press Save (💾).
 *   3. Choose the function «createSurvey» at the top and press «Выполнить» (Run).
 *   4. Allow access when Google asks (it is your own script, it only creates this form).
 *   5. Open «Журнал выполнения» (Execution log): there are two links —
 *      the link to SEND to people and the link to EDIT the form.
 *
 * The form collects no names of children and no diagnoses. Answers go to a Google Sheet.
 */
function createSurvey() {
  var SITE = 'https://qoldau-hackathon.vercel.app';
  var form = FormApp.create('Қадам AI · Сауалнама / Опрос');
  form.setDescription(
    'Сәлеметсіз бе! Біз — DuoTech командасы, Qoldau хакатонына ерекше білім беру қажеттілігі бар балаларға арналған ' +
    'Қадам AI қосымшасын жасап жатырмыз. Мұғалім сабақтан кейін баланың қалай орындағанын белгілейді, келесі сабақ ' +
    'соған қарай өзгереді, ал ата-анаға үйге бір жаттығу келеді. Сауалнама 5 минут алады.\n\n' +
    'Здравствуйте! Мы — команда DuoTech, делаем приложение Қадам AI для детей с особыми образовательными ' +
    'потребностями на хакатоне Qoldau. Педагог после урока отмечает, как ребёнок справился, следующий урок меняется, ' +
    'а родителю приходит одно упражнение на дом. Опрос займёт 5 минут.\n\n' +
    'Сайт / Сайт: ' + SITE
  );
  form.setCollectEmail(false);
  form.setAllowResponseEdits(false);
  form.setProgressBar(true);
  form.setConfirmationMessage('Рахмет! Сіздің жауабыңыз бізге көп көмектеседі.\nСпасибо! Ваш ответ нам очень поможет.');
  try { form.setRequireLogin(false); } catch (e) {} // only exists for Google Workspace accounts

  // ---- Page 1: consent and role ----
  form.addCheckboxItem()
    .setTitle('Келісім / Согласие')
    .setHelpText('Баланың аты-жөнін, диагнозын, мекенжайын жазбаңыз. Жауаптар тек жоба үшін, атаусыз қолданылады.\n' +
                 'Не пишите имя, диагноз или адрес ребёнка. Ответы используются только для проекта, без имён.')
    .setChoiceValues(['Түсіндім, келісемін / Понятно, согласен(на)'])
    .setRequired(true);

  var role = form.addMultipleChoiceItem()
    .setTitle('Сіз кімсіз? / Кто вы?')
    .setRequired(true);

  // ---- Page 2: specialists ----
  var specPage = form.addPageBreakItem()
    .setTitle('Маманға / Специалисту')
    .setHelpText('Мұғалім, дефектолог, логопед, психолог, тьютор. / Педагог, дефектолог, логопед, психолог, тьютор.');

  form.addMultipleChoiceItem()
    .setTitle('Қайда жұмыс істейсіз? / Где вы работаете?')
    .setChoiceValues([
      'Мектеп (инклюзивті сынып) / Школа (инклюзивный класс)',
      'ПППК / КППК (психологиялық-педагогикалық түзету кабинеті) / Кабинет психолого-педагогической коррекции',
      'Оңалту орталығы / Реабилитационный центр',
      'Балабақша / Детский сад',
      'Арнайы мектеп / Специальная школа'
    ])
    .showOtherOption(true)
    .setRequired(true);

  form.addMultipleChoiceItem()
    .setTitle('Бір балаға тапсырманы бейімдеуге әдетте қанша уақыт кетеді? / Сколько времени обычно уходит на адаптацию задания под одного ребёнка?')
    .setChoiceValues(['10 минуттан аз / Меньше 10 минут', '10–30 минут', '30–60 минут', '1 сағаттан көп / Больше часа', 'Бейімдемеймін / Не адаптирую'])
    .setRequired(true);

  form.addCheckboxItem()
    .setTitle('Бұл жұмыста ең көп уақытты не алады? / Что в этой работе отнимает больше всего времени?')
    .setChoiceValues([
      'Материал іздеу / Поиск материалов',
      'Тапсырманы баланың деңгейіне бейімдеу / Адаптация задания под уровень ребёнка',
      'Сабақтан кейін бақылауды жазу / Записи после занятия',
      'Келесі сабақта нені өзгертуді шешу / Решить, что менять на следующем занятии',
      'Ата-анамен байланыс / Связь с родителями'
    ])
    .showOtherOption(true)
    .setRequired(true);

  form.addParagraphTextItem()
    .setTitle('Келесі сабақта нені өзгертуді қалай шешесіз? Өткен сабақтың нәтижесін қайда жазасыз? / Как вы решаете, что изменить на следующем занятии? Где записываете итоги прошлого?')
    .setRequired(false);

  form.addMultipleChoiceItem()
    .setTitle('Экранды саусақпен дәл басу қиын балалар бар ма? / Есть ли дети, которым трудно точно нажать пальцем на экран?')
    .setChoiceValues(['Иә, көп / Да, много', 'Иә, бірнешеуі / Да, несколько', 'Жоқ / Нет', 'Білмеймін / Не знаю'])
    .setRequired(true);

  form.addScaleItem()
    .setTitle('Мұғалімнің белгілеріне қарай келесі сабақ өзі өзгеретін құрал жұмысыңызға қаншалықты пайдалы? / Насколько полезен инструмент, который меняет следующий урок по отметкам педагога?')
    .setBounds(1, 5)
    .setLabels('Пайдасыз / Бесполезно', 'Өте пайдалы / Очень полезно')
    .setRequired(true);

  form.addParagraphTextItem()
    .setTitle('Сайтты 2 минут қарап шығыңызшы: не пайдалы, не артық, не жетіспейді? / Посмотрите сайт 2 минуты: что полезно, что лишнее, чего не хватает?')
    .setHelpText(SITE + '  —  A-07 → «Бейімдеу» → «Оқушы режимін ашу»')
    .setRequired(false);

  form.addMultipleChoiceItem()
    .setTitle('Хакатоннан кейін қосымшаны бір-екі мұғаліммен сынап көруге дайынсыз ба? / Готовы ли вы попробовать приложение с одним-двумя педагогами после хакатона?')
    .setChoiceValues(['Иә / Да', 'Мүмкін / Возможно', 'Жоқ / Нет'])
    .setRequired(true);

  form.addTextItem()
    .setTitle('Байланыс (қаласаңыз): аты, телефон немесе WhatsApp / Контакт (по желанию): имя, телефон или WhatsApp')
    .setHelpText('Тек пилот туралы хабарласу үшін. / Только чтобы связаться насчёт пилота.')
    .setRequired(false);

  // ---- Page 3: parents ----
  var parentPage = form.addPageBreakItem()
    .setTitle('Ата-анаға / Родителю');
  // After the specialists' page, finish the form instead of opening the parents' page.
  parentPage.setGoToPage(FormApp.PageNavigationType.SUBMIT);

  form.addCheckboxItem()
    .setTitle('Мектепте немесе орталықта не болғанын, бала не үйренгенін қалай білесіз? / Как вы узнаёте, что было в школе или центре и чему научился ребёнок?')
    .setChoiceValues([
      'Мұғалім WhatsApp-қа жазады / Педагог пишет в WhatsApp',
      'Жеке сөйлесеміз / Разговариваем лично',
      'Дәптер немесе қағаз / Тетрадь или бумага',
      'Әдетте білмеймін / Обычно не знаю'
    ])
    .showOtherOption(true)
    .setRequired(true);

  form.addParagraphTextItem()
    .setTitle('Үйде баламен айналысқанда не қиын? / Что трудно, когда занимаетесь с ребёнком дома?')
    .setRequired(false);

  form.addMultipleChoiceItem()
    .setTitle('Балаңызға экранды саусақпен басу қиын ба? / Трудно ли ребёнку нажимать пальцем на экран?')
    .setChoiceValues(['Иә / Да', 'Кейде / Иногда', 'Жоқ / Нет'])
    .setRequired(true);

  form.addScaleItem()
    .setTitle('Мұғалімнен «бүгін не істедік + үйде бір жаттығу» деген қысқа карточка келсе, қаншалықты пайдалы? / Насколько полезна короткая карточка от педагога «что делали сегодня + одно упражнение дома»?')
    .setBounds(1, 5)
    .setLabels('Пайдасыз / Бесполезно', 'Өте пайдалы / Очень полезно')
    .setRequired(true);

  form.addParagraphTextItem()
    .setTitle('Сайттағы «Ата-анаға» карточкасы түсінікті ме? Не қосар едіңіз? / Понятна ли карточка «Ата-анаға» на сайте? Что бы вы добавили?')
    .setHelpText(SITE)
    .setRequired(false);

  // Role choices send each person to their own page.
  role.setChoices([
    role.createChoice('Мұғалім / Педагог', specPage),
    role.createChoice('Дефектолог', specPage),
    role.createChoice('Логопед', specPage),
    role.createChoice('Психолог', specPage),
    role.createChoice('Тьютор / Ассистент', specPage),
    role.createChoice('Ата-ана / Родитель', parentPage)
  ]);

  // Answers are collected in a Google Sheet next to the form.
  var sheet = SpreadsheetApp.create('Қадам AI · Сауалнама жауаптары / Ответы');
  form.setDestination(FormApp.DestinationType.SPREADSHEET, sheet.getId());

  Logger.log('ЖІБЕРУГЕ / ОТПРАВИТЬ ЛЮДЯМ: ' + form.getPublishedUrl());
  Logger.log('ӨҢДЕУ / РЕДАКТИРОВАТЬ: ' + form.getEditUrl());
  Logger.log('ЖАУАПТАР / ОТВЕТЫ: ' + sheet.getUrl());
}
