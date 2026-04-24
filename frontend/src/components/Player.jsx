import { useState, useEffect, useRef, useCallback } from 'react'
import axios from 'axios'

const API = 'http://localhost:8000'

const GENRE_GRADIENTS = {
  blues:     ['#1a3a5c', '#2c5f8a'],
  classical: ['#2d1b4e', '#6b3fa0'],
  country:   ['#4a2c00', '#a06020'],
  disco:     ['#4a0a0a', '#c0392b'],
  hiphop:    ['#3a1f00', '#e67e22'],
  jazz:      ['#0a3a2a', '#1abc9c'],
  metal:     ['#1a1a1a', '#555'],
  pop:       ['#4a0a2a', '#e91e8c'],
  reggae:    ['#0a3a10', '#27ae60'],
  rock:      ['#3a0a0a', '#c0392b'],
  custom:    ['#0a2a1a', '#1db954'],
}

const GENRE_COLORS = {
  blues:'#4a90d9', classical:'#9b59b6', country:'#f39c12',
  disco:'#e74c3c', hiphop:'#e67e22', jazz:'#1abc9c',
  metal:'#95a5a6', pop:'#e91e8c', reggae:'#27ae60',
  rock:'#c0392b', custom:'#1db954'
}

function fmt(s) {
  if (!s || isNaN(s)) return '0:00'
  return `${Math.floor(s/60)}:${Math.floor(s%60).toString().padStart(2,'0')}`
}

// ── Waveform SVG Component ────────────────────────────────────────────────────
function Waveform({ bars, progress, duration, accentColor, brightness, onSeek }) {
  const svgRef   = useRef(null)
  const N        = bars.length
  const W        = 268   // svg width
  const H        = 64    // svg height (bars go up + mirrored down)
  const barW     = W / N
  const playedPct = duration > 0 ? progress / duration : 0

  // Brightness affects color warmth
  // Low brightness (bass-heavy) = cooler blue tint on unplayed
  // High brightness (trebly)    = warmer accent color on unplayed
  const unplayedColor = `rgba(255,255,255,${0.08 + brightness * 0.08})`

  const handleClick = useCallback((e) => {
    if (!svgRef.current || !duration) return
    const rect = svgRef.current.getBoundingClientRect()
    const pct  = (e.clientX - rect.left) / rect.width
    onSeek(pct * duration)
  }, [duration, onSeek])

  return (
    <svg
      ref={svgRef}
      width="100%" height={H}
      viewBox={`0 0 ${W} ${H}`}
      style={{ cursor: 'pointer', display: 'block' }}
      onClick={handleClick}
    >
      <defs>
        {/* Played gradient — accent color with glow */}
        <linearGradient id="playedGrad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%"   stopColor={accentColor} stopOpacity="1" />
          <stop offset="100%" stopColor={accentColor} stopOpacity="0.3" />
        </linearGradient>
        {/* Mirror played gradient — flipped */}
        <linearGradient id="playedGradMirror" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%"   stopColor={accentColor} stopOpacity="0.3" />
          <stop offset="100%" stopColor={accentColor} stopOpacity="0.05" />
        </linearGradient>
        {/* Glow filter on playhead */}
        <filter id="glow">
          <feGaussianBlur stdDeviation="2" result="blur" />
          <feMerge>
            <feMergeNode in="blur"/>
            <feMergeNode in="SourceGraphic"/>
          </feMerge>
        </filter>
      </defs>

      {bars.map((amp, i) => {
        const x       = i * barW
        const barH    = Math.max(2, amp * (H / 2 - 4))
        const midY    = H / 2
        const isPlayed = (i / N) < playedPct

        // Slight amplitude variation for visual richness
        const topH    = barH * (0.85 + Math.sin(i * 0.3) * 0.15)
        const botH    = barH * (0.5  + Math.sin(i * 0.3) * 0.1)

        return (
          <g key={i}>
            {/* Top bar (above center) */}
            <rect
              x={x + barW * 0.15}
              y={midY - topH}
              width={barW * 0.7}
              height={topH}
              rx={barW * 0.35}
              fill={isPlayed ? 'url(#playedGrad)' : unplayedColor}
            />
            {/* Mirror bar (below center) */}
            <rect
              x={x + barW * 0.15}
              y={midY}
              width={barW * 0.7}
              height={botH}
              rx={barW * 0.35}
              fill={isPlayed ? 'url(#playedGradMirror)' : `rgba(255,255,255,${0.03 + brightness * 0.03})`}
            />
          </g>
        )
      })}

      {/* Playhead line */}
      {duration > 0 && (
        <g filter="url(#glow)">
          <line
            x1={playedPct * W}
            y1={2}
            x2={playedPct * W}
            y2={H - 2}
            stroke={accentColor}
            strokeWidth="1.5"
            strokeLinecap="round"
          />
          {/* Playhead dot */}
          <circle
            cx={playedPct * W}
            cy={H / 2}
            r="3"
            fill="#fff"
            stroke={accentColor}
            strokeWidth="1.5"
          />
        </g>
      )}
    </svg>
  )
}

// ── Placeholder waveform (before data loads) ──────────────────────────────────
function WaveformPlaceholder() {
  const bars = Array.from({ length: 60 }, (_, i) =>
    0.1 + Math.abs(Math.sin(i * 0.4)) * 0.3
  )
  return (
    <svg width="100%" height={40} viewBox="0 0 268 40" style={{ display: 'block', opacity: 0.2 }}>
      {bars.map((amp, i) => (
        <rect
          key={i}
          x={i * (268/60) + 1}
          y={20 - amp * 18}
          width={268/60 - 2}
          height={amp * 18}
          rx="1"
          fill="rgba(255,255,255,0.5)"
        />
      ))}
    </svg>
  )
}

// ── Main Player Component ─────────────────────────────────────────────────────
export default function Player({ song, isPlaying, onTogglePlay, onNext, audioRef, currentUser }) {
  const [progress,   setProgress]   = useState(0)
  const [duration,   setDuration]   = useState(0)
  const [waveform,   setWaveform]   = useState(null)
  const [prevSongId, setPrevSongId] = useState(null)

  // Sync audio time
  useEffect(() => {
    const audio = audioRef.current
    if (!audio) return
    const onTime = () => setProgress(audio.currentTime)
    const onMeta = () => setDuration(audio.duration)
    audio.addEventListener('timeupdate', onTime)
    audio.addEventListener('loadedmetadata', onMeta)
    return () => {
      audio.removeEventListener('timeupdate', onTime)
      audio.removeEventListener('loadedmetadata', onMeta)
    }
  }, [audioRef])

  // Load waveform when song changes
  useEffect(() => {
    if (!song || song.id === prevSongId) return
    setPrevSongId(song.id)
    setWaveform(null)
    setProgress(0)
    setDuration(0)
    axios.get(`${API}/waveform/${song.id}`)
      .then(res => setWaveform(res.data))
      .catch(() => setWaveform(null))
  }, [song])

  const handleSeek = useCallback((time) => {
    if (audioRef.current) {
      audioRef.current.currentTime = time
    }
  }, [audioRef])

  const accentColor  = song ? (GENRE_COLORS[song.genre]    || '#1db954') : '#1db954'
  const gradColors   = song ? (GENRE_GRADIENTS[song.genre] || GENRE_GRADIENTS.custom) : GENRE_GRADIENTS.custom
  const brightness   = waveform?.brightness ?? 0.5

  return (
    <div style={{
      background: 'rgba(255,255,255,0.03)',
      border: '1px solid rgba(255,255,255,0.06)',
      borderRadius: '16px', padding: '16px',
      backdropFilter: 'blur(20px)',
      display: 'flex', flexDirection: 'column', gap: '14px',
    }}>

      {/* Header */}
      <div style={{
        fontSize: '10px', fontWeight: 700, letterSpacing: '0.12em',
        color: currentUser.color, textTransform: 'uppercase',
        display: 'flex', alignItems: 'center', gap: '6px',
      }}>
        <div style={{
          width: '5px', height: '5px', borderRadius: '50%',
          background: currentUser.color,
          boxShadow: `0 0 6px ${currentUser.color}`,
          animation: song && isPlaying ? 'pulseGlow 2s ease-in-out infinite' : 'none',
        }} />
        Now Playing — {currentUser.username}
      </div>

      {/* Album art — genre gradient with waveform overlay */}
      <div style={{
        width: '100%', aspectRatio: '1',
        borderRadius: '12px',
        background: `linear-gradient(135deg, ${gradColors[0]}, ${gradColors[1]})`,
        border: '1px solid rgba(255,255,255,0.08)',
        display: 'flex', flexDirection: 'column',
        alignItems: 'center', justifyContent: 'center',
        position: 'relative', overflow: 'hidden',
        boxShadow: song ? `0 8px 40px ${accentColor}30` : 'none',
      }}>
        {/* Shimmer */}
        {song && (
          <div style={{
            position: 'absolute', inset: 0,
            background: 'linear-gradient(90deg, transparent, rgba(255,255,255,0.04), transparent)',
            backgroundSize: '200% 100%',
            animation: 'shimmer 3s ease-in-out infinite',
          }} />
        )}

        {/* Big music note */}
        <div style={{ fontSize: '40px', marginBottom: '12px', zIndex: 1 }}>🎵</div>

        {/* Waveform inside album art — decorative mini version */}
        {waveform && (
          <div style={{
            position: 'absolute', bottom: 0, left: 0, right: 0,
            height: '50%', display: 'flex', alignItems: 'flex-end',
            padding: '0 8px 8px',
            background: 'linear-gradient(to top, rgba(0,0,0,0.4), transparent)',
            zIndex: 1,
          }}>
            <svg width="100%" height="40" viewBox="0 0 268 40" style={{ display: 'block' }}>
              {waveform.bars
                .filter((_, i) => i % 2 === 0)   // every other bar = 100 bars
                .map((amp, i) => {
                  const N2   = 100
                  const x    = i * (268 / N2)
                  const barH = Math.max(2, amp * 36)
                  const isP  = (i / N2) < (duration > 0 ? progress / duration : 0)
                  return (
                    <rect key={i}
                      x={x + 0.5} y={40 - barH}
                      width={268/N2 - 1.5} height={barH}
                      rx="1"
                      fill={isP
                        ? `${accentColor}cc`
                        : 'rgba(255,255,255,0.2)'}
                    />
                  )
                })}
            </svg>
          </div>
        )}
      </div>

      {/* Song info */}
      <div>
        <div style={{
          fontSize: '15px', fontWeight: 700, color: '#fff',
          whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis',
          fontFamily: 'DM Sans',
        }}>
          {song ? song.title : 'Select a song'}
        </div>
        {song && (
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginTop: '4px' }}>
            <span style={{
              fontSize: '10px', padding: '2px 8px', borderRadius: '100px',
              background: `${accentColor}22`, border: `1px solid ${accentColor}44`,
              color: accentColor, fontWeight: 600,
            }}>{song.genre}</span>
            <span style={{ fontSize: '10px', color: '#475569' }}>Cluster {song.cluster}</span>
          </div>
        )}
      </div>

      {/* ── MAIN WAVEFORM ── */}
      <div>
        <div style={{
          borderRadius: '8px',
          padding: '8px 0',
          position: 'relative',
        }}>
          {waveform ? (
            <Waveform
              bars={waveform.bars}
              progress={progress}
              duration={duration}
              accentColor={accentColor}
              brightness={brightness}
              onSeek={handleSeek}
            />
          ) : (
            <WaveformPlaceholder />
          )}
        </div>

        {/* Time stamps */}
        <div style={{
          display: 'flex', justifyContent: 'space-between',
          marginTop: '4px', fontSize: '10px', color: '#475569',
        }}>
          <span>{fmt(progress)}</span>
          <span style={{ fontSize: '9px', color: '#2d3748', letterSpacing: '0.05em' }}>
            {waveform ? `${waveform.bars.length} samples` : 'loading...'}
          </span>
          <span>{fmt(duration || waveform?.duration)}</span>
        </div>
      </div>

      {/* Controls */}
      <div style={{
        display: 'flex', alignItems: 'center',
        justifyContent: 'center', gap: '20px',
      }}>
        <button style={{
          background: 'none', border: 'none', cursor: 'pointer',
          color: '#475569', fontSize: '16px', padding: '4px',
        }}>⏮</button>

        <button
          onClick={onTogglePlay}
          style={{
            width: '48px', height: '48px', borderRadius: '50%',
            background: accentColor, border: 'none', cursor: 'pointer',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            fontSize: '18px',
            boxShadow: `0 4px 20px ${accentColor}60`,
            transition: 'transform 0.2s ease',
          }}
          onMouseEnter={e => e.currentTarget.style.transform = 'scale(1.08)'}
          onMouseLeave={e => e.currentTarget.style.transform = 'scale(1)'}
        >
          {isPlaying ? '⏸' : '▶'}
        </button>

        <button
          onClick={onNext}
          style={{
            background: 'none', border: 'none', cursor: 'pointer',
            color: '#94a3b8', fontSize: '16px', padding: '4px',
            transition: 'color 0.15s',
          }}
          onMouseEnter={e => e.currentTarget.style.color = '#fff'}
          onMouseLeave={e => e.currentTarget.style.color = '#94a3b8'}
        >⏭</button>
      </div>

      {/* Sonic match badge */}
      {song?.similarity && (
        <div style={{
          textAlign: 'center', fontSize: '11px',
          color: accentColor, opacity: 0.8,
        }}>
          {(song.similarity * 100).toFixed(1)}% sonic match
        </div>
      )}
    </div>
  )
}