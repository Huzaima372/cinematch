import { Info, Sparkles, Star } from 'lucide-react'
import Poster from './Poster'

export default function Hero({ movie, onSimilar, onOpen, stats }) {
  return (
    <section className="hero" id="top">
      {movie?.backdrop_url && <img className="hero-bg" src={movie.backdrop_url} alt="" />}
      <div className="hero-glow" aria-hidden="true" />
      <div className="container hero-inner">
        <div className="hero-copy">
          <span className="eyebrow"><Sparkles size={14} /> Collaborative filtering · MovieLens</span>
          <h1>Find your next<br /><span>favorite movie.</span></h1>
          <p className="lead">
            Pick a film you love or a viewer profile, and CineMatch finds what people with the same taste rated highly.
          </p>
          {stats && (
            <dl className="hero-stats">
              <div><dt>{stats.movies.toLocaleString()}</dt><dd>movies</dd></div>
              <div><dt>{stats.users.toLocaleString()}</dt><dd>viewers</dd></div>
              <div><dt>{(stats.ratings / 1000).toFixed(0)}K</dt><dd>ratings</dd></div>
            </dl>
          )}
        </div>
        {movie ? (
          <div className="hero-feature">
            <button className="hero-poster" onClick={() => onOpen(movie)} aria-label={`Open ${movie.title}`}>
              <Poster movie={movie} size="lg" />
            </button>
            <div className="hero-feature-info">
              <span className="tag">Featured</span>
              <h2>{movie.title}</h2>
              <div className="meta-row">
                {movie.year && <span>{movie.year}</span>}
                {movie.rating_avg != null && <span className="star"><Star size={13} fill="currentColor" />{movie.rating_avg.toFixed(1)}</span>}
                <span>{movie.genres.slice(0, 2).join(' · ')}</span>
              </div>
              <div className="btn-row">
                <button className="btn primary" onClick={() => onSimilar(movie)}><Sparkles size={16} />More like this</button>
                <button className="btn ghost" onClick={() => onOpen(movie)}><Info size={16} />Details</button>
              </div>
            </div>
          </div>
        ) : (
          <div className="hero-feature"><div className="hero-poster skeleton" /></div>
        )}
      </div>
    </section>
  )
}
