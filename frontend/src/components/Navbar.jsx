import { useEffect, useState } from 'react'
import { Search, X } from 'lucide-react'

export default function Navbar({ query, setQuery, onSubmit, status }) {
  const [scrolled, setScrolled] = useState(false)
  const [open, setOpen] = useState(false)
  useEffect(() => {
    const f = () => setScrolled(window.scrollY > 10)
    f()
    window.addEventListener('scroll', f, { passive: true })
    return () => window.removeEventListener('scroll', f)
  }, [])
  const go = (id) => document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' })
  return (
    <header className={`nav ${scrolled ? 'scrolled' : ''} ${open ? 'search-open' : ''}`}>
      <div className="nav-inner">
        <a className="brand" href="#top" aria-label="CineMatch home">
          <span className="brand-mark" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M8 5v14l11-7z" fill="currentColor" /></svg></span>
          <span>Cine<b>Match</b></span>
        </a>
        <nav className="nav-links" aria-label="Sections">
          <button onClick={() => go('studio')}>For you</button>
          <button onClick={() => go('trending')}>Trending</button>
          <button onClick={() => go('catalog')}>Browse</button>
        </nav>
        <form
          className="nav-search"
          role="search"
          onSubmit={(e) => { e.preventDefault(); onSubmit(); setOpen(false) }}
        >
          <Search size={17} aria-hidden="true" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search 1,600+ movies"
            aria-label="Search movies"
          />
          {query && <button type="button" className="clear" onClick={() => setQuery('')} aria-label="Clear search"><X size={15} /></button>}
        </form>
        <span className={`status-dot ${status}`} title={`Server: ${status}`} />
        <button className="icon-btn nav-search-toggle" onClick={() => setOpen((o) => !o)} aria-label={open ? 'Close search' : 'Open search'}>
          {open ? <X size={19} /> : <Search size={19} />}
        </button>
      </div>
    </header>
  )
}
