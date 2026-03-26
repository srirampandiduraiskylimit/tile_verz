import React, { useState, useMemo, useEffect } from 'react';
import { NavLink, Outlet, useNavigate, useLocation } from 'react-router-dom';
import { useApp } from '../context/AppContext';
import { useAppSelector, useAppDispatch } from '../store/hooks';
import { logout as logoutAction } from '../store/slices/authSlice';
import { toastSuccess } from '../utils/toast';
import {
    LayoutDashboard,
    Box,
    Settings,
    User,
    LogOut,
    Database,
    ImagePlus,
    ChevronLeft,
    ChevronRight
} from 'lucide-react';

const Layout = () => {
    const { user: contextUser, logout: contextLogout, guestSessionExpiry } = useApp();
    const dispatch = useAppDispatch();
    const authUser = useAppSelector((state) => state.auth.user);
    const user = authUser || contextUser;
    const navigate = useNavigate();
    const location = useLocation();
    const [isCollapsed, setIsCollapsed] = useState(false);
    const [guestTimeLeft, setGuestTimeLeft] = useState(null);

    const isGuest = user?.role === 'guest';
    const isSuperAdmin = user?.role === 'superAdmin';
    const isAdminOrSuper = isSuperAdmin || user?.role === 'admin';

    useEffect(() => {
        if (!isGuest || !guestSessionExpiry) {
            setGuestTimeLeft(null);
            return;
        }
        const tick = () => {
            const left = Math.max(0, guestSessionExpiry - Date.now());
            setGuestTimeLeft(left);
        };
        tick();
        const id = setInterval(tick, 1000);
        return () => clearInterval(id);
    }, [isGuest, guestSessionExpiry]);

    const handleLogout = () => {
        // Mark manual logout so other tabs don't show the "signed in elsewhere" toast.
        try {
            localStorage.setItem('tv_manual_logout_at', String(Date.now()));
        } catch (_) {}
        dispatch(logoutAction());
        contextLogout();
        toastSuccess(`Signed out. See you soon, ${user?.name || 'User'}!`);
        navigate('/login');
    };

    useEffect(() => {
        if (!isAdminOrSuper && !isGuest && location.pathname !== '/room-canvas') {
            navigate('/room-canvas', { replace: true });
        }
    }, [isAdminOrSuper, isGuest, location.pathname, navigate]);

    const navItems = useMemo(() => {
        const items = [
            // Normal users don't need dashboard; keep Room Canvas only.
            { path: '/room-canvas', icon: <ImagePlus size={20} />, label: 'Room Canvas' },
        ];
        if (isAdminOrSuper) {
            items.unshift({ path: '/dashboard', icon: <LayoutDashboard size={20} />, label: 'Dashboard' });
        }
        // Visualizer: only super admin sees this sidebar option; admin does not.
        if (isSuperAdmin) {
            items.splice(1, 0, { path: '/visualizer', icon: <Box size={20} />, label: 'Visualizer' });
        }
        if (isAdminOrSuper) {
            items.push({ path: '/admin', icon: <Database size={20} />, label: 'Control & Users' });
            items.push({ path: '/settings', icon: <Settings size={20} />, label: 'Settings' });
        }
        return items;
    }, [isAdminOrSuper, isSuperAdmin]);

    return (
        <div className={`app-container ${isCollapsed ? 'collapsed' : ''}`}>
            <div className="app-bg" aria-hidden="true" />
            {user && (
                <aside className="sidebar">
                    <div className="sidebar-header">
                        {!isCollapsed && (
                            <div className="logo">
                                <h2><span className="logo-tile">Tile</span><span className="logo-verz">verz</span></h2>
                            </div>
                        )}
                        <button
                            className="toggle-btn"
                            onClick={() => setIsCollapsed(!isCollapsed)}
                            title={isCollapsed ? "Expand Sidebar" : "Collapse Sidebar"}
                        >
                            {isCollapsed ? <ChevronRight size={20} /> : <ChevronLeft size={20} />}
                        </button>
                    </div>

                    <nav>
                        {navItems.map(item => (
                            <NavLink
                                key={item.path}
                                to={item.path}
                                className={({ isActive }) => isActive ? 'nav-item active' : 'nav-item'}
                                title={isCollapsed ? item.label : ""}
                            >
                                {item.icon}
                                {!isCollapsed && <span>{item.label}</span>}
                            </NavLink>
                        ))}
                    </nav>

                    <div className="sidebar-footer">
                        {isGuest && guestTimeLeft != null && !isCollapsed && (
                            <div style={{ padding: '6px 10px', marginBottom: '6px', background: guestTimeLeft <= 60000 ? '#fef2f2' : '#f0fdf4', borderRadius: '8px', fontSize: '11px', fontWeight: '600', color: guestTimeLeft <= 60000 ? '#991b1b' : '#166534', textAlign: 'center' }}>
                                {guestTimeLeft > 0
                                    ? `${Math.floor(guestTimeLeft / 60000)}:${String(Math.floor((guestTimeLeft % 60000) / 1000)).padStart(2, '0')} left`
                                    : 'Session ended'}
                            </div>
                        )}
                        <div className="user-info" title={isCollapsed ? (user?.name || 'User') : ""}>
                            <User size={20} />
                            {!isCollapsed && <span>{user?.name || 'User'}</span>}
                        </div>
                        <button onClick={handleLogout} className="logout-btn" title={isCollapsed ? "Logout" : ""}>
                            <LogOut size={20} />
                            {!isCollapsed && <span>Logout</span>}
                        </button>
                    </div>
                </aside>
            )}
            <main className="main-content">
                <div className="main-content-inner">
                    <Outlet />
                </div>
            </main>

            <style>{`
                .app-container {
                    display: flex;
                    height: 100vh;
                    width: 100vw;
                    background: #f1f5f9;
                    color: #0f172a;
                    font-family: 'Inter', sans-serif;
                    overflow: hidden;
                }
                .sidebar {
                    width: 240px;
                    background: #ffffff;
                    border-right: 1px solid #e2e8f0;
                    display: flex;
                    flex-direction: column;
                    padding: 1.5rem 1rem;
                    transition: width 0.3s cubic-bezier(0.4, 0, 0.2, 1);
                    position: relative;
                    box-shadow: 0 1px 3px rgba(0,0,0,0.05);
                }
                .collapsed .sidebar {
                    width: 72px;
                    padding: 1.5rem 0.75rem;
                }
                .sidebar-header {
                    display: flex;
                    align-items: center;
                    justify-content: space-between;
                    margin-bottom: 2rem;
                    min-height: 40px;
                }
                .collapsed .sidebar-header {
                    justify-content: center;
                }
                .logo h2 {
                    margin: 0;
                    letter-spacing: -0.025em;
                    font-size: 1.25rem;
                    font-weight: 900;
                    font-family: 'DM Sans', system-ui, sans-serif;
                    white-space: nowrap;
                    overflow: hidden;
                }
                .logo h2 .logo-tile {
                    color: #0f172a;
                    font-weight: 900;
                }
                .logo h2 .logo-verz {
                    color: var(--primary, #dc2626);
                    font-weight: 900;
                }
                .toggle-btn {
                    background: #f1f5f9;
                    border: 1px solid #e2e8f0;
                    color: #64748b;
                    padding: 0.4rem;
                    border-radius: 0.5rem;
                    cursor: pointer;
                    display: flex;
                    align-items: center;
                    justify-content: center;
                    transition: all 0.2s;
                }
                .toggle-btn:hover {
                    background: #e2e8f0;
                    color: #0f172a;
                }
                nav {
                    flex: 1;
                }
                .nav-item {
                    display: flex;
                    align-items: center;
                    gap: 0.75rem;
                    padding: 0.75rem 1rem;
                    color: #64748b;
                    text-decoration: none;
                    border-radius: 0.5rem;
                    margin-bottom: 0.5rem;
                    transition: all 0.2s;
                    white-space: nowrap;
                }
                .collapsed .nav-item {
                    justify-content: center;
                    padding: 0.75rem;
                    gap: 0;
                }
                .nav-item:hover {
                    background: #f1f5f9;
                    color: #0f172a;
                }
                .nav-item.active {
                    background: var(--primary-light, #fef2f2);
                    color: var(--primary, #dc2626);
                }
                .sidebar-footer {
                    border-top: 1px solid #e2e8f0;
                    padding-top: 1.5rem;
                }
                .user-info {
                    display: flex;
                    align-items: center;
                    gap: 0.75rem;
                    margin-bottom: 1rem;
                    color: #64748b;
                    padding: 0 0.5rem;
                    white-space: nowrap;
                }
                .collapsed .user-info {
                    justify-content: center;
                    padding: 0;
                    gap: 0;
                }
                .logout-btn {
                    display: flex;
                    align-items: center;
                    gap: 0.75rem;
                    width: 100%;
                    padding: 0.75rem;
                    background: transparent;
                    border: 1px solid #e2e8f0;
                    color: #dc2626;
                    border-radius: 0.5rem;
                    cursor: pointer;
                    transition: all 0.2s;
                    white-space: nowrap;
                    overflow: hidden;
                }
                .collapsed .logout-btn {
                    justify-content: center;
                    padding: 0.75rem 0;
                    gap: 0;
                }
                .logout-btn:hover {
                    background: #fef2f2;
                    border-color: #dc2626;
                }
                .main-content {
                    flex: 1;
                    min-height: 0;
                    display: flex;
                    flex-direction: column;
                    position: relative;
                    background: #f8fafc;
                }
                .main-content-inner {
                    flex: 1;
                    min-height: 0;
                    display: flex;
                    flex-direction: column;
                    overflow: hidden;
                }
                .main-content-inner > * {
                    flex: 1;
                    min-height: 0;
                    min-width: 0;
                    display: flex;
                    flex-direction: column;
                    overflow: auto;
                }
            `}</style>
        </div>
    );
};

export default Layout;
