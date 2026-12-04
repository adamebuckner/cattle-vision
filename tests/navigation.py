"""Exercise map previews, obstacle routing and the driving override in Chromium."""

import os
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread

from playwright.sync_api import sync_playwright


def check_preview(page):
    page.get_by_role("button", name="Skip", exact=True).tap()
    page.get_by_role("button", name="Open ranch map").tap()
    box = page.locator("#map").bounding_box()
    page.touchscreen.tap(box["x"] + box["width"] * .1, box["y"] + box["height"] * 430 / 600)
    start = page.get_by_role("button", name="Go", exact=True)
    start.wait_for()
    assert page.evaluate("""!drive3D && !target && mapPreview.path.length &&
        Math.hypot(mapPreview.path.at(-1).x-100,mapPreview.path.at(-1).y-430)>40""")
    start.tap()
    assert page.evaluate("drive3D && activeRoute.goal === target")
    page.get_by_role("button", name="Open ranch map").tap()
    page.get_by_role("button", name="Stop route").tap()
    assert page.evaluate("!target && !mapPreview && !activeRoute && scrollY===0")


def check_replanning(page):
    result = page.evaluate("""()=>{
        showPlay();
        s.x=203;s.y=435;heading=Math.PI;
        target={x:65,y:366};
        // Seed a stale route through the hay shed to exercise the stall recovery.
        setActiveRoute(target,driveProfile(),[target]);
        let replanned=false;
        for(let i=0;i<450&&target;i++){
            movePlayer(.05,[0,0]);
            replanned ||= !!activeRoute?.retryAt;
        }
        const arrived=Math.hypot(s.x-65,s.y-366)<4;
        target={x:260,y:366};
        setActiveRoute(target,driveProfile());
        movePlayer(.05,[0,-1]);
        return {replanned,arrived,manualOverride:!target&&!activeRoute};
    }""")
    assert all(result.values()), result


def main():
    directory = Path(__file__).resolve().parents[1]
    server = ThreadingHTTPServer(
        ("127.0.0.1", 0), partial(SimpleHTTPRequestHandler, directory=directory)
    )
    Thread(target=server.serve_forever, daemon=True).start()
    try:
        with sync_playwright() as playwright:
            browser = playwright.chromium.launch(executable_path=os.getenv("CHROMIUM_PATH"))
            for width, height in [(390, 844), (844, 390)]:
                page = browser.new_page(
                    viewport={"width": width, "height": height}, has_touch=True, is_mobile=True
                )
                page.route("https://cdn.jsdelivr.net/**", lambda route: route.abort())
                page.goto(f"http://127.0.0.1:{server.server_port}/")
                check_preview(page)
                check_replanning(page)
                print(f"PASS {width}x{height}: preview, arrival marker, stop, replan and manual override")
                page.close()
    finally:
        server.shutdown()
        server.server_close()


if __name__ == "__main__":
    main()
