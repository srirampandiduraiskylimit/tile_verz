import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { Mail, Phone, MapPin, Send, CheckCircle2, Box } from 'lucide-react';
import { motion } from 'framer-motion';
import SEO from '../../components/SEO';
import { contactApi } from '../../services/api';
import { toastError, toastSuccess } from '../../utils/toast';

const ContactView = () => {
    const [sent, setSent] = useState(false);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState(null);
    const [form, setForm] = useState({ firstName: '', lastName: '', email: '', message: '' });

    const handleSubmit = async (e) => {
        e.preventDefault();
        setError(null);
        setLoading(true);
        try {
            await contactApi.submit({
                firstName: form.firstName,
                lastName: form.lastName,
                email: form.email,
                message: form.message,
            });
            setSent(true);
            toastSuccess('Message sent. We will reply within 24 hours.');
        } catch (err) {
            const msg = err.response?.status === 429
                ? (err.response?.data?.error || 'Too many requests. Please try again later.')
                : (err.response?.data?.error || 'Failed to send. Try again.');
            setError(msg);
            toastError(err, msg);
        } finally {
            setLoading(false);
        }
    };

    return (
        <div style={{
            background: 'linear-gradient(180deg, #ffffff 0%, #f8fafc 20%, #f1f5f9 100%)',
            minHeight: '100vh',
            fontFamily: '"DM Sans", Inter, system-ui, sans-serif',
        }}>
            <SEO title="Contact | Tileverz" description="Get in touch with the Tileverz team for professional tile and room visualization." />

            <nav style={{
                padding: '16px 6%',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                background: 'rgba(255,255,255,0.92)',
                backdropFilter: 'saturate(180%) blur(12px)',
                borderBottom: '1px solid #e2e8f0',
                position: 'sticky',
                top: 0,
                zIndex: 100,
            }}>
                <Link to="/" style={{ display: 'flex', alignItems: 'center', gap: '8px', textDecoration: 'none', color: '#0f172a' }}>
                    <Box size={28} color="#dc2626" />
                    <span style={{ fontSize: '1.35rem', fontWeight: 900, fontFamily: "'DM Sans', system-ui, sans-serif", letterSpacing: '-0.02em', color: '#0f172a' }}>Tile<span style={{ color: '#dc2626', fontWeight: 900 }}>verz</span></span>
                </Link>
                <div style={{ display: 'flex', gap: '24px', alignItems: 'center', flexWrap: 'wrap' }}>
                    <Link to="/features" style={{ color: '#64748b', textDecoration: 'none', fontWeight: 700, fontSize: '0.95rem' }}>Features</Link>
                    {/* <Link to="/demo" style={{ color: '#64748b', textDecoration: 'none', fontWeight: 700, fontSize: '0.95rem' }}>Visualizer</Link> */}
                    <Link to="/contact" style={{ color: '#dc2626', textDecoration: 'none', fontWeight: 800, fontSize: '0.95rem' }}>Contact</Link>
                    <Link to="/login" style={{ color: '#64748b', textDecoration: 'none', fontWeight: 700, fontSize: '0.95rem' }}>Login</Link>
                    <Link to="/room-canvas" style={{ background: '#dc2626', padding: '10px 22px', borderRadius: '8px', color: 'white', textDecoration: 'none', fontWeight: 800, fontSize: '0.95rem' }}>
                        Get Started
                    </Link>
                </div>
            </nav>

            <div style={{ padding: 'clamp(40px, 8vw, 80px) 6%' }}>
                <div style={{
                    maxWidth: '1200px',
                    margin: '0 auto',
                    display: 'grid',
                    gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))',
                    gap: 'clamp(48px, 6vw, 80px)',
                    alignItems: 'start',
                }}>
                    <motion.div
                        initial={{ opacity: 0, y: 20 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ duration: 0.4 }}
                    >
                        <p style={{ fontSize: '0.95rem', color: '#dc2626', fontWeight: '600', marginBottom: '12px', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                            Get in touch
                        </p>
                        <h1 style={{ fontSize: 'clamp(2rem, 4vw, 3rem)', fontWeight: '800', color: '#0f172a', marginBottom: '20px', lineHeight: 1.2 }}>
                            Let's talk about <span style={{ color: '#dc2626' }}>your project</span>
                        </h1>
                        <p style={{ fontSize: '1.05rem', color: '#64748b', lineHeight: 1.7, marginBottom: '40px' }}>
                            Whether you're an architect, designer, or homeowner, our visualization tools can save you time and money.
                        </p>

                        <div style={{ display: 'flex', flexDirection: 'column', gap: '28px' }}>
                            <ContactInfo icon={<Mail color="#dc2626" size={22} />} title="Email Us" detail="tileverz.25@gmail.com" />
                            <ContactInfo icon={<Phone color="#dc2626" size={22} />} title="Call Us" detail="+91 9789227222" />
                            <ContactInfo icon={<MapPin color="#dc2626" size={22} />} title="Visit Us" detail="Bangalore,Karnataka India" />
                        </div>
                    </motion.div>

                    <motion.div
                        initial={{ opacity: 0, y: 24 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ duration: 0.4, delay: 0.1 }}
                        style={{
                            background: '#ffffff',
                            padding: 'clamp(32px, 4vw, 48px)',
                            borderRadius: '24px',
                            boxShadow: '0 4px 6px -1px rgba(0,0,0,0.07), 0 20px 40px -12px rgba(0,0,0,0.08)',
                            border: '1px solid rgba(226,232,240,0.8)',
                        }}
                    >
                        {sent ? (
                            <div style={{ textAlign: 'center', padding: '32px 0' }}>
                                <CheckCircle2 size={56} color="#10b981" style={{ marginBottom: '20px' }} />
                                <h2 style={{ fontSize: '1.5rem', fontWeight: '700', color: '#0f172a', marginBottom: '8px' }}>Message sent</h2>
                                <p style={{ color: '#64748b', marginBottom: '24px' }}>We'll get back to you within 24 hours.</p>
                                <button
                                    type="button"
                                    onClick={() => setSent(false)}
                                    style={{
                                        background: '#dc2626',
                                        color: 'white',
                                        border: 'none',
                                        padding: '12px 24px',
                                        borderRadius: '12px',
                                        cursor: 'pointer',
                                        fontWeight: '600',
                                        fontSize: '0.95rem',
                                    }}
                                >
                                    Send another
                                </button>
                            </div>
                        ) : (
                            <form
                                onSubmit={handleSubmit}
                                style={{
                                    display: 'flex',
                                    flexDirection: 'column',
                                    gap: '22px'
                                }}
                            >
                                {error && (
                                    <p
                                        style={{
                                            margin: 0,
                                            color: '#dc2626',
                                            fontSize: '0.9rem',
                                            padding: '10px 14px',
                                            background: '#fef2f2',
                                            borderRadius: '10px'
                                        }}
                                    >
                                        {error}
                                    </p>
                                )}

                                <div
                                    style={{
                                        display: 'grid',
                                        gridTemplateColumns: '1fr 1fr',
                                        gap: '16px'
                                    }}
                                >
                                    <InputGroup
                                        label="First name"
                                        type="text"
                                        placeholder=""
                                        value={form.firstName}
                                        onChange={(v) =>
                                            setForm((f) => ({ ...f, firstName: v }))
                                        }
                                        required
                                    />

                                    <InputGroup
                                        label="Last name"
                                        type="text"
                                        placeholder=""
                                        value={form.lastName}
                                        onChange={(v) =>
                                            setForm((f) => ({ ...f, lastName: v }))
                                        }
                                        required
                                    />
                                </div>

                                <InputGroup
                                    label="Email"
                                    type="email"
                                    placeholder=""
                                    value={form.email}
                                    onChange={(v) =>
                                        setForm((f) => ({ ...f, email: v }))
                                    }
                                    required
                                />

                                <div
                                    style={{
                                        display: 'flex',
                                        flexDirection: 'column',
                                        gap: '8px'
                                    }}
                                >
                                    <label
                                        style={{
                                            fontSize: '14px',
                                            fontWeight: '600',
                                            color: '#475569'
                                        }}
                                    >
                                        Message
                                    </label>

                                    <textarea
                                        placeholder="Tell us about your space or project..."
                                        value={form.message}
                                        onChange={(e) =>
                                            setForm((f) => ({
                                                ...f,
                                                message: e.target.value
                                            }))
                                        }
                                        required
                                        style={{
                                            padding: '16px',
                                            borderRadius: '12px',
                                            border: '1px solid #e2e8f0',
                                            minHeight: '140px',
                                            outline: 'none',
                                            fontSize: '16px',
                                            resize: 'vertical',
                                            transition: 'border-color 0.2s'
                                        }}
                                        onFocus={(e) => {
                                            e.target.style.borderColor = '#dc2626';
                                        }}
                                        onBlur={(e) => {
                                            e.target.style.borderColor = '#e2e8f0';
                                        }}
                                    />
                                </div>

                                <button
                                    type="submit"
                                    disabled={loading}
                                    style={{
                                        background: loading ? '#cbd5e1' : '#dc2626',
                                        color: 'white',
                                        border: 'none',
                                        padding: '16px 24px',
                                        borderRadius: '12px',
                                        fontSize: '1rem',
                                        fontWeight: '600',
                                        cursor: loading ? 'not-allowed' : 'pointer',
                                        display: 'flex',
                                        alignItems: 'center',
                                        justifyContent: 'center',
                                        gap: '10px',
                                        marginTop: '8px',
                                        boxShadow: loading
                                            ? 'none'
                                            : '0 2px 8px rgba(220,38,38,0.35)',
                                        transition: 'background 0.2s, box-shadow 0.2s'
                                    }}
                                >
                                    {loading ? 'Sending…' : 'Send message'}
                                    <Send size={18} />
                                </button>
                            </form>
                        )}
                    </motion.div>
                </div>
            </div>
        </div>
    );
};

const ContactInfo = ({ icon, title, detail }) => (
    <div style={{ display: 'flex', gap: '18px', alignItems: 'center' }}>
        <div style={{
            width: '52px',
            height: '52px',
            background: '#ffffff',
            borderRadius: '14px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            boxShadow: '0 4px 12px rgba(0,0,0,0.06)',
            border: '1px solid #f1f5f9',
        }}>
            {icon}
        </div>
        <div>
            <div style={{ fontSize: '13px', color: '#94a3b8', fontWeight: '500', marginBottom: '2px' }}>{title}</div>
            <div style={{ fontSize: '1rem', color: '#1e293b', fontWeight: '600' }}>{detail}</div>
        </div>
    </div>
);

const InputGroup = ({ label, type, placeholder, value = '', onChange, required }) => (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
        <label style={{ fontSize: '14px', fontWeight: '600', color: '#475569' }}>{label}</label>
        <input
            type={type}
            placeholder={placeholder}
            value={value}
            onChange={(e) => onChange?.(e.target.value)}
            required={required}
            style={{
                padding: '14px 16px',
                borderRadius: '12px',
                border: '1px solid #e2e8f0',
                outline: 'none',
                fontSize: '16px',
                transition: 'border-color 0.2s',
            }}
            onFocus={(e) => { e.target.style.borderColor = '#dc2626'; }}
            onBlur={(e) => { e.target.style.borderColor = '#e2e8f0'; }}
        />
    </div>
);

export default ContactView;
