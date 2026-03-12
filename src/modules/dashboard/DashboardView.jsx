import React from 'react';
import { NavLink } from 'react-router-dom';
import { Box, Layers, Image as ImageIcon, Plus, Star } from 'lucide-react';
import { motion } from 'framer-motion';

const DashboardView = () => {
    const stats = [
        { label: 'Saved Projects', value: '12', icon: <ImageIcon size={20} style={{ color: '#38bdf8' }} /> },
        { label: 'Tiles in Catalog', value: '148', icon: <Layers size={20} style={{ color: '#a855f7' }} /> },
        { label: 'Room Templates', value: '8', icon: <Box size={20} style={{ color: '#10b981' }} /> },
    ];

    const recommended = [
        { name: 'Luxury Kitchen', image: '/designs/luxury_kitchen_mockup.png' },
        { name: 'Modern Bathroom', image: '/designs/minimalist_bathroom_mockup.png' },
    ];

    return (
        <div style={{ padding: '2.5rem', maxWidth: '1400px', margin: '0 auto' }}>
            <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.6, ease: "easeOut" }}
            >
                <div style={{ marginBottom: '3rem' }}>
                    <h1 style={{ fontSize: '2.75rem', fontWeight: '800', marginBottom: '0.5rem', letterSpacing: '-0.025em', background: 'linear-gradient(to right, #0f172a, #dc2626 50%, #ea580c 100%)', WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent' }}>
                        Inspiration Awaits
                    </h1>
                    <p style={{ color: '#64748b', fontSize: '1.125rem' }}>Design your dream space with precision and style.</p>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '1.5rem', marginBottom: '4rem' }}>
                    {stats.map((stat, i) => (
                        <motion.div
                            key={i}
                            whileHover={{ y: -5, borderColor: 'rgba(14, 165, 233, 0.4)' }}
                            style={{
                                background: '#ffffff',
                                padding: '1.75rem',
                                borderRadius: '1.5rem',
                                border: '1px solid #e2e8f0',
                                display: 'flex',
                                alignItems: 'center',
                                gap: '1.5rem',
                                transition: 'all 0.3s',
                                boxShadow: '0 1px 3px rgba(0,0,0,0.06)'
                            }}
                        >
                            <div style={{ padding: '1rem', background: '#f1f5f9', borderRadius: '1.25rem' }}>
                                {stat.icon}
                            </div>
                            <div>
                                <p style={{ color: '#64748b', margin: 0, fontSize: '0.9rem', fontWeight: '500' }}>{stat.label}</p>
                                <h3 style={{ fontSize: '2rem', margin: 0, fontWeight: '800', color: '#0f172a' }}>{stat.value}</h3>
                            </div>
                        </motion.div>
                    ))}
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '2.5fr 1fr', gap: '3rem' }}>
                    <div>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '2rem' }}>
                            <h2 style={{ fontSize: '1.5rem', fontWeight: '700', display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                                <Star size={22} style={{ color: '#fbbf24' }} fill="#fbbf24" /> Recommended Templates
                            </h2>
                            <NavLink to="/projects" style={{ color: '#dc2626', fontSize: '0.9rem', textDecoration: 'none', fontWeight: '600' }}>View all</NavLink>
                        </div>
                        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: '2rem' }}>
                            {recommended.map((item, i) => (
                                <motion.div
                                    key={i}
                                    whileHover={{ scale: 1.02 }}
                                    style={{
                                        background: '#ffffff',
                                        borderRadius: '1.5rem',
                                        overflow: 'hidden',
                                        border: '1px solid #e2e8f0',
                                        position: 'relative',
                                        cursor: 'pointer',
                                        boxShadow: '0 4px 12px rgba(0, 0, 0, 0.06)'
                                    }}
                                >
                                    <img src={item.image} alt={item.name} style={{ width: '100%', height: '260px', objectFit: 'cover' }} />
                                    <div style={{
                                        position: 'absolute', bottom: 0, left: 0, right: 0,
                                        padding: '1.5rem', background: 'linear-gradient(to top, rgba(15, 23, 42, 0.85), transparent)'
                                    }}>
                                        <h4 style={{ margin: 0, fontSize: '1.25rem', fontWeight: '700', color: '#fff' }}>{item.name}</h4>
                                        <p style={{ margin: '0.25rem 0 0 0', fontSize: '0.85rem', color: '#e2e8f0' }}>Professional Mockup</p>
                                    </div>
                                </motion.div>
                            ))}
                        </div>
                    </div>

                    <div>
                        <h2 style={{ fontSize: '1.5rem', fontWeight: '700', marginBottom: '2rem' }}>Quick Actions</h2>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
                            <NavLink to="/visualizer" style={{
                                background: '#dc2626',
                                color: 'white',
                                padding: '1.5rem',
                                borderRadius: '1.25rem',
                                textDecoration: 'none',
                                textAlign: 'center',
                                fontWeight: '800',
                                fontSize: '1.1rem',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                gap: '0.75rem',
                                boxShadow: '0 4px 12px rgba(14, 165, 233, 0.35)'
                            }}>
                                <Plus size={24} strokeWidth={3} /> New Project
                            </NavLink>
                            <NavLink to="/catalog" style={{
                                background: '#ffffff',
                                color: '#0f172a',
                                padding: '1.5rem',
                                borderRadius: '1.25rem',
                                textDecoration: 'none',
                                border: '1px solid #e2e8f0',
                                textAlign: 'center',
                                fontWeight: '700',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                gap: '0.75rem',
                                transition: 'all 0.2s'
                            }}
                                onMouseEnter={e => { e.currentTarget.style.background = '#f1f5f9'; e.currentTarget.style.borderColor = '#dc2626'; }}
                                onMouseLeave={e => { e.currentTarget.style.background = '#ffffff'; e.currentTarget.style.borderColor = '#e2e8f0'; }}
                            >
                                <Layers size={22} /> Browse Catalog
                            </NavLink>
                        </div>
                    </div>
                </div>
            </motion.div>
        </div>
    );
};

export default DashboardView;
