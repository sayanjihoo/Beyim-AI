// Teacher PIN for a shared tablet: keeps children out of the teacher's screens.
// It is a lock against accidental access, not encryption of the data.
export const PIN_KEY = "qadam.pin.v1";
const SESSION_KEY = "qadam.unlocked";

async function digest(salt: string, pin: string) {
  const bytes = new TextEncoder().encode(salt + ":" + pin);
  const hash = await crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(hash), (b) => b.toString(16).padStart(2, "0")).join("");
}

export const validPin = (pin: string) => /^\d{4,6}$/.test(pin);

export function hasPin(): boolean {
  try {
    const v = JSON.parse(localStorage.getItem(PIN_KEY) ?? "null");
    return Boolean(v?.salt && v?.hash);
  } catch {
    return false;
  }
}

export async function setPin(pin: string) {
  if (!validPin(pin)) throw Error("pin");
  const salt = Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) =>
    b.toString(16).padStart(2, "0"),
  ).join("");
  localStorage.setItem(PIN_KEY, JSON.stringify({ salt, hash: await digest(salt, pin) }));
  sessionStorage.setItem(SESSION_KEY, "1");
}

export async function checkPin(pin: string): Promise<boolean> {
  try {
    const v = JSON.parse(localStorage.getItem(PIN_KEY) ?? "null");
    if (!v) return true;
    const ok = (await digest(v.salt, pin)) === v.hash;
    if (ok) sessionStorage.setItem(SESSION_KEY, "1");
    return ok;
  } catch {
    return false;
  }
}

export function clearPin() {
  localStorage.removeItem(PIN_KEY);
}

export const unlocked = () => !hasPin() || sessionStorage.getItem(SESSION_KEY) === "1";
export const lockNow = () => sessionStorage.removeItem(SESSION_KEY);
