// Қадам AI · «Бір батырма» for Arduino Uno, Nano, Mega (and any board with USB serial).
//
// These boards cannot pretend to be a USB keyboard, so the button sends the letter "P"
// over the USB cable. On the child screen of Қадам AI turn on «Бір батырма», press
// «Arduino батырмасы» and choose the Arduino port: every press then selects the highlighted
// button, exactly like Space. Works in Chrome or Edge on a computer (Web Serial).
// Nothing is sent to the internet: the browser reads the cable directly.
//
// Wiring: one leg of the big button to pin 2, the other leg to GND (internal pull-up,
// no resistor). Optional LED: pin 9 -> 220 Ω -> LED -> GND. On Uno/Nano/Mega the built-in
// LED on pin 13 also blinks on every press.
//
// Safety for children: a held button sends ONE press; the next press is accepted only after
// release and REPEAT_GUARD_MS (tremor, accidental double presses).

const uint8_t BUTTON_PIN = 2;
const uint8_t LED_PIN = 9;
const uint8_t BOARD_LED = 13;
const unsigned long DEBOUNCE_MS = 25;
const unsigned long REPEAT_GUARD_MS = 600;
const unsigned long FLASH_MS = 120;

bool lastStable = HIGH;  // HIGH = released (pull-up)
bool lastReading = HIGH;
unsigned long lastChange = 0;
unsigned long lastAccepted = 0;
unsigned long flashUntil = 0;

void setup() {
  pinMode(BUTTON_PIN, INPUT_PULLUP);
  pinMode(LED_PIN, OUTPUT);
  pinMode(BOARD_LED, OUTPUT);
  Serial.begin(9600);  // Қадам AI opens the port at 9600 baud
}

void loop() {
  unsigned long now = millis();
  bool reading = digitalRead(BUTTON_PIN);
  if (reading != lastReading) {
    lastChange = now;
    lastReading = reading;
  }
  if (now - lastChange > DEBOUNCE_MS && reading != lastStable) {
    lastStable = reading;
    if (lastStable == LOW && now - lastAccepted > REPEAT_GUARD_MS) {
      lastAccepted = now;
      Serial.write('P');  // one press
      flashUntil = now + FLASH_MS;
    }
  }
  bool lit = now < flashUntil;
  digitalWrite(LED_PIN, lit);
  digitalWrite(BOARD_LED, lit);
}
