"""Optional end-to-end smoke test; run against the compiled app on port 4173."""
import os
from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    browser=p.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH'),headless=True,args=['--no-sandbox','--autoplay-policy=no-user-gesture-required'])
    page=browser.new_page(viewport={'width':1440,'height':1000},device_scale_factor=1)
    errors=[]
    piano_responses=[]
    guitar_responses=[]
    page.on('response', lambda r: piano_responses.append(r.status) if '/audio/piano/' in r.url else guitar_responses.append(r.status) if '/audio/guitar/' in r.url else None)
    page.on('pageerror',lambda err: errors.append(str(err)))
    page.goto('http://127.0.0.1:4173')
    page.get_by_role('heading',name='Interval recognition').wait_for()
    # Select two intervals, together playback and guitar.
    page.get_by_role('button',name='Clear',exact=True).click()
    assert page.get_by_role('button',name='Start session').is_disabled()
    page.get_by_role('checkbox',name='Major 3rd').check()
    page.get_by_role('checkbox',name='Perfect 5th').check()
    page.get_by_role('radio',name='Together').check()
    page.get_by_role('radio',name='Guitar').check()
    page.get_by_role('button',name='Start session').click()
    page.get_by_role('heading',name='Which interval did you hear?').wait_for()
    assert page.get_by_text('Together',exact=True).count() >= 2
    assert page.get_by_role('checkbox',name='Major 3rd').is_disabled()
    page.wait_for_timeout(1700)
    assert not page.locator('.sound-visual').evaluate("(e) => e.classList.contains('is-playing')")
    assert page.locator('.notice').count()==0
    assert guitar_responses and all(code == 200 for code in guitar_responses), guitar_responses
    page.keyboard.press('r')
    assert page.locator('.sound-visual').evaluate("(e) => e.classList.contains('is-playing')")
    page.keyboard.press('1')
    page.locator('.feedback').wait_for()
    page.keyboard.press('2')
    assert len(page.evaluate("JSON.parse(localStorage.getItem('fretwork.practice.v1')).attempts"))==1
    page.keyboard.press('n')
    assert page.locator('.feedback').count()==0
    page.get_by_role('button',name='Chord qualities',exact=True).click()
    page.get_by_role('radio',name='Piano').check()
    page.get_by_role('radio',name='Arpeggiated').check()
    page.get_by_role('button',name='Start session').click()
    page.get_by_role('heading',name='Which chord did you hear?').wait_for()
    page.wait_for_timeout(2100)
    assert page.locator('.notice').count()==0
    assert piano_responses and all(code == 200 for code in piano_responses), piano_responses
    page.get_by_role('button',name='Major',exact=True).click()
    page.get_by_role('button',name='Progress').click()
    assert page.locator('td').get_by_text('Intervals · guitar',exact=True).count()==1
    assert page.locator('td').get_by_text('Chords · piano',exact=True).count()==0
    page.get_by_role('button',name='Chords',exact=True).click()
    assert page.locator('td').get_by_text('Chords · piano',exact=True).count()==1
    page.get_by_label('Period').select_option('day')
    assert page.locator('.stat strong').first.inner_text()=='1'
    page.get_by_label('Playback').select_option('harmonic')
    assert page.locator('.stat strong').first.inner_text()=='0'
    page.get_by_label('Playback').select_option('arpeggiated')
    assert page.locator('.matrix-value').count()==1
    assert page.locator('.trend-block').count()==1
    with page.expect_download() as download:
        page.get_by_role('button',name='Export history').click()
    assert download.value.suggested_filename=='fretwork-history.json'
    page.reload()
    assert page.get_by_role('checkbox',name='Major 3rd').is_checked()
    assert not page.get_by_role('checkbox',name='Minor 3rd').is_checked()
    page.get_by_role('button',name='Progress').click()
    assert len(page.evaluate("JSON.parse(localStorage.getItem('fretwork.practice.v1')).attempts"))==2
    page.get_by_role('button',name='Clear history').click()
    page.get_by_role('button',name='Cancel').click()
    assert len(page.evaluate("JSON.parse(localStorage.getItem('fretwork.practice.v1')).attempts"))==2
    page.get_by_role('button',name='Clear history').click()
    page.get_by_role('button',name='Delete history').click()
    page.get_by_text('No practice yet').wait_for()
    assert len(page.evaluate("JSON.parse(localStorage.getItem('fretwork.practice.v1')).attempts"))==0
    page.set_viewport_size({'width':390,'height':844})
    page.get_by_role('navigation',name='Main navigation').get_by_role('button',name='Intervals',exact=True).click()
    assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
    assert not errors, errors
    print('Browser smoke test passed: settings, playback in both instruments, replay, answer locking, shortcuts, history, export, reload, clear, mobile width. No JS errors.')
    browser.close()
