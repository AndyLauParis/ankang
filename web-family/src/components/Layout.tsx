import { NavLink, Outlet } from 'react-router-dom'
import { Home, Activity, Bell, Heart } from 'lucide-react'

const navItems = [
  { to: '/', label: '首页', icon: Home, end: true },
  { to: '/rhythm', label: '节律图表', icon: Activity },
  { to: '/alerts', label: '告警通知', icon: Bell },
]

export default function Layout() {
  return (
    <div className="flex h-screen bg-bg text-ink overflow-hidden">
      {/* 侧边栏 */}
      <aside className="w-60 shrink-0 bg-bg2 border-r border-rule flex flex-col">
        {/* Logo */}
        <div className="px-5 py-5 border-b border-rule">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-accentBg flex items-center justify-center">
              <Heart className="w-5 h-5 text-accent" strokeWidth={2.2} />
            </div>
            <div>
              <h1 className="text-lg font-bold text-ink">安康守</h1>
              <p className="text-[11px] text-muted">守护家人每一天</p>
            </div>
          </div>
        </div>

        {/* 导航 */}
        <nav className="flex-1 py-5 px-3">
          <div className="space-y-1">
            {navItems.map((item) => {
              const Icon = item.icon
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.end}
                  className={({ isActive }) =>
                    `flex items-center gap-3 px-4 py-3 rounded-xl text-sm transition-all duration-150 ${
                      isActive
                        ? 'bg-accentBg text-accent font-medium'
                        : 'text-muted hover:text-ink hover:bg-bg3'
                    }`
                  }
                >
                  {({ isActive }) => (
                    <>
                      <Icon className={`w-[18px] h-[18px] ${isActive ? 'text-accent' : ''}`} />
                      <span>{item.label}</span>
                    </>
                  )}
                </NavLink>
              )
            })}
          </div>
        </nav>

        {/* 底部 — 温馨提示 */}
        <div className="px-4 py-4 border-t border-rule">
          <div className="flex items-center gap-2 text-xs text-muted">
            <span className="w-2 h-2 rounded-full bg-safe"></span>
            <span>守护中</span>
          </div>
        </div>
      </aside>

      {/* 主内容 */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="h-14 shrink-0 border-b border-rule bg-bg2 flex items-center px-6">
          <h2 className="text-sm font-medium text-muted">家属守护端</h2>
        </header>

        <main className="flex-1 overflow-auto bg-bg p-6">
          <Outlet />
        </main>
      </div>
    </div>
  )
}
