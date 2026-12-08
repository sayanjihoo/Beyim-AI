"""Run from project root with Playwright Chromium, Pillow and zxing-cpp installed."""
from pathlib import Path
from urllib.parse import urlsplit
from io import BytesIO
import os
from playwright.sync_api import sync_playwright
from PIL import Image
import zxingcpp

URL = "https://qadam-qoldau-lab.workspace-372394.chatgpt.site/"
out = Path("review/evidence")
out.mkdir(exist_ok=True)

def visit(browser, url, width=1024):
    context = browser.new_context(viewport={"width":width, "height":900}, device_scale_factor=2,
                                  ignore_https_errors=os.getenv("QADAM_PROXY_TLS")=="1")
    assert context.cookies() == []
    page = context.new_page()
    response = page.goto(url, wait_until="domcontentloaded",timeout=60000)
    assert response.status == 200 and urlsplit(page.url).netloc == urlsplit(URL).netloc
    headers = response.request.all_headers()
    assert "cookie" not in headers and "authorization" not in headers
    print("Anonymous navigation HTTP 200:", page.url, flush=True)
    return page

def button(page, label):
    return page.get_by_role("button", name=label, exact=True)

def grade(page):
    for i in range(4):
        page.get_by_role("group").nth(i).get_by_role("button",name="Өздігінен" if i<3 else "Көмекпен",exact=True).click()
    button(page,"Нәтижені сақтау").click()

def parent_from_qr(browser,page):
    qr=page.get_by_role("img",name="Карточканың QR-коды")
    decoded=zxingcpp.read_barcode(Image.open(BytesIO(qr.screenshot())))
    assert decoded and decoded.format==zxingcpp.BarcodeFormat.QRCode
    assert decoded.text == page.get_by_role("link",name="Карточканы ашу").get_attribute("href")
    assert urlsplit(decoded.text).netloc==urlsplit(URL).netloc
    parent=visit(browser,decoded.text,390)
    parent.get_by_role("heading",name="Үйде бірге орындаймыз").wait_for()
    assert "A-07" not in parent.locator("body").inner_text()
    return parent

with sync_playwright() as pw:
    opts={}
    if os.getenv("QADAM_CHROMIUM"): opts["executable_path"]=os.environ["QADAM_CHROMIUM"]
    if os.getenv("QADAM_TEST_PROXY"): opts["proxy"]={"server":os.environ["QADAM_TEST_PROXY"]}
    with pw.chromium.launch(**opts) as browser:
        p=visit(browser,URL)
        p.get_by_label("Тақырып және мақсат").fill("Алмаларды санау")
        button(p,"Бейімдеу").click()
        p.get_by_role("heading",name="Сабақ қалай бейімделді?").wait_for()
        p.screenshot(path=out/"01-teacher.png",full_page=True)
        button(p,"Оқушы режимін ашу").click()
        for n in range(1,5):
            item=button(p,"Зат 1")
            assert item.get_attribute("aria-pressed")=="false"
            item.focus()
            item.press("Space")
            assert item.get_attribute("aria-pressed")=="true"
            item.press("Enter")
            assert item.get_attribute("aria-pressed")=="false"
            item.click()
            if n==3:p.screenshot(path=out/"02-child.png")
            button(p,str(n)).click()
            button(p,"Аяқтау" if n==4 else "Келесі").click()
        grade(p)
        note=p.locator(".notice").inner_text()
        assert "2 → 3" in note and "таңдау → айту" in note
        print("COUNT:",note,p.locator("ul").inner_text(),flush=True)
        p.screenshot(path=out/"03-result.png",full_page=True)
        parent=parent_from_qr(browser,p)
        parent.get_by_text("Екі алманы сана.",exact=True).wait_for()
        parent.screenshot(path=out/"04-parent.png",full_page=True)
        button(p,"Келесі сабақты дайындау").click()
        button(p,"Бейімдеу").click()
        button(p,"Оқушы режимін ашу").click()
        p.get_by_text("Бір-бірлеп сана.",exact=True).first.wait_for()
        p.get_by_text("Жауапты айт.",exact=True).wait_for()
        print("Following lesson shows three steps and asks for a spoken answer.",flush=True)
        r=visit(browser,URL,390)
        button(r,"Оқу").click()
        r.get_by_label("Тақырып және мақсат").fill("Луна и звезда. В небе ракета.")
        button(r,"Бейімдеу").click()
        assert r.locator(".taskvis").first.inner_text()=="ай"
        assert r.locator(".taskvis").all_inner_texts()[:3]==["ай","жұлдыз","зымыран"]
        assert r.evaluate("document.documentElement.scrollWidth <= innerWidth")
        button(r,"Оқушы режимін ашу").click()
        for i in range(4):button(r,"Аяқтау" if i==3 else "Келесі").click()
        grade(r)
        home=parent_from_qr(browser,r)
        home.get_by_text("Бірге оқыңдар: «ай».",exact=True).wait_for()
        button(home,"Русский").click()
        home.get_by_text("Прочитайте вместе: «луна».",exact=True).wait_for()
        print("READ: extracted three words; mobile layout fits; public home exercise verified in kk and ru.",flush=True)
