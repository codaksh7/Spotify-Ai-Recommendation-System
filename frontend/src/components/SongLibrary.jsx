import { useState, useMemo } from 'react'

const GENRE_COLORS = {
  blues:'#4a90d9', classical:'#9b59b6', country:'#f39c12',
  disco:'#e74c3c', hiphop:'#e67e22', jazz:'#1abc9c',
  metal:'#95a5a6', pop:'#e91e8c', reggae:'#27ae60',
  rock:'#c0392b', custom:'#1db954'
}

function EqBars({ color }) {
  return (
    <div style={{ display: 'flex', alignItems: 'flex-end', gap: '2px', height: '14px' }}>
      {[0,1,2].map(i => (
        <div key={i} className="eq-bar" style={{
          width: '3px', borderRadius: '1px', background: color,
        }} />
      ))}
    </div>
  )
}

export default function SongLibrary({ songs, currentSong, onPlay }) {
  const [search, setSearch] = useState('')
  const [genre, setGenre]   = useState('all')
  const [hoveredId, setHoveredId] = useState(null)

  const genres = useMemo(() => ['all', ...new Set(songs.map(s => s.genre))], [songs])

  const filtered = useMemo(() => songs.filter(s => {
    const matchSearch = s.title.toLowerCase().includes(search.toLowerCase())
    const matchGenre  = genre === 'all' || s.genre === genre
    return matchSearch && matchGenre
  }), [songs, search, genre])

  return (
    <div style={{
      background: 'rgba(255,255,255,0.03)',
      border: '1px solid rgba(255,255,255,0.06)',
      borderRadius: '16px',
      height: '100%',
      display: 'flex', flexDirection: 'column',
      overflow: 'hidden',
      backdropFilter: 'blur(20px)',
    }}>
      {/* Header */}
      <div style={{ padding: '16px 16px 12px' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '12px' }}>
          <span style={{ fontSize: '24px', fontFamily: 'Corinthia, cursive', fontWeight: 400, letterSpacing: '0.02em', lineHeight: 1 }}>
            Library
          </span>
          <span style={{
            fontSize: '10px', fontWeight: 600, padding: '2px 8px',
            borderRadius: '100px', background: 'rgba(29,185,84,0.15)',
            border: '1px solid rgba(29,185,84,0.3)', color: '#1db954',
          }}>
            {filtered.length}
          </span>
        </div>

        {/* Search */}
        <div style={{ position: 'relative', marginBottom: '10px' }}>
          <span style={{
            position: 'absolute', left: '10px', top: '50%', transform: 'translateY(-50%)',
            color: '#475569', fontSize: '12px',
          }}>🔍</span>
          <input
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder="Search archive..."
            style={{
              width: '100%', padding: '8px 10px 8px 30px',
              background: 'rgba(255,255,255,0.05)',
              border: '1px solid rgba(255,255,255,0.08)',
              borderRadius: '8px', color: '#fff', fontSize: '12px',
              outline: 'none', fontFamily: 'DM Sans',
            }}
          />
        </div>

        {/* Genre pills */}
        <div style={{
          display: 'flex', gap: '5px', overflowX: 'auto',
          paddingBottom: '2px',
        }}>
          {genres.map(g => {
            const isActive = genre === g
            const color    = GENRE_COLORS[g] || '#1db954'
            return (
              <button key={g} onClick={() => setGenre(g)} style={{
                flexShrink: 0,
                padding: '3px 10px', borderRadius: '100px',
                background: isActive
                  ? (g === 'all' ? '#1db954' : color)
                  : 'rgba(255,255,255,0.05)',
                border: `1px solid ${isActive ? (g === 'all' ? '#1db954' : color) : 'rgba(255,255,255,0.08)'}`,
                color: isActive ? '#000' : '#94a3b8',
                fontSize: '10px', fontWeight: 600, cursor: 'pointer',
                letterSpacing: '0.03em', transition: 'all 0.15s',
                textTransform: 'uppercase',
              }}>
                {g}
              </button>
            )
          })}
        </div>
      </div>

      {/* Song list */}
      <div style={{ flex: 1, overflowY: 'auto', padding: '0 8px 8px' }}>
        {filtered.map(song => {
          const isPlaying = currentSong?.id === song.id
          const isHov     = hoveredId === song.id
          const color     = GENRE_COLORS[song.genre] || '#888'

          return (
            <button
              key={song.id}
              onClick={() => onPlay(song)}
              onMouseEnter={() => setHoveredId(song.id)}
              onMouseLeave={() => setHoveredId(null)}
              style={{
                width: '100%', textAlign: 'left',
                padding: '8px 10px',
                borderRadius: '8px', cursor: 'pointer',
                display: 'flex', alignItems: 'center', gap: '10px',
                background: isPlaying
                  ? 'rgba(29,185,84,0.1)'
                  : isHov ? 'rgba(255,255,255,0.04)' : 'transparent',
                borderLeft: isPlaying
                  ? `2px solid #1db954`
                  : isHov ? `2px solid ${color}` : '2px solid transparent',
                transition: 'all 0.15s ease',
                marginBottom: '1px',
              }}
            >
              {/* Genre color dot */}
              <div style={{
                width: '6px', height: '6px', borderRadius: '50%',
                background: color, flexShrink: 0,
                boxShadow: isPlaying ? `0 0 6px ${color}` : 'none',
              }} />

              {/* Song info */}
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{
                  fontSize: '12px', fontWeight: isPlaying ? 600 : 400,
                  color: isPlaying ? '#fff' : '#e2e8f0',
                  whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis',
                }}>{song.title}</div>
                <div style={{
                  fontSize: '10px', color,
                  opacity: 0.75, marginTop: '1px',
                }}>
                  {song.genre} • cluster {song.cluster}
                </div>
              </div>

              {/* Right indicator */}
              {isPlaying
                ? <EqBars color="#1db954" />
                : isHov
                  ? <span style={{ color: '#94a3b8', fontSize: '10px' }}>▶</span>
                  : null
              }
            </button>
          )
        })}
      </div>
    </div>
  )
}