"""Offline browser smoke test. Requires Python playwright and Chromium.
Run: python tests/smoke_test.py
External services are mocked; does not test production authentication or database.
"""
from pathlib import Path
from playwright.sync_api import sync_playwright
import os, shutil
ROOT = Path(__file__).resolve().parents[1]
base = 'https://buu-library-quest.test'
with sync_playwright() as p:
    executable = os.environ.get('CHROMIUM_PATH') or shutil.which('chromium')
    browser = p.chromium.launch(executable_path=executable, args=['--no-sandbox'])
    for file in ('index.html', 'admin.html'):
        page = browser.new_page()
        errors = []
        page.on('pageerror', lambda e: errors.append(str(e)))
        def route(r):
            u = r.request.url
            if u.startswith(base): r.fulfill(path=str(ROOT / u.removeprefix(base+'/')))
            elif 'script.google.com' in u: r.fulfill(json={'success': True, 'data': []}, headers={'access-control-allow-origin':'*'})
            elif 'firebase-app.js' in u: r.fulfill(content_type='application/javascript', body='export const initializeApp = () => ({});', headers={'access-control-allow-origin':'*'})
            elif 'firebase-auth.js' in u: r.fulfill(content_type='application/javascript', body='export const getAuth = () => ({}); export class GoogleAuthProvider { setCustomParameters() {} }; export const signInWithPopup = async () => ({}); export const signOut = async () => {}; export const setPersistence = async () => {}; export const inMemoryPersistence = {};', headers={'access-control-allow-origin':'*'})
            else: r.fulfill(status=200, body='')
        page.route('**/*', route)
        page.goto(base+'/'+file, wait_until='load')
        page.wait_for_timeout(500)
        assert page.evaluate('typeof mainLoop === "function" && typeof Store === "object" && typeof Game === "object" && typeof window.loginWithGoogle === "function"')
        assert page.evaluate('Store.getStages().length === 4')
        if file == 'index.html':
            page.evaluate('document.getElementById("playerNameInput").value = "Test"; validateStartInputs()')
            assert not page.locator('#btnStartGame').is_disabled()
            page.evaluate('document.getElementById("tabModeRoom").click()')
            assert page.locator('#btnStartGame').is_disabled()
            page.evaluate('document.getElementById("btnOpenAdmin").click()')
        assert not page.locator('#adminLoginModal').evaluate('(el) => el.classList.contains("hidden")')
        # Exercise original dashboard directly, without authenticating against a real service.
        page.evaluate('document.getElementById("adminLoginModal").classList.add("hidden"); openAdminDashboard()')
        for tab in page.locator('[data-admin-tab]').all():
            tab.evaluate('(el) => el.click()')
            page.wait_for_timeout(20)
        assert not errors, errors
        print(file + ': startup, input validation and admin tabs PASS')
        page.close()
    browser.close()
