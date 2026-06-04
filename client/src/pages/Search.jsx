// 검색 페이지 — 자연어 입력 후 크롤링 + GPT 분석 순차 호출
import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';

const FALLBACK_IMAGE = 'https://placehold.co/300x400?text=No+Image';
const API_BASE = import.meta.env.VITE_API_URL || '';
const RECENT_SEARCHES_KEY = 'recentSearches';
const LOADING_STEPS = [
  '사용자 요청을 읽고 검색 의도를 정리하고 있어요.',
  '쇼핑 API에서 조건에 맞는 후보 상품을 모으고 있어요.',
  'AI가 프로필과 상품 정보를 비교해 추천 이유를 만들고 있어요.',
];
const EXAMPLE_QUERIES = [
  '출근할 때 입기 좋은 봄 자켓, 10만원 이하, 차분한 느낌',
  '주말 카페 갈 때 입을 원피스, 너무 붙지 않는 핏',
  '장마철에도 부담 없이 입을 수 있는 얇은 가디건',
];

export default function Search() {
  const navigate = useNavigate();
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [loadingStep, setLoadingStep] = useState(0);
  const [recentSearches, setRecentSearches] = useState([]);

  useEffect(() => {
    const profile = JSON.parse(localStorage.getItem('profile') || 'null');
    if (!profile || !profile.height || !profile.weight) {
      navigate('/', { replace: true });
    }

    const storedRecentSearches = JSON.parse(localStorage.getItem(RECENT_SEARCHES_KEY) || '[]');
    if (Array.isArray(storedRecentSearches)) {
      setRecentSearches(storedRecentSearches.slice(0, 4));
    }
  }, [navigate]);

  useEffect(() => {
    if (!loading) return undefined;

    setLoadingStep(0);
    const timers = [900, 2100].map((delay, index) =>
      window.setTimeout(() => {
        setLoadingStep(index + 1);
      }, delay)
    );

    return () => {
      timers.forEach((timer) => window.clearTimeout(timer));
    };
  }, [loading]);

  async function handleSubmit(e) {
    e.preventDefault();
    if (!query.trim()) {
      setError('검색어를 입력해주세요.');
      return;
    }

    const trimmedQuery = query.trim();
    const profile = JSON.parse(localStorage.getItem('profile') || '{}');
    setLoading(true);
    setLoadingStep(0);
    setError('');

    try {
      const crawlRes = await fetch(`${API_BASE}/api/crawl`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ query: trimmedQuery }),
      });

      if (!crawlRes.ok) throw new Error(`크롤링 서버 오류 (${crawlRes.status})`);

      const { products } = await crawlRes.json();

      if (!products || products.length === 0) {
        setError('상품을 찾지 못했습니다. 다른 검색어로 시도해보세요.');
        setLoading(false);
        return;
      }

      const normalizedProducts = products.map((p) => ({
        ...p,
        price: Number(p.price) || 0,
        imageUrl: p.imageUrl || FALLBACK_IMAGE,
      }));

      const recommendRes = await fetch(`${API_BASE}/api/recommend`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ profile, query: trimmedQuery, products: normalizedProducts }),
      });

      if (!recommendRes.ok) throw new Error(`GPT 서버 오류 (${recommendRes.status})`);

      const result = await recommendRes.json();

      if (!result || !Array.isArray(result.products) || result.products.length === 0) {
        throw new Error('GPT 응답 형식 오류');
      }

      const nextRecentSearches = [
        trimmedQuery,
        ...recentSearches.filter((item) => item !== trimmedQuery),
      ].slice(0, 4);
      localStorage.setItem(RECENT_SEARCHES_KEY, JSON.stringify(nextRecentSearches));
      setRecentSearches(nextRecentSearches);

      localStorage.setItem('result', JSON.stringify({
        ...result,
        query: trimmedQuery,
        profile,
        generatedAt: new Date().toISOString(),
      }));
      navigate('/result');
    } catch (err) {
      console.error('[Search]', err);
      setError(err.message || '요청 중 오류가 발생했습니다. 다시 시도해주세요.');
    } finally {
      setLoading(false);
    }
  }

  if (loading) {
    return (
      <div className="page">
        <div className="logo">Codi</div>
        <div className="loading-wrap">
          <div className="spinner" />
          <div className="loading-text">
            <p>추천 후보를 분석하는 중입니다.</p>
            <p style={{ marginTop: 6, fontSize: 12, color: '#777' }}>
              API 검색과 AI 분석이 순차적으로 진행됩니다.
            </p>
          </div>
          <div className="loading-steps">
            {LOADING_STEPS.map((step, index) => (
              <div
                key={step}
                className={`loading-step ${index <= loadingStep ? 'active' : ''}`}
              >
                <span>{index + 1}</span>
                <p>{step}</p>
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="page">
      <div className="logo">Codi</div>

      <h1>어떤 옷을 찾고 있나요?</h1>
      <p className="subtitle">원하는 스타일, 상황, 예산을 자유롭게 말해주세요.</p>

      <section className="search-helper-panel">
        <div className="helper-block">
          <div className="helper-title">예시 검색어</div>
          <div className="chip-list">
            {EXAMPLE_QUERIES.map((example) => (
              <button
                key={example}
                type="button"
                className="suggestion-chip"
                onClick={() => setQuery(example)}
              >
                {example}
              </button>
            ))}
          </div>
        </div>

        {recentSearches.length > 0 && (
          <div className="helper-block">
            <div className="helper-title">최근 검색</div>
            <div className="chip-list">
              {recentSearches.map((item) => (
                <button
                  key={item}
                  type="button"
                  className="suggestion-chip recent"
                  onClick={() => setQuery(item)}
                >
                  {item}
                </button>
              ))}
            </div>
          </div>
        )}
      </section>

      <form onSubmit={handleSubmit}>
        <div className="form-group">
          <textarea
            rows={5}
            placeholder="예: 출근할 때 입기 좋은 봄 자켓, 10만원 이하, 차분한 느낌"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              if (error) setError('');
            }}
          />
        </div>

        {error && (
          <p style={{ color: '#c0392b', fontSize: 13, marginBottom: 12, lineHeight: 1.5 }}>
            {error}
          </p>
        )}

        <button type="submit" className="primary" disabled={!query.trim()}>
          추천 받기
        </button>
      </form>
    </div>
  );
}
