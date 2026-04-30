import { useEffect, useRef, useState } from 'react'
import { SpiritBg } from './SpiritBg'
import FuzzyText from './components/FuzzyText'
import sceneBg from './scene-bg.png'
import sceneTail from './scene-tail.png'
import './Home.css'

export function Home({ onEnter }) {
  const [hoveredWeather, setHoveredWeather] = useState(null)
  const [hasRevealedScene, setHasRevealedScene] = useState(false)
  const cardRef = useRef(null)
  const stopMarkerRef = useRef(null)
  const sceneTailRef = useRef(null)

  useEffect(() => {
    const scrollEl = cardRef.current
    if (!scrollEl) return

    const getMaxScroll = () => {
      const marker = stopMarkerRef.current
      if (!marker) return Infinity
      return marker.offsetTop
    }

    const onWheel = (e) => {
      const max = getMaxScroll()
      if (e.deltaY > 0 && scrollEl.scrollTop >= max) {
        e.preventDefault()
        scrollEl.scrollTop = max
      }
    }

    const onScroll = () => {
      const max = getMaxScroll()
      if (scrollEl.scrollTop > max) {
        scrollEl.scrollTop = max
      }
    }

    scrollEl.addEventListener('wheel', onWheel, { passive: false })
    scrollEl.addEventListener('scroll', onScroll, { passive: true })
    return () => {
      scrollEl.removeEventListener('wheel', onWheel)
      scrollEl.removeEventListener('scroll', onScroll)
    }
  }, [])

  const weatherOptions = [
    { id: 'sunny', label: '预览场景一', icon: '☀️', accent: '#a8c8e8' },
    { id: 'rain', label: '预览场景二', icon: '🌧️', accent: '#ccc8c0' },
    { id: 'snow', label: '预览场景三', icon: '❄️', accent: '#f0cfc7' },
  ]

  useEffect(() => {
    const handleWheel = (e) => {
      if (e.deltaY > 0 && !hasRevealedScene) {
        setHasRevealedScene(true)
      }
    }

    const handleScroll = () => {
      if (window.scrollY > 0 && !hasRevealedScene) {
        setHasRevealedScene(true)
      }
    }

    if (window.scrollY > 0) {
      setHasRevealedScene(true)
    }

    window.addEventListener('wheel', handleWheel, { passive: true })
    window.addEventListener('scroll', handleScroll, { passive: true })

    return () => {
      window.removeEventListener('wheel', handleWheel)
      window.removeEventListener('scroll', handleScroll)
    }
  }, [hasRevealedScene])

  const hasScrolled = hasRevealedScene ? 1 : 0
  const heroCardProgress = hasScrolled

  return (
    <div
      className="home-page"
      style={{
        '--scene-reveal-progress': hasScrolled,
        '--hero-card-progress': heroCardProgress,
        '--hero-card-visible': hasScrolled,
      }}
    >
      {/* 第一屏：视频 + 标题 + 天气卡片 */}
      <section className="section-hero">
        <SpiritBg className="spirit-bg" weather={hoveredWeather} />
        <div className="home-content">
          <header className="home-header">
            <span className="home-badge">Weather Diary</span>
            <FuzzyText
              fontSize="clamp(2.4rem, 5.5vw, 3.8rem)"
              fontWeight={600}
              fontFamily="'Noto Serif SC', serif"
              color="#f0f0f0"
              baseIntensity={0.12}
              hoverIntensity={0.6}
              fuzzRange={20}
              letterSpacing={6}
              className="home-title"
            >
              小岛日记
            </FuzzyText>
            <p className="home-subtitle">Immersive Emotional Management</p>
          </header>

        </div>

        <div className={`hero-preview-card${hasRevealedScene ? ' is-visible' : ''}`}>
          <div ref={cardRef} className="hero-preview-card__scroll">
            <div className="hero-preview-card__content">
            <h2 className="hero-preview-card__title">关于这个项目</h2>
            <p className="hero-preview-card__intro">
              这是一个和 AI 录音豆设备打通、部署在本地的项目，暂不能对外使用。为了让大家更清楚这个项目在做什么，所以搭建了一个预览网页～
            </p>
            <div className="hero-preview-card__divider" />
            <h3 ref={stopMarkerRef} className="hero-preview-card__subtitle">背景</h3>
            <p className="hero-preview-card__text">
              我有用 AI 录音豆记录日常对话的习惯，但目前飞书录音豆提供的 AI 能力较弱，不能满足我结构化处理的需求，同时用 Claude 整理出来的内容不够生动。我想给自己打造一个沉浸式的内容体验，所以用 IDE 工具对我的数据进行了再利用，来实现两个目的：
            </p>
            <ul className="hero-preview-card__list">
              <li>结构化日程记录 —— 干了什么 / 今天的表达怎么样</li>
              <li>场景化的查看体验 —— 不是只查看消息，而是有更生动的情绪信息</li>
            </ul>
            <div className="hero-preview-card__divider" />
            <h3 className="hero-preview-card__subtitle">实现路径</h3>
            <ol className="hero-preview-card__steps">
              <li>用飞书 CLI，让 Claude Code 能获取在飞书上的音频源文件</li>
              <li>AI 整合音频，将音频文字输出结构化，同时填充在前置搭建好的场景化页面里</li>
              <li>数据存储到云端，每天定时将今天的总结发送至灵动岛</li>
            </ol>
            <div className="hero-preview-card__divider" />
            <h3 className="hero-preview-card__subtitle">当前进展</h3>
            <p className="hero-preview-card__text">
              已完成 1 和 2，部署到云端和在灵动岛上展示目前还未完成。可以通过下方的【场景查看】预览文字的结构化和场景化的展示效果。
            </p>
            <div className="hero-preview-card__action">
              <button className="hero-preview-card__btn" onClick={() => {
                sceneTailRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' })
              }}>
                场景预览
              </button>
            </div>
            </div>
          </div>
        </div>
      </section>

      <div className="scene-reveal">
        {/* 第二屏：山脉风景 */}
        <section className="section-scene">
          <img src={sceneBg} alt="" className="section-scene__bg" />
        </section>

        <section className="section-scene-tail">
          <img src={sceneTail} alt="" className="section-scene__bg section-scene__bg--tail" />
          <nav ref={sceneTailRef} className="scene-tail__cards">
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
                  <div className="home-card__text">
                    <span className="home-card__label">{w.label}</span>
                  </div>
                </div>
              </button>
            ))}
          </nav>
        </section>
      </div>

      <section className="section-black-tail">
        <div className="black-tail__info">
          <h3 className="black-tail__info-title">数据来源说明</h3>
          <p className="black-tail__info-text">
            1. 场景中的文字数据为 AI 对录音豆内容的结构化整理。2. 文字和场景的对应关系由 AI 根据当天内容进行对应展示。3. 理想态是在灵动岛中展示，本处只做简单预览。
          </p>
        </div>
      </section>
    </div>
  )
}
