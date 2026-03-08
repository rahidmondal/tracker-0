import { ArrowRight, Bug, Moon, Shield, Sun, Zap } from 'lucide-react';
import { Link } from 'react-router-dom';
import { APP_VERSION } from '../constants/version';
import { useThemeStore } from '../store/theme';

export function Landing() {
  const theme = useThemeStore(state => state.theme);
  const toggleTheme = useThemeStore(state => state.toggleTheme);

  return (
    <div className="min-h-screen flex flex-col items-center justify-center p-8 bg-background relative overflow-hidden">
      {/* Theme Toggle */}
      <button
        onClick={toggleTheme}
        className="absolute top-6 right-6 p-2.5 rounded-full bg-secondary/50 border border-border text-foreground hover:bg-secondary transition-colors z-20 backdrop-blur-sm shadow-sm"
        aria-label="Toggle theme"
      >
        {theme === 'light' ? <Moon size={20} /> : <Sun size={20} />}
      </button>

      {/* Background decoration */}
      <div className="absolute top-[-10%] left-[-10%] w-[40%] h-[40%] rounded-full bg-primary/20 blur-[100px] pointer-events-none" />
      <div className="absolute bottom-[-10%] right-[-10%] w-[40%] h-[40%] rounded-full bg-blue-500/10 blur-[100px] pointer-events-none" />

      {/* Hero */}
      <div className="text-center max-w-2xl mb-16 relative z-10 flex flex-col items-center">
        <div className="inline-flex items-center gap-2 bg-secondary/50 border border-border rounded-full px-4 py-1.5 text-sm text-foreground/80 mb-8 backdrop-blur-sm mt-12 md:mt-0">
          <span className="w-2 h-2 rounded-full bg-green-500 inline-block" />
          {APP_VERSION}- Under Development
        </div>

        <div className="flex justify-center mb-6">
          <div className="p-3 bg-secondary rounded-2xl shadow-sm border border-border">
            <img src="/icon.png" alt="Tracker-0" className="w-16 h-16 rounded-xl" />
          </div>
        </div>

        <h1 className="text-4xl md:text-5xl lg:text-6xl font-extrabold tracking-tight text-foreground mb-6 leading-tight">
          Bug tracking that <br className="hidden md:block" />
          <span className="text-transparent bg-clip-text bg-linear-to-r from-primary to-blue-600">captures itself</span>
        </h1>

        <p className="text-lg md:text-xl text-muted-foreground leading-relaxed mb-10 max-w-xl mx-auto">
          Tracker-0 automatically captures console logs, network errors, and screen recordings the moment a bug is
          reported — no manual steps needed.
        </p>

        <div className="flex flex-col sm:flex-row gap-4 justify-center w-full sm:w-auto px-4">
          <Link
            to="/register"
            id="cta-register"
            className="inline-flex items-center justify-center gap-2 px-8 py-3.5 text-base font-medium text-primary-foreground bg-primary rounded-lg hover:bg-primary/90 transition-colors shadow-sm w-full sm:w-auto"
          >
            Get started free
            <ArrowRight size={18} />
          </Link>
          <Link
            to="/login"
            id="cta-login"
            className="inline-flex items-center justify-center gap-2 px-8 py-3.5 text-base font-medium text-foreground bg-secondary hover:bg-secondary/80 rounded-lg transition-colors border border-border w-full sm:w-auto"
          >
            Sign in
          </Link>
        </div>
      </div>

      {/* Feature cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 max-w-4xl w-full relative z-10 px-4">
        {[
          {
            icon: <Zap size={24} />,
            title: 'Zero-config capture',
            body: 'Install the extension and start capturing bugs instantly.',
            color: 'text-yellow-500',
            bg: 'bg-yellow-500/10',
          },
          {
            icon: <Bug size={24} />,
            title: 'Rich bug context',
            body: 'Console logs, network traces, and screen recordings attached automatically.',
            color: 'text-blue-500',
            bg: 'bg-blue-500/10',
          },
          {
            icon: <Shield size={24} />,
            title: 'API key security',
            body: 'Each project gets its own API key. Rotate anytime from the dashboard.',
            color: 'text-green-500',
            bg: 'bg-green-500/10',
          },
        ].map(f => (
          <div
            key={f.title}
            className="flex flex-col gap-4 p-6 bg-card border border-border rounded-xl shadow-sm hover:shadow-md transition-shadow"
          >
            <div className={`w-12 h-12 rounded-lg flex items-center justify-center ${f.bg} ${f.color}`}>{f.icon}</div>
            <strong className="text-lg text-foreground font-semibold">{f.title}</strong>
            <p className="text-sm text-muted-foreground leading-relaxed m-0">{f.body}</p>
          </div>
        ))}
      </div>
    </div>
  );
}
