import { useState } from 'react'

const GENRE_COLORS = {
  blues:'#4a90d9', classical:'#9b59b6', country:'#f39c12',
  disco:'#e74c3c', hiphop:'#e67e22', jazz:'#1abc9c',
  metal:'#95a5a6', pop:'#e91e8c', reggae:'#27ae60',
  rock:'#c0392b', custom:'#1db954'
}

export default function Queue({ queue, onPlay, currentUser }) {
  const [hoveredIdx, setHoveredIdx] = useState(null)

  return (
    <div style={{
      flex: 1,
      background: 'rgba(255,255,255,0.03)',
      border: '1px solid rgba(255,255,255,0.06)',
      borderRadius: '16px',
      display: 'flex', flexDirection: 'column',
      minHeight: '320px',
      backdropFilter: 'blur(20px)',
    }}>
      {/* Header */}
      <div style={{
        padding: '14px 16px 10px',
        display: 'flex', alignItems: 'center', justifyContent: 'space-between',
        borderBottom: '1px solid rgba(255,255,255,0.05)',
      }}>
        <span style={{
          fontSize: '11px', fontWeight: 700, letterSpacing: '0.08em',
          color: '#fff', textTransform: 'uppercase',
        }}>Up Next</span>
        <span style={{
          fontSize: '10px', padding: '2px 8px', borderRadius: '100px',
          background: 'rgba(124,58,237,0.15)',
          border: '1px solid rgba(124,58,237,0.3)',
          color: '#7c3aed', fontWeight: 600,
        }}>AI Powered</span>
      </div>

      {/* Queue items */}
      <div style={{ flex: 1, overflowY: 'auto', padding: '8px' }}>
        {queue.length === 0 ? (
          <div style={{
            textAlign: 'center', color: '#475569',
            fontSize: '12px', padding: '24px 16px', lineHeight: 1.6,
          }}>
            Play a song to get<br/>AI recommendations
          </div>
        ) : (
          queue.map((song, idx) => {
            const color      = GENRE_COLORS[song.genre] || '#888'
            const isHov      = hoveredIdx === idx
            const isDiscover = song.is_discovery === true

            return (
              <button
                key={song.id}
                onClick={() => onPlay(song)}
                onMouseEnter={() => setHoveredIdx(idx)}
                onMouseLeave={() => setHoveredIdx(null)}
                className="queue-item"
                style={{
                  width: '100%', textAlign: 'left',
                  padding: '8px 10px', borderRadius: '10px',
                  background: isDiscover
                    ? 'rgba(124,58,237,0.08)'
                    : isHov ? 'rgba(255,255,255,0.05)' : 'transparent',
                  border: isDiscover
                    ? '1px solid rgba(124,58,237,0.25)'
                    : '1px solid transparent',
                  cursor: 'pointer', display: 'flex',
                  alignItems: 'center', gap: '10px',
                  transition: 'all 0.15s', marginBottom: '3px',
                  opacity: 0,
                }}
              >
                {/* Position / play icon */}
                <span style={{
                  fontSize: '10px', color: '#475569', fontWeight: 700,
                  width: '18px', flexShrink: 0, textAlign: 'center',
                }}>
                  {isHov ? '▶' : isDiscover ? '🔀' : `0${idx + 1}`}
                </span>

                {/* Genre color square */}
                <div style={{
                  width: '32px', height: '32px', borderRadius: '6px', flexShrink: 0,
                  background: `linear-gradient(135deg, ${color}44, ${color}22)`,
                  border: `1px solid ${color}33`,
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                  fontSize: '13px',
                }}>🎵</div>

                {/* Song info */}
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{
                    fontSize: '12px', fontWeight: 500,
                    color: isDiscover ? '#c4b5fd' : '#e2e8f0',
                    whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis',
                  }}>{song.title}</div>

                  <div style={{
                    fontSize: '10px', marginTop: '2px',
                    display: 'flex', alignItems: 'center', gap: '5px',
                  }}>
                    <span style={{ color }}>{song.genre}</span>
                    <span style={{ color: '#2d2d3a' }}>•</span>

                    {isDiscover ? (
                      <span style={{
                        color: '#7c3aed', fontWeight: 600,
                        fontSize: '9px', letterSpacing: '0.05em',
                      }}>
                        DISCOVERY PICK
                      </span>
                    ) : (
                      <span style={{ color: currentUser.color }}>
                        {(song.similarity * 100).toFixed(1)}% match
                      </span>
                    )}
                  </div>
                </div>
              </button>
            )
          })
        )}

        {/* Fade out bottom */}
        {queue.length > 0 && (
          <div style={{
            height: '32px', marginTop: '-32px',
            background: 'linear-gradient(to bottom, transparent, rgba(10,10,15,0.9))',
            pointerEvents: 'none', position: 'relative',
          }} />
        )}
      </div>
    </div>
  )
}