import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useApp } from '../../context/AppContext';
import { useAppDispatch, useAppSelector } from '../../store/hooks';
import { login as loginAction, verify2FALogin, cancel2FAPending } from '../../store/slices/authSlice';
import { authApi } from '../../services/api';
import { LogIn, Box, Mail, Lock, Eye, EyeOff, ShieldCheck, AlertCircle, Shield, Smartphone, Key, ArrowLeft, RefreshCw, Copy, Check } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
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
    const { isAuthenticated } = useAppSelector((state) => state.auth);

    // If user is already authenticated, redirect directly to dashboard
    useEffect(() => {
        if (isAuthenticated) {
            navigate('/dashboard', { replace: true });
        }
    }, [isAuthenticated, navigate]);

    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [isLoading, setIsLoading] = useState(false);
    const [error, setError] = useState(null);
    const [testimonialIndex, setTestimonialIndex] = useState(0);
    const [showPassword, setShowPassword] = useState(false);
    const [focusedInput, setFocusedInput] = useState(null);

    // 2FA Challenge States
    const [twoFactorActive, setTwoFactorActive] = useState(false);
    const [twoFactorData, setTwoFactorData] = useState({ tempToken: '', method: 'totp', message: '' });
    const [twoFactorCode, setTwoFactorCode] = useState('');
    const [twoFactorVerifying, setTwoFactorVerifying] = useState(false);
    const [twoFactorError, setTwoFactorError] = useState(null);
    const [resendTimer, setResendTimer] = useState(0);
    const [resendingEmail, setResendingEmail] = useState(false);
    const [copiedSecret, setCopiedSecret] = useState(false);

    const handleCopySecret = () => {
        if (!twoFactorData.secret) return;
        navigator.clipboard.writeText(twoFactorData.secret);
        setCopiedSecret(true);
        setTimeout(() => setCopiedSecret(false), 2500);
        toastSuccess('Secret key copied to clipboard.');
    };

    useEffect(() => {
        const t = setInterval(() => {
            setTestimonialIndex((i) => (i + 1) % TESTIMONIALS.length);
        }, 6000);
        return () => clearInterval(t);
    }, []);

    // Resend countdown timer for email OTP
    useEffect(() => {
        if (resendTimer <= 0) return;
        const interval = setInterval(() => {
            setResendTimer((t) => (t > 1 ? t - 1 : 0));
        }, 1000);
        return () => clearInterval(interval);
    }, [resendTimer]);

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
                    // Check if Two-Factor Authentication is required
                    if (result.payload.require2FA) {
                        const userEmail = (email || '').toLowerCase().trim();
                        const alreadyCompleted = typeof localStorage !== 'undefined' && localStorage.getItem(`tv_2fa_setup_completed_${userEmail}`) === 'true';
                        // If user previously completed setup on this device, do not force QR setup card again on re-login
                        const isFirstTime = Boolean(result.payload.firstTimeSetup) && !alreadyCompleted;

                        setTwoFactorActive(true);
                        setTwoFactorData({
                            tempToken: result.payload.tempToken,
                            method: result.payload.method || 'totp',
                            message: result.payload.message || 'Two-factor authentication required',
                            firstTimeSetup: isFirstTime,
                            qrCodeUrl: result.payload.qrCodeUrl || null,
                            secret: result.payload.secret || null,
                            otpauthUri: result.payload.otpauthUri || null,
                        });
                        setTwoFactorCode('');
                        setTwoFactorError(null);
                        setCopiedSecret(false);
                        if (result.payload.method === 'email') {
                            setResendTimer(30);
                        }
                        return;
                    }

                    contextLogin(result.payload.user?.role || 'user');
                    toastSuccess(`Welcome back, ${result.payload.user?.name || 'User'}!`);
                    navigate('/dashboard', { replace: true });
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

    // Verify 2FA code during login
    const handleVerify2FA = async (e) => {
        if (e) e.preventDefault();
        if (!twoFactorCode.trim()) {
            setTwoFactorError('Please enter the 6-digit verification code');
            return;
        }

        setTwoFactorVerifying(true);
        setTwoFactorError(null);
        try {
            const result = await dispatch(verify2FALogin({
                tempToken: twoFactorData.tempToken,
                code: twoFactorCode.trim(),
            }));

            if (result.type === 'auth/verify2FALogin/fulfilled') {
                setTwoFactorActive(false);
                setTwoFactorData({ tempToken: '', method: 'totp', message: '' });
                setTwoFactorCode('');
                setTwoFactorError(null);
                dispatch(cancel2FAPending());
                try {
                    const userEmail = (email || '').toLowerCase().trim();
                    if (userEmail) {
                        localStorage.setItem(`tv_2fa_setup_completed_${userEmail}`, 'true');
                    }
                } catch (_) { }

                contextLogin(result.payload.user?.role || 'user');
                toastSuccess(`Welcome back, ${result.payload.user?.name || 'User'}!`);
                navigate('/dashboard', { replace: true });
            } else if (result.type === 'auth/verify2FALogin/rejected') {
                const msg = result.payload?.error || 'Invalid two-factor verification code.';
                setTwoFactorError(msg);
                toastError(result.payload, msg);
            }
        } catch (err) {
            const msg = err.response?.data?.error || '2FA verification failed';
            setTwoFactorError(msg);
            toastError(err, msg);
        } finally {
            setTwoFactorVerifying(false);
        }
    };

    // Resend Email OTP during 2FA login (or switch to email when authenticator app is missing)
    const handleResend2FAEmail = async () => {
        if (resendingEmail) return;
        setResendingEmail(true);
        setTwoFactorError(null);
        try {
            await authApi.resend2FAEmailOtp({ tempToken: twoFactorData.tempToken });
            setResendTimer(30);
            setTwoFactorData((prev) => ({
                ...prev,
                method: 'email',
            }));
            toastSuccess('A 6-digit verification code has been sent to your email.');
        } catch (err) {
            const msg = err.response?.data?.error || 'Failed to send code to email';
            setTwoFactorError(msg);
            toastError(err, msg);
        } finally {
            setResendingEmail(false);
        }
    };

    // Cancel 2FA and return to standard login
    const handleCancel2FA = () => {
        setTwoFactorActive(false);
        setTwoFactorData({ tempToken: '', method: 'totp', message: '' });
        setTwoFactorCode('');
        setTwoFactorError(null);
        setCopiedSecret(false);
        dispatch(cancel2FAPending());
    };

    const testimonial = TESTIMONIALS[testimonialIndex];

    return (
        <div className="login-view-root" style={{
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
                @keyframes floatIso1 {
                    0%, 100% { transform: translate3d(0, 0, 0) rotateX(55deg) rotateZ(-35deg); }
                    50% { transform: translate3d(0, -14px, 20px) rotateX(55deg) rotateZ(-35deg); }
                }
                @keyframes floatIso2 {
                    0%, 100% { transform: translate3d(0, 0, 0) rotateX(55deg) rotateZ(-35deg); }
                    50% { transform: translate3d(-10px, 16px, 30px) rotateX(55deg) rotateZ(-35deg); }
                }

                .login-card .marketing-logo-container {
                    height: 48px !important;
                    width: auto !important;
                    max-width: 175px !important;
                    overflow: visible !important;
                }
                .login-card .marketing-logo-img {
                    height: 42px !important;
                    width: auto !important;
                    max-width: 175px !important;
                    object-fit: contain !important;
                    margin: 0 !important;
                }
                .login-input:-webkit-autofill,
                .login-input:-webkit-autofill:hover, 
                .login-input:-webkit-autofill:focus {
                    -webkit-box-shadow: 0 0 0px 1000px #ffffff inset !important;
                    -webkit-text-fill-color: #0f172a !important;
                    transition: background-color 5000s ease-in-out 0s;
                }

                /* Global No-Scroll Guard on Login View */
                .login-view-root {
                    height: 100vh !important;
                    height: 100dvh !important;
                    max-height: 100vh !important;
                    overflow: hidden !important;
                    box-sizing: border-box !important;
                }

                /* Large Tablet & Desktop (>= 720px): Side-by-side with full-height image, zero scroll */
                @media (min-width: 720px) {
                    .login-view-root {
                        display: flex !important;
                        flex-direction: row !important;
                        height: 100vh !important;
                        overflow: hidden !important;
                    }
                    .login-left-panel {
                        display: flex !important;
                        flex: 0.9 !important;
                        height: 100% !important;
                        min-height: 100% !important;
                        max-height: 100% !important;
                        padding: 32px 4% !important;
                        background-size: cover !important;
                        background-position: center !important;
                        overflow: hidden !important;
                        box-sizing: border-box !important;
                    }
                    .login-testimonial-quote {
                        font-size: 1.15rem !important;
                        line-height: 1.45 !important;
                        margin-bottom: 16px !important;
                    }
                    .login-testimonial-dots {
                        margin-top: 20px !important;
                    }
                    .login-right-panel {
                        flex: 1.1 !important;
                        height: 100% !important;
                        max-height: 100% !important;
                        padding: 24px 20px !important;
                        align-items: center !important;
                        justify-content: center !important;
                        overflow: hidden !important;
                        box-sizing: border-box !important;
                    }
                    .login-card {
                        max-width: 390px !important;
                        width: 100% !important;
                        padding: 26px 24px !important;
                        box-sizing: border-box !important;
                    }
                    .login-floating-grid-1,
                    .login-floating-grid-2 {
                        opacity: 0.18 !important;
                        transform: scale(0.6) !important;
                    }
                }

                /* Tablet Portrait & Compact Screens (<= 719px): Shows Top Image Banner, ZERO SCROLL */
                @media (max-width: 719px) {
                    .login-view-root {
                        display: flex !important;
                        flex-direction: column !important;
                        height: 100vh !important;
                        height: 100dvh !important;
                        max-height: 100vh !important;
                        overflow: hidden !important;
                        background: #ffffff !important;
                    }
                    .login-left-panel {
                        display: flex !important;
                        flex: none !important;
                        height: 100px !important;
                        min-height: 100px !important;
                        max-height: 100px !important;
                        width: 100% !important;
                        padding: 10px 16px !important;
                        background-size: cover !important;
                        background-position: center !important;
                        justify-content: center !important;
                        align-items: center !important;
                        text-align: center !important;
                        overflow: hidden !important;
                        box-sizing: border-box !important;
                    }
                    .login-testimonial-quote {
                        font-size: 0.85rem !important;
                        line-height: 1.3 !important;
                        margin-bottom: 2px !important;
                        max-width: 420px !important;
                        display: -webkit-box;
                        -webkit-line-clamp: 2;
                        -webkit-box-orient: vertical;
                        overflow: hidden;
                    }
                    .login-testimonial-dots {
                        margin-top: 4px !important;
                        justify-content: center !important;
                    }
                    .login-right-panel {
                        flex: 1 1 auto !important;
                        height: calc(100% - 100px) !important;
                        max-height: calc(100% - 100px) !important;
                        width: 100% !important;
                        padding: 10px 14px !important;
                        align-items: center !important;
                        justify-content: center !important;
                        overflow: hidden !important;
                        box-sizing: border-box !important;
                    }
                    .login-card {
                        padding: 18px 20px !important;
                        border-radius: 16px !important;
                        box-shadow: 0 8px 24px -6px rgba(15, 23, 42, 0.08) !important;
                        border: 1px solid #e2e8f0 !important;
                        width: 100% !important;
                        max-width: 400px !important;
                        box-sizing: border-box !important;
                    }
                    .login-floating-grid-1,
                    .login-floating-grid-2 {
                        display: none !important;
                    }
                    .login-card-header {
                        margin-bottom: 12px !important;
                        gap: 8px !important;
                    }
                    .login-card .marketing-logo-container {
                        height: 38px !important;
                        max-width: 135px !important;
                    }
                    .login-card .marketing-logo-img {
                        height: 36px !important;
                        max-width: 135px !important;
                    }
                    .login-enterprise-badge {
                        padding: 3px 8px !important;
                        font-size: 0.68rem !important;
                        border-radius: 12px !important;
                    }
                    .login-card-greeting {
                        margin-bottom: 10px !important;
                    }
                    .login-card-greeting h1 {
                        font-size: 1.25rem !important;
                        margin-bottom: 2px !important;
                    }
                    .login-card-greeting p {
                        font-size: 0.8rem !important;
                        margin: 0 !important;
                    }
                    .login-card-form {
                        gap: 10px !important;
                    }
                    .login-card-form label {
                        font-size: 0.78rem !important;
                        margin-bottom: 3px !important;
                    }
                    .login-input {
                        font-size: 0.88rem !important;
                        padding: 9px 12px 9px 38px !important;
                    }
                    .login-card button[type="submit"] {
                        padding: 10px !important;
                        font-size: 0.88rem !important;
                        margin-top: 4px !important;
                    }
                    .login-card-footer {
                        margin-top: 10px !important;
                        padding-top: 8px !important;
                    }
                    .login-card-footer p {
                        font-size: 0.75rem !important;
                        margin: 0 !important;
                    }
                }

                @media (max-height: 680px) and (max-width: 719px) {
                    .login-left-panel {
                        height: 75px !important;
                        min-height: 75px !important;
                        max-height: 75px !important;
                        padding: 6px 12px !important;
                    }
                    .login-testimonial-quote {
                        font-size: 0.78rem !important;
                    }
                    .login-right-panel {
                        height: calc(100% - 75px) !important;
                        max-height: calc(100% - 75px) !important;
                        padding: 6px 10px !important;
                    }
                    .login-card {
                        padding: 14px 16px !important;
                    }
                    .login-card-header {
                        margin-bottom: 8px !important;
                    }
                    .login-card-greeting {
                        margin-bottom: 6px !important;
                    }
                    .login-card-form {
                        gap: 8px !important;
                    }
                    .login-input {
                        padding: 7px 10px 7px 36px !important;
                    }
                }
            `}</style>

            {/* Left: Testimonials with light transparent overlay on login.png */}
            <div className="login-left-panel" style={{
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
                    <p className="login-testimonial-quote" style={{ fontSize: '1.5rem', lineHeight: 1.5, marginBottom: '24px', color: '#ffffff', fontWeight: 700 }}>
                        "{testimonial.quote}"
                    </p>
                    {/* <p style={{ fontWeight: 800, color: '#ffffff', fontSize: '1.05rem' }}>{testimonial.author}</p>
                    <p style={{ fontSize: '0.9rem', color: '#e2e8f0', fontWeight: 600 }}>{testimonial.role}</p> */}
                </div>
                <div className="login-testimonial-dots" style={{ display: 'flex', gap: '8px', marginTop: '32px' }}>
                    {TESTIMONIALS.map((_, i) => (
                        <div
                            key={i}
                            style={{
                                width: '8px',
                                height: '8px',
                                borderRadius: '50%',
                                background: i === testimonialIndex ? '#000F45' : '#475569',
                                transition: 'all 0.3s ease',
                            }}
                        />
                    ))}
                </div>
            </div>

            {/* Right: 3D Isometric Tile Graphic Background */}
            <div className="login-right-panel" style={{
                flex: '1',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                padding: '48px 24px',
                background: '#ffffff',
                position: 'relative',
                overflow: 'hidden',
                perspective: '1000px',
            }}>
                {/* Top-Right 3D Isometric Floating Tile Grid Plane */}
                <div className="login-floating-grid-1" style={{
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
                                        ? '#000F45'
                                        : i === 2 || i === 7 || i === 13
                                            ? '#0f172a'
                                            : '#ffffff',
                                    border: '1px solid rgba(203, 213, 225, 0.7)',
                                    boxShadow: i === 5 || i === 10
                                        ? '8px 8px 0px rgba(0, 15, 69, 0.35), 16px 16px 30px rgba(0, 15, 69, 0.15)'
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
                <div className="login-floating-grid-2" style={{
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
                                    background: i === 4 ? '#000F45' : '#ffffff',
                                    border: '1px solid rgba(203, 213, 225, 0.6)',
                                    boxShadow: i === 4
                                        ? '6px 6px 0px rgba(0, 15, 69, 0.3)'
                                        : '5px 5px 0px #cbd5e1',
                                }}
                            />
                        ))}
                    </div>
                </div>

                <motion.div
                    className="login-card"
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
                    <div className="login-card-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '32px' }}>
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
                            <div className="marketing-logo-container login-logo-container" style={{ height: '54px', width: '185px' }}>
                                <img
                                    src="/logo.png"
                                    alt="Tileverz"
                                    className="marketing-logo-img"
                                />
                            </div>
                        </button>

                        <div className="login-enterprise-badge" style={{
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
                            flexShrink: 0,
                        }}>
                            <ShieldCheck size={14} color="#000F45" />
                            <span style={{ textTransform: 'uppercase' }}>Enterprise</span>
                        </div>
                    </div>

                    <AnimatePresence mode="wait">
                        {twoFactorActive ? (
                            <motion.div
                                key="2fa-card"
                                initial={{ opacity: 0, scale: 0.96 }}
                                animate={{ opacity: 1, scale: 1 }}
                                exit={{ opacity: 0, scale: 0.96 }}
                                transition={{ duration: 0.2 }}
                            >
                                {/* 2FA Header */}
                                <div style={{ marginBottom: '22px' }}>
                                    <button
                                        type="button"
                                        onClick={handleCancel2FA}
                                        style={{
                                            background: 'transparent',
                                            border: 'none',
                                            color: '#64748b',
                                            cursor: 'pointer',
                                            display: 'inline-flex',
                                            alignItems: 'center',
                                            gap: '6px',
                                            fontSize: '0.825rem',
                                            fontWeight: 600,
                                            padding: 0,
                                            marginBottom: '14px',
                                        }}
                                    >
                                        <ArrowLeft size={16} /> Back to Sign In
                                    </button>

                                    <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '8px' }}>
                                        <div style={{
                                            width: '40px',
                                            height: '40px',
                                            borderRadius: '12px',
                                            background: '#e0e7ff',
                                            color: '#3730a3',
                                            display: 'flex',
                                            alignItems: 'center',
                                            justifyContent: 'center',
                                        }}>
                                            {twoFactorData.method === 'email' ? <Mail size={22} /> : <Smartphone size={22} />}
                                        </div>
                                        <div>
                                            <h1 style={{
                                                fontSize: '1.35rem',
                                                fontWeight: 800,
                                                color: '#0f172a',
                                                margin: 0,
                                                letterSpacing: '-0.02em',
                                            }}>
                                                {twoFactorData.firstTimeSetup ? 'Set Up Authenticator' : 'Two-Factor Verification'}
                                            </h1>
                                            <span style={{
                                                display: 'inline-block',
                                                fontSize: '0.725rem',
                                                fontWeight: 700,
                                                color: twoFactorData.firstTimeSetup ? '#d97706' : '#4338ca',
                                                textTransform: 'uppercase',
                                                letterSpacing: '0.04em',
                                            }}>
                                                {twoFactorData.firstTimeSetup
                                                    ? 'First-Time Setup'
                                                    : (twoFactorData.method === 'email' ? 'Email OTP' : 'Authenticator App')}
                                            </span>
                                        </div>
                                    </div>

                                    <p style={{ color: '#64748b', margin: 0, fontSize: '0.875rem', lineHeight: 1.5 }}>
                                        {twoFactorData.firstTimeSetup
                                            ? 'Scan the QR code below with Google Authenticator or Authy, then enter the generated 6-digit code.'
                                            : twoFactorData.method === 'email'
                                                ? 'We sent a 6-digit one-time passcode to your email. Enter it below to sign in.'
                                                : 'Open your Authenticator app (Google Authenticator, Authy, etc.) and enter the 6-digit code.'}
                                    </p>

                                    {/* First-Time Setup QR Code & Secret Card */}
                                    {twoFactorData.firstTimeSetup && twoFactorData.qrCodeUrl && (
                                        <div style={{
                                            margin: '14px 0 6px 0',
                                            padding: '12px',
                                            background: '#f8fafc',
                                            borderRadius: '12px',
                                            border: '1px solid #e2e8f0',
                                            display: 'flex',
                                            flexDirection: 'column',
                                            alignItems: 'center',
                                            gap: '10px'
                                        }}>
                                            <div style={{
                                                padding: '8px',
                                                background: '#ffffff',
                                                borderRadius: '10px',
                                                border: '1px solid #cbd5e1',
                                                boxShadow: '0 2px 8px rgba(0,0,0,0.06)'
                                            }}>
                                                <img
                                                    src={twoFactorData.qrCodeUrl}
                                                    alt="2FA QR Code"
                                                    style={{ width: '130px', height: '130px', display: 'block' }}
                                                />
                                            </div>
                                            <div style={{ textAlign: 'center', width: '100%' }}>
                                                <span style={{ fontSize: '0.75rem', color: '#64748b' }}>
                                                    Can&apos;t scan? Manual entry secret:
                                                </span>
                                                <div style={{
                                                    marginTop: '4px',
                                                    padding: '6px 10px',
                                                    background: '#ffffff',
                                                    border: '1px solid #e2e8f0',
                                                    borderRadius: '6px',
                                                    fontFamily: 'monospace',
                                                    fontSize: '0.8rem',
                                                    fontWeight: 700,
                                                    color: '#0f172a',
                                                    letterSpacing: '0.05em',
                                                    wordBreak: 'break-all',
                                                    display: 'flex',
                                                    alignItems: 'center',
                                                    justifyContent: 'space-between',
                                                    gap: '8px',
                                                }}>
                                                    <span>{twoFactorData.secret}</span>
                                                    <button
                                                        type="button"
                                                        onClick={handleCopySecret}
                                                        style={{
                                                            background: '#f1f5f9',
                                                            border: '1px solid #cbd5e1',
                                                            borderRadius: '4px',
                                                            padding: '3px 8px',
                                                            fontSize: '0.725rem',
                                                            fontWeight: 600,
                                                            color: '#334155',
                                                            cursor: 'pointer',
                                                            display: 'inline-flex',
                                                            alignItems: 'center',
                                                            gap: '4px',
                                                            flexShrink: 0
                                                        }}
                                                    >
                                                        {copiedSecret ? <Check size={12} color="#16a34a" /> : <Copy size={12} />}
                                                        {copiedSecret ? 'Copied' : 'Copy'}
                                                    </button>
                                                </div>
                                            </div>
                                        </div>
                                    )}
                                </div>

                                {/* Error Banner */}
                                {twoFactorError && (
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
                                            marginBottom: '16px',
                                        }}
                                    >
                                        <AlertCircle size={18} style={{ flexShrink: 0 }} />
                                        <span>{twoFactorError}</span>
                                    </motion.div>
                                )}

                                {/* 2FA Form */}
                                <form onSubmit={handleVerify2FA} style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
                                    <div>
                                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
                                            <label style={{ fontSize: '0.825rem', fontWeight: 700, color: '#334155' }}>
                                                6-Digit Verification Code
                                            </label>
                                            {twoFactorData.method === 'email' && (
                                                <button
                                                    type="button"
                                                    onClick={handleResend2FAEmail}
                                                    disabled={resendTimer > 0 || resendingEmail}
                                                    style={{
                                                        background: 'transparent',
                                                        border: 'none',
                                                        color: resendTimer > 0 ? '#94a3b8' : '#2563eb',
                                                        fontSize: '0.775rem',
                                                        fontWeight: 700,
                                                        cursor: resendTimer > 0 ? 'not-allowed' : 'pointer',
                                                        padding: 0,
                                                    }}
                                                >
                                                    {resendTimer > 0 ? `Resend in ${resendTimer}s` : 'Resend Code'}
                                                </button>
                                            )}
                                        </div>

                                        <div style={{ position: 'relative' }}>
                                            <input
                                                className="login-input"
                                                type="text"
                                                maxLength={6}
                                                placeholder="000000"
                                                value={twoFactorCode}
                                                onChange={(e) => {
                                                    setTwoFactorCode(e.target.value.replace(/[^0-9]/g, ''));
                                                }}
                                                style={{
                                                    width: '100%',
                                                    padding: '14px',
                                                    background: '#ffffff',
                                                    border: '2px solid #000F45',
                                                    borderRadius: '10px',
                                                    color: '#0f172a',
                                                    fontSize: '1.5rem',
                                                    fontWeight: 800,
                                                    letterSpacing: '0.35em',
                                                    textAlign: 'center',
                                                    outline: 'none',
                                                    boxSizing: 'border-box',
                                                    fontFamily: 'monospace',
                                                    boxShadow: '0 0 0 3px rgba(0, 15, 69, 0.08)',
                                                }}
                                                autoFocus
                                            />
                                        </div>
                                    </div>

                                    {/* Submit Button */}
                                    <motion.button
                                        type="submit"
                                        whileHover={{ scale: (twoFactorVerifying || !twoFactorCode) ? 1 : 1.01 }}
                                        whileTap={{ scale: (twoFactorVerifying || !twoFactorCode) ? 1 : 0.99 }}
                                        disabled={twoFactorVerifying || !twoFactorCode}
                                        style={{
                                            padding: '14px',
                                            background: (twoFactorVerifying || !twoFactorCode) ? '#e2e8f0' : '#000F45',
                                            color: (twoFactorVerifying || !twoFactorCode) ? '#94a3b8' : '#ffffff',
                                            border: 'none',
                                            borderRadius: '10px',
                                            fontWeight: 700,
                                            fontSize: '0.95rem',
                                            cursor: (twoFactorVerifying || !twoFactorCode) ? 'not-allowed' : 'pointer',
                                            display: 'flex',
                                            alignItems: 'center',
                                            justifyContent: 'center',
                                            gap: '10px',
                                            transition: 'all 0.2s ease',
                                        }}
                                    >
                                        {twoFactorVerifying ? (
                                            <>
                                                <div style={{
                                                    width: '18px',
                                                    height: '18px',
                                                    border: '2px solid rgba(255,255,255,0.3)',
                                                    borderTopColor: '#ffffff',
                                                    borderRadius: '50%',
                                                    animation: 'spin 0.8s linear infinite',
                                                }} />
                                                <span>Verifying...</span>
                                            </>
                                        ) : (
                                            <>
                                                <ShieldCheck size={18} />
                                                <span>Verify & Sign In</span>
                                            </>
                                        )}
                                    </motion.button>

                                    {/* Fallback to email OTP if authenticator app is missing */}
                                    {/* {twoFactorData.method === 'totp' && !twoFactorData.firstTimeSetup && (
                                        <div style={{ textAlign: 'center', marginTop: '6px' }}>
                                            <button
                                                type="button"
                                                onClick={handleResend2FAEmail}
                                                disabled={resendingEmail}
                                                style={{
                                                    background: 'transparent',
                                                    border: 'none',
                                                    color: '#2563eb',
                                                    fontSize: '0.825rem',
                                                    fontWeight: 600,
                                                    cursor: resendingEmail ? 'wait' : 'pointer',
                                                    display: 'inline-flex',
                                                    alignItems: 'center',
                                                    gap: '6px',
                                                    padding: '4px 8px',
                                                }}
                                            >
                                                <Mail size={14} />
                                                {resendingEmail ? 'Sending code to email...' : "Don't have your authenticator app? Send code to email"}
                                            </button>
                                        </div>
                                    )} */}
                                </form>
                            </motion.div>
                        ) : (
                            <motion.div
                                key="login-form-card"
                                initial={{ opacity: 0 }}
                                animate={{ opacity: 1 }}
                                exit={{ opacity: 0 }}
                                transition={{ duration: 0.2 }}
                            >
                                {/* Greeting */}
                                <div className="login-card-greeting" style={{ marginBottom: '28px' }}>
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

                                <form className="login-card-form" onSubmit={(e) => { e.preventDefault(); handleLogin('admin'); }} style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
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
                                                className="login-input"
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
                                                className="login-input"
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
                                                : '#000F45',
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
                            </motion.div>
                        )}
                    </AnimatePresence>

                    {/* Footer */}
                    <div className="login-card-footer" style={{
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

