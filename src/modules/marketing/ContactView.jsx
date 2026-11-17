import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { Mail, Phone, MapPin, Send, CheckCircle2, Box, Sparkles, Clock, ShieldCheck, ArrowRight, ChevronDown, MessageSquare, Building2, UserCheck } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import SEO from '../../components/SEO';
import { useApp } from '../../context/AppContext';
import { contactApi } from '../../services/api';
import { toastError, toastSuccess } from '../../utils/toast';

const CONTACT_FAQS = [
    { q: 'How fast can we integrate Tileverz into our showroom?', a: 'Tileverz is 100% cloud-based. You can be up and running on your desktop, iPad, or touch kiosk in less than 24 hours with your existing catalog.' },
    { q: 'Can we upload custom high-resolution tile & slab textures?', a: 'Yes! We support custom texture uploads (PNG, JPG, WebP) with physical dimensional scaling, joint width tuning, and specular reflection maps.' },
    { q: 'Do you offer enterprise custom integrations & API access?', a: 'Yes. We partner with tile manufacturers and multi-location retail chains to offer white-label catalog APIs, POS syncing, and custom 3D assets.' }
];

const ContactView = () => {
    const { settings } = useApp();
    const isDark = settings?.theme === 'dark';

    const [sent, setSent] = useState(false);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState(null);
    const [phoneError, setPhoneError] = useState('');
    const [openFaqIndex, setOpenFaqIndex] = useState(null);
    const [form, setForm] = useState({
        firstName: '',
        lastName: '',
        email: '',
        phone: '',
        role: 'Architect / Interior Designer',
        message: ''
    });

    const toggleFaq = (index) => {
        setOpenFaqIndex(openFaqIndex === index ? null : index);
    };

    const handlePhoneChange = (val) => {
        let digits = val.replace(/\D/g, '');
        // If user typed/pasted 11 digits starting with 0 (e.g. 07708012145), remove leading 0
        if (digits.length === 11 && digits.startsWith('0')) {
            digits = digits.slice(1);
        } else if (digits.length === 12 && digits.startsWith('91')) {
            digits = digits.slice(2);
        }
        digits = digits.slice(0, 10);
        setForm((f) => ({ ...f, phone: digits }));
        if (phoneError && (digits.length === 10 || digits.length === 0)) {
            setPhoneError('');
        }
    };

    const handlePhoneBlur = () => {
        if (form.phone && form.phone.length !== 10) {
            setPhoneError('Please enter a valid 10-digit phone number.');
        } else {
            setPhoneError('');
        }
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        setError(null);

        if (form.phone && form.phone.length !== 10) {
            const phoneMsg = 'Please enter a valid 10-digit phone number.';
            setPhoneError(phoneMsg);
            setError(phoneMsg);
            toastError(null, phoneMsg);
            return;
        }

        setLoading(true);
        try {
            await contactApi.submit({
                firstName: form.firstName,
                lastName: form.lastName,
                email: form.email,
                message: `[Role: ${form.role}] [Phone: ${form.phone || 'N/A'}] ${form.message}`,
            });
            setSent(true);
            toastSuccess('Message sent successfully. Our showroom lead will contact you within 24 hours.');
        } catch (err) {
            const msg = err.response?.status === 429
                ? (err.response?.data?.error || 'Too many requests. Please try again later.')
                : (err.response?.data?.error || 'Failed to send. Please try again.');
            setError(msg);
            toastError(err, msg);
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="marketing-page-root" style={{
            background: isDark ? '#090d16' : '#ffffff',
            color: isDark ? '#f8fafc' : '#0f172a',
            minHeight: '100vh',
            fontFamily: '"DM Sans", "Inter", system-ui, sans-serif',
            overflowX: 'hidden'
        }}>
            <SEO
                title="Contact Showroom Team | Tileverz"
                description="Get in touch with the Tileverz architectural surface visualizer team. Request a showroom demo, enterprise catalog integration, or 3D visualizer support."
                keywords="Tileverz contact, tile visualizer demo, showroom kiosk software, 3D surface engine contact"
            />

            {/* STICKY GLASS NAVIGATION */}
            <nav className="marketing-navbar" style={{
                padding: '14px 5%',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                flexWrap: 'wrap',
                gap: '12px',
                background: isDark ? '#0d1322' : '#ffffff',
                borderBottom: isDark ? '1px solid #1e293b' : '1px solid rgba(0,0,0,0.08)',
                position: 'sticky',
                top: 0,
                zIndex: 100,
            }}>
                <Link to="/" className="marketing-nav-logo" style={{ display: 'flex', alignItems: 'center', textDecoration: 'none', flexShrink: 0 }} aria-label="Tileverz Home">
                    <div className="marketing-logo-container">
                        <img
                            src="/logo.png"
                            alt="Tileverz"
                            className="marketing-logo-img"
                        />
                    </div>
                </Link>
                <div style={{ display: 'flex', gap: '18px', alignItems: 'center', flexWrap: 'wrap', justifyContent: 'flex-end' }}>
                    <Link to="/features" style={{ color: isDark ? '#94a3b8' : '#475569', textDecoration: 'none', fontWeight: 700, fontSize: '0.88rem' }}>Features</Link>
                    <Link to="/contact" style={{ color: isDark ? '#38bdf8' : '#000F45', textDecoration: 'none', fontWeight: 800, fontSize: '0.88rem', borderBottom: `2px solid ${isDark ? '#38bdf8' : '#000F45'}`, paddingBottom: '2px' }}>Contact</Link>
                    <Link to="/login" style={{ color: isDark ? '#94a3b8' : '#475569', textDecoration: 'none', fontWeight: 700, fontSize: '0.88rem' }}>Login</Link>
                    <motion.div whileHover={{ scale: 1.03 }} whileTap={{ scale: 0.97 }}>
                        <Link to="/room-canvas" style={{
                            background: 'linear-gradient(135deg, #000F45 0%, #001a6e 100%)',
                            padding: '10px 22px',
                            borderRadius: '8px',
                            color: 'white',
                            textDecoration: 'none',
                            fontWeight: 800,
                            fontSize: '0.88rem',
                            letterSpacing: '0.02em',
                            boxShadow: '0 4px 14px rgba(0, 15, 69, 0.25)'
                        }}>
                            Get Started
                        </Link>
                    </motion.div>
                </div>
            </nav>

            {/* MAIN CONTACT CONTAINER */}
            <section style={{ padding: '60px 5% 80px', background: isDark ? 'linear-gradient(180deg, #090d16 0%, #0d1322 100%)' : 'linear-gradient(180deg, #ffffff 0%, #fafafa 100%)' }}>
                <div style={{ maxWidth: '1280px', margin: '0 auto' }}>

                    {/* PAGE HEADER */}
                    <div style={{ textAlign: 'center', marginBottom: '48px' }}>
                        <motion.div
                            initial={{ opacity: 0, y: 10 }}
                            animate={{ opacity: 1, y: 0 }}
                            style={{
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: '6px',
                                background: isDark ? 'rgba(56, 189, 248, 0.12)' : 'rgba(0, 15, 69, 0.05)',
                                border: isDark ? '1px solid rgba(56, 189, 248, 0.3)' : '1px solid rgba(0, 15, 69, 0.15)',
                                padding: '6px 16px',
                                borderRadius: '20px',
                                color: isDark ? '#38bdf8' : '#000F45',
                                fontSize: '0.78rem',
                                fontWeight: 800,
                                letterSpacing: '0.12em',
                                textTransform: 'uppercase',
                                marginBottom: '14px'
                            }}
                        >
                            <Sparkles size={14} color={isDark ? '#38bdf8' : '#000F45'} /> Showroom &amp; Technical Support Team
                        </motion.div>
                        <h1 style={{
                            fontSize: 'clamp(2.2rem, 5vw, 3.2rem)',
                            fontWeight: 900,
                            color: isDark ? '#f8fafc' : '#0f172a',
                            letterSpacing: '-0.03em',
                            marginBottom: '14px'
                        }}>
                            Let's Discuss <span style={{
                                background: isDark
                                    ? 'linear-gradient(135deg, #60a5fa 0%, #93c5fd 50%, #38bdf8 100%)'
                                    : 'linear-gradient(135deg, #000F45 0%, #001a6e 100%)',
                                WebkitBackgroundClip: 'text',
                                WebkitTextFillColor: 'transparent',
                                backgroundClip: 'text'
                            }}>Your Space &amp; Catalog</span>
                        </h1>
                        <p style={{ fontSize: '1.05rem', color: isDark ? '#94a3b8' : '#64748b', maxWidth: '620px', margin: '0 auto', lineHeight: 1.6 }}>
                            Whether you are a showroom retailer, tile manufacturer, interior architect, or contractor, our surface visualizer team is here to support your growth.
                        </p>
                    </div>

                    {/* 2-COLUMN GRID */}
                    <div style={{
                        display: 'grid',
                        gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))',
                        gap: '40px',
                        alignItems: 'start'
                    }}>

                        {/* LEFT COLUMN: CONTACT DETAILS & TRUST BADGES */}
                        <motion.div
                            initial={{ opacity: 0, x: -20 }}
                            animate={{ opacity: 1, x: 0 }}
                            transition={{ duration: 0.4 }}
                        >
                            <h2 style={{ fontSize: '1.4rem', fontWeight: 900, color: '#0f172a', marginBottom: '20px', letterSpacing: '-0.02em' }}>
                                Direct Contact Channels
                            </h2>

                            <div style={{ display: 'flex', flexDirection: 'column', gap: '18px', marginBottom: '36px' }}>
                                <motion.div whileHover={{ x: 4 }} style={{ background: isDark ? '#111827' : '#ffffff', padding: '20px', borderRadius: '16px', border: isDark ? '1px solid #1e293b' : '1px solid #e2e8f0', boxShadow: '0 4px 16px rgba(0,0,0,0.02)', display: 'flex', alignItems: 'center', gap: '16px' }}>
                                    <div style={{ width: '48px', height: '48px', borderRadius: '12px', background: isDark ? 'rgba(56, 189, 248, 0.12)' : 'rgba(0, 15, 69, 0.06)', color: isDark ? '#38bdf8' : '#000F45', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                                        <Mail size={22} />
                                    </div>
                                    <div>
                                        <div style={{ fontSize: '0.78rem', fontWeight: 800, color: '#94a3b8', textTransform: 'uppercase', letterSpacing: '0.08em' }}>Email Us</div>
                                        <a href="mailto:tileverz.25@gmail.com" style={{ fontSize: '1rem', fontWeight: 900, color: isDark ? '#f8fafc' : '#0f172a', textDecoration: 'none' }}>tileverz.25@gmail.com</a>
                                    </div>
                                </motion.div>

                                <motion.div whileHover={{ x: 4 }} style={{ background: isDark ? '#111827' : '#ffffff', padding: '20px', borderRadius: '16px', border: isDark ? '1px solid #1e293b' : '1px solid #e2e8f0', boxShadow: '0 4px 16px rgba(0,0,0,0.02)', display: 'flex', alignItems: 'center', gap: '16px' }}>
                                    <div style={{ width: '48px', height: '48px', borderRadius: '12px', background: isDark ? 'rgba(56, 189, 248, 0.12)' : 'rgba(0, 15, 69, 0.06)', color: isDark ? '#38bdf8' : '#000F45', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                                        <Phone size={22} />
                                    </div>
                                    <div>
                                        <div style={{ fontSize: '0.78rem', fontWeight: 800, color: '#94a3b8', textTransform: 'uppercase', letterSpacing: '0.08em' }}>Call Us Directly</div>
                                        <a href="tel:+919789227222" style={{ fontSize: '1rem', fontWeight: 900, color: isDark ? '#f8fafc' : '#0f172a', textDecoration: 'none' }}>+91 9789227222</a>
                                    </div>
                                </motion.div>

                                <motion.div whileHover={{ x: 4 }} style={{ background: isDark ? '#111827' : '#ffffff', padding: '20px', borderRadius: '16px', border: isDark ? '1px solid #1e293b' : '1px solid #e2e8f0', boxShadow: '0 4px 16px rgba(0,0,0,0.02)', display: 'flex', alignItems: 'center', gap: '16px' }}>
                                    <div style={{ width: '48px', height: '48px', borderRadius: '12px', background: isDark ? 'rgba(56, 189, 248, 0.12)' : 'rgba(0, 15, 69, 0.06)', color: isDark ? '#38bdf8' : '#000F45', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                                        <MapPin size={22} />
                                    </div>
                                    <div>
                                        <div style={{ fontSize: '0.78rem', fontWeight: 800, color: '#94a3b8', textTransform: 'uppercase', letterSpacing: '0.08em' }}>Headquarters</div>
                                        <div style={{ fontSize: '0.95rem', fontWeight: 800, color: isDark ? '#f8fafc' : '#0f172a' }}>Bangalore, Karnataka, India</div>
                                    </div>
                                </motion.div>
                            </div>

                            {/* WHY GET IN TOUCH CARD */}
                            <div style={{ background: 'linear-gradient(135deg, #0f172a 0%, #1e293b 100%)', color: '#ffffff', padding: '28px', borderRadius: '20px', boxShadow: '0 10px 30px rgba(15,23,42,0.1)' }}>
                                <h3 style={{ fontSize: '1.15rem', fontWeight: 900, marginBottom: '14px', color: '#ffffff', display: 'flex', alignItems: 'center', gap: '8px' }}>
                                    <ShieldCheck size={20} color="#f87171" /> Rapid 24-Hour Response
                                </h3>
                                <p style={{ fontSize: '0.9rem', color: '#94a3b8', lineHeight: 1.6, marginBottom: '16px' }}>
                                    Our dedicated visualizer specialists assist with catalog onboarding, texture mapping, and iPad kiosk setup.
                                </p>
                                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
                                    {['Showroom Kiosk Setup', 'Custom 3D Models', 'API White-Label'].map((pill) => (
                                        <span key={pill} style={{ background: 'rgba(255,255,255,0.1)', color: '#f8fafc', fontSize: '0.75rem', fontWeight: 800, padding: '4px 10px', borderRadius: '6px' }}>
                                            ✓ {pill}
                                        </span>
                                    ))}
                                </div>
                            </div>
                        </motion.div>

                        {/* RIGHT COLUMN: CONTACT FORM */}
                        <motion.div
                            initial={{ opacity: 0, x: 20 }}
                            animate={{ opacity: 1, x: 0 }}
                            transition={{ duration: 0.4, delay: 0.1 }}
                            style={{
                                background: isDark ? '#111827' : '#ffffff',
                                padding: 'clamp(28px, 4vw, 40px)',
                                borderRadius: '24px',
                                boxShadow: '0 20px 50px rgba(15, 23, 42, 0.08)',
                                border: isDark ? '1px solid #1e293b' : '1px solid #e2e8f0'
                            }}
                        >
                            {sent ? (
                                <div style={{ textAlign: 'center', padding: '40px 10px' }}>
                                    <div style={{ width: '64px', height: '64px', borderRadius: '50%', background: '#dcfce7', color: '#16a34a', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 20px' }}>
                                        <CheckCircle2 size={40} />
                                    </div>
                                    <h2 style={{ fontSize: '1.6rem', fontWeight: 900, color: isDark ? '#f8fafc' : '#0f172a', marginBottom: '8px', letterSpacing: '-0.02em' }}>Message Received</h2>
                                    <p style={{ color: isDark ? '#94a3b8' : '#64748b', fontSize: '0.98rem', marginBottom: '28px', lineHeight: 1.6 }}>
                                        Thank you for reaching out! Our showroom specialist will review your request and get back to you within 24 hours.
                                    </p>
                                    <button
                                        type="button"
                                        onClick={() => setSent(false)}
                                        style={{
                                            background: 'linear-gradient(135deg, #000F45 0%, #001a6e 100%)',
                                            color: 'white',
                                            border: 'none',
                                            padding: '14px 28px',
                                            borderRadius: '10px',
                                            cursor: 'pointer',
                                            fontWeight: 800,
                                            fontSize: '0.95rem',
                                            boxShadow: '0 4px 14px rgba(0, 15, 69, 0.25)'
                                        }}
                                    >
                                        Send Another Inquiry
                                    </button>
                                </div>
                            ) : (
                                <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
                                    <h2 style={{ fontSize: '1.35rem', fontWeight: 900, color: isDark ? '#f8fafc' : '#0f172a', marginBottom: '4px', letterSpacing: '-0.02em' }}>
                                        Send Us a Message
                                    </h2>

                                    {error && (
                                        <div style={{ background: isDark ? 'rgba(0, 15, 69, 0.3)' : 'rgba(0, 15, 69, 0.05)', border: '1px solid rgba(0, 15, 69, 0.2)', color: isDark ? '#38bdf8' : '#000F45', padding: '12px 16px', borderRadius: '10px', fontSize: '0.88rem', fontWeight: 700 }}>
                                            {error}
                                        </div>
                                    )}

                                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: '16px' }}>
                                        <InputGroup
                                            label="First Name *"
                                            type="text"
                                            placeholder=""
                                            value={form.firstName}
                                            onChange={(v) => setForm((f) => ({ ...f, firstName: v }))}
                                            required
                                        />
                                        <InputGroup
                                            label="Last Name *"
                                            type="text"
                                            placeholder=""
                                            value={form.lastName}
                                            onChange={(v) => setForm((f) => ({ ...f, lastName: v }))}
                                            required
                                        />
                                    </div>

                                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: '16px' }}>
                                        <InputGroup
                                            label="Work Email *"
                                            type="email"
                                            placeholder=""
                                            value={form.email}
                                            onChange={(v) => setForm((f) => ({ ...f, email: v }))}
                                            required
                                        />
                                        <InputGroup
                                            label="Phone Number"
                                            type="tel"
                                            placeholder="10-digit mobile number"
                                            value={form.phone}
                                            onChange={handlePhoneChange}
                                            onBlur={handlePhoneBlur}
                                            maxLength={10}
                                            inputMode="numeric"
                                            pattern="[0-9]{10}"
                                            error={phoneError}
                                        />
                                    </div>

                                    <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                                        <label style={{ fontSize: '0.85rem', fontWeight: 800, color: '#475569' }}>Your Role / Organization</label>
                                        <select
                                            value={form.role}
                                            onChange={(e) => setForm((f) => ({ ...f, role: e.target.value }))}
                                            style={{
                                                padding: '14px 16px',
                                                borderRadius: '10px',
                                                border: '1px solid #e2e8f0',
                                                outline: 'none',
                                                fontSize: '0.92rem',
                                                background: '#f8fafc',
                                                color: '#0f172a',
                                                fontWeight: 600
                                            }}
                                        >
                                            <option value="Architect / Interior Designer">Architect / Interior Designer</option>
                                            <option value="Tile & Flooring Retailer">Tile &amp; Flooring Retailer</option>
                                            <option value="Surface Manufacturer">Surface Manufacturer</option>
                                            <option value="General Contractor">General Contractor</option>
                                            <option value="Homeowner">Homeowner</option>
                                        </select>
                                    </div>

                                    <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                                        <label style={{ fontSize: '0.85rem', fontWeight: 800, color: '#475569' }}>Project Details or Message *</label>
                                        <textarea
                                            placeholder="Tell us about your room visualizer needs, showroom tablet setup, or custom product import..."
                                            value={form.message}
                                            onChange={(e) => setForm((f) => ({ ...f, message: e.target.value }))}
                                            required
                                            style={{
                                                padding: '14px 16px',
                                                borderRadius: '10px',
                                                border: isDark ? '1px solid #334155' : '1px solid #e2e8f0',
                                                minHeight: '130px',
                                                outline: 'none',
                                                fontSize: '0.92rem',
                                                resize: 'vertical',
                                                fontFamily: 'inherit',
                                                background: isDark ? '#1e293b' : '#ffffff',
                                                color: isDark ? '#f8fafc' : '#0f172a'
                                            }}
                                            onFocus={(e) => { e.target.style.borderColor = '#000F45'; }}
                                            onBlur={(e) => { e.target.style.borderColor = isDark ? '#334155' : '#e2e8f0'; }}
                                        />
                                    </div>

                                    <button
                                        type="submit"
                                        disabled={loading}
                                        style={{
                                            background: loading ? '#cbd5e1' : 'linear-gradient(135deg, #000F45 0%, #001a6e 100%)',
                                            color: 'white',
                                            border: 'none',
                                            padding: '16px 24px',
                                            borderRadius: '10px',
                                            fontSize: '0.98rem',
                                            fontWeight: 800,
                                            cursor: loading ? 'not-allowed' : 'pointer',
                                            display: 'flex',
                                            alignItems: 'center',
                                            justifyContent: 'center',
                                            gap: '10px',
                                            marginTop: '6px',
                                            boxShadow: loading ? 'none' : '0 6px 20px rgba(0, 15, 69, 0.3)',
                                            transition: 'transform 0.2s ease'
                                        }}
                                    >
                                        {loading ? 'Sending Request…' : 'Submit Inquiry'}
                                        <Send size={18} />
                                    </button>
                                </form>
                            )}
                        </motion.div>
                    </div>
                </div>
            </section>

            {/* FREQUENTLY ASKED QUESTIONS */}
            <section style={{ padding: '60px 5%', background: isDark ? '#0d1322' : '#fafafa', borderTop: isDark ? '1px solid #1e293b' : '1px solid rgba(0,0,0,0.05)' }}>
                <div style={{ maxWidth: '900px', margin: '0 auto' }}>
                    <div style={{ textAlign: 'center', marginBottom: '32px' }}>
                        <span style={{ fontSize: '0.75rem', fontWeight: 900, color: isDark ? '#38bdf8' : '#000F45', letterSpacing: '0.18em', textTransform: 'uppercase' }}>Onboarding FAQ</span>
                        <h2 style={{ fontSize: 'clamp(1.6rem, 3.5vw, 2.1rem)', fontWeight: 900, marginTop: '4px', marginBottom: '10px', color: isDark ? '#f8fafc' : '#0f172a', letterSpacing: '-0.02em' }}>
                            Common Questions Before Getting Started
                        </h2>
                    </div>

                    <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                        {CONTACT_FAQS.map((faq, i) => {
                            const isOpen = openFaqIndex === i;
                            return (
                                <div
                                    key={i}
                                    style={{
                                        border: isDark ? '1px solid #1e293b' : '1px solid #e2e8f0',
                                        borderRadius: '14px',
                                        background: isOpen ? (isDark ? 'rgba(0, 15, 69, 0.4)' : 'rgba(0, 15, 69, 0.04)') : (isDark ? '#111827' : '#ffffff'),
                                        overflow: 'hidden',
                                        boxShadow: '0 2px 8px rgba(0,0,0,0.02)'
                                    }}
                                >
                                    <button
                                        onClick={() => toggleFaq(i)}
                                        style={{
                                            width: '100%',
                                            display: 'flex',
                                            justifyContent: 'space-between',
                                            alignItems: 'center',
                                            padding: '16px 20px',
                                            background: 'none',
                                            border: 'none',
                                            cursor: 'pointer',
                                            textAlign: 'left',
                                            fontSize: '0.98rem',
                                            fontWeight: 800,
                                            color: isDark ? '#f8fafc' : '#0f172a'
                                        }}
                                    >
                                        <span>{faq.q}</span>
                                        <ChevronDown
                                            size={18}
                                            color={isOpen ? (isDark ? '#38bdf8' : '#000F45') : '#64748b'}
                                            style={{
                                                transform: isOpen ? 'rotate(180deg)' : 'rotate(0deg)',
                                                transition: 'transform 0.2s ease',
                                                flexShrink: 0
                                            }}
                                        />
                                    </button>

                                    <AnimatePresence>
                                        {isOpen && (
                                            <motion.div
                                                initial={{ opacity: 0, height: 0 }}
                                                animate={{ opacity: 1, height: 'auto' }}
                                                exit={{ opacity: 0, height: 0 }}
                                                style={{ overflow: 'hidden' }}
                                            >
                                                <div style={{
                                                    padding: '0 20px 16px',
                                                    color: isDark ? '#cbd5e1' : '#475569',
                                                    fontSize: '0.9rem',
                                                    lineHeight: 1.6,
                                                    borderTop: isDark ? '1px solid rgba(255, 255, 255, 0.08)' : '1px solid rgba(0, 15, 69, 0.08)',
                                                    paddingTop: '12px'
                                                }}>
                                                    {faq.a}
                                                </div>
                                            </motion.div>
                                        )}
                                    </AnimatePresence>
                                </div>
                            );
                        })}
                    </div>
                </div>
            </section>

            {/* FOOTER */}
            <footer style={{ padding: '48px 5% 24px', borderTop: '1px solid #1e293b', background: '#0f172a', color: '#94a3b8' }}>
                <div style={{ maxWidth: '1360px', margin: '0 auto' }}>
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '32px', marginBottom: '36px' }}>
                        <div>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '14px' }}>
                                <Box size={26} color="#38bdf8" strokeWidth={2} />
                                <span style={{ fontWeight: 900, color: '#f8fafc', fontSize: '1.2rem', letterSpacing: '-0.02em' }}>Tile<span style={{ color: '#38bdf8', fontWeight: 900 }}>verz</span></span>
                            </div>
                            <p style={{ fontSize: '0.85rem', lineHeight: 1.6, color: '#64748b' }}>
                                Next-generation 2D &amp; 3D room visualizer engine for tiles, hardwood, marble, and wall coverings.
                            </p>
                        </div>
                        <div>
                            <h4 style={{ color: '#f8fafc', fontSize: '0.85rem', fontWeight: 900, marginBottom: '12px', letterSpacing: '0.08em', textTransform: 'uppercase' }}>Product</h4>
                            <Link to="/contact" style={{ display: 'block', color: '#94a3b8', fontSize: '0.85rem', textDecoration: 'none', marginBottom: '8px', fontWeight: 700 }}>Contact</Link>
                        </div>
                        <div>
                            <h4 style={{ color: '#f8fafc', fontSize: '0.85rem', fontWeight: 900, marginBottom: '12px', letterSpacing: '0.08em', textTransform: 'uppercase' }}>Company</h4>
                            <Link to="/contact" style={{ display: 'block', color: '#94a3b8', fontSize: '0.85rem', textDecoration: 'none', marginBottom: '8px', fontWeight: 700 }}>About</Link>
                            <Link to="/contact" style={{ display: 'block', color: '#94a3b8', fontSize: '0.85rem', textDecoration: 'none', marginBottom: '8px', fontWeight: 700 }}>Contact Us</Link>
                        </div>
                        <div>
                            <h4 style={{ color: '#f8fafc', fontSize: '0.85rem', fontWeight: 900, marginBottom: '12px', letterSpacing: '0.08em', textTransform: 'uppercase' }}>Resources</h4>
                            <Link to="/login" style={{ display: 'block', color: '#94a3b8', fontSize: '0.85rem', textDecoration: 'none', marginBottom: '8px', fontWeight: 700 }}>Login</Link>
                            <Link to="/room-canvas" style={{ display: 'block', color: '#93c5fd', fontSize: '0.85rem', textDecoration: 'none', fontWeight: 800 }}>Try for Free</Link>
                        </div>
                    </div>
                    <div style={{ borderTop: '1px solid #1e293b', paddingTop: '24px', textAlign: 'center', fontSize: '0.8rem', color: '#64748b', fontWeight: 700 }}>
                        © {new Date().getFullYear()} <strong style={{ fontWeight: 900, color: '#f8fafc' }}>Tileverz</strong>. All rights reserved.
                    </div>
                </div>
            </footer>
        </div>
    );
};

const InputGroup = ({ label, type, placeholder, value = '', onChange, onBlur, required, maxLength, inputMode, pattern, error }) => (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <label style={{ fontSize: '0.85rem', fontWeight: 800, color: '#475569' }}>{label}</label>
            {maxLength && value ? (
                <span style={{ fontSize: '0.75rem', fontWeight: 700, color: value.length === maxLength ? '#16a34a' : '#64748b' }}>
                    {value.length}/{maxLength}
                </span>
            ) : null}
        </div>
        <input
            type={type}
            placeholder={placeholder}
            value={value}
            onChange={(e) => onChange?.(e.target.value)}
            onBlur={(e) => {
                e.target.style.borderColor = error ? '#ef4444' : '#e2e8f0';
                onBlur?.(e);
            }}
            required={required}
            maxLength={maxLength}
            inputMode={inputMode}
            pattern={pattern}
            style={{
                padding: '14px 16px',
                borderRadius: '10px',
                border: error ? '1.5px solid #ef4444' : '1px solid #e2e8f0',
                outline: 'none',
                fontSize: '0.92rem',
                transition: 'border-color 0.2s',
                background: '#ffffff',
                color: '#0f172a'
            }}
            onFocus={(e) => { e.target.style.borderColor = error ? '#ef4444' : '#000F45'; }}
        />
        {error && <span style={{ fontSize: '0.78rem', color: '#ef4444', fontWeight: 700 }}>{error}</span>}
    </div>
);

export default ContactView;
