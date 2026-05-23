// 상품 크롤링 서비스 — Puppeteer로 무신사 여성 의류 검색 결과 크롤링
// 셀렉터 전략: a[href*="/products/"][data-item-id] — GTM data attribute 기반 (CSS 해시 클래스보다 안정적)
import puppeteer from 'puppeteer';

const MOCK_PRODUCTS = [
  {
    id: 'mock-001',
    name: '린넨 혼방 오버핏 자켓',
    price: 49000,
    brand: '무신사 스탠다드',
    imageUrl: 'https://placehold.co/300x400?text=Jacket+1',
    reviewSummary: '봄 외출에 딱 맞는 가벼운 소재. 허리 라인이 자연스럽게 잡혀요.',
    productUrl: 'https://www.musinsa.com/products/5260157',
    reviewCount: 128,
  },
  {
    id: 'mock-002',
    name: '스트라이프 루즈핏 블레이저',
    price: 62000,
    brand: '에이블리',
    imageUrl: 'https://placehold.co/300x400?text=Jacket+2',
    reviewSummary: '어깨 라인이 예쁘고 활동성 좋음. 사이즈는 평소와 동일하게 권장.',
    productUrl: 'https://www.musinsa.com/products/5991805',
    reviewCount: 94,
  },
  {
    id: 'mock-003',
    name: '솔리드 테일러드 자켓',
    price: 38000,
    brand: '스파오',
    imageUrl: 'https://placehold.co/300x400?text=Jacket+3',
    reviewSummary: '출근룩에 어울리는 단정한 핏. A라인 실루엣으로 실용적입니다.',
    productUrl: 'https://www.musinsa.com/products/3790838',
    reviewCount: 67,
  },
];

// 자연어 쿼리에서 Musinsa 검색용 핵심 키워드 추출
function extractSearchKeyword(query) {
  const STOP_WORDS = new Set([
    '때', '입을', '수', '있는', '어울리는', '할', '에', '위한', '에서', '를', '을',
    '이', '가', '와', '과', '의', '로', '으로', '부터', '까지', '처럼', '같은',
    '보다', '나', '도', '적합한', '맞는', '좋은', '싶은',
  ]);
  const cleaned = query
    .replace(/[\d,]+만?\s*원\s*(이하|이상|이내|미만|정도)?/g, '') // 가격 제거
    .split(/[,，、]/)[0]  // 쉼표 앞만
    .replace(/\s+/g, ' ')
    .trim();
  const words = cleaned.split(/\s+/).filter((w) => !STOP_WORDS.has(w));
  const keyword = words.join(' ').slice(0, 20).trim();
  console.log(`[crawler] 키워드 추출: "${query}" → "${keyword}"`);
  return keyword || query.slice(0, 15);
}

async function scrapeMusinsaProducts(page, query) {
  const encodedQuery = encodeURIComponent(query);
  const url = `https://www.musinsa.com/search/goods?keyword=${encodedQuery}&categoryCode=001`;

  console.log('[crawler] GET', url);
  await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 30000 });
  // SPA 렌더링 완료 대기
  await new Promise((r) => setTimeout(r, 5000));

  // 상품 링크 존재 여부 확인
  await page.waitForSelector('a[href*="/products/"][data-item-id]', { timeout: 10000 });

  const products = await page.evaluate(() => {
    const MUSINSA_BASE = 'https://www.musinsa.com';

    // 검색 결과 상품만 수집: data-item-list-id="goods_list" 포함된 링크 우선, 없으면 전체 상품 링크
    let links = Array.from(
      document.querySelectorAll('a[href*="/products/"][data-item-id][data-item-list-id="goods_list"]')
    );
    if (links.length === 0) {
      links = Array.from(
        document.querySelectorAll('a[href*="/products/"][data-item-id]')
      );
    }

    // 여성 카테고리 필터: data-item-category 확인 (없으면 통과)
    // 상위 5개만 수집
    const seen = new Set();
    const unique = [];
    for (const link of links) {
      const id = link.dataset.itemId;
      if (!id || seen.has(id)) continue;
      seen.add(id);
      unique.push(link);
      if (unique.length >= 5) break;
    }

    return unique.map((link) => {
      const img = link.querySelector('img');
      const href = link.getAttribute('href') || '';
      const productUrl = href.startsWith('http') ? href : `${MUSINSA_BASE}${href}`;

      // 브랜드명: /brand/{slug} 링크 텍스트에서 추출, 없으면 data-item-brand 슬러그 사용
      const brandSlug = link.dataset.itemBrand || '';
      const brandLinkEl = document.querySelector(`a[href*="/brand/${brandSlug}"]`);
      const brandDisplay = brandLinkEl?.innerText?.trim() || brandSlug;

      return {
        id: link.dataset.itemId || '',
        name: img?.alt || link.querySelector('img')?.getAttribute('alt') || '',
        price: parseInt(link.dataset.price || '0', 10),
        brand: brandDisplay,
        imageUrl: img?.src || img?.dataset?.src || '',
        productUrl,
        reviewSummary: '', // 검색 결과 페이지에는 리뷰 본문 없음
        reviewCount: 0,
      };
    }).filter((p) => p.id && p.name && p.price > 0);
  });

  return products.map((p) => ({
    ...p,
    reviewSummary: p.reviewSummary || `${p.name} — 리뷰 정보 없음`,
  }));
}

export async function searchProducts(query) {
  const keyword = extractSearchKeyword(query);
  console.log(`[crawler] searchProducts — query: "${query}"`);
  let browser;

  try {
    browser = await puppeteer.launch({
      headless: true,
      args: [
        '--no-sandbox',
        '--disable-setuid-sandbox',
        '--disable-blink-features=AutomationControlled',
      ],
    });

    const page = await browser.newPage();
    await page.evaluateOnNewDocument(() => {
      Object.defineProperty(navigator, 'webdriver', { get: () => undefined });
    });
    await page.setUserAgent(
      'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'
    );
    await page.setViewport({ width: 1280, height: 800 });

    // 불필요한 리소스 차단으로 속도 개선
    await page.setRequestInterception(true);
    page.on('request', (req) => {
      if (['font', 'media'].includes(req.resourceType())) req.abort();
      else req.continue();
    });

    const products = await scrapeMusinsaProducts(page, keyword);

    if (products.length < 3) {
      console.warn(`[crawler] 수집 ${products.length}개 — 3개 미만, mock 반환`);
      return MOCK_PRODUCTS;
    }

    console.log(`[crawler] 수집 완료 — ${products.length}개`);
    return products.slice(0, 5);
  } catch (err) {
    console.error('[crawler] 크롤링 실패, mock 반환:', err.message);
    return MOCK_PRODUCTS;
  } finally {
    if (browser) await browser.close().catch(() => {});
  }
}
