import { Bug, Plus, Settings } from 'lucide-react';
import { Link } from 'react-router-dom';

export function Home() {
  return (
    <div className="flex flex-col items-center justify-center p-8 bg-card border border-border rounded-xl shadow-sm text-center max-w-2xl mx-auto mt-10">
      <div className="flex justify-center mb-6">
        <div className="bg-secondary p-4 rounded-full border border-border">
          <Bug size={48} className="text-primary" />
        </div>
      </div>

      <h2 className="text-2xl font-bold text-foreground mb-3">Welcome to Tracker-0</h2>
      <p className="text-muted-foreground text-sm max-w-md mb-8 leading-relaxed mx-auto">
        The minimalist bug tracking command center. Capture console logs, network errors, and visual feedback
        automatically using the secure extension.
      </p>

      <div className="flex flex-col sm:flex-row gap-4 justify-center w-full px-4">
        <Link
          to="/settings"
          className="inline-flex items-center justify-center gap-2 px-6 py-2.5 text-sm font-medium text-primary-foreground bg-primary rounded-md hover:bg-primary/90 transition-colors shadow-sm w-full sm:w-auto"
        >
          <Settings size={16} />
          Generate API Key
        </Link>
        <Link
          to="/"
          className="inline-flex items-center justify-center gap-2 px-6 py-2.5 text-sm font-medium text-foreground bg-secondary hover:bg-secondary/80 rounded-md transition-colors border border-border w-full sm:w-auto"
        >
          <Plus size={16} />
          View Reports
        </Link>
      </div>
    </div>
  );
}
