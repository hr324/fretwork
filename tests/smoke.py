"""Optional end-to-end smoke test; run against the compiled app on port 4173."""
import os
from playwright.sync_api import expect, sync_playwright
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
    # Triad prompts are independent from ear-training history; test both timing modes.
    page.get_by_role('button',name='Triad trainer',exact=True).click()
    page.get_by_role('heading',name='Triad trainer').wait_for()
    expect(page.get_by_label('Automatically change prompts')).not_to_be_checked()
    expect(page.locator('.triad-inversion')).to_have_text('All three inversions')
    page.get_by_label('Specify inversion').check()
    assert page.locator('.triad-inversion').inner_text() in ('Root position','1st inversion','2nd inversion')
    page.get_by_label('Tempo in BPM').fill('240')
    page.get_by_label('Tempo in BPM').press('Enter')
    expect(page.get_by_label('Metronome tempo')).to_have_value('240')
    page.get_by_role('button',name='Start metronome').click()
    page.wait_for_timeout(1300)
    prompt_number=page.locator('.triad-prompt .eyebrow').inner_text()
    page.wait_for_timeout(1100)
    assert page.locator('.triad-prompt .eyebrow').inner_text()==prompt_number
    page.keyboard.press('n')
    assert page.locator('.triad-prompt .eyebrow').inner_text()!=prompt_number
    page.get_by_role('button',name='Pause').click()
    page.get_by_label('Automatically change prompts').check()
    page.get_by_label('Beats per prompt').select_option('4')
    prompt_number=page.locator('.triad-prompt .eyebrow').inner_text()
    page.get_by_role('button',name='Start metronome').click()
    expect(page.locator('.triad-prompt .eyebrow')).not_to_have_text(prompt_number,timeout=4000)
    page.get_by_role('button',name='Pause').click()
    paused=page.locator('.triad-prompt .eyebrow').inner_text()
    page.wait_for_timeout(1300)
    assert page.locator('.triad-prompt .eyebrow').inner_text()==paused
    page.reload()
    page.get_by_role('button',name='Triad trainer',exact=True).click()
    expect(page.get_by_label('Tempo in BPM')).to_have_value('240')
    expect(page.get_by_label('Specify inversion')).to_be_checked()
    expect(page.get_by_label('Automatically change prompts')).to_be_checked()
    expect(page.get_by_label('Beats per prompt')).to_have_value('4')
    assert len(page.evaluate("JSON.parse(localStorage.getItem('fretwork.practice.v1')).attempts"))==2
    # Arpeggio settings and metronome stay independent of the triad trainer.
    page.get_by_role('button',name='Arpeggio trainer',exact=True).click()
    expect(page.get_by_role('heading',name='Arpeggio trainer')).to_be_visible()
    expect(page.get_by_label('Tempo in BPM')).to_have_value('80')
    expect(page.get_by_label('Specify ascending / descending')).not_to_be_checked()
    expect(page.locator('.triad-inversion')).to_have_text('Either direction')
    expect(page.get_by_label('Automatically change prompts')).not_to_be_checked()
    for quality in ('Major','Minor','Diminished','Augmented','Major 7th','Minor 7th','Dominant 7th','Diminished 7th'):
        page.get_by_role('checkbox',name=quality,exact=True).uncheck()
    expect(page.get_by_role('checkbox',name='Half-diminished 7th',exact=True)).to_be_disabled()
    page.get_by_role('checkbox',name='Low E',exact=True).uncheck()
    page.get_by_role('checkbox',name='A',exact=True).uncheck()
    expect(page.get_by_role('checkbox',name='D',exact=True)).to_be_disabled()
    expect(page.locator('.triad-prompt h2')).to_contain_text('half-diminished 7th')
    expect(page.locator('.triad-strings')).to_have_text('D')
    page.get_by_label('Specify ascending / descending').check()
    assert page.locator('.triad-inversion').inner_text() in ('Ascending','Descending')
    page.get_by_label('Tempo in BPM').fill('240')
    page.get_by_label('Tempo in BPM').press('Enter')
    page.get_by_role('button',name='Start metronome').click()
    prompt=page.locator('.triad-prompt h2').inner_text()
    page.wait_for_timeout(1200)
    expect(page.locator('.triad-prompt h2')).to_have_text(prompt)
    number=page.locator('.triad-prompt .eyebrow').inner_text()
    page.keyboard.press('n')
    expect(page.locator('.triad-prompt .eyebrow')).not_to_have_text(number)
    page.get_by_role('button',name='Pause').click()
    page.get_by_label('Automatically change prompts').check()
    page.get_by_label('Beats per prompt').select_option('4')
    number=page.locator('.triad-prompt .eyebrow').inner_text()
    page.get_by_role('button',name='Start metronome').click()
    expect(page.locator('.triad-prompt .eyebrow')).not_to_have_text(number,timeout=4000)
    # Navigate while running; triads must start paused and retain their own settings.
    page.get_by_role('button',name='Triad trainer',exact=True).click()
    expect(page.get_by_role('button',name='Start metronome')).to_be_visible()
    expect(page.get_by_label('Specify inversion')).to_be_checked()
    page.reload()
    page.get_by_role('button',name='Arpeggio trainer',exact=True).click()
    expect(page.get_by_label('Specify ascending / descending')).to_be_checked()
    expect(page.get_by_label('Tempo in BPM')).to_have_value('240')
    expect(page.get_by_label('Beats per prompt')).to_have_value('4')
    expect(page.get_by_role('checkbox',name='Half-diminished 7th',exact=True)).to_be_disabled()
    expect(page.get_by_role('checkbox',name='D',exact=True)).to_be_disabled()
    assert len(page.evaluate("JSON.parse(localStorage.getItem('fretwork.practice.v1')).attempts"))==2
    page.get_by_role('button',name='Progress').click()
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
    page.get_by_role('button',name='Triad trainer',exact=True).click()
    assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
    page.get_by_role('button',name='Arpeggio trainer',exact=True).click()
    assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
    assert not errors, errors
    print('Browser smoke test passed: settings, playback in both instruments, replay, answer locking, shortcuts, history, both fretboard drills, metronome, export, reload, clear, mobile width. No JS errors.')
    browser.close()
