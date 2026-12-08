import { useRef } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import MovieCard, { CardSkeleton } from './MovieCard'

export default function Rail({ title, subtitle, movies, loading, onOpen, ranked }) {
  const ref = useRef(null)
  const scroll = (dir) => ref.current?.scrollBy({ left: dir * ref.current.clientWidth * 0.85, behavior: 'smooth' })
  if (!loading && !movies?.length) return null
  return (
    <section className="rail">
      <div className="section-head">
        <div>
          <h2>{title}</h2>
          {subtitle && <p>{subtitle}</p>}
        </div>
        <div className="rail-arrows">
          <button className="icon-btn" onClick={() => scroll(-1)} aria-label="Scroll left"><ChevronLeft size={18} /></button>
          <button className="icon-btn" onClick={() => scroll(1)} aria-label="Scroll right"><ChevronRight size={18} /></button>
        </div>
      </div>
      <div className="rail-track" ref={ref}>
        {loading
          ? Array.from({ length: 8 }, (_, i) => <CardSkeleton key={i} />)
          : movies.map((m, i) => <MovieCard key={m.movie_id} movie={m} onOpen={onOpen} rank={ranked ? i + 1 : undefined} />)}
      </div>
    </section>
  )
}
