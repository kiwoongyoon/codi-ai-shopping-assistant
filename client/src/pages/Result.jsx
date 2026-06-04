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

function buildShareText(result, topProduct) {
  return [
    '[Codi 추천 리포트]',
    `검색 요청: ${result.query}`,
    `추천 요약: ${result.recommendation || '추천 요약 없음'}`,
    `1순위 상품: ${topProduct?.name || '없음'}`,
    `핵심 이유: ${topProduct?.matchPoint || topProduct?.summary || '설명 없음'}`,
    `적합도: ${topProduct?.fitScore || 0}%`,
  ].join('\n');
}

function ProfileSnapshot({ profile, query, generatedAt, shoppingFocus }) {
  const concernText = profile?.concerns?.length ? profile.concerns.join(', ') : '특이사항 없음';
  const generatedLabel = generatedAt
    ? new Date(generatedAt).toLocaleString('ko-KR', { hour12: false })
    : '';

  return (
    <section className="insight-panel">
      <div className="panel-header">
        <h2>이번 추천이 본 기준</h2>
        {generatedLabel && <span>{generatedLabel} 생성</span>}
      </div>
      <div className="snapshot-grid">
        <div className="snapshot-card">
          <strong>사용자 프로필</strong>
          <p>{profile?.height}cm · {profile?.weight}kg · {profile?.size}</p>
          <p>{concernText}</p>
        </div>
        <div className="snapshot-card">
          <strong>검색 요청</strong>
          <p>{query}</p>
        </div>
      </div>
      <div className="focus-grid">
        <div className="focus-item">
          <span>상황</span>
          <strong>{shoppingFocus?.occasion || '일상 활용도 중심'}</strong>
        </div>
        <div className="focus-item">
          <span>스타일</span>
          <strong>{shoppingFocus?.style || '편안하고 실용적인 무드'}</strong>
        </div>
        <div className="focus-item">
          <span>예산 해석</span>
          <strong>{shoppingFocus?.budgetNote || '명시된 예산 없음'}</strong>
        </div>
        <div className="focus-item">
          <span>우선 기준</span>
          <strong>{shoppingFocus?.priority || '전체 균형을 우선 반영'}</strong>
        </div>
      </div>
    </section>
  );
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

        {product.matchPoint && (
          <div className="match-point">핵심 추천 이유: {product.matchPoint}</div>
        )}

        {Array.isArray(product.strengths) && product.strengths.length > 0 && (
          <div className="strength-list">
            {product.strengths.map((strength) => (
              <span key={strength} className="strength-chip">{strength}</span>
            ))}
          </div>
        )}

        {product.caution && (
          <div className="product-caution">⚠ {product.caution}</div>
        )}

        <div className="divider" />

        {product.productUrl && (
          <a
            className="link-btn"
            href={product.productUrl}
            target="_blank"
            rel="noopener noreferrer"
          >
            쇼핑몰에서 보기
          </a>
        )}
      </div>
    </div>
  );
}

function TopPickPanel({ result, topProduct }) {
  const [copyStatus, setCopyStatus] = useState('idle');
  const fitScore = Math.min(100, Math.max(0, Number(topProduct?.fitScore) || 0));

  async function handleCopySummary() {
    try {
      await navigator.clipboard.writeText(buildShareText(result, topProduct));
      setCopyStatus('done');
      window.setTimeout(() => setCopyStatus('idle'), 1800);
    } catch (err) {
      console.error('[clipboard]', err);
      setCopyStatus('error');
      window.setTimeout(() => setCopyStatus('idle'), 1800);
    }
  }

  return (
    <section className="top-pick-panel">
      <div className="top-pick-copy">
        <span className="top-pick-label">Top Pick</span>
        <h2>{topProduct?.name || '가장 잘 맞는 추천 상품'}</h2>
        <p>{topProduct?.summary || '이번 검색에서 가장 안정적으로 맞는 후보입니다.'}</p>
        <div className="top-pick-stats">
          <div>
            <strong>{fitScore}%</strong>
            <span>적합도</span>
          </div>
          <div>
            <strong>{topProduct?.brand || '브랜드 정보 없음'}</strong>
            <span>브랜드</span>
          </div>
          <div>
            <strong>{(Number(topProduct?.price) || 0).toLocaleString()}원</strong>
            <span>가격</span>
          </div>
        </div>
        <div className="top-pick-actions">
          <button type="button" className="secondary-btn" onClick={handleCopySummary}>
            추천 요약 복사
          </button>
          {topProduct?.productUrl && (
            <a
              className="secondary-btn ghost"
              href={topProduct.productUrl}
              target="_blank"
              rel="noopener noreferrer"
            >
              1순위 상품 보기
            </a>
          )}
        </div>
        {copyStatus === 'done' && (
          <p className="mini-status success">추천 요약을 복사했습니다.</p>
        )}
        {copyStatus === 'error' && (
          <p className="mini-status error">복사에 실패했습니다.</p>
        )}
      </div>
    </section>
  );
}

function FeedbackPanel({ result }) {
  const [rating, setRating] = useState('');
  const [reason, setReason] = useState('');
  const [status, setStatus] = useState('idle');

  async function submitFeedback(selectedRating) {
    const selectedProduct = result.products.find((product) => product.isRecommended);
    setRating(selectedRating);
    setStatus('submitting');

    try {
      const response = await fetch(`${API_BASE}/api/feedback`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          query: result.query,
          recommendation: result.recommendation,
          selectedProductId: selectedProduct?.id || '',
          rating: selectedRating,
          reason,
          profile: result.profile,
          createdAt: new Date().toISOString(),
        }),
      });

      if (!response.ok) {
        throw new Error('feedback failed');
      }

      setStatus('done');
    } catch (err) {
      console.error('[feedback]', err);
      setStatus('error');
    }
  }

  return (
    <section className="feedback-panel">
      <div className="panel-header">
        <h2>추천 만족도 기록</h2>
        <span>발표용 사용자 피드백 수집 포인트</span>
      </div>
      <p className="feedback-copy">
        이 결과가 마음에 드는지 간단히 남기면, 이후 추천 정확도 개선 실험에 활용할 수 있습니다.
      </p>
      <div className="feedback-actions">
        <button
          type="button"
          className={`feedback-btn ${rating === 'like' ? 'selected' : ''}`}
          disabled={status === 'submitting' || status === 'done'}
          onClick={() => submitFeedback('like')}
        >
          👍 만족해요
        </button>
        <button
          type="button"
          className={`feedback-btn ${rating === 'dislike' ? 'selected' : ''}`}
          disabled={status === 'submitting' || status === 'done'}
          onClick={() => submitFeedback('dislike')}
        >
          👎 아쉬워요
        </button>
      </div>
      <textarea
        rows={3}
        className="feedback-note"
        placeholder="왜 그렇게 느꼈는지 짧게 적어두면 발표 때 개선 방향 설명에 도움이 됩니다."
        value={reason}
        onChange={(e) => setReason(e.target.value)}
        disabled={status === 'done'}
      />
      {status === 'done' && (
        <p className="feedback-status success">피드백이 저장되었습니다.</p>
      )}
      {status === 'error' && (
        <p className="feedback-status error">피드백 저장에 실패했습니다. 서버 상태를 확인해주세요.</p>
      )}
    </section>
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

  const { recommendation, products, profile, query, generatedAt, shoppingFocus } = result;
  const topProduct = products.find((product) => product.isRecommended) || products[0];

  return (
    <div className="page">
      <div className="logo">Codi</div>

      <ProfileSnapshot
        profile={profile}
        query={query}
        generatedAt={generatedAt}
        shoppingFocus={shoppingFocus}
      />

      {recommendation && (
        <div className="recommendation-summary">{recommendation}</div>
      )}

      <TopPickPanel result={result} topProduct={topProduct} />

      <div className="product-list">
        {products.map((product) => (
          <ProductCard key={product.id} product={product} />
        ))}
      </div>

      <FeedbackPanel result={result} />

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
