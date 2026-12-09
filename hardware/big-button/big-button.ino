// Қадам AI · «Бір батырма» — a big USB button for one-button (switch) access.
//
// Board: Arduino Leonardo, Micro or Pro Micro (ATmega32U4). These boards can act as a
// USB keyboard. Arduino Uno / Nano (ATmega328P) CANNOT — they need extra firmware.
//
// Wiring: one leg of the button to pin 2, the other leg to GND. No resistor needed
// (the internal pull-up is used). Optional LED: pin 9 -> 220 Ω -> LED -> GND.
//
// What it does: every press sends one Space key. On the child screen of Қадам AI with
// «Бір батырма» turned on, Space selects the highlighted button. The computer sees an
// ordinary keyboard: no driver, no app, nothing is sent anywhere else.
//
// Safety for children: a held button sends only ONE press; the next press is accepted
// only after the button is released and REPEAT_GUARD_MS has passed (helps with tremor
// and accidental double presses).

#include <Keyboard.h>

const uint8_t BUTTON_PIN = 2;
const uint8_t LED_PIN = 9;
const unsigned long DEBOUNCE_MS = 25;       // ignore contact bounce
const unsigned long REPEAT_GUARD_MS = 600;  // minimum time between two accepted presses

bool lastStable = HIGH;       // HIGH = released (pull-up)
bool lastReading = HIGH;
unsigned long lastChange = 0;
unsigned long lastAccepted = 0;

void setup() {
  pinMode(BUTTON_PIN, INPUT_PULLUP);
  pinMode(LED_PIN, OUTPUT);
  digitalWrite(LED_PIN, LOW);
  // Safety: if the button is held while plugging in, do not start the keyboard.
  // This lets you re-upload a sketch if something goes wrong.
  delay(500);
  if (digitalRead(BUTTON_PIN) == LOW) {
    while (true) {
      digitalWrite(LED_PIN, (millis() / 200) % 2);
    }
  }
  Keyboard.begin();
}

void loop() {
  bool reading = digitalRead(BUTTON_PIN);
  unsigned long now = millis();

  if (reading != lastReading) {
    lastChange = now;
    lastReading = reading;
  }

  if (now - lastChange > DEBOUNCE_MS && reading != lastStable) {
    lastStable = reading;
    if (lastStable == LOW && now - lastAccepted > REPEAT_GUARD_MS) {
      lastAccepted = now;
      digitalWrite(LED_PIN, HIGH);
      Keyboard.write(' ');
    }
    if (lastStable == HIGH) {
      digitalWrite(LED_PIN, LOW);
    }
  }
}
