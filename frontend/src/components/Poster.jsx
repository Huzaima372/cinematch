import { useState } from 'react'

const PALETTES = [
  ['#ff3b4a', '#5b1020'], ['#ff8a3d', '#4a1d0b'], ['#f7c948', '#3f2d05'], ['#3ddc97', '#0b3826'],
  ['#38bdf8', '#0b2a40'], ['#818cf8', '#1e1b4b'], ['#e879f9', '#3b0a3f'], ['#fb7185', '#3f0d18'],
]

/** Real TMDB poster when available, otherwise a generated title card. */
export default function Poster({ movie, size = 'md', className = '' }) {
  const [failed, setFailed] = useState(false)
  if (movie.poster_url && !failed) {
    return (
      <img
        className={`poster ${className}`}
        src={movie.poster_url}
        alt={`${movie.title} poster`}
        loading="lazy"
        onError={() => setFailed(true)}
      />
    )
  }
  const [a, b] = PALETTES[movie.movie_id % PALETTES.length]
  const angle = (movie.movie_id * 37) % 360
  return (
    <div
      className={`poster poster-art poster-${size} ${className}`}
      style={{ '--pa': a, '--pb': b, '--ang': `${angle}deg` }}
      role="img"
      aria-label={`${movie.title} poster`}
    >
      <span className="poster-art-genre">{movie.genres?.[0] || 'Film'}</span>
      <span className="poster-art-title">{movie.title}</span>
      {movie.year && <span className="poster-art-year">{movie.year}</span>}
    </div>
  )
}
