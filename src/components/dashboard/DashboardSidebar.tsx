import { Activity, Globe, BarChart3, Shield, Database, AlertTriangle, X, Menu, Beaker } from 'lucide-react';

interface SidebarProps {
  activeTab: string;
  onTabChange: (tab: string) => void;
  isOpen: boolean;
  onToggle: () => void;
}

const navItems = [
  { id: 'dashboard', label: 'Dashboard', icon: Activity },
  { id: 'map', label: 'Global Map', icon: Globe },
  { id: 'analytics', label: 'Analytics', icon: BarChart3 },
  { id: 'outbreaks', label: 'Outbreaks', icon: AlertTriangle },
  { id: 'analysis', label: 'Outbreak Analysis', icon: Beaker },
  { id: 'risk', label: 'Risk Engine', icon: Shield },
  { id: 'pipeline', label: 'Data Pipeline', icon: Database },
];

const DashboardSidebar = ({ activeTab, onTabChange, isOpen, onToggle }: SidebarProps) => {
  const handleTabChange = (tab: string) => {
    onTabChange(tab);
    // Close sidebar on mobile after selection
    if (window.innerWidth < 1024) {
      onToggle();
    }
  };

  return (
    <>
      {/* Mobile overlay */}
      {isOpen && (
        <div
          className="fixed inset-0 bg-black/60 z-40 lg:hidden"
          onClick={onToggle}
        />
      )}

      <aside className={`fixed left-0 top-0 bottom-0 w-64 bg-sidebar border-r border-sidebar-border flex flex-col z-50 transition-transform duration-300
        ${isOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'}`}>
        {/* Logo */}
        <div className="p-6 border-b border-sidebar-border">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-primary/20 flex items-center justify-center glow-border">
              <Activity className="w-5 h-5 text-primary" />
            </div>
            <div className="flex-1">
              <h1 className="text-lg font-bold text-foreground tracking-tight">EPIDEMIC-X</h1>
              <p className="text-xs text-muted-foreground font-mono">v2.1.0 • LIVE</p>
            </div>
            <button onClick={onToggle} className="lg:hidden text-muted-foreground hover:text-foreground">
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Navigation */}
        <nav className="flex-1 p-4 space-y-1">
          <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-3 px-3">
            Main Menu
          </p>
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => handleTabChange(item.id)}
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-all duration-200
                  ${isActive
                    ? 'bg-primary/10 text-primary glow-border'
                    : 'text-sidebar-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground'
                  }`}
              >
                <Icon className="w-4 h-4" />
                {item.label}
                {item.id === 'outbreaks' && (
                  <span className="ml-auto bg-alert-red text-foreground text-xs font-mono px-1.5 py-0.5 rounded-full">
                    !
                  </span>
                )}
              </button>
            );
          })}
        </nav>


        {/* System Status */}
        <div className="p-4 border-t border-sidebar-border">
          <div className="glass-card p-3 rounded-lg">
            <div className="flex items-center gap-2 mb-2">
              <div className="w-2 h-2 rounded-full bg-alert-green pulse-dot" />
              <span className="text-xs font-medium text-foreground">System Online</span>
            </div>
            <p className="text-xs text-muted-foreground font-mono">
              Data: WHO + Kaggle
            </p>
            <p className="text-xs text-muted-foreground font-mono">
              WHO API: Connected
            </p>
          </div>
        </div>
      </aside>
    </>
  );
};

export default DashboardSidebar;
