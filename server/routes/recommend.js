// /api/recommend — 체형 프로필 + 쿼리 + 상품 목록을 받아 GPT 분석 결과 반환
import express from 'express';
import { analyzeProducts } from '../services/gpt.js';

const router = express.Router();

router.post('/', async (req, res) => {
  const { profile, query, products } = req.body;

  if (!profile || !query || !Array.isArray(products) || products.length === 0) {
    return res.status(400).json({ error: 'profile, query, products are required' });
  }

  try {
    const result = await analyzeProducts(profile, query, products);
    res.json(result);
  } catch (err) {
    console.error('[recommend]', err);
    res.status(500).json({ error: 'Failed to analyze products' });
  }
});

export default router;
