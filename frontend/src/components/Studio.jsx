import { useEffect, useRef, useState } from 'react'
import { Dice5, Film, Loader2, Search, Sparkles, Users } from 'lucide-react'
import { api } from '../lib/api'
import useDebounce from '../lib/useDebounce'
import MovieCard, { CardSkeleton } from './MovieCard'
import Poster from './Poster'

function MoviePicker({ onPick, disabled }) {
  const [text, setText] = useState('')
  const [items, setItems] = useState([])
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState(0)
  const q = useDebounce(text, 200)
  const box = useRef(null)

  useEffect(() => {
    if (!q.trim()) { setItems([]); return }
    const ctrl = new AbortController()
    api.movies({ q, limit: 7, art: false }, { signal: ctrl.signal })
      .then((r) => { setItems(r.items); setActive(0) })
      .catch(() => {})
    return () => ctrl.abort()
  }, [q])

  useEffect(() => {
    const close = (e) => { if (!box.current?.contains(e.target)) setOpen(false) }
    document.addEventListener('pointerdown', close)
    return () => document.removeEventListener('pointerdown', close)
  }, [])

  const choose = (m) => { setText(m.title); setOpen(false); onPick(m) }
  const keys = (e) => {
    if (!items.length) return
    if (e.key === 'ArrowDown') { e.preventDefault(); setOpen(true); setActive((a) => (a + 1) % items.length) }
    if (e.key === 'ArrowUp') { e.preventDefault(); setActive((a) => (a - 1 + items.length) % items.length) }
    if (e.key === 'Escape') setOpen(false)
  }

  return (
    <form
      className="studio-form"
      onSubmit={(e) => { e.preventDefault(); if (items[active]) choose(items[active]) }}
      ref={box}
    >
      <div className="field combo">
        <Search size={18} aria-hidden="true" />
        <input
          value={text}
          onChange={(e) => { setText(e.target.value); setOpen(true) }}
          onFocus={() => setOpen(true)}
          onKeyDown={keys}
          placeholder="Type a movie you like, e.g. Star Wars"
          aria-label="Movie title"
          aria-autocomplete="list"
          aria-expanded={open && items.length > 0}
          role="combobox"
        />
        {open && items.length > 0 && (
          <ul className="combo-list" role="listbox">
            {items.map((m, i) => (
              <li key={m.movie_id} role="option" aria-selected={i === active}>
                <button type="button" className={i === active ? 'active' : ''} onMouseEnter={() => setActive(i)} onClick={() => choose(m)}>
                  <span>{m.title}</span>
                  <small>{m.year} · {m.genres.slice(0, 2).join(', ')}</small>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
      <button className="btn primary" disabled={disabled || !items.length}>
        {disabled ? <Loader2 className="spin" size={17} /> : <Sparkles size={16} />}Recommend
      </button>
    </form>
  )
}

function UserPicker({ onPick, disabled, range }) {
  const [id, setId] = useState('')
  const [k, setK] = useState(10)
  const [min, max] = range || [1, 943]
  const random = () => {
    const v = Math.floor(min + Math.random() * (max - min + 1))
    setId(String(v)); onPick(v, k)
  }
  return (
    <form className="studio-form" onSubmit={(e) => { e.preventDefault(); if (id) onPick(Number(id), k) }}>
      <div className="field">
        <Users size={18} aria-hidden="true" />
        <input
          type="number" inputMode="numeric" min={min} max={max}
          value={id} onChange={(e) => setId(e.target.value)}
          placeholder={`Viewer ID (${min}–${max})`} aria-label="Viewer ID"
        />
      </div>
      <label className="field select">
        <span>Neighbours</span>
        <select value={k} onChange={(e) => setK(Number(e.target.value))} aria-label="Number of similar viewers">
          {[5, 10, 20, 50].map((n) => <option key={n} value={n}>{n}</option>)}
        </select>
      </label>
      <button type="button" className="btn ghost" onClick={random} disabled={disabled}><Dice5 size={16} />Random</button>
      <button className="btn primary" disabled={disabled || !id}>
        {disabled ? <Loader2 className="spin" size={17} /> : <Sparkles size={16} />}Personalize
      </button>
    </form>
  )
}

export default function Studio({ mode, setMode, result, loading, onMovie, onUser, onOpen, range }) {
  return (
    <section className="studio" id="studio">
      <div className="studio-panel">
        <div className="studio-top">
          <div>
            <h2>Recommendation studio</h2>
            <p>Two models from the notebook: movie-to-movie similarity, or taste-matching with similar viewers.</p>
          </div>
          <div className="segmented" role="tablist">
            <button role="tab" aria-selected={mode === 'item'} className={mode === 'item' ? 'on' : ''} onClick={() => setMode('item')}><Film size={16} />By movie</button>
            <button role="tab" aria-selected={mode === 'user'} className={mode === 'user' ? 'on' : ''} onClick={() => setMode('user')}><Users size={16} />By viewer</button>
          </div>
        </div>
        {mode === 'item'
          ? <MoviePicker onPick={onMovie} disabled={loading} />
          : <UserPicker onPick={onUser} disabled={loading} range={range} />}
      </div>

      {(loading || result) && (
        <div className="results" aria-live="polite">
          {result?.mode === 'item-based' && !loading && (
            <div className="results-head">
              <div className="seed-thumb"><Poster movie={result.seed} size="sm" /></div>
              <div>
                <span className="kicker">Because you liked</span>
                <h3>{result.seed.title} <small>{result.seed.year}</small></h3>
                <p>Item-based cosine similarity over 943 viewers’ ratings.</p>
              </div>
            </div>
          )}
          {result?.mode === 'user-based' && !loading && (
            <div className="results-head user">
              <div>
                <span className="kicker">Picked for viewer #{result.profile.user_id}</span>
                <h3>{result.profile.ratings} ratings · avg {result.profile.average}★</h3>
                <p>Top-rated by this viewer:</p>
                <div className="chips">
                  {result.profile.favorites.map((f) => (
                    <button key={f.movie_id} className="chip" onClick={() => onOpen(f)}>{f.title} <b>{f.user_rating}★</b></button>
                  ))}
                </div>
              </div>
            </div>
          )}
          <div className="grid">
            {loading
              ? Array.from({ length: 12 }, (_, i) => <CardSkeleton key={i} />)
              : result.recommendations.map((m, i) => <MovieCard key={m.movie_id} movie={m} onOpen={onOpen} rank={i + 1} />)}
          </div>
          {!loading && result && !result.recommendations.length && <p className="muted">No new movies to recommend for this selection.</p>}
        </div>
      )}
    </section>
  )
}
