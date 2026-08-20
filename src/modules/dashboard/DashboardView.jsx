import React from 'react';
import { NavLink } from 'react-router-dom';
import { Box, Layers, Image as ImageIcon, Plus, Star, Sparkles, ArrowRight, Compass, LayoutGrid, Cpu, CheckCircle2 } from 'lucide-react';
import { motion } from 'framer-motion';

const DashboardView = () => {
    const stats = [
        { label: 'Saved Projects', value: '12', icon: <ImageIcon size={20} style={{ color: '#0284c7' }} />, bg: '#f0f9ff' },
        { label: 'Tiles in Catalog', value: '148', icon: <Layers size={20} style={{ color: '#9333ea' }} />, bg: '#faf5ff' },
        { label: 'Room Templates', value: '8', icon: <Box size={20} style={{ color: '#059669' }} />, bg: '#ecfdf5' },
        { label: '3D Render Engine', value: '60 FPS', icon: <Cpu size={20} style={{ color: '#dc2626' }} />, bg: '#fef2f2' },
    ];

    const recommended = [
        { name: 'Luxury Kitchen', category: 'Kitchen Surface', image: '/designs/luxury_kitchen_mockup.png' },
        { name: 'Minimalist Bathroom', category: 'Bathroom Wall & Floor', image: '/designs/minimalist_bathroom_mockup.png' },
        { name: 'Marble Living Room', category: 'Living Room Floor', image: '/designs/marble_tile_premium.png' },
        { name: 'Commercial Lobby', category: 'Commercial Floor', image: '/designs/patterned_tile_premium.png' },
    ];

    const popularPatterns = [
        { name: 'Straight Grid', size: '300 × 450 mm', desc: 'Standard alignment' },
        { name: 'Staggered Brick', size: '400 × 400 mm', desc: '50% offset layout' },
        { name: 'Large Format Stack', size: '600 × 1200 mm', desc: 'Seamless modern look' },
    ];

    return (
        <div style={{
            width: '100%',
            minHeight: 'calc(100vh - 70px)',
            padding: '1.75rem 2rem',
            boxSizing: 'border-box',
            background: '#f8fafc',
            fontFamily: "'Inter', system-ui, -apple-system, sans-serif"
        }}>
            <motion.div
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.35, ease: "easeOut" }}
                style={{ width: '100%', display: 'flex', flexDirection: 'column', gap: '1.5rem' }}
            >
                {/* Top Hero Banner - Spans Full Width */}
                <div style={{
                    width: '100%',
                    background: 'radial-gradient(circle at 90% 20%, rgba(220, 38, 38, 0.18) 0%, transparent 45%), linear-gradient(135deg, #0b0f19 0%, #1e293b 60%, #0f172a 100%)',
                    borderRadius: '1.25rem',
                    padding: '2.25rem 2.5rem',
                    color: '#ffffff',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    flexWrap: 'wrap',
                    gap: '1.5rem',
                    boxShadow: '0 12px 32px rgba(15, 23, 42, 0.18)',
                    boxSizing: 'border-box',
                }}>
                    <div style={{ maxWidth: '680px' }}>
                        <div style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', padding: '5px 12px', background: 'rgba(255, 255, 255, 0.08)', backdropFilter: 'blur(10px)', borderRadius: '9999px', fontSize: '0.78rem', fontWeight: '700', color: '#fca5a5', marginBottom: '10px' }}>
                            <Sparkles size={13} color="#dc2626" /> Tileverz 3D Visualizer Studio
                        </div>
                        <h1 style={{ fontSize: '2.25rem', fontWeight: '800', margin: '0 0 0.5rem', letterSpacing: '-0.02em', color: '#ffffff' }}>
                            Inspiration Awaits
                        </h1>
                        <p style={{ color: '#94a3b8', fontSize: '0.975rem', margin: 0, lineHeight: 1.5 }}>
                            Design your dream space with precision, style, and real-time 3D wall & floor tile rendering.
                        </p>
                    </div>

                    <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', flexWrap: 'wrap' }}>
                        <NavLink
                            to="/catalog"
                            style={{
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: '8px',
                                background: 'linear-gradient(135deg, #dc2626 0%, #b91c1c 100%)',
                                color: '#ffffff',
                                border: 'none',
                                padding: '12px 22px',
                                borderRadius: '0.75rem',
                                textDecoration: 'none',
                                fontWeight: '700',
                                fontSize: '0.95rem',
                                boxShadow: '0 6px 20px rgba(220, 38, 38, 0.35)',
                                transition: 'all 0.2s ease',
                            }}
                        >
                            <Layers size={18} /> Browse Catalog
                        </NavLink>
                    </div>
                </div>

                {/* 4 Stat Cards Row - Spans Full Width */}
                <div style={{ width: '100%', display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '1.25rem' }}>
                    {stats.map((stat, i) => (
                        <motion.div
                            key={i}
                            whileHover={{ y: -3, borderColor: '#cbd5e1' }}
                            style={{
                                background: '#ffffff',
                                padding: '1.25rem 1.5rem',
                                borderRadius: '1.25rem',
                                border: '1px solid #e2e8f0',
                                display: 'flex',
                                alignItems: 'center',
                                gap: '1.25rem',
                                transition: 'all 0.2s ease',
                                boxShadow: '0 2px 8px rgba(0, 0, 0, 0.03)'
                            }}
                        >
                            <div style={{ padding: '0.85rem', background: stat.bg, borderRadius: '0.875rem', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                                {stat.icon}
                            </div>
                            <div>
                                <p style={{ color: '#64748b', margin: '0 0 3px', fontSize: '0.825rem', fontWeight: '600' }}>{stat.label}</p>
                                <h3 style={{ fontSize: '1.65rem', margin: 0, fontWeight: '800', color: '#0f172a', lineHeight: 1 }}>{stat.value}</h3>
                            </div>
                        </motion.div>
                    ))}
                </div>

                {/* Main Split Content - Recommended Templates + Tools & Patterns Sidebar */}
                <div style={{ width: '100%', display: 'grid', gridTemplateColumns: 'calc(100% - 360px) 340px', gap: '1.5rem', alignItems: 'start' }}>
                    {/* Left: Recommended Templates (4 Cards Grid) */}
                    <div style={{ width: '100%', background: '#ffffff', padding: '1.75rem', borderRadius: '1.25rem', border: '1px solid #e2e8f0', boxShadow: '0 2px 8px rgba(0, 0, 0, 0.03)', boxSizing: 'border-box' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.25rem' }}>
                            <div>
                                <h2 style={{ fontSize: '1.2rem', fontWeight: '800', margin: 0, color: '#0f172a', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                                    <Star size={18} style={{ color: '#f59e0b' }} fill="#f59e0b" /> Recommended Room Templates
                                </h2>
                                <p style={{ margin: '4px 0 0', fontSize: '0.85rem', color: '#64748b' }}>Select a pre-configured 3D room to apply floor & wall tiles instantly</p>
                            </div>
                            <NavLink to="/projects" style={{ color: '#dc2626', fontSize: '0.875rem', textDecoration: 'none', fontWeight: '700', display: 'flex', alignItems: 'center', gap: '4px' }}>
                                View all <ArrowRight size={14} />
                            </NavLink>
                        </div>

                        {/* 4 Cards Responsive Grid */}
                        <div style={{ width: '100%', display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))', gap: '1.25rem' }}>
                            {recommended.map((item, i) => (
                                <motion.div
                                    key={i}
                                    whileHover={{ y: -4 }}
                                    style={{
                                        background: '#ffffff',
                                        borderRadius: '1rem',
                                        overflow: 'hidden',
                                        border: '1px solid #e2e8f0',
                                        position: 'relative',
                                        cursor: 'pointer',
                                        boxShadow: '0 4px 14px rgba(0, 0, 0, 0.06)',
                                        transition: 'all 0.2s ease',
                                    }}
                                >
                                    <div style={{ position: 'relative', width: '100%', height: '210px', overflow: 'hidden' }}>
                                        <img src={item.image} alt={item.name} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                                        <div style={{
                                            position: 'absolute', inset: 0,
                                            background: 'linear-gradient(to top, rgba(15, 23, 42, 0.9) 0%, rgba(15, 23, 42, 0.25) 60%, transparent 100%)',
                                            padding: '1.25rem',
                                            display: 'flex',
                                            flexDirection: 'column',
                                            justifyContent: 'flex-end'
                                        }}>
                                            <span style={{ fontSize: '0.75rem', fontWeight: '700', color: '#fca5a5', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                                                {item.category}
                                            </span>
                                            <h4 style={{ margin: '3px 0 0', fontSize: '1.15rem', fontWeight: '700', color: '#ffffff' }}>{item.name}</h4>
                                        </div>
                                    </div>
                                </motion.div>
                            ))}
                        </div>
                    </div>

                    {/* Right: Popular Layouts & Guide */}
                    <div style={{ width: '100%', display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>

                        {/* Popular Patterns Quick Card */}
                        <div style={{ background: '#ffffff', padding: '1.5rem', borderRadius: '1.25rem', border: '1px solid #e2e8f0', boxShadow: '0 2px 8px rgba(0, 0, 0, 0.03)' }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '0.875rem' }}>
                                <LayoutGrid size={18} color="#dc2626" />
                                <h3 style={{ fontSize: '1.05rem', fontWeight: '800', margin: 0, color: '#0f172a' }}>Popular Tile Layouts</h3>
                            </div>
                            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                                {popularPatterns.map((pat, i) => (
                                    <div key={i} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '8px 12px', background: '#f8fafc', borderRadius: '8px', border: '1px solid #f1f5f9' }}>
                                        <div>
                                            <p style={{ margin: 0, fontSize: '0.85rem', fontWeight: '700', color: '#0f172a' }}>{pat.name}</p>
                                            <p style={{ margin: '2px 0 0', fontSize: '0.75rem', color: '#64748b' }}>{pat.desc}</p>
                                        </div>
                                        <span style={{ fontSize: '0.75rem', fontWeight: '700', color: '#dc2626', background: '#fef2f2', padding: '3px 8px', borderRadius: '6px' }}>
                                            {pat.size}
                                        </span>
                                    </div>
                                ))}
                            </div>
                        </div>

                        {/* Pro Tip Card */}
                        <div style={{ background: 'linear-gradient(135deg, #0f172a 0%, #1e293b 100%)', padding: '1.25rem 1.5rem', borderRadius: '1.25rem', color: '#f8fafc' }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '8px' }}>
                                <Compass size={18} color="#dc2626" />
                                <span style={{ fontSize: '0.85rem', fontWeight: '700', color: '#f1f5f9' }}>Tile Visualizer Tip</span>
                            </div>
                            <p style={{ margin: 0, fontSize: '0.825rem', color: '#94a3b8', lineHeight: 1.5 }}>
                                Select 400×400mm or 600×1200mm tile sizes when uploading custom textures to test precise surface mapping in real-time rooms.
                            </p>
                        </div>
                    </div>
                </div>

                {/* Bottom Feature Highlights Bar */}
                <div style={{
                    width: '100%',
                    background: '#ffffff',
                    border: '1px solid #e2e8f0',
                    borderRadius: '1.25rem',
                    padding: '1.25rem 2rem',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-around',
                    flexWrap: 'wrap',
                    gap: '1.5rem',
                    boxShadow: '0 2px 8px rgba(0, 0, 0, 0.03)',
                    boxSizing: 'border-box'
                }}>
                    <span style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '0.85rem', fontWeight: '600', color: '#475569' }}>
                        <CheckCircle2 size={18} color="#10b981" /> Precision 3D Grout & Pattern Engine
                    </span>
                    <span style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '0.85rem', fontWeight: '600', color: '#475569' }}>
                        <CheckCircle2 size={18} color="#10b981" /> Real-Time Wall & Floor Surface Mapping
                    </span>
                    <span style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '0.85rem', fontWeight: '600', color: '#475569' }}>
                        <CheckCircle2 size={18} color="#10b981" /> High-Definition Texture Rasterizer
                    </span>
                </div>
            </motion.div>
        </div>
    );
};

export default DashboardView;
