// Desktop windows dock the sidebar and widen the column; phones keep the
// drawer. The Mac app opens at 1280 × 860, where the whole app used to sit in
// a 430 px phone column with a hamburger menu.
import { launch } from './_browser.mjs';
const b = await launch();
const errs = [];

async function layout(width, height) {
  const p = await (await b.newContext()).newPage();
  await p.setViewportSize({ width, height });
  p.on('pageerror', e => errs.push(e.message.slice(0, 140)));
  await p.goto('http://127.0.0.1:4174/', { waitUntil: 'load' });
  await p.evaluate(() => { localStorage.setItem('astrum_welcomed', '1'); localStorage.setItem('astrum_tab', 'sky'); });
  await p.reload({ waitUntil: 'load' }); await p.waitForTimeout(1500);
  const r = await p.evaluate(() => {
    const vis = el => !!el && el.getBoundingClientRect().width > 0;
    const nav = document.querySelector('button[aria-label="Elections"]');
    const content = [...document.querySelectorAll('div')].find(d => d.textContent.trim().startsWith('The Celestial State') && d.children.length <= 2);
    return {
      hamburger: vis(document.querySelector('button[aria-label="Open navigation"]')),
      sidebarVisible: vis(nav),
      contentWidth: content ? Math.round(content.getBoundingClientRect().width) : 0,
      scrollWidth: document.documentElement.scrollWidth,
    };
  });
  await p.close();
  return r;
}

const desk = await layout(1280, 860);
const phone = await layout(420, 860);
console.log('desktop 1280:', JSON.stringify(desk));
console.log('phone 420:', JSON.stringify(phone));
console.log('errors:', errs.length ? JSON.stringify([...new Set(errs)]) : 'none');
await b.close();

const ok = !desk.hamburger && desk.sidebarVisible && desk.scrollWidth <= 1280 &&
  phone.hamburger && !phone.sidebarVisible && phone.scrollWidth <= 420 && !errs.length;
console.log(ok ? '✓ DESKTOP E2E PASS' : '✗ DESKTOP E2E FAIL');
process.exit(ok ? 0 : 1);
