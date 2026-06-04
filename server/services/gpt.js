// GPT 분석 서비스 — OpenAI API로 상품 적합도 분석 후 구조화된 결과 반환
import OpenAI from 'openai';

function getClient() {
  return new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
}

const SYSTEM_PROMPT = `당신은 35~50세 여성을 위한 AI 쇼핑 비서입니다.
사용자의 체형 정보와 원하는 스타일을 바탕으로 상품 리뷰를 분석하고 구매 확신을 높여주는 역할을 합니다.
절대 '체형 커버', '중년', '나이' 같은 표현을 쓰지 마세요.
대신 '라이프스타일에 맞는', '편안한 핏', '실용적인' 같은 표현을 써주세요.

중요: 입력된 모든 상품에 대해 빠짐없이 분석 결과를 반환해야 합니다.
fitScore는 사용자의 예산, 신경 쓰이는 부위, 스타일 요청을 종합해 1~100 사이로 차별화해서 매겨주세요.
예산 범위를 벗어난 상품은 fitScore를 낮게, 조건에 잘 맞는 상품은 높게 설정하세요.

반드시 아래 JSON 형식으로만 응답하세요. products 배열의 길이는 입력된 상품 수와 반드시 동일해야 합니다:
{
  "recommendation": "전체 추천 요약 한 문장",
  "shoppingFocus": {
    "occasion": "사용 상황 요약",
    "style": "원하는 무드/스타일 요약",
    "budgetNote": "예산 관련 한 줄 요약",
    "priority": "가장 중요하게 본 기준 한 문장"
  },
  "products": [
    {
      "id": "상품 id 그대로 (숫자여도 문자열로)",
      "fitScore": 1~100 사이 숫자 (상품마다 다르게),
      "summary": "이 옷이 사용자에게 어떤지 2~3문장",
      "matchPoint": "이 상품을 추천하는 핵심 이유 한 문장",
      "strengths": ["장점 1", "장점 2"],
      "caution": "주의할 점 한 문장 (없으면 빈 문자열)",
      "isRecommended": true 또는 false (가장 추천하는 1개만 true)
    }
  ]
}`;

function extractBudgetText(query) {
  const match = query.match(/([\d,]+)\s*만?\s*원\s*(이하|이상|이내|미만|정도)?/);
  if (!match) return '명시된 예산 없음';
  const amount = Number(match[1].replace(/,/g, ''));
  if (!Number.isFinite(amount)) return '명시된 예산 없음';
  const qualifier = match[2] || '전후';
  return `${amount.toLocaleString()}원 ${qualifier}`;
}

function buildUserPrompt(profile, query, products) {
  const concerns = profile.concerns?.length
    ? profile.concerns.join(', ')
    : '없음';
  const budgetText = extractBudgetText(query);

  const productList = products
    .map(
      (p, i) =>
        `[${i + 1}] id: ${p.id} / 상품명: ${p.name} / 브랜드: ${p.brand} / 가격: ${p.price.toLocaleString()}원\n    리뷰 요약: ${p.reviewSummary || '정보 없음'}`
    )
    .join('\n');

  return `## 사용자 프로필
- 키: ${profile.height}cm
- 몸무게: ${profile.weight}kg
- 평소 사이즈: ${profile.size}
- 신경 쓰이는 부위: ${concerns}

## 찾는 옷
${query}

## 참고 메모
- 예산 해석: ${budgetText}

## 상품 목록
${productList}

위 상품들을 사용자 프로필과 찾는 옷 설명을 기준으로 분석해주세요.`;
}

function buildFallbackResult(profile, query, products) {
  const concernText = profile.concerns?.length
    ? `${profile.concerns.join(', ')}를 고려한 안정적인 핏`
    : '전반적으로 무난한 활용도';

  return {
    recommendation: `"${query}" 검색 결과 중 라이프스타일에 맞는 상품을 골랐습니다.`,
    shoppingFocus: {
      occasion: '일상에서 부담 없이 입기 좋은 스타일',
      style: '편안하고 활용도 높은 무드',
      budgetNote: extractBudgetText(query),
      priority: concernText,
    },
    products: products.map((product, index) => ({
      ...product,
      fitScore: [88, 75, 82][index] ?? 70,
      summary: '편안한 핏으로 일상에 잘 어울리는 상품입니다.',
      matchPoint: '가장 무난하게 손이 갈 수 있는 선택지입니다.',
      strengths: ['활용도 높음', '부담 없는 스타일'],
      caution: '',
      isRecommended: index === 0,
    })),
  };
}

export async function analyzeProducts(profile, query, products) {
  console.log('[gpt] analyzeProducts called — products:', products.length);

  try {
    const client = getClient();

    const response = await client.chat.completions.create({
      model: 'gpt-4o-mini',
      response_format: { type: 'json_object' },
      messages: [
        { role: 'system', content: SYSTEM_PROMPT },
        { role: 'user', content: buildUserPrompt(profile, query, products) },
      ],
    });

    const parsed = JSON.parse(response.choices[0].message.content);

    // GPT가 반환한 products에 원본 product 필드 병합 (id 타입 무관하게 매칭)
    const mergedProducts = products.map((product) => {
      const gptProduct =
        parsed.products?.find((p) => String(p.id) === String(product.id)) ?? {};
      return {
        ...product,
        fitScore: gptProduct.fitScore ?? 70,
        summary: gptProduct.summary ?? '',
        matchPoint: gptProduct.matchPoint ?? '',
        strengths: Array.isArray(gptProduct.strengths) ? gptProduct.strengths.slice(0, 3) : [],
        caution: gptProduct.caution ?? '',
        isRecommended: gptProduct.isRecommended ?? false,
      };
    });

    // isRecommended가 하나도 없으면 fitScore 1위에 부여
    const hasRecommended = mergedProducts.some((p) => p.isRecommended);
    if (!hasRecommended && mergedProducts.length > 0) {
      const topIndex = mergedProducts.reduce(
        (maxIdx, p, i, arr) => (p.fitScore > arr[maxIdx].fitScore ? i : maxIdx),
        0
      );
      mergedProducts[topIndex].isRecommended = true;
    }

    return {
      recommendation: parsed.recommendation ?? '',
      shoppingFocus: {
        occasion: parsed.shoppingFocus?.occasion ?? '',
        style: parsed.shoppingFocus?.style ?? '',
        budgetNote: parsed.shoppingFocus?.budgetNote ?? extractBudgetText(query),
        priority: parsed.shoppingFocus?.priority ?? '',
      },
      products: mergedProducts,
    };
  } catch (err) {
    console.error('[gpt] API 호출 실패, mock 데이터 반환:', err.message);
    return buildFallbackResult(profile, query, products);
  }
}
