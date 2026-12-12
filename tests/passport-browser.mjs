// 저장소 루트에서 실행. PLAYWRIGHT_PATH는 설치된 playwright 패키지 경로.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {startServer} from './serve.mjs';
const {chromium} = createRequire(import.meta.url)(process.env.PLAYWRIGHT_PATH || 'D:/Works/token_economy/node_modules/playwright');
const server = await startServer();
const base = 'http://127.0.0.1:' + server.address().port + '/privacy/';
let browser;
try {
  browser = await chromium.launch({channel:'msedge', headless:true});
  const scenarios = process.argv.slice(2);
  for (const scenario of scenarios.length ? scenarios : ['route-A','resume','map-resume','route-B-key','route-C','route-D']) {
    const mobile = ['route-A','map-resume','route-C'].includes(scenario);
    const page = await browser.newPage({viewport:mobile ? {width:375,height:812} : {width:1366,height:768},isMobile:mobile,hasTouch:mobile});
    const errors = [];
    page.on('pageerror',e=>errors.push(e.message));
    try {
      await page.goto(base+'?probe='+scenario,{waitUntil:'domcontentloaded'});
      const report = JSON.parse(await page.locator('#probe-out').textContent({timeout:90000}));
      // 진단용 JSON의 긴 한 줄이 휴대폰의 실제 화면 폭과 터치 위치를 바꾸지 않게 한다.
      await page.locator('#probe-out').evaluate(pre=>pre.remove());
      console.log(scenario, report.pass.length, 'passed');
      assert.deepEqual([...report.errors,...report.fail],[]);
      if (scenario==='route-A') {
        await page.locator('.cc-cta').click();
        await page.locator('[name=certificateName]').fill('테스트 학생');
        page.once('dialog',d=>d.accept());
        await page.locator('.completion-certificate [type=submit]').click();
        await page.locator('.cc-download').waitFor();
        await page.locator('.cc-preview').evaluate(img=>img.decode());
        assert.deepEqual(await page.locator('.cc-preview').evaluate(img=>[img.naturalWidth,img.naturalHeight]),[1600,1000]);
        assert.equal(await page.locator('.cc-pins .earned').count(),1);
        assert.equal(await page.evaluate(()=>localStorage.getItem('ethicity.passport.v1.privacy')),'1');
        assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
        const id = await page.locator('.cc-preview').getAttribute('alt');
        await page.goto(base);
        await page.locator('#btn-start-certificate').click();
        await page.locator('.cc-preview').waitFor();
        assert.equal(await page.locator('.cc-preview').getAttribute('alt'),id);
        assert.equal(await page.locator('.cc-pins .earned').count(),1);
        await page.evaluate(()=>['data','publicness','transparency','luna-aiip'].forEach(k=>localStorage.setItem('ethicity.passport.v1.'+k,'1')));
        await page.reload();
        await page.locator('#btn-start-certificate').click();
        await page.locator('.cc-award strong').waitFor();
        assert.equal(await page.locator('.cc-pins .earned').count(),5);
        assert.match(await page.locator('.cc-award strong').textContent(),/명예시민/);
        console.log('PASS certificate PNG, reload, 1/5 and simulated 5/5');
      }
      assert.deepEqual(errors,[]);
    } catch(e) {
      console.error(scenario, e.message, await page.evaluate(()=>[document.body.dataset.view,window.__probe?.errors]));
      process.exitCode=1;
    } finally { await page.close(); }
  }
} finally { await browser?.close(); server.close(); }
