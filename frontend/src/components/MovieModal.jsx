import { useEffect, useState } from 'react'
import { Sparkles, Star, Users, X } from 'lucide-react'
import { api } from '../lib/api'
import Poster from './Poster'

export default function MovieModal({ movie, onClose, onOpen, onRecommend }) {
  const [full, setFull] = useState(movie)
  const [similar, setSimilar] = useState(null)

  useEffect(() => {
    setFull(movie); setSimilar(null)
    let live = true
    api.movie(movie.movie_id).then((m) => live && setFull((p) => ({ ...p, ...m }))).catch(() => {})
    api.similar(movie.movie_id, 6).then((r) => live && setSimilar(r.recommendations)).catch(() => live && setSimilar([]))
    return () => { live = false }
  }, [movie])

  useEffect(() => {
    const k = (e) => e.key === 'Escape' && onClose()
    document.addEventListener('keydown', k)
    document.body.classList.add('lock')
    return () => { document.removeEventListener('keydown', k); document.body.classList.remove('lock') }
  }, [onClose])

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal" role="dialog" aria-modal="true" aria-label={full.title} onClick={(e) => e.stopPropagation()}>
        {full.backdrop_url && <img className="modal-bg" src={full.backdrop_url} alt="" />}
        <button className="icon-btn modal-close" onClick={onClose} aria-label="Close"><X size={20} /></button>
        <div className="modal-main">
          <div className="modal-poster"><Poster movie={full} size="lg" /></div>
          <div className="modal-info">
            <h2>{full.title}</h2>
            {full.alt_title && <p className="alt">{full.alt_title}</p>}
            <div className="meta-row">
              {full.year && <span>{full.year}</span>}
              {full.rating_avg != null && <span className="star"><Star size={14} fill="currentColor" />{full.rating_avg.toFixed(2)}</span>}
              <span><Users size={14} />{full.rating_count} ratings</span>
            </div>
            <div className="chips">{full.genres.map((g) => <span key={g} className="chip static">{g}</span>)}</div>
            {full.overview && <p className="overview">{full.overview}</p>}
            <button className="btn primary" onClick={() => { onRecommend(full); onClose() }}><Sparkles size={16} />Get full recommendations</button>
          </div>
        </div>
        <div className="modal-similar">
          <h4>More like this</h4>
          <div className="mini-grid">
            {similar === null
              ? Array.from({ length: 6 }, (_, i) => <div key={i} className="mini skeleton" />)
              : similar.map((m) => (
                <button key={m.movie_id} className="mini" onClick={() => onOpen(m)} title={m.title}>
                  <Poster movie={m} size="sm" />
                  <span className="mini-score">{Math.round(m.score * 100)}%</span>
                </button>
              ))}
          </div>
        </div>
      </div>
    </div>
  )
}
