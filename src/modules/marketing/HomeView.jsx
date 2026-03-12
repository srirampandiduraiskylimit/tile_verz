import React from 'react';
import { Link } from 'react-router-dom';
import { Box, Palette, ArrowRight, Upload, Share2, TrendingUp, RotateCcw, Smile, FileText, Store, Factory, PenTool, Quote, HelpCircle } from 'lucide-react';
import SEO from '../../components/SEO';
import { motion } from 'framer-motion';
import Hero3D from '../../components/Hero3D';

const PRODUCT_TYPES = [
    'Tiles',
    'Marble, Granite',
    'Stone, Quartz',
    'Wooden Flooring',
    'Carpet',
    'Paint',
    'Rug',
    'Wall Panel',
    'Wallpaper',
    'SPC and WPC',
    'Laminate',
    'Vinyl Flooring',
];

const STEPS = [
    { title: 'Upload or Choose Room', desc: 'Upload a photo of your space or pick from our preset 2D & 3D rooms to get started in seconds.', icon: Upload },
    { title: 'Select Product', desc: 'Browse tiles, flooring, wall coverings, paint, and rugs. Pick designs and adjust patterns and layouts.', icon: Palette },
    { title: 'Visualize & Share', desc: 'See your design in a realistic 2D or 3D view. Compare options and share with clients or family.', icon: Share2 },
];

const BENEFITS = [
    { title: 'Increase Conversions', desc: 'Help customers decide faster with realistic previews.', icon: TrendingUp },
    { title: 'Reduce Returns', desc: 'What they see is what they get — fewer surprises.', icon: RotateCcw },
    { title: 'Improve Satisfaction', desc: 'Confident choices lead to happier customers.', icon: Smile },
];

const BLOG_PREVIEWS = [
    { title: 'Future Trends in Home Decor: What to Expect', snippet: 'Explore how visualization tech is changing the way we choose tiles and flooring.', date: 'Jan 2025', slug: 'trends-2025' },
    { title: 'How to Choose the Right Tiles for Your Space', snippet: 'A practical guide to matching materials, colors, and patterns to your room.', date: 'Dec 2024', slug: 'choose-tiles' },
];

const TRUSTED_BRANDS = ['Retail Partners', 'Tile Brands', 'Flooring Co', 'Design Studios', 'Showrooms', 'Contractors'];

const TESTIMONIALS = [
    { quote: 'Tiles Verse cut our sample returns by half. Customers see exactly what they get before buying.', name: 'Sarah M.', role: 'Retail Manager' },
    { quote: 'We use it in every client presentation. The 3D view closes deals faster than mood boards ever did.', name: 'James L.', role: 'Interior Designer' },
    { quote: 'Simple to use, professional output. Our team adopted it in a week.', name: 'Priya K.', role: 'Showroom Lead' },
];

const USE_CASES = [
    { title: 'For Retailers', desc: 'Show products in real rooms and reduce returns.', icon: Store },
    { title: 'For Manufacturers', desc: 'Let distributors and customers visualize your catalog.', icon: Factory },
    { title: 'For Designers', desc: 'Present options in 2D and 3D in minutes.', icon: PenTool },
];

const FAQ_ITEMS = [
    { q: 'Do I need to install anything?', a: 'No. Tiles Verse runs in your browser. Sign up and start visualizing from any device.' },
    { q: 'Can I use my own product images?', a: 'Yes. Upload your tile, flooring, or wall covering images and apply them to rooms in 2D or 3D.' },
    { q: 'Is there a free trial?', a: 'Yes. Start a 14-day free trial with no credit card required. Cancel anytime.' },
    { q: 'Does it work on mobile?', a: 'No. Our visualizer works only on desktop and tablet.' },
];

/**
 * Homepage: same content on desktop, tablet, and mobile.
 * Do not hide or swap sections by viewport — layout may reflow (flex/grid) but all sections stay visible.
 */
const HomeView = () => {
    return (
        <div style={{ background: '#fafafa', color: '#0f172a', minHeight: '100vh', fontFamily: '"DM Sans", "Inter", system-ui, sans-serif', overflowX: 'hidden' }}>
            <SEO
                title="Best Room Visualizer for Flooring & Wall | Tile Visualizer App"
                description="AI-powered room visualization for wall, flooring, rug, paint, tiles, wallpaper, carpet, and more. Try free."
                keywords="tile visualizer, room visualizer, flooring, wall coverings, paint, rug, marble, hardwood"
            />

            {/* Top Nav — same links on all viewports (desktop, tablet, mobile) */}
            <nav style={{
                padding: '14px 5%',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                flexWrap: 'wrap',
                gap: '12px',
                background: 'rgba(255,255,255,0.92)',
                backdropFilter: 'blur(12px)',
                WebkitBackdropFilter: 'blur(12px)',
                borderBottom: '1px solid rgba(0,0,0,0.06)',
                position: 'sticky',
                top: 0,
                zIndex: 100,
            }}>
                <Link to="/" style={{ display: 'flex', alignItems: 'center', gap: '10px', textDecoration: 'none', color: '#0f172a', flexShrink: 0 }}>
                    <Box size={30} color="#b91c1c" strokeWidth={2.2} />
                    <span style={{ fontSize: '1.4rem', fontWeight: '800', letterSpacing: '-0.02em', color: '#0f172a' }}>Tiles<span style={{ color: '#b91c1c' }}>Verse</span></span>
                </Link>
                <div style={{ display: 'flex', gap: '14px', alignItems: 'center', flexWrap: 'wrap', justifyContent: 'flex-end' }}>
                    <Link to="/features" style={{ color: '#475569', textDecoration: 'none', fontWeight: '600', fontSize: '0.9rem', letterSpacing: '0.01em' }}>Features</Link>
                    <Link to="/demo" style={{ color: '#475569', textDecoration: 'none', fontWeight: '600', fontSize: '0.9rem', letterSpacing: '0.01em' }}>Visualizer</Link>
                    <Link to="/contact" style={{ color: '#475569', textDecoration: 'none', fontWeight: '600', fontSize: '0.9rem', letterSpacing: '0.01em' }}>Contact</Link>
                    <Link to="/login" style={{ color: '#475569', textDecoration: 'none', fontWeight: '600', fontSize: '0.9rem' }}>Login</Link>
                    <Link to="/signup" style={{ background: 'linear-gradient(135deg, #b91c1c 0%, #dc2626 100%)', padding: '11px 24px', borderRadius: '10px', color: 'white', textDecoration: 'none', fontWeight: '700', fontSize: '0.9rem', letterSpacing: '0.02em', boxShadow: '0 4px 14px rgba(185,28,28,0.35)' }}>
                        Get Started
                    </Link>
                </div>
            </nav>

            {/* Hero - Premium 3D tile scene */}
            <header
                style={{
                    position: 'relative',
                    minHeight: '78vh',
                    padding: '88px 0 80px',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    textAlign: 'center',
                    overflow: 'hidden',
                    background: '#ffffff',
                }}
            >
                <Hero3D />
                <div
                    style={{
                        position: 'relative',
                        zIndex: 2,
                        maxWidth: '920px',
                        width: '100%',
                        margin: '0 auto',
                        padding: '0 7%',
                        background: 'rgba(255,255,255,0.35)',
                        backdropFilter: 'blur(2px)',
                        WebkitBackdropFilter: 'blur(2px)',
                        borderRadius: '12px',
                        boxShadow: '0 2px 12px rgba(0,0,0,0.04)',
                        padding: '24px',
                        textAlign: 'center',
                        color: '#0f172a',
                        fontFamily: '"DM Sans", "Inter", system-ui, sans-serif',
                        fontWeight: '500',
                        fontSize: '1.1rem',
                        lineHeight: 1.6,
                    }}
                >
                    <motion.p
                        initial={{ opacity: 0, y: 12 }}
                        animate={{ opacity: 1, y: 0 }}
                        style={{ fontSize: '0.8rem', color: '#b91c1c', fontWeight: '800', marginBottom: '16px', textTransform: 'uppercase', letterSpacing: '0.2em' }}
                    >
                        Tile &amp; Space Visualizer
                    </motion.p>
                    <motion.h1
                        initial={{ opacity: 0, y: 24 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: 0.08 }}
                        style={{
                            fontSize: 'clamp(2.75rem, 6vw, 4rem)',
                            fontWeight: '800',
                            lineHeight: 1.08,
                            marginBottom: '24px',
                            letterSpacing: '-0.03em',
                            color: '#0f172a',
                        }}
                    >
                        See It First.
                        <br />
                        <span style={{ background: 'linear-gradient(135deg, #b91c1c 0%, #dc2626 50%, #b91c1c 100%)', WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent', backgroundClip: 'text' }}>Build It Right.</span>
                    </motion.h1>
                    <motion.p
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        transition={{ delay: 0.18 }}
                        style={{ fontSize: '1.15rem', color: '#475569', lineHeight: 1.7, marginBottom: '36px', maxWidth: '560px', margin: '0 auto 36px', fontWeight: '500' }}
                    >
                        Visualize floors, walls, and tiles in 2D &amp; 3D before you buy. One platform for retailers, designers, and showrooms.
                    </motion.p>
                    <motion.div
                        initial={{ opacity: 0, y: 8 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: 0.28 }}
                        style={{ display: 'flex', gap: '14px', justifyContent: 'center', flexWrap: 'wrap' }}
                    >
                        <Link to="/visualizer" style={{ background: 'linear-gradient(135deg, #b91c1c 0%, #dc2626 100%)', color: 'white', padding: '16px 32px', borderRadius: '12px', textDecoration: 'none', fontWeight: '700', fontSize: '1rem', display: 'inline-flex', alignItems: 'center', gap: '10px', letterSpacing: '0.02em', boxShadow: '0 8px 24px rgba(185,28,28,0.35)' }}>
                            Try Visualizer <ArrowRight size={20} strokeWidth={2.5} />
                        </Link>
                        <Link to="/contact" style={{ background: '#fff', color: '#0f172a', padding: '16px 32px', borderRadius: '12px', textDecoration: 'none', fontWeight: '700', fontSize: '1rem', border: '2px solid #e2e8f0', display: 'inline-flex', alignItems: 'center', gap: '8px' }}>
                            Book a Demo
                        </Link>
                    </motion.div>
                </div>
            </header>

            {/* Trusted by - Premium */}
            <section style={{ padding: '56px 7%', textAlign: 'center', background: 'linear-gradient(180deg, #fafafa 0%, #f1f5f9 100%)', borderTop: '1px solid rgba(0,0,0,0.05)' }}>
                <p style={{ fontSize: '0.75rem', fontWeight: '800', color: '#94a3b8', marginBottom: '8px', letterSpacing: '0.18em', textTransform: 'uppercase' }}>Trusted by</p>
                <h3 style={{ fontSize: '1.25rem', fontWeight: '800', color: '#0f172a', marginBottom: '12px', letterSpacing: '-0.02em' }}>100+ Global Brands</h3>
                <p style={{ fontSize: '0.95rem', color: '#64748b', maxWidth: '480px', margin: '0 auto 28px', lineHeight: 1.6 }}>Retailers, designers, and showrooms rely on Tiles Verse for flooring and wall visualization.</p>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px', justifyContent: 'center', alignItems: 'center', maxWidth: '820px', margin: '0 auto' }}>
                    {TRUSTED_BRANDS.map((brand) => (
                        <span
                            key={brand}
                            style={{
                                padding: '12px 22px',
                                background: '#fff',
                                border: '1px solid rgba(0,0,0,0.06)',
                                borderRadius: '10px',
                                fontSize: '0.88rem',
                                fontWeight: '600',
                                color: '#475569',
                                boxShadow: '0 1px 3px rgba(0,0,0,0.04)',
                            }}
                        >
                            {brand}
                        </span>
                    ))}
                </div>
            </section>

            {/* Features - Premium */}
            <section id="features" style={{ padding: '80px 7%', background: '#ffffff' }}>
                <p style={{ textAlign: 'center', fontSize: '0.75rem', fontWeight: '800', color: '#b91c1c', marginBottom: '12px', letterSpacing: '0.18em', textTransform: 'uppercase' }}>Why Tiles Verse</p>
                <h2 style={{ textAlign: 'center', fontSize: 'clamp(1.85rem, 4vw, 2.25rem)', fontWeight: '800', marginBottom: '16px', color: '#0f172a', letterSpacing: '-0.02em', lineHeight: 1.2 }}>A Smarter Way to Visualize Your Space</h2>
                <p style={{ textAlign: 'center', color: '#64748b', marginBottom: '40px', maxWidth: '600px', margin: '0 auto 40px', lineHeight: 1.7, fontSize: '1.05rem' }}>
                    Save time and increase conversions. Showcase tiles, flooring, and wall coverings in realistic 2D and 3D — so customers see exactly what they get.
                </p>
                <div style={{ display: 'flex', gap: '14px', justifyContent: 'center', flexWrap: 'wrap' }}>
                    <Link to="/contact" style={{ padding: '14px 28px', borderRadius: '12px', border: '2px solid #e2e8f0', color: '#0f172a', textDecoration: 'none', fontWeight: '700', fontSize: '0.95rem' }}>Book a Demo</Link>
                    <Link to="/signup" style={{ padding: '14px 28px', borderRadius: '12px', background: 'linear-gradient(135deg, #b91c1c 0%, #dc2626 100%)', color: 'white', textDecoration: 'none', fontWeight: '700', fontSize: '0.95rem', boxShadow: '0 4px 14px rgba(185,28,28,0.3)' }}>Try it for Free</Link>
                </div>
            </section>

            {/* Products - Premium */}
            <section style={{ padding: '72px 7%', background: 'linear-gradient(180deg, #f8fafc 0%, #f1f5f9 100%)', borderTop: '1px solid rgba(0,0,0,0.05)' }}>
                <p style={{ textAlign: 'center', fontSize: '0.75rem', fontWeight: '800', color: '#b91c1c', marginBottom: '10px', letterSpacing: '0.18em', textTransform: 'uppercase' }}>Product Types</p>
                <h2 style={{ textAlign: 'center', fontSize: 'clamp(1.75rem, 3.5vw, 2.1rem)', fontWeight: '800', marginBottom: '14px', color: '#0f172a', letterSpacing: '-0.02em' }}>One Tool. Every Surface.</h2>
                <p style={{ textAlign: 'center', color: '#64748b', marginBottom: '44px', maxWidth: '560px', margin: '0 auto 44px', lineHeight: 1.6 }}>
                    Tiles, flooring, paint, rugs, and more — visualize the perfect space in one place.
                </p>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(148px, 1fr))', gap: '14px', maxWidth: '920px', margin: '0 auto' }}>
                    {PRODUCT_TYPES.map((name) => (
                        <div
                            key={name}
                            style={{
                                padding: '16px 20px',
                                background: '#fff',
                                border: '1px solid rgba(0,0,0,0.06)',
                                borderRadius: '12px',
                                textAlign: 'center',
                                fontSize: '0.9rem',
                                fontWeight: '600',
                                color: '#334155',
                                boxShadow: '0 1px 3px rgba(0,0,0,0.04)',
                            }}
                        >
                            {name}
                        </div>
                    ))}
                </div>
            </section>

            {/* Benefits + Use cases - Premium */}
            <section style={{ padding: '80px 7%', background: '#ffffff', borderTop: '1px solid rgba(0,0,0,0.05)' }}>
                <p style={{ textAlign: 'center', fontSize: '0.75rem', fontWeight: '800', color: '#b91c1c', marginBottom: '10px', letterSpacing: '0.18em', textTransform: 'uppercase' }}>Business Impact</p>
                <h2 style={{ textAlign: 'center', fontSize: 'clamp(1.75rem, 3.5vw, 2.1rem)', fontWeight: '800', marginBottom: '14px', color: '#0f172a', letterSpacing: '-0.02em' }}>What Tiles Verse Does For You</h2>
                <p style={{ textAlign: 'center', color: '#64748b', marginBottom: '44px', maxWidth: '580px', margin: '0 auto 44px', lineHeight: 1.65 }}>Elevate product visualization and customer engagement with one platform.</p>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: '24px', maxWidth: '980px', margin: '0 auto' }}>
                    {BENEFITS.map((b, i) => (
                        <motion.div
                            key={b.title}
                            initial={{ opacity: 0, y: 16 }}
                            whileInView={{ opacity: 1, y: 0 }}
                            viewport={{ once: true }}
                            transition={{ delay: i * 0.1 }}
                            style={{ background: '#fafafa', padding: '28px', borderRadius: '16px', border: '1px solid rgba(0,0,0,0.06)', textAlign: 'center', boxShadow: '0 2px 8px rgba(0,0,0,0.04)' }}
                        >
                            <div style={{ marginBottom: '16px', color: '#b91c1c' }}><b.icon size={32} strokeWidth={2} /></div>
                            <h3 style={{ fontSize: '1.15rem', fontWeight: '800', marginBottom: '10px', color: '#0f172a', letterSpacing: '-0.01em' }}>{b.title}</h3>
                            <p style={{ fontSize: '0.95rem', color: '#64748b', lineHeight: 1.6 }}>{b.desc}</p>
                        </motion.div>
                    ))}
                </div>
                <p style={{ textAlign: 'center', fontSize: '0.75rem', fontWeight: '800', color: '#94a3b8', marginTop: '56px', marginBottom: '12px', letterSpacing: '0.15em', textTransform: 'uppercase' }}>Built for</p>
                <h3 style={{ textAlign: 'center', fontSize: '1.35rem', fontWeight: '800', marginBottom: '28px', color: '#0f172a', letterSpacing: '-0.02em' }}>Every Role</h3>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: '20px', maxWidth: '880px', margin: '0 auto' }}>
                    {USE_CASES.map((u, i) => (
                        <motion.div
                            key={u.title}
                            initial={{ opacity: 0, y: 12 }}
                            whileInView={{ opacity: 1, y: 0 }}
                            viewport={{ once: true }}
                            transition={{ delay: i * 0.08 }}
                            style={{ background: '#fff', padding: '24px', borderRadius: '14px', border: '1px solid rgba(0,0,0,0.06)', display: 'flex', alignItems: 'flex-start', gap: '16px', boxShadow: '0 2px 8px rgba(0,0,0,0.04)' }}
                        >
                            <div style={{ width: '44px', height: '44px', borderRadius: '12px', background: 'linear-gradient(135deg, #fef2f2 0%, #fee2e2 100%)', color: '#b91c1c', flexShrink: 0, display: 'flex', alignItems: 'center', justifyContent: 'center' }}><u.icon size={22} strokeWidth={2} /></div>
                            <div>
                                <h4 style={{ fontSize: '1.05rem', fontWeight: '800', marginBottom: '6px', color: '#0f172a' }}>{u.title}</h4>
                                <p style={{ fontSize: '0.9rem', color: '#64748b', lineHeight: 1.55 }}>{u.desc}</p>
                            </div>
                        </motion.div>
                    ))}
                </div>
            </section>

            {/* Steps - Premium */}
            <section style={{ padding: '80px 7%', background: 'linear-gradient(180deg, #f8fafc 0%, #f1f5f9 100%)', borderTop: '1px solid rgba(0,0,0,0.05)' }}>
                <p style={{ textAlign: 'center', fontSize: '0.75rem', fontWeight: '800', color: '#b91c1c', marginBottom: '10px', letterSpacing: '0.18em', textTransform: 'uppercase' }}>How it works</p>
                <h2 style={{ textAlign: 'center', fontSize: 'clamp(1.75rem, 3.5vw, 2.1rem)', fontWeight: '800', marginBottom: '12px', color: '#0f172a', letterSpacing: '-0.02em' }}>Three Steps to Your Vision</h2>
                <p style={{ textAlign: 'center', color: '#64748b', marginBottom: '52px', lineHeight: 1.6 }}>From room selection to final preview in minutes.</p>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '28px', maxWidth: '1020px', margin: '0 auto' }}>
                    {STEPS.map((step, i) => (
                        <motion.div
                            key={step.title}
                            initial={{ opacity: 0, y: 20 }}
                            whileInView={{ opacity: 1, y: 0 }}
                            viewport={{ once: true }}
                            transition={{ delay: i * 0.1 }}
                            style={{
                                background: '#fff',
                                padding: '32px',
                                borderRadius: '18px',
                                border: '1px solid rgba(0,0,0,0.06)',
                                boxShadow: '0 4px 20px rgba(0,0,0,0.06)',
                            }}
                        >
                            <div style={{ display: 'flex', alignItems: 'center', gap: '14px', marginBottom: '20px' }}>
                                <span style={{ width: '42px', height: '42px', borderRadius: '12px', background: 'linear-gradient(135deg, #b91c1c 0%, #dc2626 100%)', color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: '800', fontSize: '1.1rem' }}>{i + 1}</span>
                                <span style={{ color: '#b91c1c' }}><step.icon size={28} strokeWidth={2} /></span>
                            </div>
                            <h3 style={{ fontSize: '1.2rem', fontWeight: '800', marginBottom: '10px', color: '#0f172a', letterSpacing: '-0.01em' }}>{step.title}</h3>
                            <p style={{ color: '#64748b', fontSize: '0.98rem', lineHeight: 1.65 }}>{step.desc}</p>
                        </motion.div>
                    ))}
                </div>
            </section>

            {/* Stats + CTA - Premium */}
            <section style={{
                padding: '72px 7%',
                background: 'linear-gradient(135deg, #0f172a 0%, #1e293b 50%, #0f172a 100%)',
                borderTop: '1px solid rgba(255,255,255,0.06)',
            }}>
                <div style={{ maxWidth: '920px', margin: '0 auto', textAlign: 'center' }}>
                    <p style={{ fontSize: '0.75rem', fontWeight: '800', color: 'rgba(255,255,255,0.5)', marginBottom: '10px', letterSpacing: '0.2em', textTransform: 'uppercase' }}>Start in minutes</p>
                    <h2 style={{ fontSize: 'clamp(1.6rem, 3.5vw, 2rem)', fontWeight: '800', marginBottom: '14px', color: '#fff', letterSpacing: '-0.02em', lineHeight: 1.25 }}>
                        Bring Your Space to Life in 3 Minutes
                    </h2>
                    <p style={{ color: 'rgba(255,255,255,0.75)', marginBottom: '28px', fontSize: '1.05rem', maxWidth: '520px', margin: '0 auto 28px' }}>Floors, walls, cabinets — visualize exactly what you imagine.</p>
                    <Link to="/signup" style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', background: 'linear-gradient(135deg, #b91c1c 0%, #dc2626 100%)', color: 'white', padding: '14px 32px', borderRadius: '12px', textDecoration: 'none', fontWeight: '700', fontSize: '1rem', boxShadow: '0 8px 24px rgba(185,28,28,0.4)' }}>
                        Try it Free <ArrowRight size={18} strokeWidth={2.5} />
                    </Link>
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: '24px', textAlign: 'center', marginTop: '48px', paddingTop: '40px', borderTop: '1px solid rgba(255,255,255,0.1)' }}>
                        {[
                            { value: '100M+', label: 'Visualizations' },
                            { value: '6x', label: 'Sales Lift' },
                            { value: '50%', label: 'Fewer Returns' },
                            { value: '3x', label: 'Satisfaction' },
                        ].map((stat, i) => (
                            <div key={i}>
                                <div style={{ fontSize: 'clamp(1.5rem, 2.5vw, 2rem)', fontWeight: '800', color: '#fff', marginBottom: '6px', letterSpacing: '-0.02em' }}>{stat.value}</div>
                                <div style={{ fontSize: '0.85rem', color: 'rgba(255,255,255,0.6)', fontWeight: '600' }}>{stat.label}</div>
                            </div>
                        ))}
                    </div>
                </div>
            </section>

            {/* Ready to Transform - Premium */}
            <section style={{ padding: '80px 7%', background: '#ffffff', borderTop: '1px solid rgba(0,0,0,0.05)' }}>
                <div style={{ maxWidth: '1000px', margin: '0 auto', display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: '56px', alignItems: 'center' }}>
                    <div>
                        <p style={{ fontSize: '0.75rem', fontWeight: '800', color: '#b91c1c', marginBottom: '12px', letterSpacing: '0.18em', textTransform: 'uppercase' }}>Free trial</p>
                        <h2 style={{ fontSize: 'clamp(1.6rem, 3vw, 2rem)', fontWeight: '800', marginBottom: '16px', color: '#0f172a', letterSpacing: '-0.02em', lineHeight: 1.2 }}>Ready to Transform Your Space?</h2>
                        <p style={{ color: '#64748b', marginBottom: '28px', lineHeight: 1.65, fontSize: '1.05rem' }}>Improve sales and satisfaction with realistic 2D and 3D visualization. Start your free trial today.</p>
                        <Link to="/signup" style={{ background: 'linear-gradient(135deg, #b91c1c 0%, #dc2626 100%)', color: 'white', padding: '16px 32px', borderRadius: '12px', textDecoration: 'none', fontWeight: '700', fontSize: '1rem', display: 'inline-flex', alignItems: 'center', gap: '8px', boxShadow: '0 6px 20px rgba(185,28,28,0.35)' }}>
                            Get Started <ArrowRight size={20} strokeWidth={2.5} />
                        </Link>
                    </div>
                    <div>
                        <img src="https://res.cloudinary.com/drxigvlxc/image/upload/v1773120463/ChatGPT_Image_Mar_10_2026_10_54_12_AM_yisvun.png" alt="Hero" className='w-full h-full object-contain ' loading='lazy' width={500} height={500} />
                    </div>
                </div>
            </section>

            {/* Testimonials - Premium */}
            <section style={{ padding: '80px 7%', background: 'linear-gradient(180deg, #f8fafc 0%, #f1f5f9 100%)', borderTop: '1px solid rgba(0,0,0,0.05)' }}>
                <p style={{ textAlign: 'center', fontSize: '0.75rem', fontWeight: '800', color: '#b91c1c', marginBottom: '10px', letterSpacing: '0.18em', textTransform: 'uppercase' }}>Testimonials</p>
                <h2 style={{ textAlign: 'center', fontSize: 'clamp(1.75rem, 3.5vw, 2.1rem)', fontWeight: '800', marginBottom: '12px', color: '#0f172a', letterSpacing: '-0.02em' }}>What Our Users Say</h2>
                <p style={{ textAlign: 'center', color: '#64748b', marginBottom: '48px', lineHeight: 1.6 }}>Retailers, designers, and showrooms trust Tiles Verse.</p>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: '28px', maxWidth: '980px', margin: '0 auto' }}>
                    {TESTIMONIALS.map((t, i) => (
                        <motion.div
                            key={t.name}
                            initial={{ opacity: 0, y: 16 }}
                            whileInView={{ opacity: 1, y: 0 }}
                            viewport={{ once: true }}
                            transition={{ delay: i * 0.1 }}
                            style={{ background: '#fff', padding: '32px', borderRadius: '18px', border: '1px solid rgba(0,0,0,0.06)', boxShadow: '0 4px 20px rgba(0,0,0,0.06)' }}
                        >
                            <Quote size={32} style={{ color: '#b91c1c', opacity: 0.85, marginBottom: '16px' }} strokeWidth={1.5} />
                            <p style={{ fontSize: '1rem', color: '#334155', lineHeight: 1.65, marginBottom: '20px', fontStyle: 'italic' }}>&ldquo;{t.quote}&rdquo;</p>
                            <p style={{ fontSize: '0.95rem', fontWeight: '700', color: '#0f172a' }}>{t.name}</p>
                            <p style={{ fontSize: '0.85rem', color: '#64748b', fontWeight: '500' }}>{t.role}</p>
                        </motion.div>
                    ))}
                </div>
            </section>

            {/* Blog - Premium */}
            <section style={{ padding: '80px 7%', background: '#ffffff', borderTop: '1px solid rgba(0,0,0,0.05)' }}>
                <p style={{ textAlign: 'center', fontSize: '0.75rem', fontWeight: '800', color: '#b91c1c', marginBottom: '10px', letterSpacing: '0.18em', textTransform: 'uppercase' }}>Blog</p>
                <h2 style={{ textAlign: 'center', fontSize: 'clamp(1.75rem, 3.5vw, 2.1rem)', fontWeight: '800', marginBottom: '12px', color: '#0f172a', letterSpacing: '-0.02em' }}>Insights &amp; Guides</h2>
                <p style={{ textAlign: 'center', color: '#64748b', marginBottom: '48px', lineHeight: 1.6 }}>Tips, trends, and guides for tiles and flooring.</p>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: '28px', maxWidth: '920px', margin: '0 auto' }}>
                    {BLOG_PREVIEWS.map((post) => (
                        <div key={post.slug} style={{ background: '#fafafa', border: '1px solid rgba(0,0,0,0.06)', borderRadius: '18px', padding: '28px', boxShadow: '0 2px 12px rgba(0,0,0,0.04)' }}>
                            <div style={{ marginBottom: '16px', color: '#b91c1c' }}><FileText size={28} strokeWidth={2} /></div>
                            <h3 style={{ fontSize: '1.15rem', fontWeight: '800', marginBottom: '10px', color: '#0f172a', letterSpacing: '-0.01em' }}>{post.title}</h3>
                            <p style={{ fontSize: '0.95rem', color: '#64748b', lineHeight: 1.6, marginBottom: '14px' }}>{post.snippet}</p>
                            <p style={{ fontSize: '0.8rem', color: '#94a3b8', marginBottom: '14px', fontWeight: '600' }}>{post.date}</p>
                            <Link to="/contact" style={{ fontSize: '0.9rem', color: '#b91c1c', fontWeight: '700', textDecoration: 'none', display: 'inline-flex', alignItems: 'center', gap: '6px' }}>Read more <ArrowRight size={16} /></Link>
                        </div>
                    ))}
                </div>
            </section>

            {/* FAQ - Premium */}
            <section style={{ padding: '80px 7%', background: 'linear-gradient(180deg, #f8fafc 0%, #f1f5f9 100%)', borderTop: '1px solid rgba(0,0,0,0.05)' }}>
                <p style={{ textAlign: 'center', fontSize: '0.75rem', fontWeight: '800', color: '#b91c1c', marginBottom: '10px', letterSpacing: '0.18em', textTransform: 'uppercase' }}>Support</p>
                <h2 style={{ textAlign: 'center', fontSize: 'clamp(1.75rem, 3.5vw, 2.1rem)', fontWeight: '800', marginBottom: '12px', color: '#0f172a', letterSpacing: '-0.02em' }}>Frequently Asked Questions</h2>
                <p style={{ textAlign: 'center', color: '#64748b', marginBottom: '48px', lineHeight: 1.6 }}>Quick answers about Tiles Verse.</p>
                <div style={{ maxWidth: '680px', margin: '0 auto' }}>
                    {FAQ_ITEMS.map((faq, i) => (
                        <div
                            key={i}
                            style={{
                                padding: '24px 28px',
                                background: '#fff',
                                border: '1px solid rgba(0,0,0,0.06)',
                                borderRadius: '14px',
                                marginBottom: '14px',
                                boxShadow: '0 2px 8px rgba(0,0,0,0.04)',
                            }}
                        >
                            <div style={{ display: 'flex', alignItems: 'flex-start', gap: '14px' }}>
                                <HelpCircle size={22} style={{ color: '#b91c1c', flexShrink: 0, marginTop: '2px' }} strokeWidth={2} />
                                <div>
                                    <h4 style={{ fontSize: '1.05rem', fontWeight: '700', marginBottom: '10px', color: '#0f172a' }}>{faq.q}</h4>
                                    <p style={{ fontSize: '0.95rem', color: '#64748b', lineHeight: 1.65 }}>{faq.a}</p>
                                </div>
                            </div>
                        </div>
                    ))}
                </div>
            </section>

            {/* Final CTA - Premium */}
            <section style={{ padding: '72px 7%', background: 'linear-gradient(135deg, #b91c1c 0%, #dc2626 100%)', textAlign: 'center', position: 'relative', overflow: 'hidden' }}>
                <h2 style={{ fontSize: 'clamp(1.5rem, 3vw, 1.85rem)', fontWeight: '800', marginBottom: '20px', color: '#fff', letterSpacing: '-0.02em', lineHeight: 1.3, position: 'relative', zIndex: 1 }}>Ready to Upgrade Your Wall &amp; Flooring Experience?</h2>
                <p style={{ color: 'rgba(255,255,255,0.9)', marginBottom: '28px', fontSize: '1.05rem', maxWidth: '520px', margin: '0 auto 28px', position: 'relative', zIndex: 1 }}>Join thousands of retailers and designers. Start free today.</p>
                <Link to="/signup" style={{ display: 'inline-flex', alignItems: 'center', gap: '10px', background: '#fff', color: '#b91c1c', padding: '16px 36px', borderRadius: '12px', textDecoration: 'none', fontWeight: '800', fontSize: '1rem', letterSpacing: '0.02em', boxShadow: '0 8px 24px rgba(0,0,0,0.2)', position: 'relative', zIndex: 1 }}>
                    Get Started <ArrowRight size={20} strokeWidth={2.5} />
                </Link>
            </section>

            {/* Footer - Premium */}
            <footer style={{ padding: '56px 7% 28px', borderTop: '1px solid rgba(255,255,255,0.06)', background: '#0f172a', color: '#94a3b8' }}>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '40px', marginBottom: '40px', maxWidth: '1040px', margin: '0 auto 40px' }}>
                    <div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '18px' }}>
                            <Box size={26} color="#dc2626" strokeWidth={2} />
                            <span style={{ fontWeight: '800', color: '#f8fafc', fontSize: '1.15rem', letterSpacing: '-0.02em' }}>Tiles<span style={{ color: '#dc2626' }}>Verse</span></span>
                        </div>
                        <p style={{ fontSize: '0.9rem', lineHeight: 1.6, color: 'rgba(248,250,252,0.7)' }}>Room visualizer for flooring, wall, tiles, and more.</p>
                    </div>
                    <div>
                        <h4 style={{ color: '#f8fafc', fontSize: '0.85rem', fontWeight: '800', marginBottom: '14px', letterSpacing: '0.08em', textTransform: 'uppercase' }}>Product</h4>
                        <Link to="/demo" style={{ display: 'block', color: 'rgba(248,250,252,0.75)', fontSize: '0.9rem', textDecoration: 'none', marginBottom: '8px', fontWeight: '500' }}>Visualizer</Link>
                        <Link to="/contact" style={{ display: 'block', color: 'rgba(248,250,252,0.75)', fontSize: '0.9rem', textDecoration: 'none', marginBottom: '8px', fontWeight: '500' }}>Contact</Link>
                    </div>
                    <div>
                        <h4 style={{ color: '#f8fafc', fontSize: '0.85rem', fontWeight: '800', marginBottom: '14px', letterSpacing: '0.08em', textTransform: 'uppercase' }}>Company</h4>
                        <Link to="/contact" style={{ display: 'block', color: 'rgba(248,250,252,0.75)', fontSize: '0.9rem', textDecoration: 'none', marginBottom: '8px', fontWeight: '500' }}>About</Link>
                        <Link to="/contact" style={{ display: 'block', color: 'rgba(248,250,252,0.75)', fontSize: '0.9rem', textDecoration: 'none', marginBottom: '8px', fontWeight: '500' }}>Contact Us</Link>
                    </div>
                    <div>
                        <h4 style={{ color: '#f8fafc', fontSize: '0.85rem', fontWeight: '800', marginBottom: '14px', letterSpacing: '0.08em', textTransform: 'uppercase' }}>Resources</h4>
                        <Link to="/login" style={{ display: 'block', color: 'rgba(248,250,252,0.75)', fontSize: '0.9rem', textDecoration: 'none', marginBottom: '8px', fontWeight: '500' }}>Login</Link>
                        <Link to="/signup" style={{ display: 'block', color: '#fca5a5', fontSize: '0.9rem', textDecoration: 'none', fontWeight: '700' }}>Try for Free</Link>
                    </div>
                </div>
                <div style={{ borderTop: '1px solid rgba(255,255,255,0.08)', paddingTop: '28px', textAlign: 'center', fontSize: '0.85rem', color: 'rgba(248,250,252,0.6)', fontWeight: '500' }}>
                    © {new Date().getFullYear()} Tiles Verse. All rights reserved.
                </div>
            </footer>
        </div>
    );
};

export default HomeView;
