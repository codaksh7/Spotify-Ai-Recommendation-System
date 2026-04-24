import { useState, useEffect, useRef, useCallback } from 'react'
import axios from 'axios'
import SongLibrary from './SongLibrary'
import VibeMap from './VibeMap'
import Player from './Player'
import Queue from './Queue'
import TasteProfile from './TasteProfile'

const API = 'http://localhost:8000'

export default function MainApp({ currentUser, onLogout }) {
  const [songs, setSongs]               = useState([])
  const [currentSong, setCurrentSong]   = useState(null)
  const [queue, setQueue]               = useState([])       // persistent queue
  const [isPlaying, setIsPlaying]       = useState(false)
  const [loading, setLoading]           = useState(true)
  const audioRef                        = useRef(null)

  // Load song library once
  useEffect(() => {
    axios.get(`${API}/songs`).then(res => {
      setSongs(res.data.songs)
      setLoading(false)
    })
  }, [])

  // ── Build a fresh 5-song queue from scratch ──────────────────────────────
  const buildFreshQueue = useCallback(async (song) => {
    const res = await axios.post(`${API}/recommend`, {
      user_id:        currentUser.user_id,
      seed_song_id:   song.id,
      n:              5,
      exclude_ids:    [song.id],
      existing_queue: [],
    })
    setQueue(res.data.recommendations)
  }, [currentUser])

  // ── Refill: remove front, append 1 new song at the back ─────────────────
  //    remainingQueue = queue AFTER consuming front item
  const refillQueue = useCallback(async (nowPlayingSong, remainingQueue) => {
    const excludeIds = [
      nowPlayingSong.id,
      ...remainingQueue.map(s => s.id),
    ]

    const res = await axios.post(`${API}/recommend/refill`, {
      user_id:        currentUser.user_id,
      seed_song_id:   nowPlayingSong.id,
      exclude_ids:    excludeIds,
      existing_queue: remainingQueue,
    })

    if (res.data.new_song) {
      setQueue([...remainingQueue, res.data.new_song])
    } else {
      setQueue(remainingQueue)
    }
  }, [currentUser])

  // ── Play a song ──────────────────────────────────────────────────────────
  const playSong = useCallback(async (song, fromQueue = false, remainingQueue = null) => {
    setCurrentSong(song)
    setIsPlaying(true)

    if (audioRef.current) {
      audioRef.current.src = `${API}/audio/${song.id}`
      audioRef.current.play().catch(() => {})
    }

    // Log play
    axios.post(`${API}/play`, {
      user_id: currentUser.user_id,
      song_id: song.id,
    })

    if (fromQueue && remainingQueue !== null) {
      // Song came from queue — keep remaining + refill 1 slot
      await refillQueue(song, remainingQueue)
    } else {
      // Song clicked from library or vibe map — build fresh queue
      await buildFreshQueue(song)
    }
  }, [currentUser, buildFreshQueue, refillQueue])

  // ── Play next from queue ─────────────────────────────────────────────────
  const playNext = useCallback(() => {
    if (queue.length === 0) return
    const [nextSong, ...rest] = queue
    playSong(nextSong, true, rest)
  }, [queue, playSong])

  // ── Click a queue item directly ──────────────────────────────────────────
  const playFromQueue = useCallback((song) => {
    // Remove that song from queue, everything after it stays
    const idx  = queue.findIndex(s => s.id === song.id)
    const rest = queue.slice(idx + 1)
    playSong(song, true, rest)
  }, [queue, playSong])

  const togglePlay = () => {
    if (!audioRef.current) return
    if (isPlaying) { audioRef.current.pause() }
    else           { audioRef.current.play()  }
    setIsPlaying(!isPlaying)
  }

  if (loading) return (
    <div style={{
      display: 'flex', alignItems: 'center', justifyContent: 'center',
      height: '100vh', background: '#0a0a0f', flexDirection: 'column', gap: '16px'
    }}>
      <div style={{ fontSize: '36px' }}>🎵</div>
      <p style={{ color: '#475569', fontSize: '13px', letterSpacing: '0.1em' }}>
        Loading {songs.length} songs...
      </p>
    </div>
  )

  return (
    <div style={{
      display: 'flex', flexDirection: 'column', height: '100vh',
      background: '#0a0a0f', overflow: 'hidden',
    }}>

      {/* ── HEADER ── */}
      <header style={{
        display: 'flex', alignItems: 'center', justifyContent: 'space-between',
        padding: '0 24px', height: '52px', flexShrink: 0,
        background: 'rgba(10,10,15,0.85)', backdropFilter: 'blur(20px)',
        borderBottom: '1px solid rgba(255,255,255,0.06)',
        position: 'relative', zIndex: 10,
      }}>
        {/* Logo */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          <span style={{ fontSize: '30px', fontFamily: 'Corinthia, cursive', fontWeight: 400, letterSpacing: '0.02em', lineHeight: 1 }}>
            Spotify <span style={{ color: '#1db954' }}>AI</span>
          </span>
          <div style={{
            display: 'flex', alignItems: 'center', gap: '5px',
            padding: '3px 10px', borderRadius: '100px',
            background: 'rgba(29,185,84,0.1)', border: '1px solid rgba(29,185,84,0.25)',
          }}>
            <div style={{
              width: '6px', height: '6px', borderRadius: '50%',
              background: '#1db954', boxShadow: '0 0 6px #1db954',
            }} />
            <span style={{ fontSize: '10px', color: '#1db954', fontWeight: 600, letterSpacing: '0.08em' }}>
              LIVE INTELLIGENCE
            </span>
          </div>
        </div>

        {/* Stats */}
        <div style={{
          padding: '5px 16px', borderRadius: '100px',
          background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.07)',
          fontSize: '11px', color: '#475569', letterSpacing: '0.05em',
        }}>
          {songs.length} songs &nbsp;•&nbsp; CLAP Embeddings &nbsp;•&nbsp; K-Means Clusters
        </div>

        {/* User */}
        <button onClick={onLogout} style={{
          display: 'flex', alignItems: 'center', gap: '10px',
          background: 'rgba(255,255,255,0.04)',
          border: `1px solid ${currentUser.color}44`,
          borderRadius: '100px', padding: '5px 14px 5px 5px',
          cursor: 'pointer',
        }}>
          <div style={{
            width: '28px', height: '28px', borderRadius: '50%',
            background: `linear-gradient(135deg, ${currentUser.color}55, ${currentUser.color}22)`,
            border: `1.5px solid ${currentUser.color}`,
            display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '14px',
          }}>{currentUser.avatar}</div>
          <span style={{ fontSize: '12px', fontWeight: 600, color: '#fff' }}>{currentUser.username}</span>
          <span style={{ fontSize: '10px', color: '#475569' }}>← switch</span>
        </button>
      </header>

      {/* ── 3-COLUMN LAYOUT ── */}
      <div style={{
        display: 'flex', flex: 1, overflow: 'hidden',
        gap: '8px', padding: '8px',
      }}>

        {/* Left — Library */}
        <div style={{ width: '260px', flexShrink: 0, overflow: 'hidden' }}>
          <SongLibrary songs={songs} currentSong={currentSong} onPlay={playSong} />
        </div>

        {/* Center — Vibe Map */}
        <div style={{ flex: 1, overflow: 'hidden', minWidth: 0 }}>
          <VibeMap
            songs={songs} currentSong={currentSong}
            onPlay={playSong} currentUser={currentUser}
          />
        </div>

        {/* Right — scrollable column */}
        <div style={{
          width: '300px', flexShrink: 0,
          overflowY: 'auto', overflowX: 'hidden',
          display: 'flex', flexDirection: 'column', gap: '8px',
          paddingRight: '2px',   // room for scrollbar
        }}>
          {/* 2. Player */}
          <Player
            song={currentSong}
            isPlaying={isPlaying}
            onTogglePlay={togglePlay}
            onNext={playNext}
            audioRef={audioRef}
            currentUser={currentUser}
          />

          {/* 1. Queue first */}
          <Queue
            queue={queue}
            onPlay={playFromQueue}
            currentUser={currentUser}
          />


          {/* 3. Taste Profile at bottom */}
          <TasteProfile
            currentUser={currentUser}
            currentSong={currentSong}
          />
        </div>
      </div>

      <audio ref={audioRef} onEnded={playNext} />
    </div>
  )
}