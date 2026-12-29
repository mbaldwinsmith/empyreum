"""K01 · Measure the full application on a loopback Pages server."""

import json
import os
import platform
import sys
from pathlib import Path
from statistics import median

from core_reader import find
from playwright.sync_api import sync_playwright

BUDGETS = json.loads(Path(__file__).with_name("budgets.json").read_text())


def sample(browser, url, width, slowdown):
    page = browser.new_page(
        viewport={"width": width, "height": 840},
        has_touch=width < 600,
        is_mobile=width < 600,
    )
    cdp = page.context.new_cdp_session(page)
    cdp.send("Emulation.setCPUThrottlingRate", {"rate": slowdown})
    cdp.send("Network.enable")
    transferred = []
    cdp.on(
        "Network.loadingFinished",
        lambda event: transferred.append(event["encodedDataLength"]),
    )
    page.add_init_script("""{
      window.heapPeak=0
      window.measureHeap=()=>{heapPeak=Math.max(heapPeak,performance.memory.usedJSHeapSize)}
      setInterval(measureHeap,50)
    }""")
    page.goto(url)
    page.locator("#readStar").click()
    page.locator("#passages p").first.wait_for()
    first = page.evaluate("performance.now()")
    size = sum(transferred)
    t = page.evaluate("performance.now()")
    find(page, "Benedicite", "Daniel 3:57–90")
    search = page.evaluate("performance.now()") - t
    if not page.locator("#cosmos").is_visible():
        page.locator("#position").click()
    page.locator("#cosmos").click()
    canvas = page.locator("#space")
    canvas.wait_for()
    canvas.focus()
    page.keyboard.down("ArrowRight")
    try:
        frames = page.evaluate("""async()=>{
          const t=[]
          for(let i=0;i<61;i++){
            const stamp=await new Promise(requestAnimationFrame)
            if(i)t.push(stamp-window.previous)
            window.previous=stamp
            document.getElementById('space').dispatchEvent(new KeyboardEvent('keydown',{key:'ArrowRight',bubbles:true}))
          }
          measureHeap()
          return t.sort((a,b)=>a-b)
        }""")
    finally:
        page.keyboard.up("ArrowRight")
    heap = page.evaluate("heapPeak")
    page.close()
    return {
        "first_ms": round(first),
        "bytes": round(size),
        "search_ms": round(search),
        "frame_p95_ms": round(frames[56], 1),
        "peak_js_mib": round(heap / 1048576, 1),
    }


def run(url):
    failures = []
    with sync_playwright() as pw:
        browser = pw.chromium.launch(
            executable_path=os.getenv("CHROMIUM"),
            args=["--disable-webgl", "--enable-precise-memory-info"],
        )
        print(platform.platform(), browser.version, flush=True)
        for profile, settings in BUDGETS.items():
            runs = [
                sample(browser, url, settings["width"], settings["slowdown"])
                for _ in range(3)
            ]
            numbers = {k: median([r[k] for r in runs]) for k in runs[0]}
            print(profile, json.dumps({"runs": runs, "median": numbers}), flush=True)
            for k, limit in settings["limits"].items():
                if not 0 < numbers[k] <= limit:
                    failures.append((profile, k, numbers[k], limit))
        browser.close()
    if failures:
        raise SystemExit(f"Performance regressions: {failures}")


if __name__ == "__main__":
    run(sys.argv[1])
