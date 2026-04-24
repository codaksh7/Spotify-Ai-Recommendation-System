import { useState, useEffect } from 'react'
import axios from 'axios'

const API = 'http://localhost:8000'

const GENRE_COLORS = {
  blues:'#4a90d9', classical:'#9b59b6', country:'#f39c12',
  disco:'#e74c3c', hiphop:'#e67e22', jazz:'#1abc9c',
  metal:'#95a5a6', pop:'#e91e8c', reggae:'#27ae60',
  rock:'#c0392b', custom:'#1db954'
}

export default function TasteProfile({ currentUser, currentSong }) {
  const [profile, setProfile] = useState(null)

  // Refresh taste profile whenever a song is played
  useEffect(() => {
    axios.get(`${API}/taste/${currentUser.user_id}`)
      .then(res => setProfile(res.data.profile))
      .catch(() => {})
  }, [currentSong, currentUser])

  if (!profile || profile.total_plays === 0) {
    return (
      <div style={{
        background: 'rgba(255,255,255,0.03)',
        border: '1px solid rgba(255,255,255,0.06)',
        borderRadius: '12px', padding: '14px 16px',
        backdropFilter: 'blur(20px)',
      }}>
        <div style={{
          fontSize: '10px', fontWeight: 700, letterSpacing: '0.1em',
          color: currentUser.color, textTransform: 'uppercase', marginBottom: '10px',
          display: 'flex', alignItems: 'center', gap: '6px',
        }}>
          <span>◈</span> Taste Profile
        </div>
        <p style={{ fontSize: '11px', color: '#475569', textAlign: 'center', padding: '8px 0' }}>
          Play songs to build your profile
        </p>
      </div>
    )
  }

  // Sort genres by count descending, take top 5
  const genreEntries = Object.entries(profile.genre_counts)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5)

  const maxCount = genreEntries[0]?.[1] || 1

  return (
    <div style={{
      background: 'rgba(255,255,255,0.03)',
      border: '1px solid rgba(255,255,255,0.06)',
      borderRadius: '12px', padding: '14px 16px',
      backdropFilter: 'blur(20px)',
    }}>
      {/* Header */}
      <div style={{
        display: 'flex', alignItems: 'center', justifyContent: 'space-between',
        marginBottom: '12px',
      }}>
        <div style={{
          fontSize: '10px', fontWeight: 700, letterSpacing: '0.1em',
          color: currentUser.color, textTransform: 'uppercase',
          display: 'flex', alignItems: 'center', gap: '6px',
        }}>
          <span>◈</span> Taste Profile
        </div>
        <span style={{
          fontSize: '10px', color: '#475569',
        }}>
          {profile.total_plays} plays
        </span>
      </div>

      {/* Genre bars */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '7px' }}>
        {genreEntries.map(([genre, count]) => {
          const color = GENRE_COLORS[genre] || '#888'
          const pct   = (count / maxCount) * 100

          return (
            <div key={genre}>
              <div style={{
                display: 'flex', justifyContent: 'space-between',
                marginBottom: '3px',
              }}>
                <span style={{ fontSize: '10px', color: '#94a3b8', textTransform: 'capitalize' }}>
                  {genre}
                </span>
                <span style={{ fontSize: '10px', color, fontWeight: 600 }}>
                  {count}
                </span>
              </div>
              <div style={{
                height: '4px', borderRadius: '100px',
                background: 'rgba(255,255,255,0.06)',
                overflow: 'hidden',
              }}>
                <div style={{
                  height: '100%', borderRadius: '100px',
                  width: `${pct}%`,
                  background: `linear-gradient(90deg, ${color}, ${color}99)`,
                  transition: 'width 0.6s ease',
                  boxShadow: `0 0 8px ${color}66`,
                }} />
              </div>
            </div>
          )
        })}
      </div>

      {/* Top genre badge */}
      {profile.top_genre && (
        <div style={{
          marginTop: '12px', paddingTop: '10px',
          borderTop: '1px solid rgba(255,255,255,0.05)',
          display: 'flex', alignItems: 'center', justifyContent: 'space-between',
        }}>
          <span style={{ fontSize: '10px', color: '#475569' }}>Dominant vibe</span>
          <span style={{
            fontSize: '10px', fontWeight: 700, padding: '2px 8px',
            borderRadius: '100px',
            background: `${GENRE_COLORS[profile.top_genre] || '#888'}22`,
            border: `1px solid ${GENRE_COLORS[profile.top_genre] || '#888'}44`,
            color: GENRE_COLORS[profile.top_genre] || '#888',
            textTransform: 'capitalize',
          }}>
            {profile.top_genre}
          </span>
        </div>
      )}
    </div>
  )
}