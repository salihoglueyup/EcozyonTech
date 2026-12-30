import { handleJobs } from './_lib/db/jobs.db.js';

// Vercel serverless function — public, read-only jobs API.
export default async function handler(req, res) {
  const { status, body, headers = {} } = await handleJobs(req.method, process.env);
  for (const [name, value] of Object.entries(headers)) res.setHeader(name, value);
  res.status(status).json(body);
}
