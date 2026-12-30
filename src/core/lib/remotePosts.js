// Fetch DB-published blog posts from the public /api/posts endpoint. Safe to
// call anywhere: returns empty lists on the server (no fetch), on network error, or when
// no database is configured (the endpoint returns an empty list). The caller
// merges the result with the static POSTS via mergePosts().
export async function fetchRemotePosts() {
  const none = { posts: [], hidden: [] };
  if (typeof fetch === 'undefined') return none;
  try {
    const res = await fetch('/api/posts', { headers: { accept: 'application/json' } });
    if (!res.ok) return none;
    const data = await res.json();
    return {
      posts: Array.isArray(data?.posts) ? data.posts : [],
      hidden: Array.isArray(data?.hidden) ? data.hidden : [],
    };
  } catch {
    return none;
  }
}
