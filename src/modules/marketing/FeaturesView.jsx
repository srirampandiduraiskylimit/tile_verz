import React from 'react';
import { Link } from 'react-router-dom';
import { Upload, Palette, Share2, TrendingUp, RotateCcw, Smile, Store, Factory, PenTool, Box } from 'lucide-react';
import SEO from '../../components/SEO';

const STEPS = [
    { title: 'Upload or Choose Room', desc: 'Upload a photo or pick from preset 2D & 3D rooms.', icon: Upload },
    { title: 'Select Product', desc: 'Browse tiles, flooring, and wall coverings. Adjust patterns and layouts.', icon: Palette },
    { title: 'Visualize & Share', desc: 'See your design in 2D or 3D. Compare and share with clients.', icon: Share2 },
];

const BENEFITS = [
    { title: 'Increase Conversions', desc: 'Realistic previews help customers decide faster.', icon: TrendingUp },
    { title: 'Reduce Returns', desc: 'What they see is what they get.', icon: RotateCcw },
    { title: 'Improve Satisfaction', desc: 'Confident choices lead to happier customers.', icon: Smile },
];

const USE_CASES = [
    { title: 'For Retailers', desc: 'Show products in real rooms and reduce returns.', icon: Store },
    { title: 'For Manufacturers', desc: 'Let distributors and customers visualize your catalog.', icon: Factory },
    { title: 'For Designers', desc: 'Present options in 2D and 3D in minutes.', icon: PenTool },
];

const FeaturesView = () => {
    return (
        <div style={{ background: '#ffffff', color: '#0f172a', minHeight: '100vh', fontFamily: '"DM Sans", Inter, system-ui, sans-serif' }}>
            <SEO title="Features | Tileverz" description="2D & 3D room visualization, tiles, flooring, and wall coverings. See what Tileverz can do." keywords="features, visualizer, 2D, 3D, tiles, flooring, Tileverz" />

            {/* Top nav - same as home for static page */}
            <nav style={{ padding: '16px 6%', display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: '#fff', borderBottom: '1px solid #e2e8f0', position: 'sticky', top: 0, zIndex: 100 }}>
                <Link to="/" style={{ display: 'flex', alignItems: 'center', gap: '8px', textDecoration: 'none', color: '#0f172a' }}>
                    <Box size={28} color="#dc2626" />
                    <span style={{ fontSize: '1.35rem', fontWeight: 900, fontFamily: "'DM Sans', system-ui, sans-serif", letterSpacing: '-0.02em', color: '#0f172a' }}>Tile<span style={{ color: '#dc2626', fontWeight: 900 }}>verz</span></span>
                </Link>
                <div style={{ display: 'flex', gap: '24px', alignItems: 'center', flexWrap: 'wrap' }}>
                    <Link to="/#features" style={{ color: '#64748b', textDecoration: 'none', fontWeight: 700, fontSize: '0.95rem' }}>Home</Link>
                    {/* <Link to="/features" style={{ color: '#dc2626', textDecoration: 'none', fontWeight: 800, fontSize: '0.95rem' }}>Features</Link>
                    <Link to="/demo" style={{ color: '#64748b', textDecoration: 'none', fontWeight: 700, fontSize: '0.95rem' }}>Visualizer</Link> */}
                    <Link to="/contact" style={{ color: '#64748b', textDecoration: 'none', fontWeight: 700, fontSize: '0.95rem' }}>Contact</Link>
                    <Link to="/login" style={{ color: '#64748b', textDecoration: 'none', fontWeight: 700, fontSize: '0.95rem' }}>Login</Link>
                    <Link to="/room-canvas" style={{ background: '#dc2626', padding: '10px 22px', borderRadius: '8px', color: 'white', textDecoration: 'none', fontWeight: 800, fontSize: '0.95rem' }}>Get Started</Link>
                </div>
            </nav>

            <header id="features" style={{ textAlign: 'center', marginBottom: '3rem', paddingTop: '2rem', paddingLeft: '6%', paddingRight: '6%' }}>
                <h1 style={{ fontSize: '2rem', fontWeight: 900, marginBottom: '12px', color: '#0f172a' }}>Features</h1>
                <p style={{ color: '#64748b', maxWidth: '560px', margin: '0 auto', lineHeight: 1.6 }}>
                    A smarter way to visualize your space. Save time and increase conversions with 2D and 3D previews.
                </p>
            </header>

            <section style={{ marginBottom: '3rem', paddingLeft: '6%', paddingRight: '6%' }}>
                <h2 style={{ fontSize: '1.35rem', fontWeight: 800, marginBottom: '1.5rem', color: '#0f172a' }}>How it works</h2>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '24px' }}>
                    {STEPS.map((step, i) => (
                        <div key={step.title} style={{ background: '#f8fafc', padding: '24px', borderRadius: '16px', border: '1px solid #e2e8f0' }}>
                            <div style={{ marginBottom: '12px', color: '#dc2626' }}><step.icon size={28} /></div>
                            <h3 style={{ fontSize: '1.1rem', fontWeight: 800, marginBottom: '8px' }}>{step.title}</h3>
                            <p style={{ fontSize: '0.9rem', color: '#64748b', lineHeight: 1.5 }}>{step.desc}</p>
                        </div>
                    ))}
                </div>
            </section>

            <section style={{ marginBottom: '3rem', paddingLeft: '6%', paddingRight: '6%' }}>
                <h2 style={{ fontSize: '1.35rem', fontWeight: 800, marginBottom: '1.5rem', color: '#0f172a' }}>Business benefits</h2>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '20px' }}>
                    {BENEFITS.map((b) => (
                        <div key={b.title} style={{ background: '#fef2f2', padding: '20px', borderRadius: '12px', border: '1px solid #fecaca' }}>
                            <div style={{ marginBottom: '10px', color: '#dc2626' }}><b.icon size={24} /></div>
                            <h3 style={{ fontSize: '1rem', fontWeight: 800, marginBottom: '6px' }}>{b.title}</h3>
                            <p style={{ fontSize: '0.875rem', color: '#64748b', lineHeight: 1.5 }}>{b.desc}</p>
                        </div>
                    ))}
                </div>
            </section>

            <section style={{ marginBottom: '3rem', paddingLeft: '6%', paddingRight: '6%' }}>
                <h2 style={{ fontSize: '1.35rem', fontWeight: 800, marginBottom: '1.5rem', color: '#0f172a' }}>Built for every role</h2>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '16px' }}>
                    {USE_CASES.map((u) => (
                        <div key={u.title} style={{ display: 'flex', alignItems: 'flex-start', gap: '12px', padding: '16px', background: '#f8fafc', borderRadius: '12px', border: '1px solid #e2e8f0' }}>
                            <div style={{ color: '#dc2626', flexShrink: 0 }}><u.icon size={22} /></div>
                            <div>
                                <h4 style={{ fontSize: '0.95rem', fontWeight: 800, marginBottom: '4px' }}>{u.title}</h4>
                                <p style={{ fontSize: '0.85rem', color: '#64748b', lineHeight: 1.5 }}>{u.desc}</p>
                            </div>
                        </div>
                    ))}
                </div>
            </section>
        </div>
    );
};

export default FeaturesView;
