import { NavLink, Outlet } from 'react-router-dom'
import { LayoutDashboard, Users, Bell, BarChart3, Zap, Shield, Wifi } from 'lucide-react'

const navItems = [
  { to: '/dashboard', label: '辖区概览', icon: LayoutDashboard },
  { to: '/elders', label: '老人档案', icon: Users },
  { to: '/alerts', label: '告警中心', icon: Bell },
  { to: '/stats', label: '数据统计', icon: BarChart3 },
  { to: '/simulator', label: '事件模拟', icon: Zap },
]

export default function Layout() {
  return (
    <div className="flex h-screen bg-bg text-ink overflow-hidden">
      {/* 侧边栏 */}
      <aside className="w-60 shrink-0 bg-bg2 border-r border-rule flex flex-col">
        {/* Logo 区域 */}
        <div className="px-5 py-5 border-b border-rule">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-accentBg flex items-center justify-center">
              <Shield className="w-5 h-5 text-accent" strokeWidth={2.2} />
            </div>
            <div>
              <h1 className="text-lg font-bold text-ink">安康守</h1>
              <p className="text-[11px] text-muted">社区管理后台</p>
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

        {/* 底部信息 */}
        <div className="px-4 py-4 border-t border-rule">
          <div className="flex items-center gap-2 text-xs text-muted">
            <span className="w-2 h-2 rounded-full bg-safe"></span>
            <span>系统运行正常</span>
          </div>
        </div>
      </aside>

      {/* 主内容区 */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* 顶部栏 */}
        <header className="h-14 shrink-0 border-b border-rule bg-bg2 flex items-center px-6">
          <h2 className="text-sm font-medium text-muted">社区网格员工作台</h2>
          <div className="ml-auto flex items-center gap-2 text-xs text-safe">
            <Wifi className="w-3.5 h-3.5" />
            <span>实时连接</span>
          </div>
        </header>

        {/* 内容区 */}
        <main className="flex-1 overflow-auto bg-bg p-6">
          <Outlet />
        </main>
      </div>
    </div>
  )
}
