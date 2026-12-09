// Offline vocabulary bank for grade-1 topics.
// Within each category keep entry order stable and append new rows at the end:
// the category and row index identify shared demo cards (item-<category>-<row>).
//
// categories: key → [kk label, ru label, "alias|alias"] — aliases name the whole group.
// A multi-word alias ("ауа рай") is matched as a phrase.
export const categories = {
  family: ["отбасы", "семья", "отбас|семья|семьи|семью|семьёй|семейн|туыс|родствен"],
  fruit: ["жеміс", "фрукты", "жеміс|фрукт"],
  vegetable: ["көкөніс", "овощи", "көкөніс|овощ"],
  animal: ["жануар", "животные", "жануар|аң|животн|звер"],
  color: ["түс", "цвета", "түс|цвет|цветн"],
  clothing: ["киім", "одежда", "киім|одежд"],
  school: ["мектеп", "школа", "мектеп|школ|школьн"],
  transport: ["көлік", "транспорт", "көлік|транспорт"],
  toy: ["ойыншық", "игрушки", "ойыншық|игрушк|игруш"],
  home: ["үй", "дом", "үй|дом|жилищ|квартир|пәтер"],
  job: ["мамандық", "профессии", "мамандық|кәсіп|професси"],
  season: ["жыл мезгілі", "времена года", "мезгіл|сезон|время год|времена год|месяц"],
  weather: ["ауа райы", "погода", "ауа рай|погод"],
  body: ["дене мүшелері", "части тела", "дене мүше|мүше|части тел|тело|тела"],
  food: ["тағам", "еда", "тағам|тамақ|продукт|еда|еды|пищ|завтрак|обед|ужин|таңғы ас|түскі ас|кешкі ас"],
  // 1.4: emotions (direction 1 of the case: expressing feelings) and birds.
  emotion: ["сезімдер", "эмоции", "сезім|эмоция|эмоци|көңіл-күй|көңіл күй|настроени|чувств"],
  bird: ["құстар", "птицы", "құс|птиц|птичк"],
} as const;
export type Category = keyof typeof categories;

// Subgroups refine one category. A modifier names the subgroup only when a head word of
// the parent category follows within three words.
export const subgroups = {
  domestic: {
    parent: "animal",
    label: ["үй жануарлары", "домашние животные"],
    modifiers: ["үй", "домашн"],
  },
  wild: {
    parent: "animal",
    label: ["жабайы аңдар", "дикие животные"],
    modifiers: ["жабайы", "дик", "орман", "лесн"],
  },
} as const;
export type Subgroup = keyof typeof subgroups;
export type Group = Category | Subgroup;
// Pairs that a teacher contrasts in one grouping task.
export const siblings: Partial<Record<Group, Group>> = {
  fruit: "vegetable",
  vegetable: "fruit",
  domestic: "wild",
  wild: "domestic",
};

// emoji|kk|ru|stems for other forms (comma separated)|subgroup (d = domestic, w = wild)
const rows: Record<Category, string> = {
  family: `👨|әке|папа|пап
👩|ана|мама|мам
👩|шеше|мать|матер
👦|бала|ребёнок|ребенк,дети,детей
👴|ата|дедушка|дедушк
👵|әже|бабушка|бабушк
👨|аға|старший брат
👩|әпке|старшая сестра
👦|іні|младший брат
👧|сіңлі|младшая сестра
👶|сәби|младенец|младенц
👧|қыз|дочь|дочер
👦|ұл|сын
👶|немере|внук
👫|егіз|близнецы|близнец
👩|тәте|тётя|тет
👵|апа|апа
👨|әке|отец|отц
👦|бауыр|брат
👧|қарындас|сестрёнка|сестренк`,
  fruit: `🍎|алма|яблоко|яблок
🍐|алмұрт|груша|груш
🍌|банан|банан
🍊|апельсин|апельсин
🍋|лимон|лимон
🍑|шабдалы|персик
🍒|шие|вишня|вишн
🍇|жүзім|виноград
🥭|манго|манго
🍍|ананас|ананас
🥝|киви|киви
🍊|мандарин|мандарин
🍈|қауын|дыня|дын
🍉|қарбыз|арбуз
🍑|өрік|абрикос|өріг
🥥|кокос|кокос`,
  vegetable: `🥕|сәбіз|морковь|морков
🥒|қияр|огурец|огурц
🍅|қызанақ|помидор|қызанағ,томат
🥔|картоп|картофель|картоб,картофел
🧅|пияз|лук
🧄|сарымсақ|чеснок|сарымсағ,чеснок
🥬|орамжапырақ|капуста|орамжапырағ,қырыққабат,капуст
🥦|брокколи|брокколи
🫑|бұрыш|перец|перц
🍆|баялды|баклажан
🎃|асқабақ|тыква|асқабағ,тыкв
🫛|бұршақ|горох|бұршағ
🌽|жүгері|кукуруза|кукуруз
🥬|қызылша|свёкла|свекл
🥬|шалқан|репа|реп
🥬|шпинат|шпинат`,
  animal: `🐈|мысық|кот|мысығ|d
🐕|ит|собака|собак,пес,пёс|d
🐇|қоян|заяц|зайц|w
🐎|ат|конь|коня|d
🐐|ешкі|коза|коз|d
🐄|сиыр|корова|коров|d
🐑|қой|овца|овц|d
🐪|түйе|верблюд||d
🦊|түлкі|лиса|лис|w
🐻|аю|медведь|медвед|w
🐺|қасқыр|волк||w
🐘|піл|слон||w
🦁|арыстан|лев|льв|w
🐅|жолбарыс|тигр||w
🦔|кірпі|ёж|еж|w
🦒|керік|жираф|керіг|w
🐔|тауық|курица|куриц,тауығ|d
🐓|әтеш|петух||d
🦆|үйрек|утка|утк,уток|d
🪿|қаз|гусь|гус|d
🫏|есек|осёл|осл,есег|d
🐶|күшік|щенок|щенк,күшіг|d
🐑|қозы|ягнёнок|ягненк|d
🐎|жылқы|лошадь|лошад|d
🐈|мысық|кошка|кошк|d
🐮|бұзау|телёнок|теленк|d
🐿️|тиін|белка|белк|w
🐒|маймыл|обезьяна|обезьян|w
🦓|зебра|зебра||w
🦌|бұғы|олень|олен|w
🐢|тасбақа|черепаха|черепах,тасбағ|w
🐆|барыс|барс||w
🐍|жылан|змея|зме||w`,
  color: `🔴|қызыл|красный|красн
🔵|көк|синий|син
🟢|жасыл|зелёный|зелен
🟡|сары|жёлтый|желт
⚫|қара|чёрный|черн
⚪|ақ|белый|бел
🟤|қоңыр|коричневый|коричнев
🟠|қызғылт сары|оранжевый|оранжев
🟣|күлгін|фиолетовый|фиолетов
🩷|қызғылт|розовый|розов
🩶|сұр|серый|сер
🩵|көгілдір|голубой|голуб
🩵|көкшіл|синеватый|синеват
🟩|ашық жасыл|салатовый|салатов
🟨|алтын түсті|золотистый|золотист
🩶|күміс түсті|серебристый|серебрист`,
  clothing: `👕|жейде|рубашка|рубашк
👖|шалбар|брюки|брюк
👗|көйлек|платье|көйлег,плать
🧥|күрте|куртка|куртк
🧣|мойынорағыш|шарф
🧤|қолғап|перчатка|қолғаб,перчатк
🧦|шұлық|носок|шұлығ,носк
👢|етік|сапог|етіг
👟|кроссовка|кроссовки|кроссовк
🧢|кепка|кепка|кепк
🎩|қалпақ|шляпа|қалпағ,шляп
👒|баскиім|головной убор
👚|кеудеше|жилет
👘|шапан|чапан
🧶|жемпір|свитер
👞|туфли|туфли|туфель`,
  school: `📚|кітап|книга|кітаб,книг
📓|дәптер|тетрадь|тетрад
✏️|қарындаш|карандаш
🖊️|қалам|ручка|ручк
📏|сызғыш|линейка|линейк
🎒|сөмке|рюкзак
🧽|өшіргіш|ластик
🖍️|бор|мел
📋|тақта|доска|доск
🪑|орындық|стул|орындығ
🖥️|компьютер|компьютер
📄|қағаз|бумага|бумаг
✂️|қайшы|ножницы|ножниц
🖌️|қылқалам|кисть|кист
🔔|қоңырау|звонок|звонк
🗺️|карта|карта|карт`,
  transport: `🚗|көлік|автомобиль|автомобил
🚌|автобус|автобус
🚂|пойыз|поезд
🚲|велосипед|велосипед
✈️|ұшақ|самолёт|ұшағ,самолет
🚢|кеме|корабль|корабл
🚁|тікұшақ|вертолёт|тікұшағ,вертолет
🚋|трамвай|трамвай
🚕|такси|такси
🏍️|мотоцикл|мотоцикл
🛴|самокат|самокат
🚜|трактор|трактор
🛶|қайық|лодка|қайығ,лодк
🚇|метро|метро
🚎|троллейбус|троллейбус
🚚|жүк көлігі|грузовик
🚗|машина|машина|машин`,
  toy: `⚽|доп|мяч|добы
🪆|қуыршақ|кукла|қуыршағ,кукл
🎈|шар|шарик|шарик
🧱|текше|кубик|кубик
🧸|қонжық|мишка|мишк,қонжығ
🚗|ойыншық көлік|машинка|машинк
🥁|барабан|барабан
🧩|пазл|пазл
🪁|батпырауық|воздушный змей|батпырауығ
🤖|робот|робот
🔺|пирамида|пирамидка|пирамидк,пирамид
🦴|асық|асык|асығ
🪢|секіртпе|скакалка|скакалк
🪇|сылдырмақ|погремушка|погремушк,сылдырмағ
🛷|шана|санки|шанағ,санк`,
  home: `🏠|үй|дом
🏠|бөлме|комната|комнат
🪟|терезе|окно|окн,окон
🚪|есік|дверь|двер,есіг
🛏️|төсек|кровать|кроват,төсег
🛋️|диван|диван
🍽️|үстел|стол
💡|шам|лампа|ламп
🪞|айна|зеркало|зеркал
🍳|ас үй|кухня|кухн
🛁|ванна|ванна|ванн
🔑|кілт|ключ
🏠|шатыр|крыша|крыш
🪜|баспалдақ|лестница|лестниц,баспалдағ
🧱|қабырға|стена|стен
🧊|тоңазытқыш|холодильник`,
  job: `👩‍🏫|мұғалім|учитель|учител,учительниц
👨‍⚕️|дәрігер|врач
👨‍🍳|аспаз|повар
👨‍✈️|ұшқыш|лётчик|летчик,пилот
👨‍🚒|өрт сөндіруші|пожарный|пожарн
👮|полицей|полицейский|полицейск
👷|құрылысшы|строитель|строител
👨‍🌾|фермер|фермер
👩‍🎨|суретші|художник|художниц
🎤|әнші|певец|певц,певиц
🛒|сатушы|продавец|продавц
👩‍🚀|ғарышкер|космонавт
🚖|жүргізуші|водитель|водител
💇|шаштараз|парикмахер
🧵|тігінші|швея|шве
🔬|ғалым|учёный|учен
🎣|балықшы|рыбак`,
  season: `🌱|көктем|весна|весн
☀️|жаз|лето|летом
🍂|күз|осень|осен
❄️|қыс|зима|зим
❄️|қаңтар|январь|январ
❄️|ақпан|февраль|феврал
🌱|наурыз|март
🌱|сәуір|апрель|апрел
🌱|мамыр|май|мая,мае
☀️|маусым|июнь|июн
☀️|шілде|июль|июл
☀️|тамыз|август
🍂|қыркүйек|сентябрь|сентябр
🍂|қазан|октябрь|октябр
🍂|қараша|ноябрь|ноябр
❄️|желтоқсан|декабрь|декабр`,
  weather: `🌧️|жаңбыр|дождь|дожд
❄️|қар|снег
💨|жел|ветер|ветр
☁️|бұлт|облако|облак
⚡|найзағай|молния|молни
⛈️|күн күркіреуі|гром
🌫️|тұман|туман
🌈|кемпірқосақ|радуга|радуг,кемпірқосағ
🥶|аяз|мороз
🌨️|боран|метель|метел
🧊|мұз|лёд|лед,льд
💧|тамшы|капля|капл,капел
🌧️|нөсер|ливень|ливн
❄️|қырау|иней|инея,инеем
🌪️|дауыл|буря|бури,бурю,бурей
💧|көлшік|лужа|луж`,
  body: `🙂|бас|голова|голов
✋|қол|рука|рук
🦶|аяқ|нога|ног,аяғ
👁️|көз|глаз
👂|құлақ|ухо|уш,құлағ
👃|мұрын|нос|мұрн
👄|ауыз|рот|рт,ауз
🦷|тіс|зуб
💇|шаш|волосы|волос
☝️|саусақ|палец|пальц,пальчик,саусағ
🦵|тізе|колено|колен
💪|иық|плечо|плеч,иығ
🧍|арқа|спина|спин
🤨|қас|бровь|бров
🙂|маңдай|лоб|лб
🧣|мойын|шея|шеи,шею`,
  food: `🍞|нан|хлеб
🥛|сүт|молоко|молок
🧀|ірімшік|сыр|ірімшіг
🥩|ет|мясо|мяс
🐟|балық|рыба|рыб,балығ
🥚|жұмыртқа|яйцо|яйц,яиц
🥣|ботқа|каша|каш
🍵|шай|чай
🧃|шырын|сок
🍯|бал|мёд|мед
🍲|сорпа|суп
🍚|күріш|рис
🍛|палау|плов
🍩|бауырсақ|баурсак|бауырсағ
🎂|торт|торт
🍪|печенье|печенье|печень`,
  emotion: `😊|қуаныш|радость|радост,қуанышты,весел
😢|қайғы|грусть|грустн,қайғылы,мұң,мұңды,печал
😠|ашу|злость|злост,злой,злая,ашулы
😨|қорқыныш|страх|страш,испуг,қорқу
😮|таңданыс|удивление|удивл,таңдану
😌|тыныштық|спокойствие|спокой,тыныш
😳|ұят|стыд|стыдн,ұялу
😩|шаршау|усталость|устал
😒|жалығу|скука|скучн,скук,зерігу
😃|күлкі|смех|смешн,күлу
😭|жылау|плач|плак
❤️|махаббат|любовь|любв
🤩|қызығушылық|интерес|интересн,қызық
😟|уайым|тревога|тревог,волнен
😤|реніш|обида|обид,ренжу
😎|мақтаныш|гордость|горд`,
  bird: `🐦|торғай|воробей|воробь
🐦|қарға|ворона|ворон
🦅|бүркіт|орёл|орел,орл
🦉|жапалақ|сова|сов,жапалағ
🦜|тотықұс|попугай|попуга
🦢|аққу|лебедь|лебед
🦃|күркетауық|индюк|индюш,күркетауығ
🐧|пингвин|пингвин
🦩|фламинго|фламинго
🦚|тауыс|павлин|павлин
🐦|қарлығаш|ласточка|ласточк
🐦|тоқылдақ|дятел|дятл,тоқылдағ
🐦|шымшық|синица|синиц
🐦|бозторғай|жаворонок|жаворонк
🐦|бұлбұл|соловей|соловь
🐦|лейлек|аист|аист
🐦|түйеқұс|страус|страус`,
};
export const bank = Object.entries(rows).flatMap(([key, data]) =>
  data.split("\n").map((line, i) => {
    const [emoji, kk, ru, aliases = "", sub = ""] = line.split("|");
    return {
      id: key + "-" + i,
      category: key as Category,
      emoji,
      kk,
      ru,
      aliases: aliases.split(",").filter(Boolean),
      sub: (sub === "d" ? "domestic" : sub === "w" ? "wild" : undefined) as
        | Subgroup
        | undefined,
    };
  }),
);
export type Concept = (typeof bank)[number];

export const isSubgroup = (g: string): g is Subgroup =>
  Object.hasOwn(subgroups, g);
export function members(g: Group): Concept[] {
  return isSubgroup(g)
    ? bank.filter((c) => c.sub === g)
    : bank.filter((c) => c.category === g);
}
export const inGroup = (c: Concept, g: Group) =>
  c.category === g || c.sub === g;
export function groupLabel(g: Group): [string, string] {
  if (isSubgroup(g)) return [...subgroups[g].label];
  return [categories[g][0], categories[g][1]];
}

export const normalize = (s: string) =>
  s.normalize("NFC").toLowerCase().replaceAll("ё", "е");
const kkEnd =
  /^(?:лар|лер|дар|дер|тар|тер)?(?:ымыз|іміз|мыз|міз|ыңыз|іңіз|сы|сі|ым|ім|ың|ің|сың|сің|м|ң|ы|і)?(?:ның|нің|дың|дің|тың|тің|ны|ні|ды|ді|ты|ті|на|не|ға|ге|қа|ке|да|де|та|те|нан|нен|дан|ден|тан|тен|мен|пен|бен|нда|нде|н)?$/u;
const ruEnd =
  /^(?:а|я|о|е|ь|й|и|ы|у|ю|ой|ою|ей|ем|ом|ам|ям|ах|ях|ами|ями|ов|ев|ый|ая|ое|ые|ых|ого|ому|ыми|ую|ий|яя|ее|ие|их|его|ей|ым|им|ую|ью|ей|ейшем)$/u;
const vowels = "аәеиоөұүуыіэюяё";
const consonant = (c: string | undefined) => !!c && /\p{L}/u.test(c) && !vowels.includes(c);
function matches(word: string, base: string) {
  const root = normalize(base);
  if (word === root) return true;
  if (word.startsWith(root)) {
    const suffix = word.slice(root.length);
    if (kkEnd.test(suffix) || ruEnd.test(suffix)) return true;
  }
  // Russian fleeting vowel in the genitive plural: кошка → «5 кошек», ложка → ложек, кукла → кукол.
  const stem = root.replace(/[аяиыо]$/u, "");
  if (!/[әғқңөұүһі]/u.test(root) && stem.length >= 3 && consonant(stem.at(-1)) && consonant(stem.at(-2)))
    for (const v of ["е", "о"]) if (word === stem.slice(0, -1) + v + stem.at(-1)) return true;
  return false;
}
// Common words whose spelling collides with a bank stem ("басқа" = other, not "бас" + dative).
const stop = new Set([
  "басқа",
  "басқалар",
  "басқасы",
  "аяқта",
  "аты",
  "атын",
  "атауы",
  "қасында",
  "қасына",
  "қысқа",
  "қысқаша",
  // "цветы" are flowers, not colours ("цвет"); there are no flowers in the bank yet,
  // so the topic is refused instead of turning into red circles.
  "цветы",
  "цветок",
  "цветочки",
  "цветочек",
  "цветков",
]);
export interface Token {
  raw: string;
  word: string;
}
export function tokens(text: string): Token[] {
  // Hyphenated compounds stay one word: "ыдыс-аяқ" (dishes) is not "аяқ" (leg).
  return (text.normalize("NFC").match(/[\p{L}]+(?:-[\p{L}]+)*/gu) ?? []).map((raw) => ({
    raw,
    word: normalize(raw),
  }));
}
// "word word ... last": every word but the last must be exact, the last may be inflected.
function phraseAt(words: string[], i: number, phrase: string) {
  const parts = phrase.split(" ");
  return parts.every((w, j) =>
    j === parts.length - 1
      ? matches(words[i + j] ?? "", w)
      : words[i + j] === normalize(w),
  )
    ? parts.length
    : 0;
}
export interface Recognition {
  items: Concept[];
  // Categories met in the text (by item or by name); kept for compatibility.
  groups: Category[];
  // Groups the teacher named explicitly, in order of appearance.
  named: Group[];
  // Words that matched nothing (original spelling).
  leftovers: string[];
}
// A teacher may type the picture itself ("🍎🍎🍎"): an emoji that stands for exactly one word
// is read as that word; shared emoji (🐦 for many birds) are left alone.
const byEmoji = new Map<string, string>();
for (const c of bank) byEmoji.set(c.emoji, byEmoji.has(c.emoji) ? "" : c.kk);
const emojiRe = /\p{Extended_Pictographic}\uFE0F?/gu;
export function recognize(text: string): Recognition {
  text = text.replace(emojiRe, (e) => {
    const w = byEmoji.get(e) ?? byEmoji.get(e.replace("\uFE0F", ""));
    return w ? " " + w + " " : e;
  });
  const list = tokens(text);
  const words = list.map((t) => t.word);
  const skip = new Set<number>();
  for (let i = 0; i < words.length; i++) {
    // The school subject "Ана тілі" is not the word "ана" (mother).
    if (words[i] === "ана" && words[i + 1]?.startsWith("тіл"))
      skip.add(i).add(i + 1);
    // Audience, not content: "балаларға арналған …", "… для детей".
    if (words[i + 1] === "арналған" || words[i + 1] === "арналган")
      skip.add(i).add(i + 1);
    if (words[i] === "для") skip.add(i).add(i + 1);
    if (stop.has(words[i])) skip.add(i);
  }
  const named: Group[] = [];
  const name = (g: Group) => {
    if (!named.includes(g)) named.push(g);
  };
  const header = new Set<number>();
  // Subgroup modifiers bound to a head word of the parent category.
  const heads = new Set<number>();
  for (let i = 0; i < words.length; i++) {
    if (skip.has(i)) continue;
    for (const [key, sub] of Object.entries(subgroups) as [
      Subgroup,
      (typeof subgroups)[Subgroup],
    ][]) {
      if (!sub.modifiers.some((m) => matches(words[i], m))) continue;
      const parent = categories[sub.parent][2].split("|");
      const head = [1, 2, 3]
        .map((d) => i + d)
        .find((j) => parent.some((a) => phraseAt(words, j, a)));
      if (head === undefined) continue;
      name(key);
      skip.add(i);
      heads.add(head);
    }
  }
  const found: { item: Concept; at: number; span: number }[] = [];
  const leftovers: string[] = [];
  for (let i = 0; i < words.length; i++) {
    if (skip.has(i)) continue;
    if (heads.has(i)) {
      skip.add(i);
      continue;
    }
    let matched = false;
    for (const [key, [, , aliases]] of Object.entries(categories)) {
      if (aliases.split("|").some((a) => phraseAt(words, i, a))) {
        name(key as Category);
        header.add(i);
        matched = true;
      }
    }
    const best = bank
      .map((item) => ({
        item,
        size: Math.max(
          0,
          ...[item.kk, item.ru, ...item.aliases].map((f) =>
            phraseAt(words, i, f) ? f.length : 0,
          ),
        ),
        span: Math.max(
          0,
          ...[item.kk, item.ru, ...item.aliases].map((f) =>
            phraseAt(words, i, f),
          ),
        ),
      }))
      .filter((m) => m.size > 0)
      .sort((a, b) => b.size - a.size)[0];
    if (best) {
      found.push({ item: best.item, at: i, span: best.span });
      i += best.span - 1;
      matched = true;
    }
    if (!matched) leftovers.push(list[i].raw);
  }
  // A group name that is also an item ("үй", "көлік") is a heading when the topic lists
  // other items of that group.
  const items: Concept[] = [];
  for (const f of found) {
    const others = found.some(
      (o) => o !== f && o.item.category === f.item.category && !header.has(o.at),
    );
    if (header.has(f.at) && f.span === 1 && others) continue;
    if (!items.includes(f.item)) items.push(f.item);
  }
  const groups = [
    ...new Set<Category>([
      ...named.map((g) =>
        isSubgroup(g) ? (subgroups[g].parent as Category) : g,
      ),
      ...items.map((c) => c.category),
    ]),
  ];
  // Keep the order of first appearance in the text for items' groups first.
  const ordered = [
    ...new Set<Category>([...items.map((c) => c.category), ...groups]),
  ];
  return { items, groups: ordered, named, leftovers };
}
