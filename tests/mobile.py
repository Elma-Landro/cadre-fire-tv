"""Offline smoke test for the public phone UI. Run with python tests/mobile.py."""
import os
from pathlib import Path
from playwright.sync_api import expect, sync_playwright

root = Path(__file__).resolve().parents[1] / 'assets' / 'phone'
origin = 'http://cadre.invalid/'
files = {origin + path: root / (path or 'index.html') for path in ('', 'phone.js', 'phone.css')}
items = [{'id': str(i), 'title': f'Étoile {i}', 'chain': 'Ethereum'} for i in range(3000)]
state = dict(id='0', position=1, total=len(items), period=30, paused=False)
shows, favorites, errors, scans = [], [], [], []
status = 200


def serve(route):
    req = route.request
    if req.url in files and req.method == 'GET':
        return route.fulfill(path=files[req.url])
    if req.url != origin + 'api' or req.method != 'POST' or req.headers.get('x-cadre') != 'example':
        errors.append(req.url)
        return route.abort()
    if status != 200:
        return route.fulfill(status=status, json={'ok': False})
    data = req.post_data_json
    op = data['op']
    if op == 'addresses':
        return route.fulfill(json=dict(ok=True, btc='', eth=''))
    if op == 'scan':
        scans.append(data)
        state.update(scan=dict(status='done', chain=data['chain'], message='Terminé.'),revision=1)
        return route.fulfill(json=dict(ok=True,state=state))
    if op == 'list':
        return route.fulfill(json=dict(ok=True, items=items, state=state, shows=shows, favorites=favorites))
    if op == 'show':
        state.update(id=data['id'], paused=True)
    elif op == 'favorite':
        favorites.append(data['id'])
    elif op == 'save':
        shows.append(dict(data, id='expo'))
    elif op == 'play' and data['id'] == 'expo':
        state.update(id=shows[0]['ids'][0], paused=False)
    elif op != 'state':
        errors.append(op)
        return route.abort()
    route.fulfill(json=dict(ok=True, state=state))


with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.getenv('CHROMIUM') or None)
    page = browser.new_page(viewport={'width': 390, 'height': 840}, has_touch=True, service_workers='block')
    page.route('**/*', serve)
    page.on('pageerror', lambda error: errors.append(str(error)))
    page.set_default_timeout(5000)
    page.goto(origin + '#example')
    find = page.locator
    expect(page).to_have_title('Cadre · Télécommande')
    expect(page).to_have_url(origin)
    expect(find('.piece')).to_have_count(40)
    page.reload()  # The session survives without the fragment.
    find('.piece').nth(1).tap()
    expect(find('#now b')).to_have_text('Étoile 1')
    find('.heart').nth(1).tap()
    expect(find('.heart.filled')).to_have_count(1)
    find('#favorites').tap()
    expect(find('.piece b')).to_have_text(['Étoile 1'])

    find('[data-tab=exhibitions]').tap()
    find('#exhibitions .primary').tap()
    find('.editor input').fill('Nuit')
    find('.editor select').select_option('60')
    find('#exhibitions .wide').first.tap()
    find('.piece').nth(0).tap()
    find('.piece').nth(2).tap()
    find('#done').tap()
    find('.order').first.get_by_role('button', name='Descendre').tap()
    find('#exhibitions .primary').tap()
    expect(find('.showCard h2')).to_have_text('Nuit')
    assert shows[0]['ids'] == ['2', '0'] and shows[0]['seconds'] == 60
    find('.showCard .primary').tap()
    expect(find('.heroTitle')).to_have_text('Étoile 2')
    assert not state['paused']

    find('[data-tab=addresses]').tap()
    expect(find('#ethAddress')).to_be_visible()
    expect(find('#btcAddress')).to_have_value('')
    expect(find('#ethAddress')).to_have_value('')
    for width in (320,390,768):
        page.set_viewport_size(dict(width=width,height=814))
        assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
    find('#btcAddress').fill('bad input')
    find('#btcScan').tap()
    expect(find('#btcMessage')).to_contain_text('Bitcoin')
    find('#ethAddress').fill('0x'+'a'*64)
    find('#ethScan').tap()
    expect(find('#ethMessage')).to_contain_text('42')
    assert not scans
    owner = '0x'+'b'*40
    find('#ethAddress').fill(owner)
    find('#ethScan').tap()
    expect(find('#ethMessage')).to_have_text('Terminé.')
    assert scans == [dict(op='scan',chain='eth',address=owner)]
    assert not page.evaluate('(a)=>JSON.stringify([localStorage,sessionStorage]).includes(a)',owner)
    expect(find('#refresh')).to_be_enabled()
    status = 503
    find('#refresh').tap()
    expect(find('#retry')).to_be_visible()
    status = 200
    find('#retry').tap()
    expect(find('#status')).to_have_text('Connecté')
    status = 403
    find('#refresh').tap()
    expect(find('#problem')).to_contain_text('QR code')
    expect(find('#app')).to_be_hidden()
    assert not errors, errors
    browser.close()
    print('mobile SUCCESS')
