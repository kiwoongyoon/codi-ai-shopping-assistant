# AI 쇼핑 비서

한국 35-50세 여성 소비자의 쇼핑 페인포인트를 해결하는 AI 추천 서비스.
사용자가 자연어로 원하는 옷을 입력하면, 크롤링한 상품을 ChatGPT가 체형 맥락에 맞게 분석해서 추천합니다.

## 실행 방법

```bash
# 1. 환경 변수 설정
cp .env.example server/.env
# server/.env에 OPENAI_API_KEY 입력

# 2. 서버 의존성 설치 및 실행
cd server && npm install && npm run dev

# 3. 클라이언트 의존성 설치 및 실행 (별도 터미널)
cd client && npm install && npm run dev
```

- 클라이언트: http://localhost:5173
- 서버: http://localhost:4000

## 구조

```
client/   React + Vite 프론트엔드
server/   Node.js + Express 백엔드
  routes/    API 엔드포인트
  services/  크롤러 / GPT 서비스
```

## 구현 설명

<!-- 과제 완료 후 작성 -->
