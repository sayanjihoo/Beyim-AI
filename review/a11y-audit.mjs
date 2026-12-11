// Accessibility probe used by review/screens.mjs: contrast (WCAG AA), target size, focus ring, native controls.
export async function audit(page, screen) {
  return page.evaluate((screen) => {
    const parse = (c) => {
      const m = c.match(/rgba?\(([^)]+)\)/);
      if (!m) return [0, 0, 0, 0];
      const p = m[1].split(/[ ,/]+/).filter(Boolean).map(Number);
      return [p[0], p[1], p[2], p.length > 3 ? p[3] : 1];
    };
    const over = (top, bottom) => {
      const a = top[3];
      return [0, 1, 2].map((i) => top[i] * a + bottom[i] * (1 - a)).concat(1);
    };
    const background = (el) => {
      const layers = [];
      for (let n = el; n; n = n.parentElement) {
        const bg = parse(getComputedStyle(n).backgroundColor);
        if (bg[3] > 0) layers.push(bg);
        if (bg[3] >= 1) break;
      }
      return layers.reverse().reduce((acc, l) => over(l, acc), [255, 255, 255, 1]);
    };
    const lum = (c) => {
      const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };
      return 0.2126 * f(c[0]) + 0.7152 * f(c[1]) + 0.0722 * f(c[2]);
    };
    const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
    // Content of a closed <details> is not shown (Chrome keeps its boxes under content-visibility).
    const folded = (el) => { const d = el.closest("details:not([open])"); return !!d && !el.closest("summary"); };
    const visible = (el) => { const r = el.getBoundingClientRect(); const s = getComputedStyle(el); return r.width > 0 && r.height > 0 && s.visibility !== "hidden" && s.display !== "none" && !folded(el); };
    const name = (el) => (el.getAttribute("aria-label") || el.textContent || el.tagName).trim().replace(/\s+/g, " ").slice(0, 40);
    const contrast = [];
    let checked = 0;
    for (const el of document.querySelectorAll("body *")) {
      if (!visible(el) || el.closest("svg") || el.closest("[disabled]")) continue;
      const own = [...el.childNodes].some((n) => n.nodeType === 3 && /[\p{L}\p{N}]/u.test(n.textContent));
      if (!own) continue;
      const s = getComputedStyle(el);
      const bg = background(el);
      const fg = over(parse(s.color), bg);
      const size = parseFloat(s.fontSize);
      const large = size >= 24 || (size >= 18.66 && Number(s.fontWeight) >= 700);
      const need = large ? 3 : 4.5;
      const r = ratio(fg, bg);
      checked++;
      if (r < need) contrast.push(`${name(el)} — ${r.toFixed(2)} < ${need}`);
    }
    const controls = [...document.querySelectorAll("button, a[href], input, select, textarea, summary, [role=button], [tabindex]:not([tabindex='-1'])")].filter(visible);
    const disabled = controls.filter((el) => el.disabled).length;
    const small = controls
      .filter((el) => !(el.tagName === "INPUT" && ["radio", "checkbox"].includes(el.type)))
      .filter((el) => { const r = el.getBoundingClientRect(); return r.height < 48 || r.width < 48; })
      .map((el) => { const r = el.getBoundingClientRect(); return `${el.tagName.toLowerCase()} «${name(el)}» ${Math.round(r.width)}×${Math.round(r.height)}`; });
    const nonNative = controls
      .filter((el) => !["BUTTON", "A", "INPUT", "SELECT", "TEXTAREA", "SUMMARY"].includes(el.tagName))
      .map((el) => `${el.tagName.toLowerCase()} «${name(el)}»`);
    const clickDivs = [...document.querySelectorAll("div[onclick], span[onclick], li[onclick]")].map(name);
    return { screen, textChecked: checked, contrast, controls: controls.length, disabled, small, nonNative, clickDivs };
  }, screen);
}

// Tab through the page and check that every focused control draws a visible focus indicator.
export async function focusWalk(page, screen, max = 80) {
  await page.evaluate(() => {
    document.querySelectorAll("[data-a11y-seen]").forEach((n) => n.removeAttribute("data-a11y-seen"));
    window.__a11yLast = null;
    document.body.tabIndex = -1;
    document.body.focus();
    document.body.removeAttribute("tabindex");
  });
  await page.mouse.move(0, 0);
  const seen = [];
  const missing = [];
  for (let i = 0; i < max; i++) {
    await page.keyboard.press("Tab");
    const info = await page.evaluate(() => {
      const el = document.activeElement;
      if (!el || el === document.body) return { body: true };
      // A date field takes several Tabs (day, month, year) on the same element: not a loop.
      if (el === window.__a11yLast) return { same: true };
      window.__a11yLast = el;
      if (el.dataset.a11ySeen) return null;
      el.dataset.a11ySeen = "1";
      const s = getComputedStyle(el);
      const ring = (s.outlineStyle !== "none" && parseFloat(s.outlineWidth) >= 2) || (s.boxShadow && s.boxShadow !== "none");
      return { id: `${el.tagName}|${(el.getAttribute("aria-label") || el.textContent || "").trim().slice(0, 30)}|${Math.round(el.getBoundingClientRect().top)}`, ring, keyboard: el.matches(":focus-visible") };
    });
    if (!info) break;
    if (info.same) continue;
    if (info.body) { if (seen.length) break; continue; }
    seen.push(info.id);
    if (!info.ring || !info.keyboard) missing.push(info.id);
  }
  return { screen, focused: seen.length, missing };
}
