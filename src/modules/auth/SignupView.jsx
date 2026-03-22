import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useApp } from '../../context/AppContext';
import { useAppDispatch } from '../../store/hooks';
import { signup as signupAction, login as loginAction } from '../../store/slices/authSlice';
import { Box, UserPlus } from 'lucide-react';

const SignupView = () => {
    const { login: contextLogin } = useApp();
    const dispatch = useAppDispatch();
    const navigate = useNavigate();
    const [name, setName] = useState('');
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState(null);

    const handleSignup = async (e) => {
        e.preventDefault();
        if (!name || !email || !password) return;
        setError(null);
        setLoading(true);
        try {
            const signupResult = await dispatch(signupAction({ name, email, password }));
            if (signupResult.type === 'auth/signup/rejected') {
                const msg = signupResult.payload?.error || 'Signup failed';
                setError(msg);
                setLoading(false);
                return;
            }
            // Backend signup does not return token; login to get token and complete flow
            const loginResult = await dispatch(loginAction({ email, password }));
            if (loginResult.type === 'auth/login/fulfilled') {
                contextLogin(loginResult.payload.user?.role || 'user');
                navigate('/dashboard');
            } else {
                setError('Account created. Please log in.');
                navigate('/login');
            }
        } catch (err) {
            setError(err?.message || 'Signup failed');
        } finally {
            setLoading(false);
        }
    };

    return (
        <div style={{
            minHeight: '100vh',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            background: 'linear-gradient(135deg, #fef2f2 0%, #fff7ed 50%, #f8fafc 100%)',
            padding: '24px',
            fontFamily: 'Inter, system-ui, sans-serif',
        }}>
            <div style={{
                width: '100%',
                maxWidth: '420px',
                background: '#ffffff',
                padding: '40px',
                borderRadius: '16px',
                boxShadow: '0 4px 24px rgba(0,0,0,0.08)',
                border: '1px solid #e2e8f0',
            }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '8px' }}>
                    <Box size={32} color="#dc2626" />
                    <span style={{ fontSize: '1.5rem', fontWeight: 900, color: '#0f172a', fontFamily: "'DM Sans', system-ui, sans-serif", letterSpacing: '-0.02em' }}>Tiles<span style={{ color: '#dc2626', fontWeight: 900 }}>verz</span></span>
                </div>
                <p style={{ fontSize: '0.95rem', color: '#dc2626', fontWeight: 800, marginBottom: '8px' }}>Start Your 14-Day Free Trial</p>
                <h1 style={{ fontSize: '1.35rem', fontWeight: 800, color: '#0f172a', marginBottom: '24px' }}>Create your account</h1>

                <form onSubmit={handleSignup} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                    <input
                        type="text"
                        placeholder="Full name"
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        style={{
                            width: '100%',
                            padding: '12px 14px',
                            background: '#f8fafc',
                            border: '1px solid #e2e8f0',
                            borderRadius: '8px',
                            color: '#0f172a',
                            fontSize: '0.95rem',
                        }}
                    />
                    <input
                        type="email"
                        placeholder="Email"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        required
                        style={{
                            width: '100%',
                            padding: '12px 14px',
                            background: '#f8fafc',
                            border: '1px solid #e2e8f0',
                            borderRadius: '8px',
                            color: '#0f172a',
                            fontSize: '0.95rem',
                        }}
                    />
                    <input
                        type="password"
                        placeholder="Password"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        required
                        style={{
                            width: '100%',
                            padding: '12px 14px',
                            background: '#f8fafc',
                            border: '1px solid #e2e8f0',
                            borderRadius: '8px',
                            color: '#0f172a',
                            fontSize: '0.95rem',
                        }}
                    />
                    {error && (
                        <p style={{ margin: 0, color: '#dc2626', fontSize: '0.875rem' }}>{error}</p>
                    )}
                    <button
                        type="submit"
                        disabled={loading}
                        style={{
                            padding: '12px',
                            background: loading ? '#e2e8f0' : '#dc2626',
                            color: loading ? '#94a3b8' : 'white',
                            border: 'none',
                            borderRadius: '8px',
                            fontWeight: '600',
                            cursor: loading ? 'not-allowed' : 'pointer',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            gap: '8px',
                            fontSize: '0.95rem',
                        }}
                    >
                        <UserPlus size={18} /> {loading ? 'Creating account…' : 'Try for Free'}
                    </button>
                </form>

                <p style={{ marginTop: '24px', textAlign: 'center', fontSize: '0.9rem', color: '#64748b' }}>
                    Already have an account? <Link to="/login" style={{ color: '#dc2626', fontWeight: '600', textDecoration: 'none' }}>Login</Link>
                </p>
            </div>
        </div>
    );
};

export default SignupView;
