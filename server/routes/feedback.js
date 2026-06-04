import express from 'express';
import { mkdir, appendFile } from 'node:fs/promises';
import path from 'node:path';

const router = express.Router();
const feedbackDir = path.join(process.cwd(), 'data');
const feedbackFile = path.join(feedbackDir, 'feedback-log.jsonl');

router.post('/', async (req, res) => {
  const { query, recommendation, selectedProductId, rating, reason, profile, createdAt } = req.body;

  if (!query || !rating) {
    return res.status(400).json({ error: 'query and rating are required' });
  }

  const feedbackEntry = {
    query,
    recommendation: recommendation || '',
    selectedProductId: selectedProductId || '',
    rating,
    reason: reason || '',
    profile: profile || {},
    createdAt: createdAt || new Date().toISOString(),
  };

  try {
    await mkdir(feedbackDir, { recursive: true });
    await appendFile(feedbackFile, `${JSON.stringify(feedbackEntry)}\n`, 'utf8');
    res.status(201).json({ ok: true });
  } catch (err) {
    console.error('[feedback]', err);
    res.status(500).json({ error: 'Failed to save feedback' });
  }
});

export default router;
