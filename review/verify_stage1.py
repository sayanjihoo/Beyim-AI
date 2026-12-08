"""From project root: python review/verify_stage1.py [public URL]. Local file runs offline."""
from pathlib import Path
import os,sys
from playwright.sync_api import sync_playwright
url=sys.argv[1] if len(sys.argv)>1 else Path("dist/index.html").resolve().as_uri()
offline=url.startswith("file:")
with sync_playwright() as pw:
    launch={}
    if os.getenv("QADAM_CHROMIUM"): launch["executable_path"]=os.environ["QADAM_CHROMIUM"]
    if not offline and os.getenv("QADAM_TEST_PROXY"):launch["proxy"]={"server":os.environ["QADAM_TEST_PROXY"]}
    with pw.chromium.launch(**launch) as browser:
        def new():
            return browser.new_context(offline=offline,viewport={"width":820,"height":1180},ignore_https_errors=os.getenv("QADAM_PROXY_TLS")=="1")
        ctx=new()
        page=ctx.new_page()
        response=page.goto(url,timeout=60000)
        if not offline: print("HTTP",response.status,"anonymous",not bool(set(response.request.all_headers()) & {"cookie","authorization"}),flush=True)
        if not offline: assert response.status==200 and "cookie" not in response.request.all_headers() and "authorization" not in response.request.all_headers()
        def press(name):page.get_by_role("button",name=name,exact=True).click()
        def lesson(topic):
            page.get_by_label("Тақырып және мақсат").fill(topic)
            press("Бейімдеу")
        lesson("Ана тілі: Менің отбасым. Әке, шеше, бала.")
        assert page.locator(".taskvis").first.inner_text()=="әке",page.locator(".taskvis").all_inner_texts()
        assert page.locator(".taskvis").all_inner_texts()[:3]==["әке","шеше","бала"]
        print("READ kk: әке, шеше, бала")
        press("Жаңа сабақ")
        lesson("Қосу: 2 + 3")
        assert page.locator(".taskvis").first.inner_text()=="🍎🍎 + 🍎🍎🍎"
        press("Оқушы режимін ашу")
        for i in range(4):
            press("Аяқтау" if i==3 else "Келесі")
        for field in page.get_by_role("group").all():
            field.get_by_role("button",name="Өздігінен",exact=True).click()
        press("Нәтижені сақтау")
        link=page.get_by_role("link",name="Карточканы ашу").get_attribute("href")
        page.get_by_role("img",name="Карточканың QR-коды").wait_for()
        parent=new().new_page()
        parent.goto(link,timeout=60000)
        parent.get_by_text("Қос: 2+3.",exact=True).wait_for()
        assert "A-07" not in parent.locator("body").inner_text()
        print("ADD: 2+3; completed four tasks, saved marks, opened parent link in clean context")
        press("Келесі сабақты дайындау")
        press("Топтау")
        lesson("Жемістер мен көкөністер")
        assert "сәбіз" in page.locator(".taskvis").all_inner_texts()[1]
        press("Жаңа сабақ")
        press("Санау")
        lesson("Алмаларды 10-ға дейін санау")
        assert page.locator(".taskvis").last.inner_text()=="🍎"*10
        press("Жаңа сабақ")
        lesson("Архитектурный ансамбль")
        notice=page.get_by_role("alert")
        assert notice.get_by_role("button").count()==4
        notice.get_by_role("button").first.click()
        press("Бейімдеу");page.get_by_role("button",name="Оқушы режимін ашу").wait_for()
        print("CLASSIFY: fruits/vegetables; COUNT: ten apples; unknown topic: four suggestions and successful retry")
        print("Mode:", "standalone HTML, network disabled" if offline else "anonymous public URL")
