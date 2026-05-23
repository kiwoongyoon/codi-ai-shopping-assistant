// /api/crawl — 검색어를 받아 상품 목록 반환
import express from 'express';
import { searchProducts } from '../services/crawler.js';

const router = express.Router();

router.post('/', async (req, res) => {
  const { query } = req.body;

  if (!query) {
    return res.status(400).json({ error: 'query is required' });
  }

  try {
    const products = await searchProducts(query);
    res.json({ products });
  } catch (err) {
    console.error('[crawl]', err);
    res.status(500).json({ error: 'Failed to crawl products' });
  }
});

export default router;
