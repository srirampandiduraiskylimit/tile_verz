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

    return (
        <div style={{ padding: '2rem' }}>
            <h1 style={{ fontSize: '2rem', marginBottom: '2rem' }}>Settings</h1>

            {token && (
                <div style={{ maxWidth: '600px', background: '#ffffff', padding: '2rem', borderRadius: '1rem', border: '1px solid #e2e8f0', boxShadow: '0 1px 3px rgba(0,0,0,0.06)', marginBottom: '2rem' }}>
                    <h3 style={{ marginBottom: '1rem', color: '#0f172a' }}>Profile (token-based)</h3>
                    <form onSubmit={handleSaveProfile} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                        {profileError && <p style={{ margin: 0, color: '#dc2626', fontSize: '0.9rem' }}>{profileError}</p>}
                        {profileSaved && <p style={{ margin: 0, color: '#16a34a', fontSize: '0.9rem' }}>Profile updated.</p>}
                        <input type="text" placeholder="Name" value={profile.name} onChange={(e) => setProfile(p => ({ ...p, name: e.target.value }))} style={{ padding: '0.75rem', border: '1px solid #e2e8f0', borderRadius: '8px' }} />
                        <input type="email" placeholder="Email" value={profile.email} onChange={(e) => setProfile(p => ({ ...p, email: e.target.value }))} style={{ padding: '0.75rem', border: '1px solid #e2e8f0', borderRadius: '8px' }} />
                        <input type="password" placeholder="New password (leave blank to keep)" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} style={{ padding: '0.75rem', border: '1px solid #e2e8f0', borderRadius: '8px' }} />
                        <button type="submit" disabled={profileLoading} style={{ padding: '0.75rem 1.5rem', background: profileLoading ? '#e2e8f0' : '#dc2626', color: 'white', border: 'none', borderRadius: '8px', fontWeight: '600', cursor: profileLoading ? 'not-allowed' : 'pointer' }}>{profileLoading ? 'Saving…' : 'Save profile'}</button>
                    </form>
                </div>
            )}

            <div style={{ maxWidth: '600px', background: '#ffffff', padding: '2rem', borderRadius: '1rem', border: '1px solid #e2e8f0', boxShadow: '0 1px 3px rgba(0,0,0,0.06)' }}>
                <div style={{ marginBottom: '2rem' }}>
                    <h3 style={{ marginBottom: '1rem', color: '#0f172a' }}>Measurement Units</h3>
                    <div style={{ display: 'flex', gap: '1rem' }}>
                        {['ft', 'inches', 'mm'].map(unit => (
                            <button
                                key={unit}
                                onClick={() => setSettings({ ...settings, unit })}
                                style={{
                                    padding: '0.5rem 1.5rem',
                                    borderRadius: '0.5rem',
                                    border: '1px solid #e2e8f0',
                                    background: settings.unit === unit ? '#dc2626' : '#f8fafc',
                                    color: settings.unit === unit ? 'white' : '#64748b',
                                    cursor: 'pointer',
                                    fontWeight: 'bold'
                                }}
                            >
                                {unit.toUpperCase()}
                            </button>
                        ))}
                    </div>
                </div>

                <div style={{ marginBottom: '2rem' }}>
                    <h3 style={{ marginBottom: '1rem', color: '#0f172a' }}>Theme Preferences</h3>
                    <button style={{
                        padding: '0.5rem 1.5rem',
                        borderRadius: '0.5rem',
                        background: '#e0f2fe',
                        color: '#dc2626',
                        border: '1px solid #bae6fd',
                        cursor: 'default',
                        fontWeight: '600'
                    }}>
                        Light Mode (Active)
                    </button>
                </div>

                <div>
                    <h3 style={{ marginBottom: '1rem', color: '#0f172a' }}>Language Support</h3>
                    <select
                        value={settings.language}
                        onChange={(e) => setSettings({ ...settings, language: e.target.value })}
                        style={{
                            width: '100%',
                            padding: '0.75rem',
                            background: '#f8fafc',
                            color: '#0f172a',
                            border: '1px solid #e2e8f0',
                            borderRadius: '0.5rem'
                        }}
                    >
                        <option value="en">English</option>
                        <option value="es">Spanish</option>
                        <option value="fr">French</option>
                        <option value="de">German</option>
                    </select>
                </div>
            </div>
        </div>
    );
};

export default SettingsView;
