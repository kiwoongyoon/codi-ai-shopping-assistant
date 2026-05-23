// 상품 검색 서비스 — 네이버 쇼핑 API 기반 (Puppeteer 없음)
function extractSearchKeyword(query) {
  const STOP_WORDS = new Set([
    '때', '입을', '수', '있는', '어울리는', '할', '에', '위한', '에서', '를', '을',
    '이', '가', '와', '과', '의', '로', '으로', '부터', '까지', '처럼', '같은',
    '보다', '나', '도', '적합한', '맞는', '좋은', '싶은',
  ]);
  const cleaned = query
    .replace(/[\d,]+만?\s*원\s*(이하|이상|이내|미만|정도)?/g, '')
    .split(/[,，、]/)[0]
    .replace(/\s+/g, ' ')
    .trim();
  const words = cleaned.split(/\s+/).filter((w) => !STOP_WORDS.has(w));
  const keyword = words.join(' ').slice(0, 20).trim();
  console.log(`[naver] 키워드 추출: "${query}" → "${keyword}"`);
  return keyword || query.slice(0, 15);
}

function stripHtml(str) {
  return str.replace(/<[^>]*>/g, '').trim();
}

export async function searchProducts(query) {
  const keyword = extractSearchKeyword(query);
  const searchQuery = `여성 ${keyword}`;
  console.log(`[naver] 검색: "${searchQuery}"`);

  const { NAVER_CLIENT_ID, NAVER_CLIENT_SECRET } = process.env;
  if (!NAVER_CLIENT_ID || !NAVER_CLIENT_SECRET) {
    throw new Error('NAVER_CLIENT_ID / NAVER_CLIENT_SECRET 환경변수 없음');
  }

  const url = `https://openapi.naver.com/v1/search/shop.json?query=${encodeURIComponent(searchQuery)}&display=5&sort=sim`;

  const res = await fetch(url, {
    headers: {
      'X-Naver-Client-Id': NAVER_CLIENT_ID,
      'X-Naver-Client-Secret': NAVER_CLIENT_SECRET,
    },
  });

  if (!res.ok) {
    console.error(`[naver] API 오류 ${res.status}`);
    return [];
  }

  const data = await res.json();
  const items = data.items || [];

  const products = items
    .map((item) => ({
      id: item.productId,
      name: stripHtml(item.title),
      price: Number(item.lprice) || 0,
      brand: item.brand || item.mallName || '',
      imageUrl: item.image || '',
      productUrl: item.link || '',
      reviewSummary: [item.category2, item.category3].filter(Boolean).join(' > ') || stripHtml(item.title),
      reviewCount: 0,
    }))
    .filter((p) => p.id && p.name && p.price > 0);

  console.log(`[naver] 수집 완료 — ${products.length}개`);
  return products.slice(0, 5);
}
