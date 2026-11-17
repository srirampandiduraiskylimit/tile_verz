import React, { useState, useEffect } from 'react';
import { useApp } from '../../context/AppContext';
import { useAppSelector, useAppDispatch } from '../../store/hooks';
import { getProfile, updateProfile } from '../../store/slices/authSlice';
import { toastError, toastSuccess } from '../../utils/toast';

const SettingsView = () => {
    const { settings, setSettings } = useApp();
    const dispatch = useAppDispatch();
    const authUser = useAppSelector((state) => state.auth.user);
    const token = useAppSelector((state) => state.auth.token);
    const [profile, setProfile] = useState({ name: '', email: '' });
    const [newPassword, setNewPassword] = useState('');
    const [profileLoading, setProfileLoading] = useState(false);
    const [profileSaved, setProfileSaved] = useState(false);
    const [profileError, setProfileError] = useState(null);

    useEffect(() => {
        if (authUser) {
            setProfile({ name: authUser.name || '', email: authUser.email || '' });
        } else if (token) {
            dispatch(getProfile());
        }
    }, [authUser, token, dispatch]);

    const handleSaveProfile = async (e) => {
        e.preventDefault();
        setProfileError(null);
        setProfileSaved(false);
        setProfileLoading(true);
        try {
            const data = { name: profile.name, email: profile.email };
            if (newPassword.trim()) data.password = newPassword;
            await dispatch(updateProfile(data));
            setProfileSaved(true);
            setNewPassword('');
            toastSuccess('Profile updated');
        } catch (err) {
            setProfileError(err.payload?.error || err.message || 'Update failed');
            toastError(err, 'Failed to update profile');
        } finally {
            setProfileLoading(false);
        }
    };

    const isDark = (settings?.theme || 'dark') === 'dark';

    const handleThemeChange = (newTheme) => {
        setSettings((prev) => ({ ...prev, theme: newTheme }));
        toastSuccess(`Switched to ${newTheme === 'dark' ? 'Dark' : 'Light'} Mode`);
    };

    return (
        <div style={{ padding: '2rem' }}>
            <h1 style={{ fontSize: '2rem', marginBottom: '2rem', color: isDark ? '#f8fafc' : '#0f172a' }}>Settings</h1>

            {token && (
                <>
                    <div style={{ maxWidth: '600px', background: isDark ? '#111827' : '#ffffff', padding: '2rem', borderRadius: '1rem', border: `1px solid ${isDark ? '#1e293b' : '#e2e8f0'}`, boxShadow: '0 1px 3px rgba(0,0,0,0.06)', marginBottom: '2rem' }}>
                        <h3 style={{ marginBottom: '1rem', color: isDark ? '#f8fafc' : '#0f172a' }}>Profile (token-based)</h3>
                        <form onSubmit={handleSaveProfile} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                            {profileError && <p style={{ margin: 0, color: '#b91c1c', fontSize: '0.9rem' }}>{profileError}</p>}
                            {profileSaved && <p style={{ margin: 0, color: '#16a34a', fontSize: '0.9rem' }}>Profile updated.</p>}
                            <input type="text" placeholder="Name" value={profile.name} onChange={(e) => setProfile(p => ({ ...p, name: e.target.value }))} style={{ padding: '0.75rem', border: `1px solid ${isDark ? '#334155' : '#e2e8f0'}`, background: isDark ? '#1e293b' : '#ffffff', color: isDark ? '#f8fafc' : '#0f172a', borderRadius: '8px' }} />
                            <input type="email" placeholder="Email" value={profile.email} onChange={(e) => setProfile(p => ({ ...p, email: e.target.value }))} style={{ padding: '0.75rem', border: `1px solid ${isDark ? '#334155' : '#e2e8f0'}`, background: isDark ? '#1e293b' : '#ffffff', color: isDark ? '#f8fafc' : '#0f172a', borderRadius: '8px' }} />
                            <input type="password" placeholder="New password (leave blank to keep)" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} style={{ padding: '0.75rem', border: `1px solid ${isDark ? '#334155' : '#e2e8f0'}`, background: isDark ? '#1e293b' : '#ffffff', color: isDark ? '#f8fafc' : '#0f172a', borderRadius: '8px' }} />
                            <button type="submit" disabled={profileLoading} style={{ padding: '0.75rem 1.5rem', background: profileLoading ? '#e2e8f0' : '#000F45', color: 'white', border: 'none', borderRadius: '8px', fontWeight: '600', cursor: profileLoading ? 'not-allowed' : 'pointer' }}>{profileLoading ? 'Saving…' : 'Save profile'}</button>
                        </form>
                    </div>
                </>
            )}

            <div style={{ maxWidth: '600px', background: isDark ? '#111827' : '#ffffff', padding: '2rem', borderRadius: '1rem', border: `1px solid ${isDark ? '#1e293b' : '#e2e8f0'}`, boxShadow: '0 1px 3px rgba(0,0,0,0.06)' }}>
                <div style={{ marginBottom: '2rem' }}>
                    <h3 style={{ marginBottom: '1rem', color: isDark ? '#f8fafc' : '#0f172a' }}>Theme Preferences</h3>
                    <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap' }}>
                        <button
                            type="button"
                            onClick={() => handleThemeChange('dark')}
                            style={{
                                padding: '0.6rem 1.5rem',
                                borderRadius: '0.5rem',
                                background: isDark ? '#000F45' : (isDark ? '#1e293b' : '#f1f5f9'),
                                color: isDark ? '#ffffff' : (isDark ? '#94a3b8' : '#475569'),
                                border: `1px solid ${isDark ? '#000F45' : (isDark ? '#334155' : '#cbd5e1')}`,
                                cursor: 'pointer',
                                fontWeight: '700',
                                transition: 'all 0.2s ease',
                            }}
                        >
                            Dark Mode {isDark ? '(Active)' : ''}
                        </button>
                        <button
                            type="button"
                            onClick={() => handleThemeChange('light')}
                            style={{
                                padding: '0.6rem 1.5rem',
                                borderRadius: '0.5rem',
                                background: !isDark ? '#000F45' : '#1e293b',
                                color: !isDark ? '#ffffff' : '#94a3b8',
                                border: `1px solid ${!isDark ? '#000F45' : '#334155'}`,
                                cursor: 'pointer',
                                fontWeight: '700',
                                transition: 'all 0.2s ease',
                            }}
                        >
                            Light Mode {!isDark ? '(Active)' : ''}
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default SettingsView;
