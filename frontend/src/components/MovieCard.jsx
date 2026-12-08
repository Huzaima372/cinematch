import { Star } from 'lucide-react'
import Poster from './Poster'

export function scoreLabel(movie) {
  if (movie.predicted_rating != null) return { text: `${movie.predicted_rating.toFixed(1)} predicted`, kind: 'pred' }
  if (movie.score != null) return { text: `${Math.round(movie.score * 100)}% match`, kind: 'match' }
  return null
}

export default function MovieCard({ movie, onOpen, rank }) {
  const label = scoreLabel(movie)
  return (
    <button className="card" onClick={() => onOpen(movie)} title={movie.title}>
      <div className="card-poster">
        <Poster movie={movie} />
        {rank && <span className="card-rank">{rank}</span>}
        {label && <span className={`card-badge ${label.kind}`}>{label.text}</span>}
      </div>
      <div className="card-body">
        <h3>{movie.title}</h3>
        <div className="card-meta">
          <span>{movie.year || '—'}</span>
          {movie.rating_avg != null && (
            <span className="card-rating"><Star size={12} fill="currentColor" />{movie.rating_avg.toFixed(1)}</span>
          )}
        </div>
      </div>
    </button>
  )
}

export function CardSkeleton() {
  return (
    <div className="card skeleton-card" aria-hidden="true">
      <div className="card-poster skeleton" />
      <div className="skeleton line" />
      <div className="skeleton line short" />
    </div>
  )
}
