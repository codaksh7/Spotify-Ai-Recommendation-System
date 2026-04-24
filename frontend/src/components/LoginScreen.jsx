import { useState } from 'react'

const USERS = [
  {
    user_id: 'user1',
    username: 'Alex',
    tagline: 'Alternative Rock & Indie',
    color: '#1db954',
    colorDim: 'rgba(29,185,84,0.15)',
    colorGlow: 'rgba(29,185,84,0.3)',
    avatar: '🎸',
    initial: 'A',
  },
  {
    user_id: 'user2',
    username: 'Jordan',
    tagline: 'Synthwave & Electronic',
    color: '#e91e8c',
    colorDim: 'rgba(233,30,140,0.15)',
    colorGlow: 'rgba(233,30,140,0.3)',
    avatar: '🎹',
    initial: 'J',
  },
]

export default function LoginScreen({ onLogin }) {
  const [hovered, setHovered] = useState(null)

  return (
    <div style={{
      position: 'relative',
      width: '100vw',
      height: '100vh',
      background: '#0a0a0f',
      display: 'flex',
      flexDirection: 'column',
      alignItems: 'center',
      justifyContent: 'center',
      overflow: 'hidden',
      gap: '0',
    }}>

      {/* Animated mesh background */}
      <div style={{
        position: 'absolute', inset: 0, zIndex: 0, overflow: 'hidden'
      }}>
        {/* Green orb */}
        <div style={{
          position: 'absolute', top: '20%', left: '30%',
          width: '500px', height: '500px', borderRadius: '50%',
          background: 'radial-gradient(circle, rgba(29,185,84,0.12) 0%, transparent 70%)',
          animation: 'meshMove 12s ease-in-out infinite',
          filter: 'blur(40px)',
        }} />
        {/* Violet orb */}
        <div style={{
          position: 'absolute', bottom: '20%', right: '25%',
          width: '400px', height: '400px', borderRadius: '50%',
          background: 'radial-gradient(circle, rgba(124,58,237,0.1) 0%, transparent 70%)',
          animation: 'meshMove 15s ease-in-out infinite reverse',
          filter: 'blur(50px)',
        }} />
        {/* Large AI letters in background */}
        <div style={{
          position: 'absolute', top: '50%', left: '50%',
          transform: 'translate(-50%, -50%)',
          fontSize: '40vw', fontWeight: 900, color: 'rgba(255,255,255,0.015)',
          letterSpacing: '-0.05em', userSelect: 'none', lineHeight: 1,
          fontFamily: 'DM Sans, sans-serif',
        }}>AI</div>
      </div>

      {/* Content */}
      <div style={{ position: 'relative', zIndex: 1, textAlign: 'center' }}>

        {/* Logo */}
        <div style={{ marginBottom: '12px' }}>
          <div style={{
            width: '64px', height: '64px', borderRadius: '50%',
            background: 'rgba(29,185,84,0.2)',
            border: '1px solid rgba(29,185,84,0.4)',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            margin: '0 auto 20px',
            fontSize: '28px',
            boxShadow: '0 0 40px rgba(29,185,84,0.2)',
          }}>🎵</div>

          <h1 style={{
            fontSize: '52px', fontWeight: 800, letterSpacing: '-0.03em',
            fontFamily: 'DM Sans, sans-serif', lineHeight: 1,
            marginBottom: '12px',
          }}>
            Spotify{' '}
            <span style={{ color: '#1db954' }}>AI</span>
          </h1>

          <p style={{
            fontSize: '11px', letterSpacing: '0.18em', textTransform: 'uppercase',
            color: '#475569', fontWeight: 500,
          }}>
            Music Intelligence &nbsp;•&nbsp; CLAP Neural Embeddings &nbsp;•&nbsp; K-Means Clustering
          </p>
        </div>

        {/* User cards */}
        <div style={{ display: 'flex', gap: '20px', marginTop: '48px', justifyContent: 'center' }}>
          {USERS.map((user) => {
            const isHov = hovered === user.user_id
            return (
              <button
                key={user.user_id}
                onClick={() => onLogin(user)}
                onMouseEnter={() => setHovered(user.user_id)}
                onMouseLeave={() => setHovered(null)}
                style={{
                  width: '200px',
                  padding: '32px 24px',
                  background: isHov ? user.colorDim : 'rgba(255,255,255,0.04)',
                  border: `1px solid ${isHov ? user.color : 'rgba(255,255,255,0.08)'}`,
                  borderRadius: '20px',
                  cursor: 'pointer',
                  display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '12px',
                  transition: 'all 0.25s ease',
                  transform: isHov ? 'scale(1.05) translateY(-4px)' : 'scale(1)',
                  boxShadow: isHov ? `0 20px 60px ${user.colorGlow}` : '0 0 0 transparent',
                  backdropFilter: 'blur(20px)',
                }}
              >
                {/* Avatar circle */}
                <div style={{
                  width: '80px', height: '80px', borderRadius: '50%',
                  background: `linear-gradient(135deg, ${user.color}33, ${user.color}11)`,
                  border: `2px solid ${isHov ? user.color : 'rgba(255,255,255,0.1)'}`,
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                  fontSize: '36px',
                  transition: 'all 0.25s ease',
                  boxShadow: isHov ? `0 0 30px ${user.colorGlow}` : 'none',
                }}>
                  {user.avatar}
                </div>

                {/* Name */}
                <div>
                  <div style={{
                    fontSize: '20px', fontWeight: 700, color: '#fff',
                    fontFamily: 'DM Sans, sans-serif', marginBottom: '4px',
                  }}>{user.username}</div>
                  <div style={{ fontSize: '12px', color: user.color, opacity: 0.8 }}>
                    {user.tagline}
                  </div>
                </div>

                {/* Button */}
                <div style={{
                  marginTop: '8px',
                  padding: '8px 20px',
                  borderRadius: '100px',
                  border: `1px solid ${user.color}`,
                  color: isHov ? '#000' : user.color,
                  background: isHov ? user.color : 'transparent',
                  fontSize: '12px', fontWeight: 600,
                  transition: 'all 0.2s ease',
                  letterSpacing: '0.05em',
                }}>
                  Select Profile
                </div>
              </button>
            )
          })}
        </div>

        {/* Footer */}
        <div style={{
          marginTop: '48px',
          padding: '10px 20px',
          borderRadius: '100px',
          background: 'rgba(255,255,255,0.04)',
          border: '1px solid rgba(255,255,255,0.06)',
          display: 'inline-flex', alignItems: 'center', gap: '8px',
        }}>
          <span style={{ fontSize: '12px' }}>✦</span>
          <span style={{ fontSize: '12px', color: '#475569' }}>
            Each user receives personalized AI recommendations
          </span>
        </div>

        {/* Bottom syncing text */}
        <div style={{
          position: 'fixed', bottom: '24px', right: '32px',
          fontSize: '10px', letterSpacing: '0.15em', color: '#1db954',
          opacity: 0.6, textTransform: 'uppercase',
        }}>
          Syncing Neural Nodes...
        </div>
      </div>
    </div>
  )
}