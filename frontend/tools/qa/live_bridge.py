"""Browser -> local FastAPI -> SQLite fixture. No upstream CRM or Gemini."""
from playwright.sync_api import sync_playwright,expect
with sync_playwright() as p:
    browser=p.chromium.launch()
    page=browser.new_page()
    page.goto('http://127.0.0.1:5173/#/queue')
    expect(page.get_by_role('heading',name='Review queue')).to_be_visible(timeout=20000)
    expect(page.get_by_text('QA Community',exact=True)).to_be_visible(timeout=20000)
    page.get_by_role('link',name='QA Community',exact=False).click()
    expect(page.get_by_role('heading',name='QA Community',exact=True)).to_be_visible(timeout=20000)
    approval=page.get_by_role('button',name='Approve revision 1')
    approval.click()
    page.get_by_role('dialog').get_by_role('button',name='Approve revision 1').click()
    expect(page.get_by_text('CRM writing is disabled.')).to_be_visible(timeout=20000)
    browser.close()
