import { chromium } from 'playwright';

const BASE = 'http://localhost:5174';
const shots = [];
const log = (icon, msg) => { console.log(`${icon} ${msg}`); };

const browser = await chromium.launch({ headless: true });
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
const page = await ctx.newPage();
const consoleErrors = [];
page.on('console', m => { if (m.type() === 'error') consoleErrors.push(m.text()); });

// ── 1. 온보딩 ─────────────────────────────────────────────────────
await page.goto(BASE);
await page.waitForLoadState('networkidle');

const logoText = await page.textContent('.logo');
log(logoText?.includes('Codi') ? '✅' : '❌', `로고 텍스트: "${logoText?.trim()}"`);

const logoSub = await page.textContent('.logo-sub');
log(logoSub?.includes('AI 쇼핑 비서') ? '✅' : '❌', `로고 서브: "${logoSub?.trim()}"`);

// 버튼 배경색 확인
const btnBg = await page.locator('button.primary').evaluate(el =>
  getComputedStyle(el).backgroundColor
);
log(btnBg.includes('26, 46, 74') || btnBg.includes('1a2e4a') ? '✅' : '⚠️', `버튼 배경색: ${btnBg}`);

await page.screenshot({ path: '/tmp/s1_onboarding.png', fullPage: true });
log('📸', 'screenshot → /tmp/s1_onboarding.png');

// ── 2. 검색 ─────────────────────────────────────────────────────
await page.evaluate(() => {
  localStorage.setItem('profile', JSON.stringify({ height: '162', weight: '58', size: 'M', concerns: [] }));
});
await page.goto(`${BASE}/search`);
await page.waitForLoadState('networkidle');

const searchLogo = await page.textContent('.logo');
log(searchLogo?.includes('Codi') ? '✅' : '❌', `검색 페이지 로고: "${searchLogo?.trim().slice(0,10)}"`);

const taRows = await page.locator('textarea').getAttribute('rows');
log(taRows === '5' ? '✅' : '❌', `textarea rows: ${taRows}`);

await page.screenshot({ path: '/tmp/s2_search.png', fullPage: true });
log('📸', 'screenshot → /tmp/s2_search.png');

// ── 3. 로딩 스피너 ───────────────────────────────────────────────
await page.fill('textarea', '봄 자켓');
const [,] = await Promise.all([
  page.click('button[type="submit"]'),
  page.waitForTimeout(400),
]);
const spinnerVisible = await page.locator('.spinner').isVisible().catch(() => false);
const loadingVisible = await page.locator('.loading-wrap').isVisible().catch(() => false);
log(spinnerVisible || loadingVisible ? '✅' : '⚠️', `로딩 스피너: spinner=${spinnerVisible} wrap=${loadingVisible}`);
await page.screenshot({ path: '/tmp/s3_loading.png' });
log('📸', 'screenshot → /tmp/s3_loading.png');

// ── 4. 결과 페이지 ───────────────────────────────────────────────
const RESULT_DATA = {
  recommendation: '편안한 핏과 실용적인 디자인의 봄 자켓을 찾는다면 이 상품이 적합합니다.',
  products: [
    { id: '5992259', name: '드레이프 L2B 자켓[토프]', price: 107200, brand: '후브스',
      imageUrl: 'https://image.msscdn.net/thumbnails/images/goods_img/20260206/5992259/5992259_17708088528590_big.jpg?w=780',
      productUrl: 'https://www.musinsa.com/products/5992259',
      fitScore: 92, summary: '오버핏 실루엣이 자연스러운 라인을 만들어줍니다.', caution: '', isRecommended: true },
    { id: '5260157', name: '미니멀 워시드 크롬 하프 절개 오버핏 스웨이드 자켓', price: 29900, brand: '플레이스스튜디오맨',
      imageUrl: 'https://image.msscdn.net/thumbnails/images/goods_img/20250721/5260157/5260157_17762152873019_big.jpg?w=780',
      productUrl: 'https://www.musinsa.com/products/5260157',
      fitScore: 75, summary: '합리적인 가격에 깔끔한 핏.', caution: '소재가 얇을 수 있습니다.', isRecommended: false },
    { id: 'mock-003', name: '솔리드 테일러드 자켓', price: 38000, brand: '스파오',
      imageUrl: 'https://placehold.co/300x400?text=Jacket+3',
      productUrl: 'https://www.musinsa.com/products/3790838',
      fitScore: 55, summary: '단정한 핏입니다.', caution: '', isRecommended: false },
  ],
};

await page.evaluate((data) => localStorage.setItem('result', JSON.stringify(data)), RESULT_DATA);
await page.goto(`${BASE}/result`);
await page.waitForLoadState('networkidle');
await page.waitForTimeout(2500); // proxy 이미지 로딩 대기

// 카드 수
const cardCount = await page.locator('.product-card').count();
log(cardCount === 3 ? '✅' : '❌', `상품 카드: ${cardCount}개`);

// 배지
const badge = await page.locator('.badge').textContent().catch(() => '');
log(badge.includes('AI 추천') ? '✅' : '❌', `배지 텍스트: "${badge}"`);

// 버튼 텍스트
const btnTexts = await page.locator('button.link-btn').allTextContents();
log(btnTexts.every(t => t.includes('무신사')) ? '✅' : '❌', `"무신사에서 보기" 버튼: ${JSON.stringify(btnTexts)}`);

// fitScore 바 색상 (3개)
const barColors = await page.locator('.bar-fill').evaluateAll(els =>
  els.map(el => ({ class: el.className, color: getComputedStyle(el).backgroundColor }))
);
barColors.forEach((b, i) => log('📊', `fitScore[${i}] class="${b.class}" color=${b.color}`));
const hasGreen  = barColors.some(b => b.class.includes('high'));
const hasOrange = barColors.some(b => b.class.includes('mid'));
const hasGray   = barColors.some(b => b.class.includes('low'));
log(hasGreen  ? '✅' : '❌', `high(초록) bar 존재`);
log(hasOrange ? '✅' : '❌', `mid(주황) bar 존재`);
log(hasGray   ? '✅' : '❌', `low(회색) bar 존재`);

// caution 텍스트 (2번째 상품만 있어야)
const cautions = await page.locator('.product-caution').allTextContents();
log(cautions.length === 1 && cautions[0].includes('소재') ? '✅' : '⚠️', `caution 표시: ${JSON.stringify(cautions)}`);

// 이미지 로딩 확인
const imgStatuses = await page.locator('.product-card img').evaluateAll(imgs =>
  imgs.map(img => ({ src: img.src.slice(0,60), complete: img.complete, w: img.naturalWidth }))
);
const allLoaded = imgStatuses.every(i => i.complete && i.w > 0);
log(allLoaded ? '✅' : '⚠️', '이미지 로딩');
imgStatuses.forEach(i => log('  🖼', `${i.src}… complete=${i.complete} w=${i.w}`));

// proxy URL 사용 여부 확인
const proxyUsed = imgStatuses.some(i => i.src.includes('image-proxy'));
log(proxyUsed ? '✅' : '⚠️', `이미지 프록시 URL 사용: ${proxyUsed}`);

await page.screenshot({ path: '/tmp/s4_result.png', fullPage: true });
log('📸', 'screenshot → /tmp/s4_result.png');

// 모바일 세로 오버플로 없음
const scrollW = await page.evaluate(() => document.body.scrollWidth);
log(scrollW <= 390 ? '✅' : '❌', `모바일 가로 오버플로 없음 (${scrollW}px)`);

// 🔍 probe: url 파라미터 없이 image-proxy 호출
const probeRes = await fetch('http://localhost:4000/api/image-proxy');
log(probeRes.status === 400 ? '✅' : '⚠️', `🔍 image-proxy?url 없이 → ${probeRes.status}`);

// 🔍 probe: 잘못된 URL
const badRes = await fetch('http://localhost:4000/api/image-proxy?url=not-a-url');
log([400,500].includes(badRes.status) ? '✅' : '⚠️', `🔍 image-proxy 잘못된 URL → ${badRes.status}`);

// 콘솔 에러
const filtered = consoleErrors.filter(e => !e.includes('favicon'));
log(filtered.length === 0 ? '✅' : '⚠️', `콘솔 에러: ${filtered.length}개`);
filtered.forEach(e => console.log('  ERROR:', e.slice(0,100)));

await browser.close();
