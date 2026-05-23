import { chromium } from 'playwright';

const BASE = 'http://localhost:5173';
const results = [];
const log = (icon, label, detail = '') => {
  results.push({ icon, label, detail });
  console.log(`${icon} ${label}${detail ? ' → ' + detail : ''}`);
};

const browser = await chromium.launch({ headless: true });
const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
const page = await ctx.newPage();
const consoleErrors = [];
page.on('console', msg => { if (msg.type() === 'error') consoleErrors.push(msg.text()); });
page.on('pageerror', err => consoleErrors.push(err.message));

// ── 시나리오 1: 온보딩 ────────────────────────────────────────────
console.log('\n[시나리오 1] 온보딩 → /search 이동');
await page.goto(BASE);
await page.waitForLoadState('networkidle');
const h1 = await page.textContent('h1');
log(h1?.includes('스타일 설정') ? '✅' : '❌', '온보딩 h1', h1);

await page.fill('input[placeholder="예: 163"]', '162');
await page.fill('input[placeholder="예: 57"]', '58');
await page.selectOption('select', 'M');
await page.click('label:has-text("복부")');
await page.click('label:has-text("허벅지")');
await page.screenshot({ path: '/tmp/s1_filled.png' });

log(await page.isEnabled('button[type="submit"]') ? '✅' : '❌', '제출 버튼 활성화');
await page.click('button[type="submit"]');
await page.waitForURL('**/search', { timeout: 5000 });
log(page.url().includes('/search') ? '✅' : '❌', '/search 이동', page.url());

const profile = await page.evaluate(() => JSON.parse(localStorage.getItem('profile') || 'null'));
const profileOk = profile?.height === '162' && profile?.weight === '58'
  && profile?.size === 'M' && profile?.concerns?.includes('복부') && profile?.concerns?.includes('허벅지');
log(profileOk ? '✅' : '❌', 'localStorage profile', JSON.stringify(profile));

// ── 시나리오 3: 에지 케이스 ───────────────────────────────────────
console.log('\n[시나리오 3] 에지 케이스');
await page.evaluate(() => localStorage.removeItem('profile'));
await page.goto(`${BASE}/search`);
await page.waitForURL(`${BASE}/`, { timeout: 5000 }).catch(() => {});
log(!page.url().includes('/search') ? '✅' : '❌', '프로필 없이 /search → / 리다이렉트', page.url());

await page.evaluate(() => {
  localStorage.setItem('profile', JSON.stringify({ height: '162', weight: '58', size: 'M', concerns: [] }));
});
await page.goto(`${BASE}/search`);
await page.waitForLoadState('networkidle');
log(await page.locator('button[type="submit"]').isDisabled() ? '✅' : '❌', '빈 검색어 버튼 disabled');
await page.screenshot({ path: '/tmp/s3_empty.png' });

// ── 시나리오 2: 검색 → 결과 ──────────────────────────────────────
console.log('\n[시나리오 2] 검색 → 결과 플로우');
await page.evaluate(() => {
  localStorage.setItem('profile', JSON.stringify({
    height: '162', weight: '58', size: 'M', concerns: ['복부', '허벅지']
  }));
});
await page.goto(`${BASE}/search`);
await page.waitForLoadState('networkidle');
await page.fill('textarea', '출근할 때 입을 수 있는 봄 자켓, 5만원 이하');
await page.click('button[type="submit"]');

// 로딩 상태 확인
await page.waitForTimeout(600);
const onLoading = await page.locator('.loading').count() > 0;
log(onLoading || page.url().includes('/result') ? '✅' : '⚠️', '로딩 화면', onLoading ? '표시 중' : '이미 result');
await page.screenshot({ path: '/tmp/s2_loading.png' });

console.log('  → 크롤링 + GPT 대기 (최대 90초)...');
await page.waitForURL('**/result', { timeout: 90000 });
await page.waitForLoadState('networkidle');
await page.screenshot({ path: '/tmp/s2_result.png' });
log(page.url().includes('/result') ? '✅' : '❌', '/result 이동', page.url());

const cardCount = await page.locator('.product-card').count();
log(cardCount >= 3 ? '✅' : '❌', '상품 카드 3개 이상', `${cardCount}개`);
log(await page.locator('.badge').count() === 1 ? '✅' : '❌', 'AI 추천 배지 1개');
log(await page.locator('.fit-score').count() >= 3 ? '✅' : '❌', 'fitScore 바', `${await page.locator('.fit-score').count()}개`);
log(await page.locator('.summary').count() >= 1 ? '✅' : '❌', 'summary 텍스트');
log(await page.locator('button.link-btn').count() >= 3 ? '✅' : '❌', '"자세히 보기" 버튼');

// 이미지: 로딩 완료 후 확인 (lazy img 대기)
await page.waitForTimeout(2000);
const brokenImgs = await page.locator('.product-card img').evaluateAll(imgs =>
  imgs.filter(img => img.complete && img.naturalWidth === 0).length
);
// naturalWidth=0이면 onError fallback으로 placehold.co로 대체됐어야 함
const visibleImgs = await page.locator('.product-card img').evaluateAll(imgs =>
  imgs.map(img => ({ src: img.src?.slice(0, 60), complete: img.complete, w: img.naturalWidth }))
);
console.log('  이미지 상태:', JSON.stringify(visibleImgs));
log(brokenImgs === 0 ? '✅' : '⚠️', '깨진 이미지', `${brokenImgs}개 (src 없이 완전 깨진 것)`);

// "자세히 보기" 클릭 → 새 탭
const [newTab] = await Promise.all([
  ctx.waitForEvent('page', { timeout: 5000 }).catch(() => null),
  page.locator('button.link-btn').first().click(),
]);
const tabUrl = newTab?.url() || '';
log(tabUrl.includes('musinsa.com') ? '✅' : '⚠️', '"자세히 보기" 새탭', tabUrl.slice(0, 70));
if (newTab) await newTab.close();

// ── 시나리오 6: 모바일 390px ─────────────────────────────────────
console.log('\n[시나리오 6] 모바일 뷰 390px');
const mobile = await ctx.newPage();
await mobile.setViewportSize({ width: 390, height: 844 });

// navigate 먼저, 그다음 localStorage 설정
await mobile.goto(`${BASE}/`);
await mobile.evaluate(() => {
  localStorage.setItem('profile', JSON.stringify({ height: '162', weight: '58', size: 'M', concerns: [] }));
});
await mobile.reload();
await mobile.waitForLoadState('networkidle');
await mobile.screenshot({ path: '/tmp/s6_mobile_onboarding.png' });
const mobScrollW = await mobile.evaluate(() => document.body.scrollWidth);
log(mobScrollW <= 390 ? '✅' : '❌', '온보딩 가로 오버플로 없음', `scrollWidth=${mobScrollW}px`);

// 모바일 결과 페이지 (localStorage result 있으면)
const resultData = await page.evaluate(() => localStorage.getItem('result'));
if (resultData) {
  await mobile.evaluate((data) => localStorage.setItem('result', data), resultData);
  await mobile.goto(`${BASE}/result`);
  await mobile.waitForLoadState('networkidle');
  await mobile.screenshot({ path: '/tmp/s6_mobile_result.png' });
  const mobResultW = await mobile.evaluate(() => document.body.scrollWidth);
  log(mobResultW <= 390 ? '✅' : '❌', '결과 페이지 가로 오버플로 없음', `scrollWidth=${mobResultW}px`);
}
await mobile.close();

// ── 시나리오 7: 콘솔 에러 ────────────────────────────────────────
console.log('\n[시나리오 7] 콘솔 에러 점검');
const filteredErrors = consoleErrors.filter(e =>
  !e.includes('favicon') && !e.includes('net::ERR_ABORTED')
);
log(filteredErrors.length === 0 ? '✅' : '⚠️', '콘솔 에러', `${filteredErrors.length}개`);
filteredErrors.forEach(e => console.log('  ERROR:', e.slice(0, 120)));

await browser.close();

console.log('\n══════════════════ 최종 결과 ══════════════════');
const p = results.filter(r => r.icon === '✅').length;
const f = results.filter(r => r.icon === '❌').length;
const w = results.filter(r => r.icon === '⚠️').length;
console.log(`✅ ${p}  ❌ ${f}  ⚠️ ${w}  총 ${results.length}개`);
if (f > 0) {
  console.log('실패 항목:');
  results.filter(r => r.icon === '❌').forEach(r => console.log(`  ❌ ${r.label}: ${r.detail}`));
}
