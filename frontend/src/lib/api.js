const BASE = (import.meta.env.VITE_API_URL || '').replace(/\/+$/, '')

async function get(path, { timeout = 20000, signal } = {}) {
  const ctrl = new AbortController()
  const timer = setTimeout(() => ctrl.abort(), timeout)
  signal?.addEventListener('abort', () => ctrl.abort())
  try {
    const res = await fetch(BASE + path, { signal: ctrl.signal })
    if (!res.ok) {
      let msg = `Request failed (${res.status})`
      try { msg = (await res.json()).detail || msg } catch { /* not json */ }
      throw new Error(msg)
    }
    return await res.json()
  } catch (e) {
    if (e.name === 'AbortError') throw new Error(signal?.aborted ? 'cancelled' : 'The server took too long to respond.')
    if (e instanceof TypeError) throw new Error('Cannot reach the recommendation server.')
    throw e
  } finally {
    clearTimeout(timer)
  }
}

const qs = (o) =>
  new URLSearchParams(Object.entries(o).filter(([, v]) => v !== undefined && v !== null && v !== '')).toString()

export const api = {
  base: BASE,
  health: (opts) => get('/api/health', opts),
  genres: () => get('/api/genres'),
  movies: (params = {}, opts) => get(`/api/movies?${qs(params)}`, opts),
  movie: (id) => get(`/api/movies/${id}`),
  similar: (movieId, topN = 12) => get(`/api/recommend/movie?${qs({ movie_id: movieId, top_n: topN })}`),
  forUser: (userId, topN = 12, k = 10) =>
    get(`/api/recommend/user?${qs({ user_id: userId, top_n: topN, k_neighbors: k })}`),
}

/** Free hosting tiers sleep when idle. Keep pinging /health until it answers. */
export async function waitForServer(onWaiting, tries = 12) {
  for (let i = 0; i < tries; i++) {
    try {
      return await api.health({ timeout: i === 0 ? 8000 : 15000 })
    } catch (e) {
      if (i === tries - 1) throw e
      onWaiting?.(i + 1)
      await new Promise((r) => setTimeout(r, 4000))
    }
  }
}
