import { handleJobs } from './_lib/db/jobs.db.js';

// Vercel serverless function — public, read-only jobs API.
export default async function handler(req, res) {
  const { status, body } = await handleJobs(req.method, process.env);
  res.status(status).json(body);
}
