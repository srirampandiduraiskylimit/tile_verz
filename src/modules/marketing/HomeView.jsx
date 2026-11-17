import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { Box, Palette, ArrowRight, Upload, Share2, TrendingUp, RotateCcw, Smile, FileText, Store, Factory, PenTool, Quote, HelpCircle, Sparkles, CheckCircle2, Star, ChevronDown, ChevronLeft, ChevronRight, Layers, Cpu, ShieldCheck, Zap, Maximize2, Grid3X3, Sliders, RefreshCw, Eye, Building2, Download } from 'lucide-react';
import SEO from '../../components/SEO';
import { motion, AnimatePresence } from 'framer-motion';
import Hero3D from '../../components/Hero3D';

const HOME_SHOWCASE_SURFACES = [
    {
        id: 'marble',
        name: 'Calacatta Gold Marble',
        category: 'Natural Stone',
        image: '/assets/home_hero_showcase.jpg',
        specs: '24" x 48" Slab • Polished Gloss Finish',
        tag: 'PBR Reflection Engine',
        badgeColor: '#000F45'
    },
    {
        id: 'herringbone',
        name: 'French Heritage Oak',
        category: 'Hardwood',
        image: '/assets/feature_pattern_herringbone.jpg',
        specs: '6" x 36" Planks • V-Lay Herringbone',
        tag: 'Real-Time Pattern Generator',
        badgeColor: '#d97706'
    },
    {
        id: 'zellige',
        name: 'Moroccan Emerald Zellige',
        category: 'Handcrafted Ceramic',
        image: '/assets/feature_ai_segmentation.jpg',
        imageAlt: 'AI Room Surface Recognition',
        specs: '4" x 4" Handmade • 2mm Fine Joint',
        tag: 'AI Surface Recognition',
        badgeColor: '#047857'
    },
    {
        id: 'terrazzo',
        name: 'Venetian Terrazzo & Black Marble',
        category: 'Architectural Composite',
        image: '/assets/feature_3d_walkthrough.jpg',
        specs: '36" x 36" Tiles • Satin Matte Finish',
        tag: '4K 3D Walkthrough Render',
        badgeColor: '#0284c7'
    }
];

const PRODUCT_TYPES = [
    { name: 'Ceramic & Porcelain Tiles', tag: 'Tile', desc: '600x1200mm, 300x600mm, mosaics' },
    { name: 'Calacatta Marble & Granite', tag: 'Stone', desc: 'High-gloss polished slabs' },
    { name: 'Quartz & Natural Stone', tag: 'Stone', desc: 'Stain-resistant quartz surfaces' },
    { name: 'French Heritage Hardwood', tag: 'Wood', desc: 'Oak, Walnut, Chevron & Herringbone' },
    { name: 'Venetian Terrazzo', tag: 'Composite', desc: 'Custom aggregate flake blends' },
    { name: 'Moroccan Zellige Tile', tag: 'Ceramic', desc: 'Handcrafted glazed clay tiles' },
    { name: 'Architectural Wall Panels', tag: 'Wall', desc: '3D acoustic & fluted wall slats' },
    { name: 'Luxury Vinyl (LVT & SPC)', tag: 'Flooring', desc: '100% waterproof rigid core planks' },
    { name: 'Designer Wallpaper & Paint', tag: 'Wall', desc: 'Textured fabrics & matte paints' },
    { name: 'Custom Wool Area Rugs', tag: 'Textile', desc: 'Low-pile & plush wool rugs' },
    { name: 'Laminate Flooring Planks', tag: 'Wood', desc: 'Embossed wood grain texture' },
    { name: 'Glass Mosaic Accent Tiles', tag: 'Tile', desc: 'Irridescent pool & splash tiles' },
];

const CORE_ENGINES = [
    {
        number: '01',
        title: 'AI Room Surface Recognition',
        desc: 'Upload any smartphone photo. Intelligent AI automatically detects floors, walls, and splashback zones with 99.2% accuracy.',
        image: '/assets/feature_ai_segmentation.jpg',
        imageAlt: 'AI Room Surface Recognition',
        badge: 'AI Vision Mesh',
        icon: Cpu
    },
    {
        number: '02',
        title: 'Dynamic Pattern & Grout Generator',
        desc: 'Switch between Straight, Staggered, Herringbone, Chevron, and Diagonal layouts while tuning joint widths from 1mm to 10mm live.',
        image: '/assets/feature_pattern_herringbone.jpg',
        imageAlt: 'Herringbone Tile Pattern Generator',
        badge: 'Real-time Tuning',
        icon: Sliders
    },
    {
        number: '03',
        title: 'Showroom & Sales POS Tools',
        desc: 'Empower showroom reps to present options, compare dual-screen designs, calculate exact BOM box counts, and export instant PDF proposals.',
        image: '/assets/feature_showroom_quoting.jpg',
        imageAlt: 'Tablet Showroom App',
        badge: '1-Click PDF Quotes',
        icon: FileText
    },
    {
        number: '04',
        title: '4K WebGL Architectural Walkthrough',
        desc: 'Simulate natural ambient light, spotlights, and specular reflections on gloss or matte tiles in 60 FPS hardware-accelerated 3D.',
        image: '/assets/feature_3d_walkthrough.jpg',
        imageAlt: '3D Architectural Kitchen Render',
        badge: '60 FPS Engine',
        icon: Sparkles
    }
];

const STEPS = [
    {
        number: 'STEP 01',
        title: 'Upload Room Photo or Choose Template',
        desc: 'Snap a photo on mobile or choose from our library of 2D photo presets and 3D architectural rooms.',
        image: '/assets/workflow_step1_upload.jpg',
        icon: Upload
    },
    {
        number: 'STEP 02',
        title: 'Select Materials & Tune Layout',
        desc: 'Browse tiles, hardwood, marble, or wall coverings. Adjust layout patterns, grout tone, and physical scale live.',
        image: '/assets/workflow_step2_customize.jpg',
        icon: Palette
    },
    {
        number: 'STEP 03',
        title: 'Estimate Area & Export Client PDF',
        desc: 'Review automatic square footage estimates, compare side-by-side options, and generate instant PDF quotes.',
        image: '/assets/workflow_step3_export.jpg',
        icon: Share2
    }
];

const ROLES_DETAILED = [
    {
        title: 'For Retailers & Showrooms',
        badge: 'POS & Kiosks',
        image: '/assets/role_retailers.jpg',
        desc: 'Allow showroom visitors to test products in realistic home environments on iPad touch kiosks.',
        stats: '+45% Checkout Lift',
        icon: Store
    },
    {
        title: 'For Tile Manufacturers',
        badge: 'Catalog API',
        image: '/assets/role_manufacturers.jpg',
        desc: 'Distribute your full product catalog to thousands of retail partners with custom brand white-labeling.',
        stats: '10x Catalog Reach',
        icon: Factory
    },
    {
        title: 'For Interior Designers',
        badge: '3D Mood Boards',
        image: '/assets/role_designers.jpg',
        desc: 'Impress clients during mood-board reviews with real-time 3D room transformations and instant quotes.',
        stats: '3x Faster Sign-offs',
        icon: PenTool
    },
    {
        title: 'For Commercial Contractors',
        badge: 'BOM Calculation',
        image: '/assets/role_contractors.jpg',
        desc: 'Eliminate ordering mistakes with automated tile count, box count, and waste ratio calculation.',
        stats: '-60% Material Waste',
        icon: Building2
    }
];

const TRUSTED_BRANDS = ['Porcelanosa', 'Marazzi Group', 'Floor & Decor', 'Emser Tile', 'Daltile', 'Mohawk Flooring'];

const TESTIMONIALS = [
    {
        quote: 'Tileverz cut our sample return rate by half. Clients see their exact room rendered in 3D before committing to large orders.',
        name: 'Sarah Jenkins',
        role: 'Senior Showroom Director, Manhattan Tile Co.',
        rating: 5
    },
    {
        quote: 'We use it in every high-end residential presentation. The real-time herringbone and grout tuner closes deals on the spot.',
        name: 'Marcus Vance',
        role: 'Principal Interior Architect, Studio Vance',
        rating: 5
    },
    {
        quote: 'Simple to deploy on our iPad touch kiosks. Our sales team adopted it in less than a week with zero technical training.',
        name: 'Elena Rostova',
        role: 'Commercial Sales Lead, Nordic Flooring Ltd.',
        rating: 5
    }
];

const FAQ_ITEMS = [
    { q: 'Do I need special CAD software or 3D modeling experience?', a: 'No! Tileverz runs completely in your web browser or tablet. Simply upload a photo or pick a room preset, click any surface, and apply products.' },
    { q: 'Can I upload custom tile and flooring textures?', a: 'Yes. You can upload high-res PNG, JPG, or WebP images of your tiles, hardwood planks, or wallpapers and define exact physical scale.' },
    { q: 'How does the automatic tile area & box calculator work?', a: 'Tileverz calculates exact square footage/meters, required tile count, factors in your custom waste percentage (e.g., 10%), and outputs itemized box counts.' },
    { q: 'Does it support showroom tablet and touch kiosk displays?', a: 'Yes! Tileverz is optimized for WebGL touch gestures on iPad, Android tablets, touch kiosks, and desktop computers.' }
];

// AUTOMATIC 2-SECOND ROTATING CAROUSEL SHOWCASE FRAME
const SurfaceShowcaseFrame = () => {
    const [currentIndex, setCurrentIndex] = useState(0);

    // Auto-advance slide every 2 seconds (2000ms)
    useEffect(() => {
        const timer = setInterval(() => {
            setCurrentIndex((prev) => (prev + 1) % HOME_SHOWCASE_SURFACES.length);
        }, 2000);

        return () => clearInterval(timer);
    }, [currentIndex]);

    const currentSurface = HOME_SHOWCASE_SURFACES[currentIndex];

    const handleNext = () => {
        setCurrentIndex((prev) => (prev + 1) % HOME_SHOWCASE_SURFACES.length);
    };

    const handlePrev = () => {
        setCurrentIndex((prev) => (prev - 1 + HOME_SHOWCASE_SURFACES.length) % HOME_SHOWCASE_SURFACES.length);
    };

    return (
        <div style={{ maxWidth: '1400px', margin: '0 auto' }}>
            {/* MATERIAL TAB SWITCHER */}
            <div style={{ display: 'flex', justifyContent: 'center', gap: '10px', flexWrap: 'wrap', marginBottom: '28px' }}>
                {HOME_SHOWCASE_SURFACES.map((surf, idx) => {
                    const isSelected = idx === currentIndex;
                    return (
                        <button
                            key={surf.id}
                            onClick={() => setCurrentIndex(idx)}
                            style={{
                                padding: '12px 22px',
                                borderRadius: '12px',
                                border: isSelected ? '2px solid #000F45' : '1px solid #e2e8f0',
                                background: isSelected ? '#ffffff' : '#f8fafc',
                                color: isSelected ? '#000F45' : '#475569',
                                fontWeight: 800,
                                fontSize: '0.9rem',
                                cursor: 'pointer',
                                boxShadow: isSelected ? '0 4px 14px rgba(0, 15, 69, 0.2)' : 'none',
                                transition: 'all 0.2s ease',
                                display: 'flex',
                                alignItems: 'center',
                                gap: '8px'
                            }}
                        >
                            <span style={{ width: '10px', height: '10px', borderRadius: '50%', background: surf.badgeColor }} />
                            {surf.name}
                        </button>
                    );
                })}
            </div>

            {/* CONSOLE FRAME WITH CLEAN SHOWCASE IMAGE */}
            <div style={{
                background: '#0f172a',
                borderRadius: '24px',
                overflow: 'hidden',
                boxShadow: '0 20px 50px rgba(15, 23, 42, 0.16)',
                border: '1px solid rgba(0,0,0,0.1)',
                position: 'relative'
            }}>
                {/* BROWSER BAR */}
                <div style={{
                    background: '#1e293b',
                    padding: '12px 20px',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    borderBottom: '1px solid rgba(255,255,255,0.08)'
                }}>
                    <div style={{ display: 'flex', gap: '6px' }}>
                        <span style={{ width: '10px', height: '10px', borderRadius: '50%', background: '#ef4444' }} />
                        <span style={{ width: '10px', height: '10px', borderRadius: '50%', background: '#f59e0b' }} />
                        <span style={{ width: '10px', height: '10px', borderRadius: '50%', background: '#10b981' }} />
                    </div>
                    <div style={{ background: 'rgba(255,255,255,0.08)', color: '#94a3b8', padding: '3px 18px', borderRadius: '6px', fontSize: '0.78rem', fontWeight: 600 }}>
                        tileverz.com/render?surface={currentSurface.id}
                    </div>
                    <div style={{ fontSize: '0.75rem', fontWeight: 800, color: '#10b981', display: 'flex', alignItems: 'center', gap: '6px' }}>
                        <span style={{ width: '6px', height: '6px', borderRadius: '50%', background: '#10b981' }} /> 2s Auto Carousel Active
                    </div>
                </div>

                {/* SHOWCASE IMAGE FRAME */}
                <div style={{
                    position: 'relative',
                    height: 'clamp(320px, 52vh, 520px)',
                    overflow: 'hidden'
                }}>
                    <AnimatePresence mode="wait">
                        <motion.img
                            key={currentSurface.id}
                            initial={{ opacity: 0, scale: 0.98 }}
                            animate={{ opacity: 1, scale: 1 }}
                            exit={{ opacity: 0, scale: 0.98 }}
                            transition={{ duration: 0.35 }}
                            src={currentSurface.image}
                            alt={currentSurface.name}
                            style={{
                                width: '100%',
                                height: '100%',
                                objectFit: 'cover',
                                display: 'block'
                            }}
                        />
                    </AnimatePresence>

                    {/* TOP LEFT SPECS BADGE */}
                    <div style={{
                        position: 'absolute',
                        top: '18px',
                        left: '18px',
                        background: 'rgba(15, 23, 42, 0.88)',
                        backdropFilter: 'blur(8px)',
                        padding: '12px 18px',
                        borderRadius: '14px',
                        border: '1px solid rgba(255,255,255,0.15)',
                        color: '#ffffff',
                        display: 'flex',
                        alignItems: 'center',
                        gap: '12px'
                    }}>
                        <div style={{ background: currentSurface.badgeColor, padding: '8px', borderRadius: '10px' }}>
                            <Sparkles size={18} color="#ffffff" />
                        </div>
                        <div>
                            <div style={{ fontSize: '0.92rem', fontWeight: 900 }}>{currentSurface.name}</div>
                            <div style={{ fontSize: '0.75rem', color: '#94a3b8' }}>{currentSurface.specs}</div>
                        </div>
                    </div>

                    {/* BOTTOM RIGHT ENGINE BADGE */}
                    <div style={{
                        position: 'absolute',
                        bottom: '18px',
                        right: '18px',
                        background: 'rgba(255, 255, 255, 0.96)',
                        backdropFilter: 'blur(8px)',
                        padding: '12px 18px',
                        borderRadius: '14px',
                        color: '#0f172a',
                        boxShadow: '0 10px 30px rgba(0,0,0,0.15)',
                        display: 'flex',
                        alignItems: 'center',
                        gap: '10px'
                    }}>
                        <CheckCircle2 size={22} color="#16a34a" />
                        <div>
                            <div style={{ fontSize: '0.9rem', fontWeight: 900 }}>Engine Mode: {currentSurface.tag}</div>
                            <div style={{ fontSize: '0.75rem', color: '#64748b' }}>Exact Physical Scale 1:1 Rendering</div>
                        </div>
                    </div>

                    {/* SLIDE INDICATOR DOTS */}
                    <div style={{
                        position: 'absolute',
                        bottom: '18px',
                        left: '50%',
                        transform: 'translateX(-50%)',
                        display: 'flex',
                        gap: '8px',
                        zIndex: 10,
                        background: 'rgba(15, 23, 42, 0.82)',
                        backdropFilter: 'blur(8px)',
                        padding: '6px 14px',
                        borderRadius: '20px',
                        border: '1px solid rgba(255,255,255,0.15)'
                    }}>
                        {HOME_SHOWCASE_SURFACES.map((_, idx) => (
                            <button
                                key={idx}
                                onClick={() => setCurrentIndex(idx)}
                                style={{
                                    width: idx === currentIndex ? '24px' : '8px',
                                    height: '8px',
                                    borderRadius: '4px',
                                    background: idx === currentIndex ? '#000F45' : 'rgba(255,255,255,0.4)',
                                    border: 'none',
                                    cursor: 'pointer',
                                    transition: 'all 0.3s ease'
                                }}
                            />
                        ))}
                    </div>

                    {/* PREVIOUS / NEXT ARROWS */}
                    <button
                        onClick={handlePrev}
                        style={{
                            position: 'absolute',
                            left: '18px',
                            top: '50%',
                            transform: 'translateY(-50%)',
                            width: '46px',
                            height: '46px',
                            borderRadius: '50%',
                            background: 'rgba(15, 23, 42, 0.85)',
                            backdropFilter: 'blur(8px)',
                            border: '1px solid rgba(255,255,255,0.2)',
                            color: '#ffffff',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            cursor: 'pointer',
                            zIndex: 10,
                            boxShadow: '0 4px 16px rgba(0,0,0,0.3)',
                            transition: 'transform 0.2s ease'
                        }}
                    >
                        <ChevronLeft size={24} />
                    </button>

                    <button
                        onClick={handleNext}
                        style={{
                            position: 'absolute',
                            right: '18px',
                            top: '50%',
                            transform: 'translateY(-50%)',
                            width: '46px',
                            height: '46px',
                            borderRadius: '50%',
                            background: 'rgba(15, 23, 42, 0.85)',
                            backdropFilter: 'blur(8px)',
                            border: '1px solid rgba(255,255,255,0.2)',
                            color: '#ffffff',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            cursor: 'pointer',
                            zIndex: 10,
                            boxShadow: '0 4px 16px rgba(0,0,0,0.3)',
                            transition: 'transform 0.2s ease'
                        }}
                    >
                        <ChevronRight size={24} />
                    </button>
                </div>
            </div>
        </div>
    );
};

const HomeView = () => {
    const [openFaqIndex, setOpenFaqIndex] = useState(null);
    const [logoImgError, setLogoImgError] = useState(false);

    const toggleFaq = (index) => {
        setOpenFaqIndex(openFaqIndex === index ? null : index);
    };

    return (
        <div className="marketing-page-root" style={{ background: '#ffffff', color: '#0f172a', minHeight: '100vh', fontFamily: '"DM Sans", "Inter", system-ui, sans-serif', overflowX: 'hidden' }}>
            <SEO
                title="Tileverz |  AI Surface & Room Visualizer Engine"
                description="Tileverz — AI-powered room visualization for wall, flooring, rug, paint, tiles, wallpaper, carpet, and more. Try free."
                keywords="Tileverz, tile visualizer, room visualizer, flooring, wall coverings, paint, rug, marble, hardwood"
            />

            {/* STICKY GLASS NAVIGATION */}
            <nav className="marketing-navbar" style={{
                padding: '14px 5%',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                flexWrap: 'wrap',
                gap: '12px',
                background: '#ffffff',
                borderBottom: '1px solid rgba(0,0,0,0.08)',
                position: 'sticky',
                top: 0,
                zIndex: 100,
            }}>
                <Link to="/" className="marketing-nav-logo" style={{ display: 'flex', alignItems: 'center', textDecoration: 'none', flexShrink: 0 }} aria-label="Tileverz Home">
                    {!logoImgError ? (
                        <div className="marketing-logo-container">
                            <img
                                src="/logo.png"
                                alt="Tileverz"
                                className="marketing-logo-img"
                                onError={() => setLogoImgError(true)}
                            />
                        </div>
                    ) : (
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                            <Box size={28} className="marketing-nav-logo-icon" color="currentColor" strokeWidth={2.3} style={{ color: 'var(--primary, #ef4444)' }} />
                            <span className="marketing-nav-logo-text" style={{ fontSize: '1.35rem', fontWeight: 900, letterSpacing: '-0.02em', display: 'flex', alignItems: 'center' }}>
                                <span className="logo-tile-text" style={{ color: '#0f172a' }}>Tile</span>
                                <span className="logo-verz-text" style={{ color: 'var(--primary, #ef4444)', fontWeight: 900 }}>verz</span>
                            </span>
                        </div>
                    )}
                </Link>
                <div style={{ display: 'flex', gap: '18px', alignItems: 'center', flexWrap: 'wrap', justifyContent: 'flex-end' }}>
                    <Link to="/features" style={{ color: '#475569', textDecoration: 'none', fontWeight: 700, fontSize: '0.88rem' }}>Features</Link>
                    <Link to="/contact" style={{ color: '#475569', textDecoration: 'none', fontWeight: 700, fontSize: '0.88rem' }}>Contact</Link>
                    <Link to="/login" style={{ color: '#475569', textDecoration: 'none', fontWeight: 700, fontSize: '0.88rem' }}>Login</Link>
                    <motion.div whileHover={{ scale: 1.03 }} whileTap={{ scale: 0.96 }}>
                        <Link to="/room-canvas" style={{
                            background: 'linear-gradient(135deg, #000F45 0%, #001a6e 100%)',
                            padding: '10px 22px',
                            borderRadius: '8px',
                            color: 'white',
                            textDecoration: 'none',
                            fontWeight: 800,
                            fontSize: '0.88rem',
                            letterSpacing: '0.02em',
                            boxShadow: '0 4px 14px rgba(0, 15, 69, 0.3)'
                        }}>
                            Get Started
                        </Link>
                    </motion.div>
                </div>
            </nav>

            {/* HERO - STRICTLY UNCHANGED 3D CANVAS HEADER WITH ORIGINAL LIGHT GLASS OVERLAY */}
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
                        maxWidth: '940px',
                        width: '100%',
                        margin: '0 auto',
                        padding: '32px 6%',
                        background: 'rgba(255, 255, 255, 0.72)',
                        backdropFilter: 'blur(10px)',
                        WebkitBackdropFilter: 'blur(10px)',
                        borderRadius: '20px',
                        boxShadow: '0 20px 60px rgba(15, 23, 42, 0.08)',
                        border: '1px solid rgba(255, 255, 255, 0.9)',
                        textAlign: 'center',
                        color: '#0f172a',
                        fontFamily: '"DM Sans", "Inter", system-ui, sans-serif',
                        fontWeight: '500',
                        fontSize: '1.1rem',
                        lineHeight: 1.6,
                    }}
                >
                    <motion.div
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '6px',
                            background: 'rgba(0, 15, 69, 0.06)',
                            border: '1px solid rgba(0, 15, 69, 0.15)',
                            padding: '6px 16px',
                            borderRadius: '20px',
                            color: '#000F45',
                            fontSize: '0.78rem',
                            fontWeight: 800,
                            letterSpacing: '0.12em',
                            textTransform: 'uppercase',
                            marginBottom: '16px'
                        }}
                    >
                        <Sparkles size={14} color="#000F45" /> AI Surface Visualization Engine
                    </motion.div>

                    <motion.h1
                        initial={{ opacity: 0, y: 24 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: 0.08 }}
                        style={{
                            fontSize: 'clamp(2.75rem, 6vw, 4rem)',
                            fontWeight: 900,
                            lineHeight: 1.08,
                            marginBottom: '20px',
                            letterSpacing: '-0.03em',
                            background: 'linear-gradient(135deg, #000F45 0%, #001a6e 50%, #0c2d82 100%)',
                            WebkitBackgroundClip: 'text',
                            WebkitTextFillColor: 'transparent',
                            backgroundClip: 'text'
                        }}
                    >
                        See It First.
                        <br />
                        <span style={{
                            background: 'linear-gradient(135deg, #000F45 0%, #001a6e 50%, #0c2d82 100%)',
                            WebkitBackgroundClip: 'text',
                            WebkitTextFillColor: 'transparent',
                            backgroundClip: 'text'
                        }}>
                            Build It Right.
                        </span>
                    </motion.h1>

                    <motion.p
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        transition={{ delay: 0.18 }}
                        style={{ fontSize: '1.12rem', color: '#475569', lineHeight: 1.65, marginBottom: '32px', maxWidth: '580px', margin: '0 auto 32px', fontWeight: '500' }}
                    >
                        Visualize floors, walls, and tiles in photorealistic 2D &amp; 3D before you buy. One platform built for retailers, designers, showrooms, and contractors.
                    </motion.p>

                    <motion.div
                        initial={{ opacity: 0, y: 8 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: 0.28 }}
                        style={{ display: 'flex', gap: '14px', justifyContent: 'center', flexWrap: 'wrap' }}
                    >
                        <motion.div whileHover={{ scale: 1.04 }} whileTap={{ scale: 0.96 }}>
                            <Link to="/room-canvas" style={{
                                background: 'linear-gradient(135deg, #000F45 0%, #001a6e 100%)',
                                color: 'white',
                                padding: '16px 32px',
                                borderRadius: '12px',
                                textDecoration: 'none',
                                fontWeight: 800,
                                fontSize: '1rem',
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: '10px',
                                letterSpacing: '0.02em',
                                boxShadow: '0 8px 24px rgba(0, 15, 69, 0.35)'
                            }}>
                                Try Visualizer Engine <ArrowRight size={20} strokeWidth={2.5} />
                            </Link>
                        </motion.div>
                        <motion.div whileHover={{ scale: 1.04 }} whileTap={{ scale: 0.96 }}>
                            <Link to="/contact" style={{
                                background: '#ffffff',
                                color: '#0f172a',
                                padding: '16px 32px',
                                borderRadius: '12px',
                                textDecoration: 'none',
                                fontWeight: 800,
                                fontSize: '1rem',
                                border: '2px solid #e2e8f0',
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: '8px',
                                boxShadow: '0 2px 8px rgba(0,0,0,0.04)'
                            }}>
                                Book Showroom Demo
                            </Link>
                        </motion.div>
                    </motion.div>
                </div>
            </header>

            {/* BRAND MARQUEE STRIP */}
            <section style={{ padding: '32px 5%', textAlign: 'center', background: '#f8fafc', borderBottom: '1px solid #e2e8f0' }}>
                <p style={{ fontSize: '0.72rem', fontWeight: 900, color: '#94a3b8', marginBottom: '14px', letterSpacing: '0.18em', textTransform: 'uppercase' }}>
                    Trusted by 100+ Leading Retailers, Brands &amp; Showrooms Globally
                </p>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '12px', justifyContent: 'center', alignItems: 'center', maxWidth: '1100px', margin: '0 auto' }}>
                    {TRUSTED_BRANDS.map((brand) => (
                        <motion.span
                            key={brand}
                            whileHover={{ y: -2, borderColor: '#000F45' }}
                            style={{
                                padding: '10px 22px',
                                background: '#ffffff',
                                border: '1px solid #cbd5e1',
                                borderRadius: '10px',
                                fontSize: '0.85rem',
                                fontWeight: 800,
                                color: '#334155',
                                boxShadow: '0 2px 6px rgba(0,0,0,0.02)',
                                cursor: 'default'
                            }}
                        >
                            {brand}
                        </motion.span>
                    ))}
                </div>
            </section>

            {/* SECTION 1: LIVE INTERACTIVE SURFACE SHOWCASE 2-SECOND CAROUSEL */}
            <section style={{ padding: '64px 5%', background: '#ffffff', borderBottom: '1px solid rgba(0,0,0,0.05)' }}>
                <div style={{ maxWidth: '1400px', margin: '0 auto' }}>
                    <div style={{ textAlign: 'center', marginBottom: '36px' }}>
                        <span style={{ fontSize: '0.75rem', fontWeight: 900, color: '#000F45', letterSpacing: '0.18em', textTransform: 'uppercase' }}>Interactive Visualizer Engine</span>
                        <h2 style={{ fontSize: 'clamp(1.75rem, 3.8vw, 2.5rem)', fontWeight: 900, marginTop: '4px', marginBottom: '10px', color: '#0f172a', letterSpacing: '-0.02em' }}>
                            Experience Real-Time Surface Visualization
                        </h2>
                        <p style={{ color: '#64748b', fontSize: '1rem', maxWidth: '580px', margin: '0 auto', lineHeight: 1.6 }}>
                            Auto-rotating every 2 seconds. Click any material tab or navigation arrows to inspect 3D surface renders live.
                        </p>
                    </div>

                    {/* 2-SECOND ROTATING CAROUSEL FRAME */}
                    <SurfaceShowcaseFrame />
                </div>
            </section>

            {/* SECTION 2: 4 CORE SURFACE TECHNOLOGY ENGINES */}
            <section style={{ padding: '64px 5%', background: '#fafafa', borderBottom: '1px solid rgba(0,0,0,0.05)' }}>
                <div style={{ maxWidth: '1400px', margin: '0 auto' }}>
                    <div style={{ textAlign: 'center', marginBottom: '40px' }}>
                        <span style={{ fontSize: '0.75rem', fontWeight: 900, color: '#000F45', letterSpacing: '0.18em', textTransform: 'uppercase' }}>Proprietary Technology</span>
                        <h2 style={{ fontSize: 'clamp(1.75rem, 3.8vw, 2.5rem)', fontWeight: 900, marginTop: '4px', marginBottom: '12px', color: '#0f172a', letterSpacing: '-0.02em' }}>
                            Powered by 4 Core Surface Engines
                        </h2>
                        <p style={{ color: '#64748b', fontSize: '1rem', maxWidth: '580px', margin: '0 auto', lineHeight: 1.6 }}>
                            Purpose-built hardware acceleration to replace physical samples and close deals faster.
                        </p>
                    </div>

                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: '24px' }}>
                        {CORE_ENGINES.map((engine) => {
                            const IconComp = engine.icon;
                            return (
                                <motion.div
                                    key={engine.number}
                                    whileHover={{ y: -6 }}
                                    transition={{ duration: 0.2 }}
                                    style={{
                                        background: '#ffffff',
                                        border: '1px solid #e2e8f0',
                                        borderRadius: '20px',
                                        overflow: 'hidden',
                                        boxShadow: '0 8px 24px rgba(0,0,0,0.04)',
                                        display: 'flex',
                                        flexDirection: 'column',
                                        justifyContent: 'space-between'
                                    }}
                                >
                                    <div>
                                        <div style={{ position: 'relative', height: '190px', overflow: 'hidden' }}>
                                            <img src={engine.image} alt={engine.imageAlt} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                                            <span style={{ position: 'absolute', top: '12px', left: '12px', background: 'rgba(15, 23, 42, 0.85)', backdropFilter: 'blur(6px)', color: '#ffffff', fontSize: '0.75rem', fontWeight: 900, padding: '4px 12px', borderRadius: '8px' }}>
                                                {engine.number}
                                            </span>
                                            <span style={{ position: 'absolute', top: '12px', right: '12px', background: 'rgba(0, 15, 69, 0.06)', border: '1px solid rgba(0, 15, 69, 0.15)', color: '#000F45', fontSize: '0.72rem', fontWeight: 800, padding: '4px 10px', borderRadius: '8px' }}>
                                                {engine.badge}
                                            </span>
                                        </div>

                                        <div style={{ padding: '24px' }}>
                                            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '10px' }}>
                                                <div style={{ width: '38px', height: '38px', borderRadius: '10px', background: 'rgba(0, 15, 69, 0.06)', color: '#000F45', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                                                    <IconComp size={20} />
                                                </div>
                                                <h3 style={{ fontSize: '1.15rem', fontWeight: 900, color: '#0f172a' }}>
                                                    {engine.title}
                                                </h3>
                                            </div>
                                            <p style={{ fontSize: '0.9rem', color: '#64748b', lineHeight: 1.55 }}>
                                                {engine.desc}
                                            </p>
                                        </div>
                                    </div>
                                </motion.div>
                            );
                        })}
                    </div>
                </div>
            </section>

            {/* SECTION 3: PRODUCT TYPES MATRIX - "ONE PLATFORM. 12+ SURFACE MATERIALS." */}
            <section style={{ padding: '64px 5%', background: '#ffffff', borderBottom: '1px solid rgba(0,0,0,0.05)' }}>
                <div style={{ maxWidth: '1400px', margin: '0 auto' }}>
                    <div style={{ textAlign: 'center', marginBottom: '32px' }}>
                        <span style={{ fontSize: '0.75rem', fontWeight: 900, color: '#000F45', letterSpacing: '0.18em', textTransform: 'uppercase' }}>Material Library</span>
                        <h2 style={{ fontSize: 'clamp(1.75rem, 3.5vw, 2.3rem)', fontWeight: 900, marginBottom: '10px', color: '#0f172a', letterSpacing: '-0.02em' }}>
                            One Platform. 12+ Surface Materials.
                        </h2>
                        <p style={{ color: '#64748b', fontSize: '0.98rem', maxWidth: '560px', margin: '0 auto', lineHeight: 1.6 }}>
                            Tiles, hardwood, marble, wallpaper, paints, and rugs — visualize any surface material instantly.
                        </p>
                    </div>

                    <div style={{
                        display: 'grid',
                        gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))',
                        gap: '28px',
                        alignItems: 'center'
                    }}>
                        <div style={{ borderRadius: '18px', overflow: 'hidden', boxShadow: '0 8px 30px rgba(0,0,0,0.06)', border: '1px solid #e2e8f0', maxHeight: '380px' }}>
                            <img src="/assets/home_product_grid.jpg" alt="Surface Material Mood Board" style={{ width: '100%', height: '380px', objectFit: 'cover', display: 'block' }} />
                        </div>

                        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(160px, 1fr))', gap: '10px' }}>
                            {PRODUCT_TYPES.map((p) => (
                                <motion.div
                                    key={p.name}
                                    whileHover={{ scale: 1.02, borderColor: '#000F45' }}
                                    style={{
                                        padding: '12px 14px',
                                        background: '#f8fafc',
                                        border: '1px solid #e2e8f0',
                                        borderRadius: '12px',
                                        textAlign: 'left',
                                        boxShadow: '0 2px 6px rgba(0,0,0,0.02)',
                                        cursor: 'pointer'
                                    }}
                                >
                                    <span style={{ fontSize: '0.65rem', fontWeight: 900, color: '#000F45', background: 'rgba(0, 15, 69, 0.06)', padding: '2px 6px', borderRadius: '4px', textTransform: 'uppercase' }}>
                                        {p.tag}
                                    </span>
                                    <div style={{ fontSize: '0.86rem', fontWeight: 800, color: '#0f172a', marginTop: '4px' }}>
                                        {p.name}
                                    </div>
                                    <div style={{ fontSize: '0.72rem', color: '#64748b', marginTop: '2px' }}>
                                        {p.desc}
                                    </div>
                                </motion.div>
                            ))}
                        </div>
                    </div>
                </div>
            </section>

            {/* SECTION 4: 3-STEP ARCHITECTURAL WORKFLOW */}
            <section style={{ padding: '64px 5%', background: '#fafafa', borderBottom: '1px solid rgba(0,0,0,0.05)' }}>
                <div style={{ maxWidth: '1400px', margin: '0 auto' }}>
                    <div style={{ textAlign: 'center', marginBottom: '36px' }}>
                        <span style={{ fontSize: '0.75rem', fontWeight: 900, color: '#000F45', letterSpacing: '0.18em', textTransform: 'uppercase' }}>Workflow</span>
                        <h2 style={{ fontSize: 'clamp(1.75rem, 3.5vw, 2.2rem)', fontWeight: 900, marginBottom: '10px', color: '#0f172a', letterSpacing: '-0.02em' }}>
                            From Room Photo to Final PDF Quote
                        </h2>
                        <p style={{ color: '#64748b', fontSize: '0.98rem', maxWidth: '520px', margin: '0 auto', lineHeight: 1.6 }}>
                            A seamless 3-step workflow engineered for sales teams and interior designers.
                        </p>
                    </div>

                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '24px' }}>
                        {STEPS.map((step, i) => (
                            <motion.div
                                key={step.title}
                                initial={{ opacity: 0, y: 20 }}
                                whileInView={{ opacity: 1, y: 0 }}
                                viewport={{ once: true }}
                                transition={{ delay: i * 0.1 }}
                                whileHover={{ y: -4 }}
                                style={{
                                    background: '#ffffff',
                                    borderRadius: '18px',
                                    border: '1px solid #e2e8f0',
                                    overflow: 'hidden',
                                    boxShadow: '0 4px 18px rgba(0,0,0,0.03)',
                                    display: 'flex',
                                    flexDirection: 'column',
                                    justifyContent: 'space-between'
                                }}
                            >
                                <div style={{ position: 'relative', height: '170px', overflow: 'hidden' }}>
                                    <img src={step.image} alt={step.title} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                                    <span style={{ position: 'absolute', top: '12px', right: '12px', background: 'rgba(15, 23, 42, 0.85)', backdropFilter: 'blur(6px)', color: '#ffffff', fontSize: '1rem', fontWeight: 900, padding: '4px 12px', borderRadius: '8px' }}>
                                        {step.number}
                                    </span>
                                </div>
                                <div style={{ padding: '20px' }}>
                                    <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '10px' }}>
                                        <div style={{ width: '36px', height: '36px', borderRadius: '10px', background: 'rgba(0, 15, 69, 0.06)', color: '#000F45', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                                            <step.icon size={20} strokeWidth={2} />
                                        </div>
                                        <h3 style={{ fontSize: '1.08rem', fontWeight: 900, color: '#0f172a' }}>{step.title}</h3>
                                    </div>
                                    <p style={{ color: '#64748b', fontSize: '0.88rem', lineHeight: 1.55 }}>{step.desc}</p>
                                </div>
                            </motion.div>
                        ))}
                    </div>
                </div>
            </section>

            {/* SECTION 5: INDUSTRY ROLES */}
            <section style={{ padding: '64px 5%', background: '#ffffff', borderBottom: '1px solid rgba(0,0,0,0.05)' }}>
                <div style={{ maxWidth: '1400px', margin: '0 auto' }}>
                    <div style={{ textAlign: 'center', marginBottom: '36px' }}>
                        <span style={{ fontSize: '0.75rem', fontWeight: 900, color: '#000F45', letterSpacing: '0.18em', textTransform: 'uppercase' }}>Built For Every Role</span>
                        <h2 style={{ fontSize: 'clamp(1.75rem, 3.5vw, 2.2rem)', fontWeight: 900, marginTop: '4px', marginBottom: '10px', color: '#0f172a', letterSpacing: '-0.02em' }}>
                            Tailored Solutions Across the Industry
                        </h2>
                    </div>

                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(250px, 1fr))', gap: '20px' }}>
                        {ROLES_DETAILED.map((r, i) => (
                            <motion.div
                                key={r.title}
                                initial={{ opacity: 0, y: 12 }}
                                whileInView={{ opacity: 1, y: 0 }}
                                viewport={{ once: true }}
                                transition={{ delay: i * 0.08 }}
                                whileHover={{ y: -4 }}
                                style={{ background: '#f8fafc', borderRadius: '18px', border: '1px solid #e2e8f0', overflow: 'hidden', boxShadow: '0 4px 16px rgba(0,0,0,0.03)', display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}
                            >
                                <div>
                                    <div style={{ position: 'relative', height: '145px', overflow: 'hidden' }}>
                                        <img src={r.image} alt={r.title} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                                        <span style={{ position: 'absolute', top: '10px', right: '10px', fontSize: '0.68rem', fontWeight: 800, color: '#ffffff', background: 'rgba(15, 23, 42, 0.85)', backdropFilter: 'blur(4px)', padding: '4px 10px', borderRadius: '6px' }}>
                                            {r.badge}
                                        </span>
                                    </div>
                                    <div style={{ padding: '18px' }}>
                                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '8px' }}>
                                            <div style={{ width: '32px', height: '32px', borderRadius: '8px', background: 'rgba(0, 15, 69, 0.06)', color: '#000F45', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                                                <r.icon size={16} strokeWidth={2} />
                                            </div>
                                            <h4 style={{ fontSize: '1.02rem', fontWeight: 900, color: '#0f172a' }}>{r.title}</h4>
                                        </div>
                                        <p style={{ fontSize: '0.85rem', color: '#64748b', lineHeight: 1.5 }}>{r.desc}</p>
                                    </div>
                                </div>
                                <div style={{ padding: '12px 18px', background: '#ffffff', borderTop: '1px solid #e2e8f0', fontSize: '0.85rem', fontWeight: 900, color: '#000F45' }}>
                                    Impact: {r.stats}
                                </div>
                            </motion.div>
                        ))}
                    </div>
                </div>
            </section>

            {/* SECTION 6: HARDWARE ACCELERATED PERFORMANCE BANNER */}
            <section style={{
                padding: '64px 5%',
                background: 'linear-gradient(135deg, #0f172a 0%, #1e293b 50%, #0f172a 100%)',
                borderTop: '1px solid rgba(255,255,255,0.06)',
            }}>
                <div style={{ maxWidth: '1000px', margin: '0 auto', textAlign: 'center' }}>
                    <span style={{ fontSize: '0.75rem', fontWeight: 900, color: '#f87171', letterSpacing: '0.2em', textTransform: 'uppercase' }}>Performance Specs</span>
                    <h2 style={{ fontSize: 'clamp(1.7rem, 3.8vw, 2.3rem)', fontWeight: 900, marginTop: '4px', marginBottom: '12px', color: '#ffffff', letterSpacing: '-0.02em', lineHeight: 1.2 }}>
                        Hardware Accelerated WebGL Surface Engine
                    </h2>
                    <p style={{ color: '#94a3b8', marginBottom: '28px', fontSize: '1rem', maxWidth: '520px', margin: '0 auto 28px', lineHeight: 1.6 }}>
                        Zero software installation required. Runs smoothly in any web browser or showroom touch screen tablet.
                    </p>
                    <motion.div whileHover={{ scale: 1.04 }} whileTap={{ scale: 0.96 }}>
                        <Link to="/room-canvas" style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', background: 'linear-gradient(135deg, #000F45 0%, #001a6e 100%)', color: 'white', padding: '14px 32px', borderRadius: '12px', textDecoration: 'none', fontWeight: 800, fontSize: '0.98rem', boxShadow: '0 8px 24px rgba(0, 15, 69, 0.4)' }}>
                            Try Visualizer Engine <ArrowRight size={18} strokeWidth={2.5} />
                        </Link>
                    </motion.div>

                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: '24px', textAlign: 'center', marginTop: '48px', paddingTop: '36px', borderTop: '1px solid rgba(255,255,255,0.1)' }}>
                        {[
                            { value: '100M+', label: 'Visualizations' },
                            { value: '60 FPS', label: 'WebGL Engine' },
                            { value: '0 MB', label: 'Download Required' },
                            { value: '1-Click', label: 'PDF Proposals' },
                        ].map((stat, i) => (
                            <div key={i}>
                                <div style={{ fontSize: 'clamp(1.5rem, 2.5vw, 2rem)', fontWeight: 900, color: '#ffffff', marginBottom: '4px', letterSpacing: '-0.02em' }}>{stat.value}</div>
                                <div style={{ fontSize: '0.82rem', color: '#94a3b8', fontWeight: 700 }}>{stat.label}</div>
                            </div>
                        ))}
                    </div>
                </div>
            </section>

            {/* SECTION 7: FREE TRIAL TRANSFORMATION CARD */}
            <section style={{ padding: '64px 5%', background: '#ffffff', borderTop: '1px solid rgba(0,0,0,0.05)' }}>
                <div style={{ maxWidth: '1100px', margin: '0 auto', display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: '48px', alignItems: 'center' }}>
                    <div>
                        <span style={{ fontSize: '0.75rem', fontWeight: 900, color: '#000F45', letterSpacing: '0.18em', textTransform: 'uppercase' }}>14-Day Free Trial</span>
                        <h2 style={{ fontSize: 'clamp(1.7rem, 3.5vw, 2.2rem)', fontWeight: 900, marginTop: '4px', marginBottom: '14px', color: '#0f172a', letterSpacing: '-0.02em', lineHeight: 1.2 }}>
                            Ready to Transform Your Showroom Sales?
                        </h2>
                        <p style={{ color: '#64748b', marginBottom: '24px', lineHeight: 1.65, fontSize: '1rem' }}>
                            Improve sales conversions and customer satisfaction with realistic 2D and 3D surface visualization. Start your free trial today.
                        </p>
                        <motion.div whileHover={{ scale: 1.04 }} whileTap={{ scale: 0.96 }} style={{ display: 'inline-block' }}>
                            <Link to="/room-canvas" style={{ background: 'linear-gradient(135deg, #000F45 0%, #001a6e 100%)', color: 'white', padding: '15px 30px', borderRadius: '12px', textDecoration: 'none', fontWeight: 800, fontSize: '0.98rem', display: 'inline-flex', alignItems: 'center', gap: '8px', boxShadow: '0 6px 20px rgba(0, 15, 69, 0.35)' }}>
                                Get Started <ArrowRight size={18} strokeWidth={2.5} />
                            </Link>
                        </motion.div>
                    </div>
                    <div style={{ borderRadius: '18px', overflow: 'hidden', boxShadow: '0 12px 30px rgba(0,0,0,0.1)', border: '1px solid #e2e8f0', maxHeight: '360px' }}>
                        <img src="/assets/home_hero_showcase.jpg" alt="Tileverz Architectural Visualizer Demo" style={{ width: '100%', height: '360px', objectFit: 'cover', display: 'block' }} loading="lazy" />
                    </div>
                </div>
            </section>

            {/* SECTION 8: TESTIMONIALS */}
            <section style={{ padding: '64px 5%', background: '#fafafa', borderTop: '1px solid rgba(0,0,0,0.05)' }}>
                <div style={{ maxWidth: '1200px', margin: '0 auto' }}>
                    <div style={{ textAlign: 'center', marginBottom: '36px' }}>
                        <span style={{ fontSize: '0.75rem', fontWeight: 900, color: '#000F45', letterSpacing: '0.18em', textTransform: 'uppercase' }}>Testimonials</span>
                        <h2 style={{ fontSize: 'clamp(1.75rem, 3.5vw, 2.1rem)', fontWeight: 900, marginTop: '4px', marginBottom: '10px', color: '#0f172a', letterSpacing: '-0.02em' }}>What Our Showroom Partners Say</h2>
                        <p style={{ color: '#64748b', fontSize: '0.95rem', lineHeight: 1.6 }}>Retailers, designers, and showrooms trust Tileverz.</p>
                    </div>

                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '24px' }}>
                        {TESTIMONIALS.map((t, i) => (
                            <motion.div
                                key={t.name}
                                initial={{ opacity: 0, y: 16 }}
                                whileInView={{ opacity: 1, y: 0 }}
                                viewport={{ once: true }}
                                transition={{ delay: i * 0.1 }}
                                whileHover={{ y: -4 }}
                                style={{ background: '#ffffff', padding: '28px', borderRadius: '18px', border: '1px solid #e2e8f0', boxShadow: '0 4px 16px rgba(0,0,0,0.03)', display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}
                            >
                                <div>
                                    <div style={{ display: 'flex', gap: '4px', marginBottom: '14px' }}>
                                        {[...Array(t.rating)].map((_, idx) => (
                                            <Star key={idx} size={16} fill="#f59e0b" color="#f59e0b" />
                                        ))}
                                    </div>
                                    <p style={{ fontSize: '0.95rem', color: '#334155', lineHeight: 1.6, marginBottom: '20px', fontStyle: 'italic' }}>
                                        "{t.quote}"
                                    </p>
                                </div>
                                <div>
                                    <p style={{ fontSize: '0.95rem', fontWeight: 900, color: '#0f172a' }}>{t.name}</p>
                                    <p style={{ fontSize: '0.82rem', color: '#64748b', fontWeight: '600' }}>{t.role}</p>
                                </div>
                            </motion.div>
                        ))}
                    </div>
                </div>
            </section>

            {/* SECTION 9: FREQUENTLY ASKED QUESTIONS */}
            <section style={{ padding: '64px 5%', background: '#ffffff', borderTop: '1px solid rgba(0,0,0,0.05)' }}>
                <div style={{ maxWidth: '920px', margin: '0 auto' }}>
                    <div style={{ textAlign: 'center', marginBottom: '32px' }}>
                        <span style={{ fontSize: '0.75rem', fontWeight: 900, color: '#000F45', letterSpacing: '0.18em', textTransform: 'uppercase' }}>Support</span>
                        <h2 style={{ fontSize: 'clamp(1.75rem, 3.5vw, 2.1rem)', fontWeight: 900, marginTop: '4px', marginBottom: '10px', color: '#0f172a', letterSpacing: '-0.02em' }}>Frequently Asked Questions</h2>
                        <p style={{ color: '#64748b', fontSize: '0.95rem', lineHeight: 1.6 }}>Quick answers about Tileverz room visualizer.</p>
                    </div>

                    <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                        {FAQ_ITEMS.map((faq, i) => {
                            const isOpen = openFaqIndex === i;
                            return (
                                <div
                                    key={i}
                                    style={{
                                        border: '1px solid #e2e8f0',
                                        borderRadius: '14px',
                                        background: isOpen ? 'rgba(0, 15, 69, 0.04)' : '#f8fafc',
                                        overflow: 'hidden'
                                    }}
                                >
                                    <button
                                        onClick={() => toggleFaq(i)}
                                        style={{
                                            width: '100%',
                                            display: 'flex',
                                            justifyContent: 'space-between',
                                            alignItems: 'center',
                                            padding: '16px 22px',
                                            background: 'none',
                                            border: 'none',
                                            cursor: 'pointer',
                                            textAlign: 'left',
                                            fontSize: '0.98rem',
                                            fontWeight: 800,
                                            color: '#0f172a'
                                        }}
                                    >
                                        <span>{faq.q}</span>
                                        <ChevronDown
                                            size={18}
                                            color={isOpen ? '#000F45' : '#64748b'}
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
                                                    padding: '0 22px 16px',
                                                    color: '#475569',
                                                    fontSize: '0.9rem',
                                                    lineHeight: 1.6,
                                                    borderTop: '1px solid rgba(0, 15, 69, 0.08)',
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

            {/* SECTION 10: FINAL CTA BANNER */}
            <section style={{ padding: '64px 5%', background: 'linear-gradient(135deg, #000F45 0%, #001a6e 100%)', textAlign: 'center', position: 'relative', overflow: 'hidden' }}>
                <div style={{ maxWidth: '640px', margin: '0 auto', position: 'relative', zIndex: 1 }}>
                    <h2 style={{ fontSize: 'clamp(1.6rem, 3.5vw, 2.2rem)', fontWeight: 900, marginBottom: '14px', color: '#ffffff', letterSpacing: '-0.02em', lineHeight: 1.25 }}>
                        Ready to Upgrade Your Wall &amp; Flooring Experience?
                    </h2>
                    <p style={{ color: 'rgba(255,255,255,0.92)', marginBottom: '28px', fontSize: '1rem', lineHeight: 1.6 }}>
                        Join thousands of retailers, manufacturers, and interior designers. Start your free trial today.
                    </p>
                    <motion.div whileHover={{ scale: 1.04 }} whileTap={{ scale: 0.96 }} style={{ display: 'inline-block' }}>
                        <Link to="/room-canvas" style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', background: '#ffffff', color: '#000F45', padding: '15px 34px', borderRadius: '12px', textDecoration: 'none', fontWeight: 900, fontSize: '0.98rem', letterSpacing: '0.02em', boxShadow: '0 8px 24px rgba(0, 15, 69, 0.25)' }}>
                            Get Started <ArrowRight size={18} strokeWidth={2.5} />
                        </Link>
                    </motion.div>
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

export default HomeView;
