import { Loader2, RefreshCw, SearchX } from 'lucide-react'
import MovieCard, { CardSkeleton } from './MovieCard'

const SORTS = [['popular', 'Most rated'], ['rating', 'Top rated'], ['newest', 'Newest'], ['title', 'A–Z']]

export default function Catalog({ genres, genre, setGenre, sort, setSort, query, data, loading, loadingMore, onMore, onOpen, onReset }) {
  const items = data?.items || []
  return (
    <section className="catalog" id="catalog">
      <div className="section-head wrap">
        <div>
          <h2>{query ? `Results for “${query}”` : 'Browse the catalog'}</h2>
          <p>{data ? `${data.total.toLocaleString()} ${data.total === 1 ? 'title' : 'titles'}` : 'Loading…'}{genre ? ` in ${genre}` : ''}</p>
        </div>
        <label className="sort">
          <span>Sort</span>
          <select value={sort} onChange={(e) => setSort(e.target.value)} disabled={!!query}>
            {SORTS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
          </select>
        </label>
      </div>
      <div className="genre-bar" role="toolbar" aria-label="Filter by genre">
        <button className={`pill ${!genre ? 'on' : ''}`} onClick={() => setGenre('')}>All</button>
        {genres.map((g) => (
          <button key={g} className={`pill ${genre === g ? 'on' : ''}`} onClick={() => setGenre(genre === g ? '' : g)}>{g}</button>
        ))}
      </div>
      <div className="grid">
        {loading
          ? Array.from({ length: 12 }, (_, i) => <CardSkeleton key={i} />)
          : items.map((m) => <MovieCard key={m.movie_id} movie={m} onOpen={onOpen} />)}
      </div>
      {!loading && data && !items.length && (
        <div className="empty">
          <SearchX size={34} />
          <h3>No movies found</h3>
          <p>Try a different title or genre.</p>
          <button className="btn ghost" onClick={onReset}><RefreshCw size={16} />Reset filters</button>
        </div>
      )}
      {!loading && data && items.length < data.total && (
        <div className="center">
          <button className="btn ghost wide" onClick={onMore} disabled={loadingMore}>
            {loadingMore && <Loader2 className="spin" size={16} />}Load more
          </button>
        </div>
      )}
    </section>
  )
}
