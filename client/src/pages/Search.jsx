// 검색 페이지 — 자연어 입력 후 크롤링 + GPT 분석 순차 호출
import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';

const FALLBACK_IMAGE = 'https://placehold.co/300x400?text=No+Image';
const API_BASE = import.meta.env.VITE_API_URL || '';

export default function Search() {
  const navigate = useNavigate();
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  // 프로필 없이 직접 접근 시 온보딩으로 리다이렉트
  useEffect(() => {
    const profile = JSON.parse(localStorage.getItem('profile') || 'null');
    if (!profile || !profile.height || !profile.weight) {
      navigate('/', { replace: true });
    }
  }, [navigate]);

  async function handleSubmit(e) {
    e.preventDefault();
    if (!query.trim()) {
      setError('검색어를 입력해주세요.');
      return;
    }

    const profile = JSON.parse(localStorage.getItem('profile') || '{}');
    setLoading(true);
    setError('');

    try {
      const crawlRes = await fetch(`${API_BASE}/api/crawl`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ query }),
      });

      if (!crawlRes.ok) throw new Error(`크롤링 서버 오류 (${crawlRes.status})`);

      const { products } = await crawlRes.json();

      if (!products || products.length === 0) {
        setError('상품을 찾지 못했습니다. 다른 검색어로 시도해보세요.');
        setLoading(false);
        return;
      }

      // imageUrl 없는 상품 fallback 보정
      const normalizedProducts = products.map((p) => ({
        ...p,
        price: Number(p.price) || 0,
        imageUrl: p.imageUrl || FALLBACK_IMAGE,
      }));

      const recommendRes = await fetch(`${API_BASE}/api/recommend`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ profile, query, products: normalizedProducts }),
      });

      if (!recommendRes.ok) throw new Error(`GPT 서버 오류 (${recommendRes.status})`);

      const result = await recommendRes.json();

      // GPT 응답 구조 검증
      if (!result || !Array.isArray(result.products) || result.products.length === 0) {
        throw new Error('GPT 응답 형식 오류');
      }

      localStorage.setItem('result', JSON.stringify(result));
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
        <div className="loading">
          <p>상품을 분석하고 있어요...</p>
          <p style={{ marginTop: 8, fontSize: 13, color: '#999' }}>
            무신사에서 상품을 불러오고 AI가 분석합니다 (30~40초 소요)
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="page">
      <h1>어떤 옷을 찾고 있나요?</h1>
      <p className="subtitle">원하는 스타일, 상황, 예산을 자유롭게 말해주세요.</p>

      <form onSubmit={handleSubmit}>
        <div className="form-group">
          <textarea
            rows={4}
            placeholder="어떤 옷을 찾고 계세요? 예: 출근할 때 입을 수 있는 봄 자켓, 5만원 이하"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              if (error) setError('');
            }}
          />
        </div>

        {error && (
          <p style={{ color: '#c0392b', fontSize: 13, marginBottom: 12 }}>{error}</p>
        )}

        <button type="submit" className="primary" disabled={!query.trim()}>
          추천 받기
        </button>
      </form>
    </div>
  );
}
