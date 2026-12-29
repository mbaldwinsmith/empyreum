"""K01 · Measure a packaged Pages site in Chromium or a connected Android Chrome."""

import argparse
import json
import os
import platform
import re
from hashlib import sha256
from pathlib import Path
from statistics import median
from urllib.parse import urlsplit

from core_reader import find
from playwright.sync_api import expect, sync_playwright

BUDGETS = json.loads(Path(__file__).with_name("budgets.json").read_text())


def measure(page, url, slowdown):
    cdp = page.context.new_cdp_session(page)
    if slowdown > 1:
        cdp.send("Emulation.setCPUThrottlingRate", {"rate": slowdown})
    cdp.send("Network.enable")
    cdp.send("Network.setCacheDisabled", {"cacheDisabled": True})
    cdp.send("Network.setBypassServiceWorker", {"bypass": True})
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
    passage = page.locator("#passages p").first
    expect(passage).to_be_visible()
    expect(passage).to_have_text(re.compile(r"\S"))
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
    page.wait_for_function(
        "typeof document.getElementById('space').onkeydown === 'function'"
    )
    result = canvas.evaluate(
        """async surface=>{
      const frames=[]
      const labels=document.getElementById('labels')
      const before=labels.innerHTML
      const next=()=>new Promise(requestAnimationFrame)
      let previous=await next()
      for(let i=0;i<60;i++){
        const event=new KeyboardEvent('keydown',{key:'ArrowRight',bubbles:true,cancelable:true})
        if(surface.dispatchEvent(event))throw Error('Camera ignored keyboard rotation')
        const stamp=await next()
        frames.push(stamp-previous)
        previous=stamp
      }
      if(labels.innerHTML===before)throw Error('No label movement during rotation')
      measureHeap()
      return {frames,heapPeak,viewport:[innerWidth,innerHeight],dpr:devicePixelRatio,
        graphics:surface.getContext('webgl2')?'WebGL2':'software'}
    }""",
        timeout=45000,
    )
    frames = sorted(result["frames"])
    return {
        "first_ms": round(first),
        "bytes": round(size),
        "search_ms": round(search),
        "frame_p95_ms": round(frames[56], 1),
        "peak_js_mib": round(result["heapPeak"] / 1048576, 1),
        "worst_frame_ms": round(frames[-1], 1),
        "viewport": result["viewport"],
        "dpr": result["dpr"],
        "graphics": result["graphics"],
    }


def report(profile, runs, limits):
    numbers = {k: median(r[k] for r in runs) for k in limits}
    print(
        profile,
        json.dumps({"runs": runs, "median": numbers, "limits": limits}),
        flush=True,
    )
    return [
        (profile, k, numbers[k], limit)
        for k, limit in limits.items()
        if not 0 < numbers[k] <= limit
    ]


def run(url, android=None, staged=False):
    failures = []
    with sync_playwright() as pw:
        if android:
            browser = pw.chromium.connect_over_cdp(
                "http://127.0.0.1:9222", no_defaults=True
            )
            print("Android", android, browser.version, flush=True)
        else:
            browser = pw.chromium.launch(
                executable_path=os.getenv("CHROMIUM"),
                args=["--disable-webgl", "--enable-precise-memory-info"],
            )
            print(platform.platform(), browser.version, flush=True)
        response = pw.request.new_context().get(
            url + ("index.html" if staged else "release/manifest.json")
        )
        if not response.ok:
            raise ValueError(
                "Serve the complete release, or choose --staged before packaging"
            )
        if staged:
            print(
                "Unpackaged index SHA256",
                sha256(response.body()).hexdigest(),
                flush=True,
            )
        else:
            release = response.json()["commit"]
            print("Release", release, flush=True)
        for profile, settings in BUDGETS.items():
            if (profile == "android") != bool(android):
                continue
            runs = []
            for _ in range(3):
                if android:
                    page = browser.contexts[0].new_page()
                else:
                    width = settings["width"]
                    page = browser.new_page(
                        viewport={"width": width, "height": 840},
                        has_touch=width < 600,
                        is_mobile=width < 600,
                    )
                try:
                    if android and not page.evaluate(
                        "navigator.userAgent.includes('Android') && navigator.maxTouchPoints > 0"
                    ):
                        raise ValueError("Expected physical Android Chrome")
                    runs.append(measure(page, url, settings["slowdown"]))
                    if android:
                        # Confirm the USB test origin after the timed journey.
                        revision = page.evaluate("""async () => {
                          const r = await fetch('./release/manifest.json', {cache:'no-store'})
                          return (await r.json()).commit
                        }""")
                        if revision != release:
                            raise ValueError("Phone and host loaded different releases")
                finally:
                    page.close()
            failures.extend(report(profile, runs, settings["limits"]))
        if not android:
            browser.close()
    if failures:
        raise SystemExit(f"Performance regressions: {failures}")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("url")
    mode = parser.add_mutually_exclusive_group()
    mode.add_argument(
        "--staged",
        action="store_true",
        help="Local rehearsal before preparing the release manifest",
    )
    mode.add_argument(
        "--android",
        metavar="CONDITIONS",
        help="Device model, OS and thermal state. Requires USB forwarding and Playwright 1.62.",
    )
    args = parser.parse_args()
    if args.android is not None and not args.android.strip():
        parser.error("Describe the connected phone and conditions in --android")
    if urlsplit(args.url).hostname != "127.0.0.1" or not args.url.endswith(
        "/empyreum/"
    ):
        parser.error("Use the packaged loopback URL http://127.0.0.1:4392/empyreum/")
    run(args.url, args.android, args.staged)
