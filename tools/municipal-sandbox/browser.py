from playwright.sync_api import sync_playwright
from pathlib import Path
import sys
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=__import__('os').getenv('CHROME','/usr/bin/chromium'),args=['--no-sandbox'])
 for width in [320,390,760,1280]:
  for lang in ['en','es']:
   p=b.new_page(viewport={'width':width,'height':960})
   errors=[];req=[]
   p.on('pageerror',lambda x:errors.append(str(x)))
   p.on('request',lambda x:req.append(x.url))
   p.goto(Path(__import__('os').getenv('GUIDE','San_Antonio_Service_Guide.html')).resolve().as_uri())
   if lang=='es':p.click('#lang')
   if width==760 and lang=='en' and 'Austin' not in p.title():p.screenshot(path='/tmp/guide.png')
   p.click('#go');assert p.locator('#out p').count()
   p.check('#ok');p.click('#go');assert p.locator('#out p').count()
   p.select_option('#address','0');p.click('#go');p.wait_for_selector('#preview')
   assert p.input_value('#preview')=='100 Example Lane'
   assert p.locator('#out a').count()==2
   p.click('#out summary')
   assert p.evaluate('document.documentElement.scrollWidth<=innerWidth')
   if len(sys.argv)>1:
    p.evaluate(Path(sys.argv[1]).read_text())
    print('axe',p.evaluate("async()=> (await axe.run({runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21aa']}})).violations.map(x=>x.id)"))
   p.click('#test');p.check('#down');p.click('#go');p.wait_for_selector('#preview')
   assert 'PARTIAL' in p.text_content('pre')
   p.click('#reset');assert not p.locator('#out').text_content() and not p.is_checked('#ok')
   assert len(req)==1 and not errors,(req,errors)
   print(width,lang,'PASS');p.close()
