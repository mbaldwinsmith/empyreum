"""Run against the packaged alpha on port 4392. Requires Chromium and pdftotext."""

import argparse
import subprocess

from playwright.sync_api import expect, sync_playwright

URL = "http://127.0.0.1:4392/empyreum/"
HEB = "#v1/edition:eng-webbe/snapshot:83460d2f4114bde7d37211ef88b25d9df17c4f973880f6b40929bafa0494a5d4/v/segment:35cafd69d33c4cd7b2974b2fb2c61b1f"


def check(browser, width):
    page = browser.new_page(
        viewport={"width": width, "height": 850}, reduced_motion="reduce"
    )
    at = page.locator
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.goto(URL)
    at("#skyFind").click()
    q = at("#panelBody input")
    status = at("#panelBody [role=status]")
    q.fill("the beginning")
    q.press("Enter")
    expect(status).to_contain_text("Searching")
    q.fill("John 3:16-18")
    q.press("Enter")
    expect(at(".skyResults strong")).to_have_count(2, timeout=15000)
    at(".skyResults button").first.click()
    expect(at("#workspace")).to_be_visible()
    where = page.url
    at("#lectio").click()
    expect(at("#quietText p")).to_have_count(3)
    assert not at("#quietNotes").evaluate("e=>e.open")
    at("#quietSize").click()
    at("#quietNotes summary").first.click()
    at("#trailToggle").click()
    expect(at("#trail p")).to_have_count(1)
    page.keyboard.press("Escape")
    expect(at("#quiet")).to_be_hidden()
    expect(at("#lectio")).to_be_focused()
    assert page.url == where
    assert page.evaluate("document.body.scrollWidth <= innerWidth")
    at("#home").click()
    at("#skyFind").click()
    if width < 400:
        page.route("**/scripture/5dc*/search.json", lambda r: r.abort())
    q.fill("in the beginning")
    q.press("Enter")
    expect(at(".skyResults strong").first).to_be_visible(timeout=45000)
    assert ("Incomplete" in status.inner_text()) == (width < 400), status.inner_text()
    print(width, status.inner_text())
    at("#dismiss").click()
    page.goto(URL + HEB)
    expect(at("#workspace")).to_be_visible()
    if width < 400:
        at("#home").click()
    at("#direction").select_option("off")
    if width < 400:
        at("#readStar").click()
    expect(at("#related button")).to_have_count(3)
    if width > 900:
        expect(at("#labels .neighbour:visible").first).to_be_visible()
        page.mouse.move(0, 0)
        coords = """e=>{const r=e.getBoundingClientRect(), f=k=>parseFloat(e.style.getPropertyValue(k));
            return [r.x+r.width/2+f('--dx'),r.y+r.height/2+f('--dy'),parseInt(e.textContent)]}"""
        x, y, _ = at("#labels .highlight:visible").first.evaluate(coords)
        a, b, n = max(
            [e.evaluate(coords) for e in at("#labels .neighbour:visible").all()],
            key=lambda p: (p[0] - x) ** 2 + (p[1] - y) ** 2,
        )
        page.mouse.click(x * 0.3 + a * 0.7, y * 0.3 + b * 0.7)
        summary = at("#panelBody details[open] summary")
        expect(summary.first).to_be_visible()
        lines = summary.all_text_contents()
        at("#dismiss").click()
        at("#related button").nth(n - 1).click()
        assert summary.first.inner_text() in lines
        at("#dismiss").click()
        print("line and keyboard list agree", lines)
    at("#lectio").click()
    page.evaluate("window.print=()=>{}")
    at("#quietPrint").click()
    pdf = page.pdf()
    printed = subprocess.check_output(["pdftotext", "-", "-"], input=pdf).decode()
    assert "Printed reference" in printed and "Return" not in printed, printed[:500]
    assert "Reading trail" in printed and "John 3" in printed
    at("#quietExit").click()
    assert page.url.endswith(HEB)
    at("#position").click()
    at("#area").select_option(index=1)
    at("#query").fill("John 3:16-18")
    at("#query").press("Enter")
    expect(at("#hits strong")).to_have_count(2)
    at("#hits button").first.click()
    expect(at("#reading")).to_be_visible()
    at("#position").click()
    at("#verse").select_option(index=0)
    expect(at("#verse")).to_have_value("0")
    at("#lectio").click()
    expect(at("#quietText p")).to_have_count(36)
    at("#quietPrint").click()
    printed = subprocess.check_output(
        ["pdftotext", "-", "-"], input=page.pdf()
    ).decode()
    assert " ".join(at("#quietText p").last.inner_text().split()) in " ".join(
        printed.split()
    )
    assert "Reading trail" in printed
    assert not errors, errors
    page.close()
    print(width, "search, selection, trail, print, return passed")


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--chromium")
    with sync_playwright() as driver:
        browser = driver.chromium.launch(
            executable_path=parser.parse_args().chromium,
            args=[
                "--use-gl=angle",
                "--use-angle=swiftshader",
                "--enable-unsafe-swiftshader",
            ],
        )
        for size in (1366, 320):
            check(browser, size)
        browser.close()
