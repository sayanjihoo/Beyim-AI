// 2.4: the big button on ANY Arduino (Uno, Nano, Mega, Leonardo) through Web Serial in Chrome/Edge.
// Leonardo / Pro Micro can still act as a USB keyboard (hardware/big-button). Uno, Nano and Mega
// cannot, so they send the letter "P" over USB serial (hardware/big-button-serial) and the page
// treats it as one press. Nothing leaves the computer: the browser reads the cable directly.

type Listener = () => void;
interface SerialPortLike {
  open(o: { baudRate: number }): Promise<void>;
  close(): Promise<void>;
  readable: ReadableStream<Uint8Array> | null;
}
interface SerialLike {
  requestPort(): Promise<SerialPortLike>;
}

const listeners = new Set<Listener>();
const stateListeners = new Set<(on: boolean) => void>();
let port: SerialPortLike | null = null;
let reader: ReadableStreamDefaultReader<Uint8Array> | null = null;
let lastPress = 0;
/** The firmware already ignores tremor; this second guard protects against a noisy cable. */
const GUARD_MS = 300;

const serial = (): SerialLike | undefined =>
  typeof navigator !== "undefined" ? (navigator as unknown as { serial?: SerialLike }).serial : undefined;
export const serialSupported = () => !!serial();
export const serialConnected = () => port !== null;

/** Subscribes to presses; returns the unsubscribe function. */
export function onSerialPress(fn: Listener) {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
}
export function onSerialState(fn: (on: boolean) => void) {
  stateListeners.add(fn);
  return () => {
    stateListeners.delete(fn);
  };
}
function setState() {
  for (const fn of stateListeners) fn(port !== null);
}
function press() {
  const now = Date.now();
  if (now - lastPress < GUARD_MS) return;
  lastPress = now;
  for (const fn of listeners) fn();
}

/** Asks the browser for the Arduino port (must be called from a click) and starts reading. */
export async function connectSerialButton() {
  const s = serial();
  if (!s) throw Error("unsupported");
  const p = await s.requestPort();
  await p.open({ baudRate: 9600 });
  port = p;
  setState();
  void readLoop(p);
}

async function readLoop(p: SerialPortLike) {
  try {
    while (p.readable && port === p) {
      reader = p.readable.getReader();
      try {
        for (;;) {
          const { value, done } = await reader.read();
          if (done) break;
          // "P" (0x50) = one press; any other byte (newline, boot noise) is ignored.
          if (value) for (const b of value) if (b === 0x50) press();
        }
      } finally {
        reader.releaseLock();
        reader = null;
      }
    }
  } catch {
    // The cable was pulled out: fall through and report "not connected".
  }
  if (port === p) {
    port = null;
    setState();
  }
}

export async function disconnectSerialButton() {
  const p = port;
  port = null;
  try {
    await reader?.cancel();
  } catch {}
  try {
    await p?.close();
  } catch {}
  setState();
}
