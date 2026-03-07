import { ArrowRight, Bug, Shield, Zap } from 'lucide-react';
import { Link } from 'react-router-dom';

export function Landing() {
  return (
    <div
      style={{
        minHeight: '100vh',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '40px 20px',
        background: 'var(--color-bg)',
      }}
    >
      {/* Hero */}
      <div style={{ textAlign: 'center', maxWidth: 560, marginBottom: 48 }}>
        <div
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 10,
            background: 'var(--color-bg-alt)',
            border: '1px solid var(--color-border)',
            borderRadius: 20,
            padding: '6px 16px',
            fontSize: '0.8rem',
            color: 'var(--color-text-muted)',
            marginBottom: 24,
          }}
        >
          <span
            style={{
              width: 8,
              height: 8,
              borderRadius: '50%',
              background: 'var(--color-success)',
              display: 'inline-block',
            }}
          />
          v1 · Developer Preview
        </div>

        <div style={{ display: 'flex', justifyContent: 'center', marginBottom: 20 }}>
          <img src="/icon.png" alt="Tracker-0" style={{ width: 56, height: 56, borderRadius: 12 }} />
        </div>

        <h1
          style={{
            fontSize: 'clamp(2rem, 5vw, 3rem)',
            fontWeight: 700,
            lineHeight: 1.15,
            color: 'var(--color-text)',
            marginBottom: 16,
          }}
        >
          Bug tracking that
          <br />
          <span style={{ color: 'var(--color-accent)' }}>captures itself</span>
        </h1>

        <p
          style={{
            fontSize: '1.05rem',
            color: 'var(--color-text-muted)',
            lineHeight: 1.6,
            marginBottom: 32,
          }}
        >
          Tracker-0 automatically captures console logs, network errors, and screen recordings the moment a bug is
          reported — no manual steps needed.
        </p>

        <div style={{ display: 'flex', gap: 12, justifyContent: 'center', flexWrap: 'wrap' }}>
          <Link
            to="/register"
            id="cta-register"
            className="btn btn-primary"
            style={{ display: 'inline-flex', gap: 8, padding: '10px 24px', fontSize: '0.95rem' }}
          >
            Get started free
            <ArrowRight size={16} />
          </Link>
          <Link
            to="/login"
            id="cta-login"
            className="btn btn-secondary"
            style={{ display: 'inline-flex', gap: 8, padding: '10px 24px', fontSize: '0.95rem' }}
          >
            Sign in
          </Link>
        </div>
      </div>

      {/* Feature cards */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
          gap: 16,
          maxWidth: 680,
          width: '100%',
        }}
      >
        {[
          {
            icon: <Zap size={20} />,
            title: 'Zero-config capture',
            body: 'Install the extension and start capturing bugs instantly.',
          },
          {
            icon: <Bug size={20} />,
            title: 'Rich bug context',
            body: 'Console logs, network traces, and screen recordings attached automatically.',
          },
          {
            icon: <Shield size={20} />,
            title: 'API key security',
            body: 'Each project gets its own API key. Rotate anytime from the dashboard.',
          },
        ].map(f => (
          <div
            key={f.title}
            className="card"
            style={{ padding: '20px', display: 'flex', flexDirection: 'column', gap: 10 }}
          >
            <div style={{ color: 'var(--color-accent)' }}>{f.icon}</div>
            <strong style={{ fontSize: '0.9rem', color: 'var(--color-text)' }}>{f.title}</strong>
            <p style={{ fontSize: '0.82rem', color: 'var(--color-text-muted)', lineHeight: 1.5, margin: 0 }}>
              {f.body}
            </p>
          </div>
        ))}
      </div>
    </div>
  );
}
