import { useState } from 'react'
import { SpiritBg } from './SpiritBg'
import './Home.css'

export function Home({ onEnter }) {
  const [hoveredWeather, setHoveredWeather] = useState(null)

  const weatherOptions = [
    { id: 'sunny', label: '晴天', icon: '☀️', desc: '阳光与云海', accent: '#f59e0b' },
    { id: 'rain', label: '雨天', icon: '🌧️', desc: '细雨绵绵', accent: '#6366f1' },
    { id: 'snow', label: '雪天', icon: '❄️', desc: '白雪纷飞', accent: '#67e8f9' },
  ]

  return (
    <div className="home-page">
      <SpiritBg className="spirit-bg" weather={hoveredWeather} />

      <div className="home-content">
        <header className="home-header">
          <span className="home-badge">Weather Diary</span>
          <h1 className="home-title">天气日记</h1>
          <p className="home-subtitle">记录每一天的天空与心情</p>
        </header>

        <nav className="home-weather-grid">
          {weatherOptions.map((w) => (
            <button
              key={w.id}
              className={`home-card ${hoveredWeather === w.id ? 'is-active' : ''}`}
              style={{ '--card-accent': w.accent }}
              onMouseEnter={() => setHoveredWeather(w.id)}
              onMouseLeave={() => setHoveredWeather(null)}
              onClick={() => onEnter?.(w.id)}
            >
              <div className="home-card__glow" />
              <div className="home-card__inner">
                <span className="home-card__icon">{w.icon}</span>
                <div className="home-card__text">
                  <span className="home-card__label">{w.label}</span>
                  <span className="home-card__desc">{w.desc}</span>
                </div>
                <span className="home-card__arrow">→</span>
              </div>
            </button>
          ))}
        </nav>

        <footer className="home-footer">
          <p>选择一种天气，开始书写</p>
        </footer>
      </div>
    </div>
  )
}
