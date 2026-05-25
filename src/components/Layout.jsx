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
    ChevronRight,
    Sparkles
} from 'lucide-react';

const Layout = () => {
    const { logout: contextLogout, guestSessionExpiry } = useApp();
    const dispatch = useAppDispatch();
    const authUser = useAppSelector((state) => state.auth.user);
    const navigate = useNavigate();
    const location = useLocation();
    const [guestTimeLeft, setGuestTimeLeft] = useState(null);

    const isGuest = authUser?.role === 'guest' || authUser == null;
    const isSuperAdmin = authUser?.role === 'superAdmin';
    const isAdminOrSuper = isSuperAdmin || authUser?.role === 'admin';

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
        try {
            localStorage.setItem('tv_manual_logout_at', String(Date.now()));
        } catch (_) {}
        dispatch(logoutAction());
        contextLogout();
        toastSuccess(`Signed out. See you soon!`);
        navigate('/login');
    };

    const navItems = useMemo(() => {
        const items = [
            { path: '/room-canvas', label: 'Room Canvas' },
        ];
        if (isAdminOrSuper) {
            items.unshift({ path: '/dashboard', label: 'Dashboard' });
        }
        if (isSuperAdmin) {
            items.splice(1, 0, { path: '/visualizer', label: 'Visualizer' });
        }
        if (isAdminOrSuper) {
            items.push({ path: '/admin', label: 'Admin' });
            items.push({ path: '/settings', label: 'Settings' });
        }
        return items;
    }, [isAdminOrSuper, isSuperAdmin]);

    const isRoomCanvas = location.pathname === '/room-canvas';

    return (
        <div className="app-container">
            <div className="app-bg" aria-hidden="true" />
            
            {authUser && (
                <header className="global-header">
                    <div className="header-left">
                        <div className="logo">
                            <h2><span className="logo-tile">Tile</span><span className="logo-verz">verz</span></h2>
                        </div>
                        <nav className="header-nav">
                            {navItems.map(item => (
                                <NavLink
                                    key={item.path}
                                    to={item.path}
                                    className={({ isActive }) => isActive ? 'nav-link active' : 'nav-link'}
                                >
                                    {item.label}
                                </NavLink>
                            ))}
                        </nav>
                    </div>
                    <div className="header-right">
                        {isGuest && guestTimeLeft != null && (
                            <div style={{ padding: '6px 12px', background: guestTimeLeft <= 60000 ? '#fef2f2' : '#f0fdf4', borderRadius: '8px', fontSize: '12px', fontWeight: '700', color: guestTimeLeft <= 60000 ? '#991b1b' : '#166534' }}>
                                {guestTimeLeft > 0
                                    ? `${Math.floor(guestTimeLeft / 60000)}:${String(Math.floor((guestTimeLeft % 60000) / 1000)).padStart(2, '0')} left`
                                    : 'Session ended'}
                            </div>
                        )}
                        <div className="user-info">
                            <User size={18} />
                            <span>{authUser?.name || 'User'}</span>
                        </div>
                        <button onClick={handleLogout} className="logout-header-btn">
                            <LogOut size={18} />
                            <span>Logout</span>
                        </button>
                    </div>
                </header>
            )}

            <main className="main-content">
                <div className="main-content-inner">
                    <Outlet />
                </div>
            </main>

            <style>{`
                .app-container {
                    display: flex;
                    flex-direction: column;
                    height: 100vh;
                    width: 100vw;
                    background: #f1f5f9;
                    color: #0f172a;
                    font-family: 'Inter', sans-serif;
                    overflow: hidden;
                }
                .global-header {
                    height: 64px;
                    background: #ffffff;
                    border-bottom: 1px solid #e2e8f0;
                    display: flex;
                    align-items: center;
                    justify-content: space-between;
                    padding: 0 1.5rem;
                    z-index: 100;
                    flex-shrink: 0;
                }
                .header-left {
                    display: flex;
                    align-items: center;
                    gap: 2rem;
                }
                .logo h2 {
                    margin: 0;
                    letter-spacing: -0.025em;
                    font-size: 1.25rem;
                    font-weight: 900;
                    font-family: 'DM Sans', system-ui, sans-serif;
                }
                .logo h2 .logo-tile {
                    color: #0f172a;
                }
                .logo h2 .logo-verz {
                    color: #dc2626;
                }
                .header-nav {
                    display: flex;
                    align-items: center;
                    gap: 1.5rem;
                }
                .nav-link {
                    font-size: 0.9375rem;
                    font-weight: 600;
                    color: #64748b;
                    text-decoration: none;
                    transition: all 0.2s;
                    padding: 0.5rem 0;
                    border-bottom: 2px solid transparent;
                }
                .nav-link:hover {
                    color: #0f172a;
                }
                .nav-link.active {
                    color: #dc2626;
                    border-bottom-color: #dc2626;
                }
                .header-right {
                    display: flex;
                    align-items: center;
                    gap: 1.5rem;
                }
                .user-info {
                    display: flex;
                    align-items: center;
                    gap: 0.5rem;
                    color: #64748b;
                    font-size: 0.875rem;
                    font-weight: 500;
                }
                .logout-header-btn {
                    display: flex;
                    align-items: center;
                    gap: 0.5rem;
                    padding: 0.5rem 0.75rem;
                    background: transparent;
                    border: 1px solid #e2e8f0;
                    color: #dc2626;
                    border-radius: 0.5rem;
                    cursor: pointer;
                    transition: all 0.2s;
                    font-size: 0.875rem;
                    font-weight: 600;
                }
                .logout-header-btn:hover {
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
