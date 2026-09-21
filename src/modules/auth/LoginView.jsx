import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useApp } from '../../context/AppContext';
import { useAppDispatch } from '../../store/hooks';
import { login as loginAction } from '../../store/slices/authSlice';
import { LogIn, Box, Mail, Lock, Eye, EyeOff, ShieldCheck, AlertCircle } from 'lucide-react';
import { motion } from 'framer-motion';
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
    const [showPassword, setShowPassword] = useState(false);
    const [focusedInput, setFocusedInput] = useState(null);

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
            <style>{`
                @keyframes spin {
                    0% { transform: rotate(0deg); }
                    100% { transform: rotate(360deg); }
                }
                @keyframes pulseGlow {
                    0%, 100% { opacity: 1; transform: scale(1); }
                    50% { opacity: 0.5; transform: scale(1.15); }
                }
            `}</style>

            {/* Left: Testimonials with light transparent overlay on login.png */}
            <div style={{
                flex: '1',
                backgroundImage: `linear-gradient(135deg, rgba(15, 23, 42, 0.25) 0%, rgba(15, 23, 42, 0.35) 100%), url('/assets/login.png')`,
                backgroundSize: 'cover',
                backgroundPosition: 'center',
                color: '#ffffff',
                padding: '48px 5%',
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'center',
            }}>
                <div style={{ maxWidth: '440px', textShadow: '0 2px 12px rgba(0,0,0,0.85)' }}>
                    <p style={{ fontSize: '1.5rem', lineHeight: 1.5, marginBottom: '24px', color: '#ffffff', fontWeight: 700 }}>
                        "{testimonial.quote}"
                    </p>
                    {/* <p style={{ fontWeight: 800, color: '#ffffff', fontSize: '1.05rem' }}>{testimonial.author}</p>
                    <p style={{ fontSize: '0.9rem', color: '#e2e8f0', fontWeight: 600 }}>{testimonial.role}</p> */}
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
                                transition: 'all 0.3s ease',
                            }}
                        />
                    ))}
                </div>
            </div>

            {/* Right: 3D Isometric Tile Graphic Background */}
            <div style={{
                flex: '1',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                padding: '48px 24px',
                background: '#f8fafc',
                position: 'relative',
                overflow: 'hidden',
                perspective: '1000px',
            }}>
                <style>{`
                    @keyframes spin {
                        0% { transform: rotate(0deg); }
                        100% { transform: rotate(360deg); }
                    }
                    @keyframes floatIso1 {
                        0%, 100% { transform: translate3d(0, 0, 0) rotateX(55deg) rotateZ(-35deg); }
                        50% { transform: translate3d(0, -14px, 20px) rotateX(55deg) rotateZ(-35deg); }
                    }
                    @keyframes floatIso2 {
                        0%, 100% { transform: translate3d(0, 0, 0) rotateX(55deg) rotateZ(-35deg); }
                        50% { transform: translate3d(-10px, 16px, 30px) rotateX(55deg) rotateZ(-35deg); }
                    }
                `}</style>

                {/* Top-Right 3D Isometric Floating Tile Grid Plane */}
                <div style={{
                    position: 'absolute',
                    top: '-6%',
                    right: '-10%',
                    width: '500px',
                    height: '500px',
                    pointerEvents: 'none',
                    opacity: 0.8,
                    animation: 'floatIso1 8s ease-in-out infinite',
                    transformStyle: 'preserve-3d',
                }}>
                    <div style={{
                        display: 'grid',
                        gridTemplateColumns: 'repeat(4, 1fr)',
                        gap: '14px',
                        width: '100%',
                        height: '100%',
                    }}>
                        {[...Array(16)].map((_, i) => (
                            <div
                                key={i}
                                style={{
                                    borderRadius: '12px',
                                    background: i === 5 || i === 10
                                        ? '#dc2626'
                                        : i === 2 || i === 7 || i === 13
                                            ? '#0f172a'
                                            : '#ffffff',
                                    border: '1px solid rgba(203, 213, 225, 0.7)',
                                    boxShadow: i === 5 || i === 10
                                        ? '8px 8px 0px rgba(185, 28, 28, 0.4), 16px 16px 30px rgba(220, 38, 38, 0.15)'
                                        : i === 2 || i === 7 || i === 13
                                            ? '8px 8px 0px rgba(15, 23, 42, 0.3), 16px 16px 24px rgba(15, 23, 42, 0.12)'
                                            : '6px 6px 0px #cbd5e1, 12px 12px 20px rgba(0, 0, 0, 0.04)',
                                    opacity: i % 2 === 0 ? 0.95 : 0.7,
                                }}
                            />
                        ))}
                    </div>
                </div>

                {/* Bottom-Left 3D Isometric Floating Tile Grid Plane */}
                <div style={{
                    position: 'absolute',
                    bottom: '-8%',
                    left: '-8%',
                    width: '380px',
                    height: '380px',
                    pointerEvents: 'none',
                    opacity: 0.65,
                    animation: 'floatIso2 10s ease-in-out infinite',
                    transformStyle: 'preserve-3d',
                }}>
                    <div style={{
                        display: 'grid',
                        gridTemplateColumns: 'repeat(3, 1fr)',
                        gap: '12px',
                        width: '100%',
                        height: '100%',
                    }}>
                        {[...Array(9)].map((_, i) => (
                            <div
                                key={i}
                                style={{
                                    borderRadius: '10px',
                                    background: i === 4 ? '#dc2626' : '#ffffff',
                                    border: '1px solid rgba(203, 213, 225, 0.6)',
                                    boxShadow: i === 4
                                        ? '6px 6px 0px #b91c1c'
                                        : '5px 5px 0px #cbd5e1',
                                }}
                            />
                        ))}
                    </div>
                </div>

                <motion.div
                    initial={{ opacity: 0, y: 16 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.4, ease: 'easeOut' }}
                    style={{
                        width: '100%',
                        maxWidth: '420px',
                        background: '#ffffff',
                        padding: '40px',
                        borderRadius: '20px',
                        boxShadow: '0 20px 45px -10px rgba(15, 23, 42, 0.08), 0 2px 8px rgba(0,0,0,0.02)',
                        border: '1px solid #e2e8f0',
                        position: 'relative',
                        zIndex: 10,
                    }}
                >
                    {/* Header */}
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '32px' }}>
                        <button
                            type="button"
                            onClick={() => navigate('/')}
                            style={{
                                display: 'flex',
                                alignItems: 'center',
                                gap: '12px',
                                border: 'none',
                                background: 'transparent',
                                padding: 0,
                                cursor: 'pointer',
                                textAlign: 'left',
                            }}
                        >
                            <div style={{
                                width: '40px',
                                height: '40px',
                                borderRadius: '12px',
                                background: '#dc2626',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                            }}>
                                <Box size={22} color="#ffffff" />
                            </div>
                            <div>
                                <span style={{
                                    fontSize: '1.45rem',
                                    fontWeight: 800,
                                    color: '#0f172a',
                                    fontFamily: "'DM Sans', system-ui, sans-serif",
                                    letterSpacing: '-0.025em',
                                    display: 'block',
                                    lineHeight: 1.1,
                                }}>
                                    Tile<span style={{ color: '#dc2626', fontWeight: 800 }}>verz</span>
                                </span>
                            </div>
                        </button>

                        <div style={{
                            display: 'flex',
                            alignItems: 'center',
                            gap: '6px',
                            padding: '6px 12px',
                            background: '#ffffff',
                            border: '1px solid #e2e8f0',
                            borderRadius: '20px',
                            fontSize: '0.75rem',
                            fontWeight: 700,
                            color: '#475569',
                            letterSpacing: '0.04em',
                        }}>
                            <ShieldCheck size={14} color="#dc2626" />
                            <span style={{ textTransform: 'uppercase' }}>Enterprise</span>
                        </div>
                    </div>

                    {/* Greeting */}
                    <div style={{ marginBottom: '28px' }}>
                        <h1 style={{
                            fontSize: '1.5rem',
                            fontWeight: 800,
                            color: '#0f172a',
                            marginBottom: '6px',
                            letterSpacing: '-0.02em'
                        }}>
                            Welcome back
                        </h1>
                        <p style={{ color: '#64748b', margin: 0, fontSize: '0.925rem' }}>
                            Sign in to access your 3D tile visualizer workspace
                        </p>
                    </div>

                    <form onSubmit={(e) => { e.preventDefault(); handleLogin('admin'); }} style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
                        {error && (
                            <motion.div
                                initial={{ opacity: 0, y: -4 }}
                                animate={{ opacity: 1, y: 0 }}
                                style={{
                                    display: 'flex',
                                    alignItems: 'center',
                                    gap: '10px',
                                    padding: '12px 14px',
                                    background: '#fef2f2',
                                    border: '1px solid #fecaca',
                                    borderRadius: '10px',
                                    color: '#991b1b',
                                    fontSize: '0.875rem',
                                    fontWeight: 500,
                                }}
                            >
                                <AlertCircle size={18} style={{ flexShrink: 0 }} />
                                <span>{error}</span>
                            </motion.div>
                        )}

                        {/* Email Input */}
                        <div>
                            <label style={{
                                display: 'block',
                                fontSize: '0.825rem',
                                fontWeight: 700,
                                color: '#334155',
                                marginBottom: '6px',
                            }}>
                                Email or Username
                            </label>
                            <div style={{
                                position: 'relative',
                                display: 'flex',
                                alignItems: 'center',
                            }}>
                                <Mail size={18} style={{
                                    position: 'absolute',
                                    left: '14px',
                                    color: focusedInput === 'email' ? '#0f172a' : '#94a3b8',
                                    transition: 'color 0.2s ease',
                                    pointerEvents: 'none',
                                }} />
                                <input
                                    type="text"
                                    placeholder="Email"
                                    value={email}
                                    onChange={(e) => setEmail(e.target.value)}
                                    onFocus={() => setFocusedInput('email')}
                                    onBlur={() => setFocusedInput(null)}
                                    style={{
                                        width: '100%',
                                        padding: '12px 14px 12px 42px',
                                        background: '#ffffff',
                                        border: `1px solid ${focusedInput === 'email' ? '#0f172a' : '#cbd5e1'}`,
                                        borderRadius: '10px',
                                        color: '#0f172a',
                                        fontSize: '0.95rem',
                                        outline: 'none',
                                        boxShadow: focusedInput === 'email' ? '0 0 0 3px rgba(15, 23, 42, 0.08)' : 'none',
                                        transition: 'all 0.2s ease',
                                    }}
                                />
                            </div>
                        </div>

                        {/* Password Input */}
                        <div>
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
                                <label style={{
                                    fontSize: '0.825rem',
                                    fontWeight: 700,
                                    color: '#334155',
                                }}>
                                    Password
                                </label>
                            </div>
                            <div style={{
                                position: 'relative',
                                display: 'flex',
                                alignItems: 'center',
                            }}>
                                <Lock size={18} style={{
                                    position: 'absolute',
                                    left: '14px',
                                    color: focusedInput === 'password' ? '#0f172a' : '#94a3b8',
                                    transition: 'color 0.2s ease',
                                    pointerEvents: 'none',
                                }} />
                                <input
                                    type={showPassword ? 'text' : 'password'}
                                    placeholder="Enter your password"
                                    value={password}
                                    onChange={(e) => setPassword(e.target.value)}
                                    onFocus={() => setFocusedInput('password')}
                                    onBlur={() => setFocusedInput(null)}
                                    style={{
                                        width: '100%',
                                        padding: '12px 42px 12px 42px',
                                        background: '#ffffff',
                                        border: `1px solid ${focusedInput === 'password' ? '#0f172a' : '#cbd5e1'}`,
                                        borderRadius: '10px',
                                        color: '#0f172a',
                                        fontSize: '0.95rem',
                                        outline: 'none',
                                        boxShadow: focusedInput === 'password' ? '0 0 0 3px rgba(15, 23, 42, 0.08)' : 'none',
                                        transition: 'all 0.2s ease',
                                    }}
                                />
                                <button
                                    type="button"
                                    onClick={() => setShowPassword(!showPassword)}
                                    style={{
                                        position: 'absolute',
                                        right: '12px',
                                        background: 'transparent',
                                        border: 'none',
                                        cursor: 'pointer',
                                        color: '#94a3b8',
                                        display: 'flex',
                                        alignItems: 'center',
                                        justifyContent: 'center',
                                        padding: '4px',
                                        borderRadius: '6px',
                                    }}
                                >
                                    {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                                </button>
                            </div>
                        </div>

                        {/* Submit Button */}
                        <motion.button
                            type="submit"
                            whileHover={{ scale: (isLoading || !email || !password) ? 1 : 1.01 }}
                            whileTap={{ scale: (isLoading || !email || !password) ? 1 : 0.99 }}
                            disabled={isLoading || !email || !password}
                            style={{
                                marginTop: '6px',
                                padding: '14px',
                                background: isLoading || !email || !password
                                    ? '#e2e8f0'
                                    : '#dc2626',
                                color: isLoading || !email || !password ? '#94a3b8' : '#ffffff',
                                border: 'none',
                                borderRadius: '10px',
                                fontWeight: 700,
                                cursor: isLoading || !email || !password ? 'not-allowed' : 'pointer',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                gap: '10px',
                                fontSize: '0.95rem',
                                transition: 'all 0.2s ease',
                            }}
                        >
                            {isLoading ? (
                                <>
                                    <div style={{
                                        width: '18px',
                                        height: '18px',
                                        border: '2px solid rgba(255,255,255,0.3)',
                                        borderTopColor: '#ffffff',
                                        borderRadius: '50%',
                                        animation: 'spin 0.8s linear infinite',
                                    }} />
                                    <span>Signing in...</span>
                                </>
                            ) : (
                                <>
                                    <LogIn size={18} />
                                    <span>Sign In</span>
                                </>
                            )}
                        </motion.button>
                    </form>

                    {/* Footer */}
                    <div style={{
                        marginTop: '28px',
                        paddingTop: '18px',
                        borderTop: '1px solid #f1f5f9',
                        textAlign: 'center',
                    }}>
                        <p style={{
                            margin: 0,
                            fontSize: '0.825rem',
                            color: '#64748b',
                            lineHeight: 1.5,
                        }}>
                            No public signup. Contact your administrator for access.
                        </p>
                    </div>
                </motion.div>
            </div>
        </div>
    );
};

export default LoginView;

