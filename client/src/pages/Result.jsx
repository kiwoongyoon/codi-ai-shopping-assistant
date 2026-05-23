// 결과 페이지 — GPT 분석 결과를 상품 카드 리스트로 표시
import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';

const FALLBACK_IMAGE = 'https://placehold.co/300x400?text=No+Image';

function ProductCard({ product }) {
  const price = Number(product.price) || 0;
  const fitScore = Math.min(100, Math.max(0, Number(product.fitScore) || 0));

  return (
    <div className={`product-card ${product.isRecommended ? 'recommended' : ''}`}>
      {product.isRecommended && (
        <div style={{ padding: '8px 16px 0' }}>
          <span className="badge">AI 최우선 추천</span>
        </div>
      )}

      <img
        src={product.imageUrl || FALLBACK_IMAGE}
        alt={product.name}
        onError={(e) => {
          if (e.target.src !== FALLBACK_IMAGE) e.target.src = FALLBACK_IMAGE;
        }}
      />

      <div className="card-body">
        <div className="name">{product.name}</div>
        <div className="price">
          {product.brand && `${product.brand} · `}
          {price.toLocaleString()}원
        </div>

        <div className="fit-score">
          <span style={{ fontSize: 12, minWidth: 48 }}>적합도</span>
          <div className="bar-bg">
            <div className="bar-fill" style={{ width: `${fitScore}%` }} />
          </div>
          <span className="score-label">{fitScore}%</span>
        </div>

        {product.summary && <div className="summary">{product.summary}</div>}
        {product.caution && (
          <div className="caution">⚠ {product.caution}</div>
        )}

        <button
          className="link-btn"
          onClick={() => {
            if (product.productUrl) window.open(product.productUrl, '_blank');
          }}
          disabled={!product.productUrl}
        >
          자세히 보기
        </button>
      </div>
    </div>
  );
}

export default function Result() {
  const navigate = useNavigate();
  const [result, setResult] = useState(null);
  const [parseError, setParseError] = useState(false);

  useEffect(() => {
    const stored = localStorage.getItem('result');
    if (!stored) {
      navigate('/', { replace: true });
      return;
    }
    try {
      const parsed = JSON.parse(stored);
      if (!parsed || !Array.isArray(parsed.products) || parsed.products.length === 0) {
        setParseError(true);
        return;
      }
      setResult(parsed);
    } catch {
      setParseError(true);
    }
  }, [navigate]);

  if (parseError) {
    return (
      <div className="page">
        <h1>결과를 불러올 수 없어요</h1>
        <p className="subtitle">분석 결과가 올바르지 않습니다.</p>
        <button className="primary" onClick={() => navigate('/search')}>
          다시 검색하기
        </button>
      </div>
    );
  }

  if (!result) return null;

  const { recommendation, products } = result;

  return (
    <div className="page">
      <h1>추천 결과</h1>

      {recommendation && (
        <div className="recommendation-summary">{recommendation}</div>
      )}

      <div className="product-list">
        {products.map((product) => (
          <ProductCard key={product.id} product={product} />
        ))}
      </div>

      <button
        className="primary"
        style={{ marginTop: 32 }}
        onClick={() => navigate('/search')}
      >
        다시 검색하기
      </button>
    </div>
  );
}
