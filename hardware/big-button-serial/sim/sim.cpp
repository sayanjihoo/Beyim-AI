// Host simulation of the big-button firmware (no board needed): a scripted button signal
// runs through setup()/loop() millisecond by millisecond and the bytes sent are counted.
// g++ -std=c++17 -x c++ hardware/big-button-serial/sim/sim.cpp -o /tmp/sim && /tmp/sim
#include <cstdio>
#include <cstdint>
#include <vector>
#include <functional>
#define HIGH 1
#define LOW 0
#define INPUT_PULLUP 2
#define OUTPUT 1
static unsigned long T = 0;
static std::function<int(unsigned long)> signal_;
static std::vector<unsigned long> sent;
unsigned long millis() { return T; }
void pinMode(int, int) {}
int digitalRead(int) { return signal_(T); }
void digitalWrite(int, bool) {}
struct S { void begin(long) {} void write(char c) { if (c == 'P') sent.push_back(T); } } Serial;
#include "../big-button-serial.ino"
int run(const char* name, std::function<int(unsigned long)> sig, unsigned long until, int expect) {
  T = 0; sent.clear(); lastStable = HIGH; lastReading = HIGH; lastChange = 0; lastAccepted = 0; flashUntil = 0;
  signal_ = sig; setup();
  for (T = 0; T < until; T++) loop();
  printf("%-52s presses=%zu expected=%d %s\n", name, sent.size(), expect, (int)sent.size() == expect ? "OK" : "FAIL");
  return (int)sent.size() == expect ? 0 : 1;
}
int main() {
  int bad = 0;
  // one clean press at 1000-1200 ms
  bad += run("clean press", [](unsigned long t) { return (t >= 1000 && t < 1200) ? LOW : HIGH; }, 3000, 1);
  // contact bounce: 8 ms toggling for 20 ms, then held 200 ms
  bad += run("bouncy press (20 ms of chatter)", [](unsigned long t) {
    if (t >= 1000 && t < 1020) return ((t / 2) % 2) ? LOW : HIGH;
    return (t >= 1020 && t < 1220) ? LOW : HIGH; }, 3000, 1);
  // held for 5 s
  bad += run("held for five seconds", [](unsigned long t) { return (t >= 1000 && t < 6000) ? LOW : HIGH; }, 8000, 1);
  // tremor: two presses 300 ms apart
  bad += run("tremor: second press 300 ms later", [](unsigned long t) {
    return ((t >= 1000 && t < 1100) || (t >= 1300 && t < 1400)) ? LOW : HIGH; }, 3000, 1);
  // two deliberate presses 1.5 s apart
  bad += run("two deliberate presses 1.5 s apart", [](unsigned long t) {
    return ((t >= 1000 && t < 1150) || (t >= 2500 && t < 2650)) ? LOW : HIGH; }, 4000, 2);
  // 10 ms glitch (noise) shorter than debounce
  bad += run("10 ms electrical glitch", [](unsigned long t) { return (t >= 1000 && t < 1010) ? LOW : HIGH; }, 3000, 0);
  return bad;
}
