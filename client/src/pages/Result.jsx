// 결과 페이지 — GPT 분석 결과를 상품 카드 리스트로 표시
import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';

const FALLBACK_IMAGE = 'https://placehold.co/300x400?text=No+Image';
const API_BASE = import.meta.env.VITE_API_URL || '';

function proxyImage(url) {
  if (!url || url.startsWith('https://placehold.co')) return url;
  return `${API_BASE}/api/image-proxy?url=${encodeURIComponent(url)}`;
}

function getFitClass(score) {
  if (score >= 90) return 'high';
  if (score >= 70) return 'mid';
  return 'low';
}

function ProductCard({ product }) {
  const price = Number(product.price) || 0;
  const fitScore = Math.min(100, Math.max(0, Number(product.fitScore) || 0));
  const fitClass = getFitClass(fitScore);

  return (
    <div className={`product-card ${product.isRecommended ? 'recommended' : ''}`}>
      {product.isRecommended && (
        <div className="badge-wrap">
          <span className="badge">✨ AI 추천</span>
        </div>
      )}

      <img
        src={proxyImage(product.imageUrl) || FALLBACK_IMAGE}
        alt={product.name}
        onError={(e) => {
          if (e.target.src !== FALLBACK_IMAGE) e.target.src = FALLBACK_IMAGE;
        }}
      />

      <div className="card-body">
        <div className="product-meta">{product.brand}</div>
        <div className="product-name">{product.name}</div>
        <div className="product-price">{price.toLocaleString()}원</div>

        <div className="fit-score">
          <span className="fit-label">적합도</span>
          <div className="bar-bg">
            <div className={`bar-fill ${fitClass}`} style={{ width: `${fitScore}%` }} />
          </div>
          <span className={`score-label ${fitClass}`}>{fitScore}%</span>
        </div>

        {product.summary && (
          <div className="product-summary">{product.summary}</div>
        )}
        {product.caution && (
          <div className="product-caution">⚠ {product.caution}</div>
        )}

        <div className="divider" />

        <button
          className="link-btn"
          onClick={() => {
            if (product.productUrl) window.open(product.productUrl, '_blank');
          }}
          disabled={!product.productUrl}
        >
          무신사에서 보기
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
        <div className="logo">Codi</div>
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
      <div className="logo">Codi</div>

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
        style={{ marginTop: 28 }}
        onClick={() => navigate('/search')}
      >
        다시 검색하기
      </button>
    </div>
  );
}
