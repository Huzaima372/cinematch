import { useCallback, useEffect, useRef, useState } from 'react'
import { AlertTriangle, Loader2, RefreshCw, X } from 'lucide-react'
import Navbar from './components/Navbar'
import Hero from './components/Hero'
import Studio from './components/Studio'
import Rail from './components/Rail'
import Catalog from './components/Catalog'
import MovieModal from './components/MovieModal'
import { api, waitForServer } from './lib/api'
import useDebounce from './lib/useDebounce'

const PAGE = 24
const scrollTo = (id) => setTimeout(() => document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 60)

export default function App() {
  const [status, setStatus] = useState('connecting') // connecting | waking | ok | error
  const [health, setHealth] = useState(null)
  const [toast, setToast] = useState('')

  const [popular, setPopular] = useState(null)
  const [topRated, setTopRated] = useState(null)
  const [genres, setGenres] = useState([])

  const [query, setQuery] = useState('')
  const debounced = useDebounce(query.trim(), 350)
  const [genre, setGenre] = useState('')
  const [sort, setSort] = useState('popular')
  const [catalog, setCatalog] = useState(null)
  const [catLoading, setCatLoading] = useState(true)
  const [moreLoading, setMoreLoading] = useState(false)

  const [mode, setMode] = useState('item')
  const [result, setResult] = useState(null)
  const [recLoading, setRecLoading] = useState(false)
  const [open, setOpen] = useState(null)
  const firstSearch = useRef(true)

  const boot = useCallback(async () => {
    setStatus('connecting')
    try {
      const h = await waitForServer(() => setStatus('waking'))
      setHealth(h); setStatus('ok')
      const [p, t, g] = await Promise.all([
        api.movies({ sort: 'popular', limit: 16 }),
        api.movies({ sort: 'rating', limit: 16 }),
        api.genres(),
      ])
      setPopular(p.items); setTopRated(t.items); setGenres(g)
    } catch (e) {
      setStatus('error'); setToast(e.message)
    }
  }, [])
  useEffect(() => { boot() }, [boot])
  useEffect(() => {
    if (!toast) return
    const t = setTimeout(() => setToast(''), 6000)
    return () => clearTimeout(t)
  }, [toast])

  // catalog: reload whenever search / genre / sort change
  useEffect(() => {
    if (status !== 'ok') return
    let live = true
    setCatLoading(true)
    api.movies({ q: debounced, genre, sort, limit: PAGE })
      .then((r) => live && setCatalog(r))
      .catch((e) => live && setToast(e.message))
      .finally(() => live && setCatLoading(false))
    return () => { live = false }
  }, [debounced, genre, sort, status])

  useEffect(() => {
    if (firstSearch.current) { firstSearch.current = false; return }
    if (debounced) scrollTo('catalog')
  }, [debounced])

  const loadMore = async () => {
    setMoreLoading(true)
    try {
      const r = await api.movies({ q: debounced, genre, sort, limit: PAGE, offset: catalog.items.length })
      setCatalog((c) => ({ ...r, items: [...c.items, ...r.items] }))
    } catch (e) { setToast(e.message) } finally { setMoreLoading(false) }
  }

  const runMovie = async (m) => {
    setMode('item'); setRecLoading(true); scrollTo('studio')
    try { setResult(await api.similar(m.movie_id, 12)) } catch (e) { setToast(e.message) } finally { setRecLoading(false) }
  }
  const runUser = async (id, k) => {
    setMode('user'); setRecLoading(true)
    try { setResult(await api.forUser(id, 12, k)) } catch (e) { setToast(e.message) } finally { setRecLoading(false) }
  }
  const featured = popular?.find((m) => m.backdrop_url) || topRated?.[1] || popular?.[0]

  return (
    <div className="app">
      <Navbar query={query} setQuery={setQuery} onSubmit={() => scrollTo('catalog')} status={status} />

      {status !== 'ok' && (
        <div className={`banner ${status}`} role="status">
          {status === 'error'
            ? <><AlertTriangle size={18} /><span>Couldn’t reach the API{api.base ? ` at ${api.base}` : ''}.</span><button className="btn ghost sm" onClick={boot}><RefreshCw size={14} />Retry</button></>
            : <><Loader2 className="spin" size={18} /><span>{status === 'waking' ? 'Waking up the server — free hosting sleeps when idle, this can take up to a minute…' : 'Connecting…'}</span></>}
        </div>
      )}

      <main>
        <Hero movie={featured} onSimilar={runMovie} onOpen={setOpen} stats={health} />
        <div className="container">
          <Studio
            mode={mode} setMode={setMode} result={result} loading={recLoading}
            onMovie={runMovie} onUser={runUser} onOpen={setOpen} range={health?.user_id_range}
          />
          <div id="trending">
            <Rail title="Most watched" subtitle="Movies with the most ratings" movies={popular} loading={!popular} onOpen={setOpen} ranked />
            <Rail title="Critically loved" subtitle="Highest Bayesian-average rating" movies={topRated} loading={!topRated} onOpen={setOpen} />
          </div>
          <Catalog
            genres={genres} genre={genre} setGenre={setGenre} sort={sort} setSort={setSort}
            query={debounced} data={catalog} loading={catLoading || status !== 'ok'} loadingMore={moreLoading}
            onMore={loadMore} onOpen={setOpen}
            onReset={() => { setQuery(''); setGenre(''); setSort('popular') }}
          />
        </div>
      </main>

      <footer className="footer">
        <div className="container footer-inner">
          <span className="brand small"><span className="brand-mark" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M8 5v14l11-7z" fill="currentColor" /></svg></span>Cine<b>Match</b></span>
          <p>Item- &amp; user-based collaborative filtering on the MovieLens 100K dataset. React · FastAPI.</p>
          {health?.posters && <p className="tmdb">Posters from TMDB. This product uses the TMDB API but is not endorsed or certified by TMDB.</p>}
        </div>
      </footer>

      {open && <MovieModal movie={open} onClose={() => setOpen(null)} onOpen={setOpen} onRecommend={runMovie} />}

      {toast && (
        <div className="toast" role="alert">
          <AlertTriangle size={17} /><span>{toast}</span>
          <button onClick={() => setToast('')} aria-label="Dismiss"><X size={16} /></button>
        </div>
      )}
    </div>
  )
}
