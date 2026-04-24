import { useEffect, useRef, useMemo } from 'react'
import Plotly from 'plotly.js-dist-min'

const GENRE_COLORS = {
  blues:'#4a90d9', classical:'#9b59b6', country:'#f39c12',
  disco:'#e74c3c', hiphop:'#e67e22', jazz:'#1abc9c',
  metal:'#95a5a6', pop:'#e91e8c', reggae:'#27ae60',
  rock:'#c0392b', custom:'#1db954'
}

export default function VibeMap({ songs, currentSong, onPlay, currentUser }) {
  const divRef = useRef(null)

  const { traces, layout } = useMemo(() => {
    const byGenre = {}
    songs.forEach(s => {
      if (!byGenre[s.genre]) byGenre[s.genre] = []
      byGenre[s.genre].push(s)
    })

    const traces = Object.entries(byGenre).map(([genre, gsongs]) => ({
      type: 'scatter3d',
      mode: 'markers',
      name: genre,
      x: gsongs.map(s => s.x),
      y: gsongs.map(s => s.y),
      z: gsongs.map(s => s.z),
      text: gsongs.map(s => `<b>${s.title}</b><br>Genre: ${s.genre}<br>Cluster: ${s.cluster}`),
      customdata: gsongs.map(s => s.id),
      hovertemplate: '%{text}<extra></extra>',
      marker: {
        size: gsongs.map(s => currentSong?.id === s.id ? 12 : 4),
        color: GENRE_COLORS[genre] || '#888',
        opacity: gsongs.map(s => currentSong?.id === s.id ? 1.0 : 0.75),
        line: {
          color: gsongs.map(s =>
            currentSong?.id === s.id ? '#ffffff' : 'rgba(0,0,0,0)'
          ),
          width: 2,
        }
      }
    }))

    // Highlighted "now playing" dot
    if (currentSong) {
      traces.push({
        type: 'scatter3d',
        mode: 'markers',
        name: '▶ Now Playing',
        x: [currentSong.x],
        y: [currentSong.y],
        z: [currentSong.z],
        text: [`▶ ${currentSong.title}`],
        hovertemplate: '%{text}<extra></extra>',
        marker: {
          size: 16, color: '#ffffff',
          symbol: 'diamond',
          line: { color: currentUser?.color || '#1db954', width: 3 },
          opacity: 1,
        }
      })
    }

    const layout = {
      paper_bgcolor: 'rgba(0,0,0,0)',
      plot_bgcolor:  'rgba(0,0,0,0)',
      scene: {
        bgcolor: 'rgba(0,0,0,0)',
        xaxis: {
          showgrid: true, gridcolor: 'rgba(255,255,255,0.04)',
          showticklabels: false, title: '',
          backgroundcolor: 'rgba(0,0,0,0)',
          showspikes: false,
        },
        yaxis: {
          showgrid: true, gridcolor: 'rgba(255,255,255,0.04)',
          showticklabels: false, title: '',
          backgroundcolor: 'rgba(0,0,0,0)',
          showspikes: false,
        },
        zaxis: {
          showgrid: true, gridcolor: 'rgba(255,255,255,0.04)',
          showticklabels: false, title: '',
          backgroundcolor: 'rgba(0,0,0,0)',
          showspikes: false,
        },
      },
      legend: {
        font: { color: '#94a3b8', size: 10, family: 'DM Sans' },
        bgcolor: 'rgba(10,10,15,0.7)',
        bordercolor: 'rgba(255,255,255,0.07)',
        borderwidth: 1,
        x: 0.01, y: 0.02,
        xanchor: 'left', yanchor: 'bottom',
      },
      margin: { l: 0, r: 0, t: 36, b: 0 },
      title: {
        text: '<b>3D Vibe Map</b>  <span style="font-size:11px;color:#475569">AI-mapped auditory coordinates</span>',
        font: { color: '#ffffff', size: 14, family: 'DM Sans' },
        x: 0.5, xanchor: 'center',
      },
      hoverlabel: {
        bgcolor: 'rgba(10,10,15,0.9)',
        bordercolor: 'rgba(255,255,255,0.1)',
        font: { color: '#fff', size: 12, family: 'DM Sans' },
      },
    }

    return { traces, layout }
  }, [songs, currentSong, currentUser])

  // Initial render
  useEffect(() => {
    if (!divRef.current || songs.length === 0) return
    Plotly.newPlot(divRef.current, traces, layout, {
      displayModeBar: false,
      responsive: true,
    })
    divRef.current.on('plotly_click', (data) => {
      if (data.points?.[0]?.customdata != null) {
        const song = songs.find(s => s.id === data.points[0].customdata)
        if (song) onPlay(song)
      }
    })
    return () => { if (divRef.current) Plotly.purge(divRef.current) }
  }, [songs])

  // Update on song change
  useEffect(() => {
    if (!divRef.current || songs.length === 0) return
    Plotly.react(divRef.current, traces, layout)
  }, [currentSong])

  return (
    <div style={{
      background: 'rgba(255,255,255,0.02)',
      border: '1px solid rgba(255,255,255,0.06)',
      borderRadius: '16px',
      height: '100%', overflow: 'hidden',
      backdropFilter: 'blur(20px)',
      position: 'relative',
    }}>
      {/* Currently analyzing tooltip */}
      {currentSong && (
        <div style={{
          position: 'absolute', bottom: '16px', left: '50%',
          transform: 'translateX(-50%)',
          background: 'rgba(10,10,15,0.85)',
          border: '1px solid rgba(255,255,255,0.1)',
          borderRadius: '100px', padding: '6px 16px',
          fontSize: '11px', color: '#94a3b8',
          backdropFilter: 'blur(10px)',
          zIndex: 5, display: 'flex', alignItems: 'center', gap: '8px',
          pointerEvents: 'none',
        }}>
          <div style={{
            width: '6px', height: '6px', borderRadius: '50%',
            background: '#1db954',
            boxShadow: '0 0 8px #1db954',
          }} />
          <span style={{ fontWeight: 600, color: '#fff' }}>CURRENTLY ANALYZING</span>
          <span style={{ color: currentUser?.color || '#1db954' }}>
            {currentSong.title}
          </span>
        </div>
      )}

      <div ref={divRef} style={{ width: '100%', height: '100%' }} />
    </div>
  )
}