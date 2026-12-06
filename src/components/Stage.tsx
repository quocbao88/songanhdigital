import type {CSSProperties} from 'react';
import {useReducedMotion, useScene} from '../lib/hooks';
import {useCopy} from '../lib/i18n';
import {Check, Lock} from './Icons';

/** Ranh giới tiến độ (0–1) giữa bốn bước: Khảo sát | Thiết kế & xây dựng | Ra mắt | Bảo trì. */
const EDGES = [0.25, 0.55, 0.78] as const;

/** Khung trình duyệt minh họa. Trang trí thuần túy: toàn bộ nội dung thật nằm trong danh sách bước. */
function Frame({url, live, checks}: {url: string; live: string; checks: string[]}) {
  const blocks = (n: number) => ({'--i': n}) as CSSProperties;
  return (
    <div className="frame-wrap" aria-hidden="true">
      <div className="frame">
        <div className="frame-bar">
          <i />
          <i />
          <i />
          <div className="frame-url">
            <Lock />
            {url}
          </div>
        </div>
        <div className="frame-body">
          <div className="m-glow" />
          <div className="m-nav">
            <span className="mb m-logo" style={blocks(0)} />
            <span className="links">
              <span className="mb m-link" style={blocks(1)} />
              <span className="mb m-link" style={blocks(2)} />
              <span className="mb m-link" style={blocks(3)} />
            </span>
            <span className="mb m-btn" style={blocks(4)} />
          </div>
          <div className="m-hero">
            <span className="mb m-h1 a" style={blocks(5)} />
            <span className="mb m-h1 b" style={blocks(6)} />
            <span className="mb m-p" style={blocks(7)} />
            <span className="mb m-cta" style={blocks(8)} />
          </div>
          <div className="m-cards">
            <span className="mb m-card" style={blocks(9)} />
            <span className="mb m-card" style={blocks(10)} />
            <span className="mb m-card" style={blocks(11)} />
          </div>
        </div>
        <span className="m-live">{live}</span>
        <div className="m-checks">
          {checks.map((c) => (
            <span key={c}>
              <Check />
              {c}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}

/** Hero + cảnh lắp ráp. Một khoảnh khắc cuộn duy nhất của trang. */
export function Stage() {
  const {hero, scene} = useCopy();
  const reduced = useReducedMotion();
  const {ref, step} = useScene(EDGES, reduced);

  return (
    <div className="surface-dark" id="top">
      <section className="hero wrap" aria-labelledby="hero-title">
        <h1 id="hero-title" className="t-display">
          <span>{hero.line1}</span>
          <span>{hero.line2}</span>
        </h1>
        <p className="t-lead">{hero.sub}</p>
        <div className="cta-row">
          <a href="#contact" className="btn btn-primary">
            {hero.cta}
          </a>
          <a href="#process" className="link">
            {hero.more}
          </a>
        </div>
      </section>

      <section id="process" ref={ref} className="scene" aria-labelledby="scene-title">
        <div className="scene-pin">
          <div className="wrap scene-grid">
            <div className="scene-copy">
              <p className="t-eyebrow">{scene.eyebrow}</p>
              <h2 id="scene-title" className="t-h2">
                {scene.title}
              </h2>
              <ol className="steps">
                {scene.steps.map((s, i) => (
                  <li key={s.title} className={`step${!reduced && i === step ? ' is-active' : ''}`} aria-current={!reduced && i === step ? 'step' : undefined}>
                    <h3>
                      <span className="sr-only">
                        {scene.stepLabel} {i + 1}:{' '}
                      </span>
                      {s.title}
                    </h3>
                    <div className="step-body">
                      <p>{s.body}</p>
                    </div>
                  </li>
                ))}
              </ol>
            </div>
            <Frame url={scene.frameUrl} live={scene.live} checks={scene.checks} />
          </div>
        </div>
      </section>
    </div>
  );
}
