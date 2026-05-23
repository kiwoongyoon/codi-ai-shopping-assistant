// 스타일 프로필 입력 페이지 — 키/몸무게/사이즈/신경 쓰이는 부위 수집
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';

const CONCERN_OPTIONS = ['복부', '허리', '허벅지', '어깨', '팔'];
const SIZE_OPTIONS = ['XS', 'S', 'M', 'L', 'XL'];

export default function Onboarding() {
  const navigate = useNavigate();
  const [form, setForm] = useState({
    height: '',
    weight: '',
    size: 'M',
    concerns: [],
  });

  function handleConcernToggle(concern) {
    setForm((prev) => ({
      ...prev,
      concerns: prev.concerns.includes(concern)
        ? prev.concerns.filter((c) => c !== concern)
        : [...prev.concerns, concern],
    }));
  }

  function handleSubmit(e) {
    e.preventDefault();
    localStorage.setItem('profile', JSON.stringify(form));
    navigate('/search');
  }

  const isValid = form.height && form.weight;

  return (
    <div className="page">
      <h1>내 스타일 설정</h1>
      <p className="subtitle">나에게 맞는 옷을 찾기 위해 간단한 정보를 알려주세요.</p>

      <form onSubmit={handleSubmit}>
        <div className="form-group">
          <label>키 (cm)</label>
          <input
            type="number"
            placeholder="예: 163"
            value={form.height}
            onChange={(e) => setForm({ ...form, height: e.target.value })}
          />
        </div>

        <div className="form-group">
          <label>몸무게 (kg)</label>
          <input
            type="number"
            placeholder="예: 57"
            value={form.weight}
            onChange={(e) => setForm({ ...form, weight: e.target.value })}
          />
        </div>

        <div className="form-group">
          <label>평소 사이즈</label>
          <select
            value={form.size}
            onChange={(e) => setForm({ ...form, size: e.target.value })}
          >
            {SIZE_OPTIONS.map((s) => (
              <option key={s} value={s}>{s}</option>
            ))}
          </select>
        </div>

        <div className="form-group">
          <label>신경 쓰이는 부위 (복수 선택)</label>
          <div className="checkbox-group">
            {CONCERN_OPTIONS.map((concern) => (
              <label key={concern}>
                <input
                  type="checkbox"
                  checked={form.concerns.includes(concern)}
                  onChange={() => handleConcernToggle(concern)}
                />
                {concern}
              </label>
            ))}
          </div>
        </div>

        <button type="submit" className="primary" disabled={!isValid}>
          옷 찾으러 가기
        </button>
      </form>
    </div>
  );
}
