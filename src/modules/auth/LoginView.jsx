import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useApp } from '../../context/AppContext';
import { useAppDispatch } from '../../store/hooks';
import { login as loginAction } from '../../store/slices/authSlice';
import { LogIn, Box } from 'lucide-react';
import { toastError, toastSuccess } from '../../utils/toast';

/** Best tile visualizer based testimonials */
const TESTIMONIALS = [
    {
        quote: 'Tileverz transformed our tile showroom sales! Customers can instantly visualize wall & floor tiles in high-definition 3D rooms before making a purchase.',
        author: 'Vikram Mehta',
        role: 'Managing Director, Apex Ceramic Tiles'
    },
    {
        quote: 'The room rendering precision and seamless tile pattern layouts are unmatched. It has reduced our physical sample distribution costs by over 40%.',
        author: 'Sarah Jenkins',
        role: 'Principal Interior Architect, Studio Design'
    },
    {
        quote: 'Uploading our tile catalog was effortless. Clients love testing custom grout colors, staggered brick patterns, and 600x1200mm slabs in real-time.',
        author: 'Rajesh Kumar',
        role: 'Head of Marketing, Somany & Kajaria Dealer Network'
    },
    {
        quote: 'Our architectural clients specify tiles 3x faster using the interactive room visualizer. The lighting and texture accuracy build immense customer confidence.',
        author: 'Elena Rostova',
        role: 'Senior Commercial Designer, Luxe Spaces'
    },
    {
        quote: 'The instant surface mapping for commercial and residential floors is mind-blowing. It increased our online tile sales conversions tremendously.',
        author: 'Anand Verma',
        role: 'Founder, TileCraft E-Commerce'
    }
];

const LoginView = () => {
    const { login: contextLogin } = useApp();
    const dispatch = useAppDispatch();
    const navigate = useNavigate();
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [isLoading, setIsLoading] = useState(false);
    const [error, setError] = useState(null);
    const [testimonialIndex, setTestimonialIndex] = useState(0);

    useEffect(() => {
        const t = setInterval(() => {
            setTestimonialIndex((i) => (i + 1) % TESTIMONIALS.length);
        }, 6000);
        return () => clearInterval(t);
    }, []);

    const handleLogin = async (role) => {
        if (role === 'guest') {
            contextLogin(role);
            toastSuccess('Welcome! Guest session started.');
            navigate('/dashboard');
        } else {
            setError(null);
            setIsLoading(true);
            try {
                const result = await dispatch(loginAction({ email, password }));
                if (result.type === 'auth/login/fulfilled') {
                    contextLogin(result.payload.user?.role || 'user');
                    toastSuccess(`Welcome back, ${result.payload.user?.name || 'User'}!`);
                    navigate('/dashboard');
                } else if (result.type === 'auth/login/rejected') {
                    const msg = result.payload?.error || (result.payload?.message === 'Request failed with status code 429' ? 'Too many attempts. Try again later.' : 'Invalid credentials');
                    setError(msg);
                    toastError(result.payload, msg);
                }
            } catch (err) {
                setError(err.response?.status === 429 ? 'Too many attempts. Try again later.' : 'Login failed');
                toastError(err, 'Login failed');
            } finally {
                setIsLoading(false);
            }
        }
    };

    const testimonial = TESTIMONIALS[testimonialIndex];

    return (
        <div style={{
            minHeight: '100vh',
            display: 'flex',
            background: '#ffffff',
            fontFamily: 'Inter, system-ui, sans-serif',
        }}>
            {/* Left: Testimonials - Tilesview style */}
            <div style={{
                flex: '1',
                background: 'linear-gradient(135deg, #0f172a 0%, #1e293b 100%)',
                color: '#e2e8f0',
                padding: '48px 5%',
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'center',
            }}>
                <div style={{ maxWidth: '420px' }}>
                    <p style={{ fontSize: '1.5rem', lineHeight: 1.5, marginBottom: '24px', color: '#f1f5f9' }}>
                        "{testimonial.quote}"
                    </p>
                    <p style={{ fontWeight: '600', color: '#94a3b8' }}>{testimonial.author}</p>
                    <p style={{ fontSize: '0.9rem', color: '#64748b' }}>{testimonial.role}</p>
                </div>
                <div style={{ display: 'flex', gap: '8px', marginTop: '32px' }}>
                    {TESTIMONIALS.map((_, i) => (
                        <div
                            key={i}
                            style={{
                                width: '8px',
                                height: '8px',
                                borderRadius: '50%',
                                background: i === testimonialIndex ? '#dc2626' : '#475569',
                            }}
                        />
                    ))}
                </div>
            </div>

            {/* Right: Login form */}
            <div style={{
                flex: '1',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                padding: '48px',
                background: '#f8fafc',
            }}>
                <div style={{
                    width: '100%',
                    maxWidth: '400px',
                    background: '#ffffff',
                    padding: '40px',
                    borderRadius: '16px',
                    boxShadow: '0 4px 24px rgba(0,0,0,0.08)',
                    border: '1px solid #e2e8f0',
                }}>
                    <button
                        type="button"
                        onClick={() => navigate('/')}
                        style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '8px', border: 'none', background: 'transparent', padding: 0, cursor: 'pointer' }}
                    >
                        <Box size={32} color="#dc2626" />
                        <span style={{ fontSize: '1.5rem', fontWeight: 900, color: '#0f172a', fontFamily: "'DM Sans', system-ui, sans-serif", letterSpacing: '-0.02em' }}>Tile<span style={{ color: '#dc2626', fontWeight: 900 }}>verz</span></span>
                    </button>
                    <h1 style={{ fontSize: '1.35rem', fontWeight: 800, color: '#0f172a', marginBottom: '8px' }}>Welcome back</h1>
                    <p style={{ color: '#64748b', marginBottom: '28px', fontSize: '0.95rem' }}>Login to your account</p>

                    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                        {error && <p style={{ margin: 0, color: '#dc2626', fontSize: '0.875rem' }}>{error}</p>}
                        <input
                            type="email"
                            placeholder="Email or Username"
                            value={email}
                            onChange={(e) => setEmail(e.target.value)}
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
                        <button
                            onClick={() => handleLogin('admin')}
                            disabled={isLoading || !email || !password}
                            style={{
                                padding: '12px',
                                background: isLoading || !email || !password ? '#e2e8f0' : '#dc2626',
                                color: isLoading || !email || !password ? '#94a3b8' : 'white',
                                border: 'none',
                                borderRadius: '8px',
                                fontWeight: '600',
                                cursor: isLoading || !email || !password ? 'not-allowed' : 'pointer',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                gap: '8px',
                                fontSize: '0.95rem',
                            }}
                        >
                            <LogIn size={18} /> {isLoading ? 'Logging in...' : 'Login'}
                        </button>
                    </div>

                    <p style={{ marginTop: '24px', textAlign: 'center', fontSize: '0.85rem', color: '#64748b' }}>
                        No public signup. Contact your administrator for access.
                    </p>
                </div>
            </div>
        </div>
    );
};

export default LoginView;
