// Express 서버 진입점 — 라우트 등록 및 미들웨어 설정
import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import recommendRouter from './routes/recommend.js';
import crawlRouter from './routes/crawl.js';
import imageProxyRouter from './routes/imageProxy.js';
import feedbackRouter from './routes/feedback.js';

dotenv.config();

const app = express();
const PORT = process.env.PORT || 4000;

const allowedOrigins = [
  'http://localhost:5173',
  'https://kiwoong-20250522.vercel.app',
  process.env.CLIENT_URL,
].filter(Boolean);

app.use(cors({
  origin: allowedOrigins,
  methods: ['GET', 'POST'],
  credentials: true,
}));
app.use(express.json());

app.get('/', (req, res) => {
  res.json({ status: 'ok', message: 'AI Shopping Assistant API' });
});

app.use('/api/recommend', recommendRouter);
app.use('/api/crawl', crawlRouter);
app.use('/api/image-proxy', imageProxyRouter);
app.use('/api/feedback', feedbackRouter);

app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
});
