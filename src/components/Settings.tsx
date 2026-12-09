"use client";
import { useEffect, useRef, useState } from "react";
import { Download, Upload, Lock, Smartphone, Trash2, ShieldCheck, UserRound } from "lucide-react";
import { roles, removeTeacher, teacher as loadTeacher, type Teacher } from "../lib/teacher";
import { Button } from "./ui/button";
import type { Lang } from "../lib/lesson/material";
import { exportBackup, importBackup, wipeDevice, ownStudents } from "../lib/students";
import { hasPin, setPin, clearPin, validPin, checkPin } from "../lib/pin";
import { canInstall, install, installed, onInstallChange } from "../lib/pwa";

export function Settings({
  lang,
  onChanged,
  teacher = null,
  onTeacher,
}: {
  lang: Lang;
  onChanged: () => void | Promise<void>;
  teacher?: Teacher | null;
  /** "edit" opens the registration form; null = the account was removed; Teacher = restored. */
  onTeacher?: (t: Teacher | null | "edit") => void;
}) {
  const [leave, setLeave] = useState(false);
  const t = (kk: string, ru: string) => (lang === "kk" ? kk : ru);
  const [status, setStatus] = useState("");
  const [pin, setPinState] = useState(hasPin());
  const [pinA, setPinA] = useState(""),
    [pinB, setPinB] = useState(""),
    [pinOld, setPinOld] = useState("");
  const [wipe, setWipe] = useState(false);
  const [installable, setInstallable] = useState(canInstall());
  const file = useRef<HTMLInputElement>(null);
  useEffect(() => onInstallChange(() => setInstallable(canInstall())) as () => void, []);
  const own = ownStudents().length;

  return (
    <section aria-labelledby="settings-title">
      <div className="heading">
        <h1 id="settings-title" tabIndex={-1}>
          {t("Баптаулар", "Настройки")}
        </h1>
        <p>{t("Педагог кабинеті осы құрылғыда.", "Кабинет педагога на этом устройстве.")}</p>
      </div>
      {status && (
        <p role="status" className="notice">
          {status}
        </p>
      )}
      <div className="settingsgrid">
        <div className="panel">
          <div className="sectiontitle">
            <span className="icon lavender">
              <UserRound />
            </span>
            <h2>{t("Педагог профилі", "Профиль педагога")}</h2>
          </div>
          {teacher ? (
            <>
              <p>
                <b>{teacher.name || roles[teacher.role][lang === "kk" ? 0 : 1]}</b>
                <br />
                {[roles[teacher.role][lang === "kk" ? 0 : 1], teacher.school, teacher.group].filter(Boolean).join(" · ")}
              </p>
              <p className="small">
                {t("Тіркелген күні: ", "Зарегистрирован: ") + new Date(teacher.since).toLocaleDateString(lang === "kk" ? "kk-KZ" : "ru-RU")}
              </p>
              {leave ? (
                <div className="confirm" role="group" aria-label={t("Профильді өшіру", "Удалить профиль")}>
                  <p className="small">
                    {t(
                      "Педагог профилі өшіріледі. Оқушылар, сабақтар мен журнал осы құрылғыда қалады.",
                      "Профиль педагога будет удалён. Ученики, занятия и журнал останутся на этом устройстве.",
                    )}
                  </p>
                  <div className="toolbar">
                    <Button
                      variant="primary"
                      onClick={() => {
                        removeTeacher();
                        setLeave(false);
                        onTeacher?.(null);
                      }}
                    >
                      {t("Иә, өшіру", "Да, удалить")}
                    </Button>
                    <Button onClick={() => setLeave(false)}>{t("Жоқ", "Нет")}</Button>
                  </div>
                </div>
              ) : (
                <div className="toolbar">
                  <Button onClick={() => onTeacher?.("edit")}>{t("Өзгерту", "Изменить")}</Button>
                  <Button onClick={() => setLeave(true)}>{t("Профильді өшіру", "Удалить профиль")}</Button>
                </div>
              )}
            </>
          ) : (
            <>
              <p className="small">
                {t(
                  "Тіркелу: рөліңіз, сыныбыңыз және PIN. Тек осы құрылғыда сақталады.",
                  "Регистрация: роль, класс и PIN. Хранится только на этом устройстве.",
                )}
              </p>
              <Button variant="primary" onClick={() => onTeacher?.("edit")}>
                {t("Тіркелу", "Регистрация")}
              </Button>
            </>
          )}
        </div>
        <div className="panel">
          <div className="sectiontitle">
            <span className="icon lavender">
              <Lock />
            </span>
            <h2>{t("PIN-код", "PIN-код")}</h2>
          </div>
          <p className="small">
            {t(
              "Ортақ планшетте бала педагог бөлімдеріне кірмеуі үшін. Оқушы режимі PIN сұрамайды.",
              "Чтобы на общем планшете ребёнок не попал в разделы педагога. Режим ученика PIN не спрашивает.",
            )}
          </p>
          {pin ? (
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (!(await checkPin(pinOld))) return setStatus(t("PIN дұрыс емес.", "Неверный PIN."));
                clearPin();
                setPinState(false);
                setPinOld("");
                setStatus(t("PIN өшірілді.", "PIN отключён."));
              }}
            >
              <label htmlFor="pin-old">{t("Қазіргі PIN", "Текущий PIN")}</label>
              <input id="pin-old" inputMode="numeric" type="password" autoComplete="off" value={pinOld} onChange={(e) => setPinOld(e.target.value)} />
              <Button type="submit">{t("PIN өшіру", "Отключить PIN")}</Button>
            </form>
          ) : (
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (!validPin(pinA)) return setStatus(t("PIN: 4–6 сан.", "PIN: 4–6 цифр."));
                if (pinA !== pinB) return setStatus(t("PIN-кодтар сәйкес емес.", "PIN-коды не совпадают."));
                await setPin(pinA);
                setPinState(true);
                setPinA("");
                setPinB("");
                setStatus(t("PIN орнатылды.", "PIN установлен."));
              }}
            >
              <label htmlFor="pin-a">{t("Жаңа PIN (4–6 сан)", "Новый PIN (4–6 цифр)")}</label>
              <input id="pin-a" inputMode="numeric" type="password" autoComplete="new-password" value={pinA} onChange={(e) => setPinA(e.target.value)} />
              <label htmlFor="pin-b">{t("PIN-ді қайталаңыз", "Повторите PIN")}</label>
              <input id="pin-b" inputMode="numeric" type="password" autoComplete="new-password" value={pinB} onChange={(e) => setPinB(e.target.value)} />
              <Button variant="primary" type="submit">
                {t("PIN орнату", "Установить PIN")}
              </Button>
            </form>
          )}
        </div>

        <div className="panel">
          <div className="sectiontitle">
            <span className="icon lavender">
              <Download />
            </span>
            <h2>{t("Сақтық көшірме", "Резервная копия")}</h2>
          </div>
          <p className="small">
            {t(
              `Өз оқушыларыңыз (${own}) мен олардың сабақтары бір файлға сақталады. Оны басқа құрылғыда ашуға болады. Демо-оқушылар көшірмеге кірмейді.`,
              `Ваши ученики (${own}) и их занятия сохраняются в один файл. Его можно открыть на другом устройстве. Демо-ученики в копию не входят.`,
            )}
          </p>
          <div className="toolbar">
            <Button
              variant="primary"
              onClick={() => {
                const blob = new Blob([JSON.stringify(exportBackup(), null, 1)], { type: "application/json" });
                const a = document.createElement("a");
                a.href = URL.createObjectURL(blob);
                a.download = `qadam-backup-${new Date().toISOString().slice(0, 10)}.json`;
                a.click();
                setTimeout(() => URL.revokeObjectURL(a.href), 2000);
                setStatus(t("Көшірме жүктелді.", "Копия скачана."));
              }}
            >
              <Download />
              {t("Көшірмені жүктеу", "Скачать копию")}
            </Button>
            <Button onClick={() => file.current?.click()}>
              <Upload />
              {t("Көшірмеден қалпына келтіру", "Восстановить из копии")}
            </Button>
            <input
              ref={file}
              type="file"
              accept="application/json,.json"
              hidden
              aria-label={t("Көшірме файлы", "Файл копии")}
              onChange={async (e) => {
                const f = e.target.files?.[0];
                e.target.value = "";
                if (!f) return;
                try {
                  const n = importBackup(await f.text());
                  // The backup may bring the teacher's account to a new device.
                  if (!teacher) {
                    const restored = loadTeacher();
                    if (restored) onTeacher?.(restored);
                  }
                  await onChanged();
                  setStatus(t(`Қалпына келтірілді: ${n} оқушы.`, `Восстановлено учеников: ${n}.`));
                } catch {
                  setStatus(t("Бұл файл Қадам AI көшірмесі емес немесе бүлінген.", "Это не копия Қадам AI или файл повреждён."));
                }
              }}
            />
          </div>
        </div>

        <div className="panel">
          <div className="sectiontitle">
            <span className="icon lavender">
              <Smartphone />
            </span>
            <h2>{t("Планшетке орнату", "Установить на планшет")}</h2>
          </div>
          {installed() ? (
            <p>{t("Қосымша орнатылған.", "Приложение установлено.")}</p>
          ) : installable ? (
            <Button
              variant="primary"
              onClick={async () => {
                if (await install()) setStatus(t("Қосымша орнатылды.", "Приложение установлено."));
              }}
            >
              <Smartphone />
              {t("Орнату", "Установить")}
            </Button>
          ) : (
            <p className="small">
              {t(
                "Android, Chrome: мәзір ⋮ → «Қосымшаны орнату». iPad, Safari: «Бөлісу» → «Басты экранға». Орнатқаннан кейін интернетсіз жұмыс істейді.",
                "Android, Chrome: меню ⋮ → «Установить приложение». iPad, Safari: «Поделиться» → «На экран „Домой“». После установки работает без интернета.",
              )}
            </p>
          )}
        </div>

        <div className="panel">
          <div className="sectiontitle">
            <span className="icon lavender">
              <ShieldCheck />
            </span>
            <h2>{t("Деректер", "Данные")}</h2>
          </div>
          <ul className="small datalist">
            <li>{t("Барлық деректер тек осы құрылғыда, серверге жіберілмейді.", "Все данные только на этом устройстве, на сервер не отправляются.")}</li>
            <li>{t("Оқушы аты, диагнозы, суреті сақталмайды — тек код.", "Имя, диагноз и фото ученика не хранятся — только код.")}</li>
            <li>{t("Ата-ана карточкасының сілтемесінде тек сабақ тақырыбы, жаттығу және үйден жауапқа арналған қысқа код бар.", "В ссылке карточки родителя — только тема занятия, упражнение и короткий код для ответа из дома.")}</li>
          </ul>
          {wipe ? (
            <div className="confirm" role="group" aria-label={t("Өшіруді растау", "Подтверждение удаления")}>
              <p>
                {t(
                  "Барлық оқушылар, сабақтар, PIN және баптаулар осы құрылғыдан өшіріледі. Алдымен көшірме жүктеп алыңыз.",
                  "Будут удалены все ученики, занятия, PIN и настройки на этом устройстве. Сначала скачайте копию.",
                )}
              </p>
              <div className="toolbar">
                <Button
                  variant="primary"
                  onClick={() => {
                    wipeDevice();
                    location.hash = "";
                    location.reload();
                  }}
                >
                  {t("Иә, бәрін өшіру", "Да, удалить всё")}
                </Button>
                <Button onClick={() => setWipe(false)}>{t("Жоқ", "Нет")}</Button>
              </div>
            </div>
          ) : (
            <Button onClick={() => setWipe(true)}>
              <Trash2 />
              {t("Құрылғыдағы барлық деректерді өшіру", "Удалить все данные на устройстве")}
            </Button>
          )}
        </div>
      </div>
    </section>
  );
}

export function LockScreen({ lang, onOpen }: { lang: Lang; onOpen: () => void }) {
  const t = (kk: string, ru: string) => (lang === "kk" ? kk : ru);
  const [pin, setPinV] = useState(""),
    [error, setError] = useState(false),
    [waitUntil, setWaitUntil] = useState(0),
    [now, setNow] = useState(Date.now()),
    [forgot, setForgot] = useState(false),
    [sure, setSure] = useState(false);
  const wrongCount = useRef(0);
  // After five wrong PINs in a row the form pauses for 30 seconds (a child pressing digits,
  // a stranger guessing): a 4-digit PIN is not tried out in a minute.
  const waiting = Math.max(0, Math.ceil((waitUntil - now) / 1000));
  useEffect(() => {
    if (!waiting) return;
    const id = setInterval(() => setNow(Date.now()), 500);
    return () => clearInterval(id);
  }, [waiting]);
  return (
    <section className="panel login" aria-labelledby="lock-title">
      <Lock />
      <h1 id="lock-title">{t("Педагог кабинеті", "Кабинет педагога")}</h1>
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          if (waiting) return;
          if (await checkPin(pin)) onOpen();
          else {
            // A ref, not state: quick submissions while the PIN check is still running all count.
            const n = ++wrongCount.current;
            if (n >= 5) wrongCount.current = 0;
            if (n >= 5) {
              setWaitUntil(Date.now() + 30_000);
              setNow(Date.now());
            }
            setError(true);
            setPinV("");
          }
        }}
      >
        <label htmlFor="lock-pin">PIN</label>
        <input id="lock-pin" inputMode="numeric" type="password" autoComplete="off" autoFocus value={pin} onChange={(e) => setPinV(e.target.value)} />
        {waiting > 0 ? (
          <p role="alert">{t("Бес рет қате. " + waiting + " секундтан кейін қайталаңыз.", "Пять ошибок подряд. Повторите через " + waiting + " с.")}</p>
        ) : (
          error && <p role="alert">{t("PIN дұрыс емес.", "Неверный PIN.")}</p>
        )}
        <Button variant="primary" type="submit" disabled={waiting > 0}>
          {t("Кіру", "Войти")}
        </Button>
      </form>
      {!forgot ? (
        <Button onClick={() => setForgot(true)}>{t("PIN-ді ұмыттыңыз ба?", "Забыли PIN?")}</Button>
      ) : (
        <div className="confirm" role="group" aria-label={t("PIN-ді ұмыттым", "Забыл PIN")}>
          <p className="small">
            {t(
              "PIN құрылғыдағы деректерді қорғайды, сондықтан оны қалпына келтіру мүмкін емес. Шығудың бір жолы — осы құрылғыдағы барлық деректерді өшіріп, кейін көшірме файлынан қалпына келтіру (Баптаулар → Көшірмеден қалпына келтіру).",
              "PIN защищает данные на устройстве, поэтому восстановить его нельзя. Единственный выход — удалить все данные на этом устройстве, а затем восстановить их из файла копии (Настройки → Восстановить из копии).",
            )}
          </p>
          {sure ? (
            <div className="toolbar">
              <Button
                variant="primary"
                onClick={() => {
                  wipeDevice();
                  location.hash = "";
                  location.reload();
                }}
              >
                {t("Иә, бәрін өшіру", "Да, удалить всё")}
              </Button>
              <Button onClick={() => { setSure(false); setForgot(false); }}>{t("Жоқ", "Нет")}</Button>
            </div>
          ) : (
            <div className="toolbar">
              <Button onClick={() => setSure(true)}>
                <Trash2 />
                {t("Құрылғыдағы деректерді өшіру", "Удалить данные на устройстве")}
              </Button>
              <Button onClick={() => setForgot(false)}>{t("Артқа", "Назад")}</Button>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
