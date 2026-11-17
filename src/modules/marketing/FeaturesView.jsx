import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
    Box,
    Upload,
    Palette,
    Share2,
    Store,
    Factory,
    PenTool,
    CheckCircle2,
    Sparkles,
    Layers,
    Cpu,
    FileText,
    Sliders,
    LayoutGrid,
    Zap,
    ShieldCheck,
    ChevronDown,
    ArrowRight,
    Eye,
    Grid3X3,
    Maximize2,
    RefreshCw,
    Ruler,
    DollarSign,
    Check,
    X,
    Building2,
    Sparkle
} from 'lucide-react';
import SEO from '../../components/SEO';
import { useApp } from '../../context/AppContext';

// --- DATA STRUCTURES ---

const PLAYGROUND_TEXTURES = [
    {
        id: 'marble',
        name: 'Calacatta Gold Marble',
        type: 'Marble',
        bg: 'linear-gradient(135deg, #f8fafc 0%, #e2e8f0 50%, #cbd5e1 100%)',
        accentColor: '#94a3b8',
        borderTone: '#cbd5e1'
    },
    {
        id: 'oak',
        name: 'French Heritage Oak',
        type: 'Hardwood',
        bg: 'linear-gradient(135deg, #d97706 0%, #b45309 50%, #78350f 100%)',
        accentColor: '#fbbf24',
        borderTone: '#b45309'
    },
    {
        id: 'zellige',
        name: 'Emerald Zellige Tile',
        type: 'Ceramic',
        bg: 'linear-gradient(135deg, #065f46 0%, #047857 50%, #10b981 100%)',
        accentColor: '#34d399',
        borderTone: '#047857'
    },
    {
        id: 'terrazzo',
        name: 'Venetian Terrazzo',
        type: 'Composite',
        bg: 'linear-gradient(135deg, #e0f2fe 0%, #bae6fd 50%, #38bdf8 100%)',
        accentColor: '#0284c7',
        borderTone: '#7dd3fc'
    },
    {
        id: 'slate',
        name: 'Dark Slate Concrete',
        type: 'Stone',
        bg: 'linear-gradient(135deg, #334155 0%, #1e293b 50%, #0f172a 100%)',
        accentColor: '#94a3b8',
        borderTone: '#334155'
    }
];

const PLAYGROUND_PATTERNS = [
    { id: 'straight', name: 'Straight Grid', icon: LayoutGrid },
    { id: 'herringbone', name: 'Herringbone', icon: Grid3X3 },
    { id: 'diagonal', name: 'Diagonal 45°', icon: Sliders },
    { id: 'chevron', name: 'Chevron V-Lay', icon: Sparkles }
];

const PLAYGROUND_GROUTS = [
    { id: 'white', name: 'Pure White', hex: '#ffffff', border: '#cbd5e1' },
    { id: 'taupe', name: 'Warm Taupe', hex: '#d4d4d8', border: '#a1a1aa' },
    { id: 'charcoal', name: 'Dark Charcoal', hex: '#334155', border: '#1e293b' },
    { id: 'brass', name: 'Brass Gold', hex: '#d97706', border: '#b45309' }
];

const FEATURE_CATEGORIES = [
    {
        id: 'ai-3d',
        tabLabel: 'AI & 3D Visualization',
        icon: Sparkles,
        title: 'Photorealistic 3D Room Engine',
        image: '/assets/feature_ai_segmentation.jpg',
        imageAlt: 'AI Room Surface Recognition & Segmentation',
        description: 'Transform 2D room photos into interactive 3D spaces with automated floor & wall surface recognition.',
        features: [
            {
                title: 'AI Perspective & Surface Segmentation',
                desc: 'Upload any smartphone photo. Intelligent detection automatically isolates floor, wall, and backsplash zones.',
                icon: Cpu,
                tag: '99.2% Accuracy'
            },
            {
                title: 'Real-time Ambient Lighting & Reflections',
                desc: 'Dynamic PBR rendering simulates sunlight, spotlights, and specular reflections on gloss or matte tiles.',
                icon: Eye,
                tag: '60 FPS WebGL'
            },
            {
                title: 'Multi-Surface Concurrent Layering',
                desc: 'Apply accent tiles to a feature wall while configuring hardwood or marble on floors simultaneously.',
                icon: Layers,
                tag: 'Multi-Zone'
            },
            {
                title: 'Dual 2D Floor Plan & 3D Walkthrough',
                desc: 'Seamlessly toggle between top-down dimensional CAD views and immersive 3D presentation views.',
                icon: Maximize2,
                tag: '2D & 3D'
            }
        ]
    },
    {
        id: 'catalog-custom',
        tabLabel: 'Catalog & Pattern Engine',
        icon: Palette,
        title: 'Infinite Pattern & Texture Customization',
        image: '/assets/feature_pattern_herringbone.jpg',
        imageAlt: 'Photorealistic Herringbone Tile & Hardwood Pattern',
        description: 'Complete freedom to adjust grout widths, tile orientations, pattern styles, and real-world dimensions.',
        features: [
            {
                title: 'High-Res Seamless Texture Tiling',
                desc: 'Upload high-resolution PNG/JPG textures. Advanced edge-blending ensures smooth, zero-repetition tiling.',
                icon: Upload,
                tag: 'Custom Uploads'
            },
            {
                title: 'Dynamic Grout Tone & Joint Width',
                desc: 'Adjust joint spacing from 1mm fine seams to 10mm wide grout lines with custom color matching.',
                icon: Sliders,
                tag: 'Real-Time Tuning'
            },
            {
                title: '12+ Surface Pattern Presets',
                desc: 'Switch between Straight, Staggered, Herringbone, Chevron, Hexagon, and Modular tile layouts.',
                icon: LayoutGrid,
                tag: '1-Click Switch'
            },
            {
                title: 'Precise Scale & Degree Rotation',
                desc: 'Rotate patterns 0°–360° and specify exact physical tile dimensions (e.g. 600x1200mm, 300x300mm).',
                icon: RefreshCw,
                tag: 'Physical Scale'
            }
        ]
    },
    {
        id: 'sales-quoting',
        tabLabel: 'Showroom & Sales Tools',
        icon: FileText,
        title: 'Close Sales Faster in Showrooms',
        image: '/assets/feature_showroom_quoting.jpg',
        imageAlt: 'Luxury Tile Showroom with iPad Visualizer App',
        description: 'Empower sales reps to present options, calculate exact square footage, and generate instant PDF quotes.',
        features: [
            {
                title: 'Automatic Area & Tile BOM Calculation',
                desc: 'Instantly calculate square feet/meters, tile count, box count, and recommended waste allowance.',
                icon: Ruler,
                tag: 'Exact Estimates'
            },
            {
                title: 'Side-by-Side Split View Comparison',
                desc: 'Compare two room concepts side-by-side on screen to help undecided clients make quick decisions.',
                icon: Grid3X3,
                tag: 'Split View'
            },
            {
                title: '1-Click PDF Proposal Generator',
                desc: 'Export polished PDF quotes with showroom logo, room render, itemized breakdown, and cost.',
                icon: DollarSign,
                tag: 'Client Ready'
            },
            {
                title: 'Custom Brand White-Labeling',
                desc: 'Embed Tileverz on your website or showroom tablets with custom brand colors, logos, and domain.',
                icon: ShieldCheck,
                tag: 'White-Label'
            }
        ]
    },
    {
        id: 'enterprise-tech',
        tabLabel: 'Enterprise & Performance',
        icon: Zap,
        title: 'Cloud-Native Hardware Acceleration',
        image: '/assets/feature_3d_walkthrough.jpg',
        imageAlt: 'High-end 3D Architectural Kitchen Render',
        description: 'Built for extreme speed, enterprise security, and seamless cross-platform browser support.',
        features: [
            {
                title: 'Browser Native WebGL Engine',
                desc: 'No heavy software downloads or high-end graphics cards required. Runs smoothly in web browsers.',
                icon: Zap,
                tag: 'Zero Install'
            },
            {
                title: 'ERP & Catalog API Integration',
                desc: 'Sync product stock levels, SKUs, pricing, and new inventory seamlessly with your databases.',
                icon: Cpu,
                tag: 'REST API'
            },
            {
                title: 'Touch & Tablet Optimized UI',
                desc: 'Designed for iPad, Android tablets, and interactive showroom touch kiosks with gesture navigation.',
                icon: Store,
                tag: 'Tablet Ready'
            },
            {
                title: '4K High-Res Render Export',
                desc: 'Generate crystal-clear 4K visual snapshots for catalog printing, marketing, and portfolio decks.',
                icon: Sparkle,
                tag: '4K Renders'
            }
        ]
    }
];

const WORKFLOW_STEPS = [
    {
        step: '01',
        title: 'Upload Photo or Pick Preset',
        desc: 'Snap a room photo on mobile or choose from our library of 2D photo presets and 3D architectural rooms.',
        image: '/assets/workflow_step1_upload.jpg',
        imageAlt: 'Smartphone Room Photo Capture with AI Grid',
        icon: Upload,
        accent: '#000F45'
    },
    {
        step: '02',
        title: 'Apply Products & Customize',
        desc: 'Select tiles, hardwood, marble, or wallpaper. Adjust layout patterns, grout tone, and scale in real time.',
        image: '/assets/workflow_step2_customize.jpg',
        imageAlt: 'Tablet UI Customizing Tile Patterns & Grout Tone',
        icon: Palette,
        accent: '#001a6e'
    },
    {
        step: '03',
        title: 'Estimate & Export Proposal',
        desc: 'Review automatic square-footage estimates, side-by-side design options, and export professional PDF quotes.',
        image: '/assets/workflow_step3_export.jpg',
        imageAlt: 'Exported Client Proposal PDF Quote on Tablet',
        icon: Share2,
        accent: '#1e3a8a'
    }
];

const USE_CASES_DETAILED = [
    {
        title: 'For Retailers & Showrooms',
        badge: 'Retail & POS',
        image: '/assets/role_retailers.jpg',
        imageAlt: 'Luxury Tile Showroom Interactive Kiosk',
        desc: 'Speed up customer decision-making at checkout. Allow buyers to visualize products in realistic home environments.',
        icon: Store,
        stats: '+45% Sales Conversion',
        bullets: ['Reduce physical sample requests', 'Instant checkout BOM calculation', 'Tablet touch screen visualizer']
    },
    {
        title: 'For Manufacturers & Brands',
        badge: 'Manufacturing',
        image: '/assets/role_manufacturers.jpg',
        imageAlt: 'Tile Manufacturer Exhibition Hall',
        desc: 'Distribute your digital product catalog to thousands of retail distributors with custom brand white-labeling.',
        icon: Factory,
        stats: '10x Catalog Reach',
        bullets: ['Seamless API inventory sync', 'High-res texture management', 'Global distributor analytics']
    },
    {
        title: 'For Interior Designers & Architects',
        badge: 'Design Studios',
        image: '/assets/role_designers.jpg',
        imageAlt: 'Interior Designer Desk with 3D Room Render',
        desc: 'Impress clients during mood-board reviews with real-time 3D room transformations and accurate material quotes.',
        icon: PenTool,
        stats: '3x Faster Sign-offs',
        bullets: ['Dual 2D CAD / 3D walkthrough', '4K image rendering export', 'Custom material mixing']
    },
    {
        title: 'For Commercial Contractors',
        badge: 'Contractors',
        image: '/assets/role_contractors.jpg',
        imageAlt: 'Commercial Construction Manager with Tablet BOM',
        desc: 'Eliminate material ordering mistakes with exact tile count, box count, and waste ratio automation.',
        icon: Building2,
        stats: '-60% Sample Waste',
        bullets: ['Automated square footage math', 'Branded PDF client quotes', 'Multi-room project management']
    }
];

const COMPARISON_ITEMS = [
    { feature: 'Photorealistic 3D Room Rendering', tileverz: true, traditional: false, basic2d: false },
    { feature: 'Real-Time Pattern Switching (Herringbone, Chevron, etc.)', tileverz: true, traditional: false, basic2d: true },
    { feature: 'Instant Grout Width & Color Adjuster', tileverz: true, traditional: false, basic2d: false },
    { feature: 'AI Automatic Floor & Wall Segmentation', tileverz: true, traditional: false, basic2d: false },
    { feature: 'Automatic Tile Box & Square Footage Calculator', tileverz: true, traditional: false, basic2d: true },
    { feature: '1-Click Branded PDF Proposal Export', tileverz: true, traditional: false, basic2d: false },
    { feature: 'Zero Installation (Runs in Browser / iPad)', tileverz: true, traditional: true, basic2d: true },
    { feature: 'Custom White-Label Showroom Branding', tileverz: true, traditional: false, basic2d: false }
];

const FAQ_LIST = [
    {
        q: 'Do I need special 3D modeling skills or CAD software?',
        a: 'Not at all! Tileverz is designed to be completely intuitive. Simply upload a photo or pick a room template, click on any surface, and choose a product.'
    },
    {
        q: 'Can I upload my own custom tile and flooring textures?',
        a: 'Yes. You can upload high-resolution PNG, JPG, or WebP images of your tiles, planks, wallpapers, or paints and set physical dimensions.'
    },
    {
        q: 'Does Tileverz work on iPads, tablets, and showroom touch screens?',
        a: 'Yes! Tileverz is built with WebGL & HTML5 to run smoothly on iPads, Android tablets, touch kiosks, and laptops.'
    },
    {
        q: 'How does the automatic tile area & BOM calculation work?',
        a: 'Tileverz calculates exact square footage/meters, required tile count, factors in your custom waste percentage (e.g. 10%), and outputs box counts.'
    },
    {
        q: 'Can I customize the visualizer with my showroom logo and branding?',
        a: 'Yes, enterprise plans include full white-label support with custom logos, theme colors, and domain embedding.'
    }
];

// --- MAIN COMPONENT ---

const FeaturesView = () => {
    const { settings } = useApp();
    const isDark = settings?.theme === 'dark';

    const [selectedTexture, setSelectedTexture] = useState(PLAYGROUND_TEXTURES[0]);
    const [selectedPattern, setSelectedPattern] = useState(PLAYGROUND_PATTERNS[1]);
    const [selectedGrout, setSelectedGrout] = useState(PLAYGROUND_GROUTS[0]);
    const [groutWidth, setGroutWidth] = useState(3);
    const [activeTabId, setActiveTabId] = useState('ai-3d');
    const [openFaqIndex, setOpenFaqIndex] = useState(null);

    const toggleFaq = (index) => {
        setOpenFaqIndex(openFaqIndex === index ? null : index);
    };

    const activeCategory = FEATURE_CATEGORIES.find((c) => c.id === activeTabId) || FEATURE_CATEGORIES[0];

    return (
        <div className="marketing-page-root" style={{ background: isDark ? '#090d16' : '#ffffff', color: isDark ? '#f8fafc' : '#0f172a', minHeight: '100vh', fontFamily: '"DM Sans", "Inter", system-ui, sans-serif', overflowX: 'hidden' }}>
            <SEO
                title="Features | Tileverz - 2D & 3D Surface Visualization Engine"
                description="Explore Tileverz features: AI room segmentation, 3D photorealistic rendering, real-time tile pattern generator, grout tuner, and instant PDF quoting."
                keywords="tile visualizer features, 3D flooring software, herringbone pattern generator, grout color customizer, room rendering, Tileverz"
            />

            {/* STICKY GLASS NAVIGATION - FULLY RESPONSIVE */}
            <nav className="marketing-navbar" style={{
                padding: '12px 5%',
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

                <div style={{ display: 'flex', gap: '14px', alignItems: 'center', flexWrap: 'wrap' }}>
                    <Link to="/" style={{ color: isDark ? '#94a3b8' : '#475569', textDecoration: 'none', fontWeight: 700, fontSize: '0.88rem' }}>Home</Link>
                    <Link to="/features" style={{ color: isDark ? '#38bdf8' : '#000F45', textDecoration: 'none', fontWeight: 900, fontSize: '0.88rem', borderBottom: `2px solid ${isDark ? '#38bdf8' : '#000F45'}`, paddingBottom: '2px' }}>Features</Link>
                    <Link to="/contact" style={{ color: isDark ? '#94a3b8' : '#475569', textDecoration: 'none', fontWeight: 700, fontSize: '0.88rem' }}>Contact</Link>
                    <Link to="/login" style={{ color: isDark ? '#94a3b8' : '#475569', textDecoration: 'none', fontWeight: 700, fontSize: '0.88rem' }}>Login</Link>
                    <Link to="/room-canvas" style={{
                        background: 'linear-gradient(135deg, #000F45 0%, #001a6e 100%)',
                        padding: '8px 18px',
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
                </div>
            </nav>

            {/* HERO SECTION - FLUID RESPONSIVE GRID */}
            <header style={{
                position: 'relative',
                padding: '36px 5% 44px',
                background: isDark
                    ? 'radial-gradient(ellipse at 80% 20%, rgba(0, 15, 69, 0.45) 0%, transparent 60%), linear-gradient(180deg, #090d16 0%, #0d1322 100%)'
                    : 'radial-gradient(ellipse at 80% 20%, rgba(0, 15, 69, 0.04) 0%, transparent 60%), linear-gradient(180deg, #ffffff 0%, #f8fafc 100%)',
                borderBottom: isDark ? '1px solid #1e293b' : '1px solid rgba(0,0,0,0.05)'
            }}>
                <div style={{
                    maxWidth: '1400px',
                    margin: '0 auto',
                    display: 'grid',
                    gridTemplateColumns: 'repeat(auto-fit, minmax(290px, 1fr))',
                    gap: '32px',
                    alignItems: 'center'
                }}>
                    {/* LEFT COLUMN */}
                    <div style={{ textAlign: 'left' }}>
                        <motion.div
                            initial={{ opacity: 0, y: 10 }}
                            animate={{ opacity: 1, y: 0 }}
                            style={{
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: '6px',
                                background: isDark ? 'rgba(56, 189, 248, 0.12)' : 'rgba(0, 15, 69, 0.05)',
                                border: isDark ? '1px solid rgba(56, 189, 248, 0.3)' : '1px solid rgba(0, 15, 69, 0.15)',
                                padding: '5px 12px',
                                borderRadius: '16px',
                                color: isDark ? '#38bdf8' : '#000F45',
                                fontSize: '0.75rem',
                                fontWeight: 800,
                                letterSpacing: '0.08em',
                                textTransform: 'uppercase',
                                marginBottom: '14px'
                            }}
                        >
                            <Sparkles size={14} /> Surface Visualization Engine
                        </motion.div>

                        <motion.h1
                            initial={{ opacity: 0, y: 14 }}
                            animate={{ opacity: 1, y: 0 }}
                            transition={{ delay: 0.06 }}
                            style={{
                                fontSize: 'clamp(2rem, 4.5vw, 3.4rem)',
                                fontWeight: 900,
                                lineHeight: 1.12,
                                letterSpacing: '-0.03em',
                                color: isDark ? '#f8fafc' : '#0f172a',
                                marginBottom: '14px'
                            }}
                        >
                            Everything You Need to Visualize, <br style={{ display: 'var(--mobile-hide, block)' }} />
                            <span style={{
                                background: isDark
                                    ? 'linear-gradient(135deg, #60a5fa 0%, #93c5fd 50%, #38bdf8 100%)'
                                    : 'linear-gradient(135deg, #000F45 0%, #001a6e 50%, #1e40af 100%)',
                                WebkitBackgroundClip: 'text',
                                WebkitTextFillColor: 'transparent',
                                backgroundClip: 'text'
                            }}>
                                Customize &amp; Sell Surfaces Faster
                            </span>
                        </motion.h1>

                        <motion.p
                            initial={{ opacity: 0, y: 12 }}
                            animate={{ opacity: 1, y: 0 }}
                            transition={{ delay: 0.12 }}
                            style={{
                                fontSize: '1rem',
                                color: isDark ? '#94a3b8' : '#475569',
                                lineHeight: 1.6,
                                maxWidth: '580px',
                                marginBottom: '24px',
                                fontWeight: 500
                            }}
                        >
                            From AI perspective detection to real-time herringbone pattern tuning and instant client PDF proposals — explore the full feature suite built for modern surface sales.
                        </motion.p>

                        <motion.div
                            initial={{ opacity: 0, y: 10 }}
                            animate={{ opacity: 1, y: 0 }}
                            transition={{ delay: 0.18 }}
                            style={{ display: 'flex', gap: '12px', flexWrap: 'wrap', marginBottom: '28px' }}
                        >
                            <Link to="/room-canvas" style={{
                                background: 'linear-gradient(135deg, #000F45 0%, #001a6e 100%)',
                                color: 'white',
                                padding: '13px 26px',
                                borderRadius: '10px',
                                textDecoration: 'none',
                                fontWeight: 800,
                                fontSize: '0.92rem',
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: '8px',
                                boxShadow: '0 6px 20px rgba(0, 15, 69, 0.28)'
                            }}>
                                Launch Visualizer App <ArrowRight size={18} />
                            </Link>
                            <a href="#playground" style={{
                                background: isDark ? '#1e293b' : '#ffffff',
                                color: isDark ? '#f8fafc' : '#0f172a',
                                padding: '13px 22px',
                                borderRadius: '10px',
                                textDecoration: 'none',
                                fontWeight: 800,
                                fontSize: '0.92rem',
                                border: isDark ? '1.5px solid #334155' : '1.5px solid #e2e8f0',
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: '6px'
                            }}>
                                Try Live Playground
                            </a>
                        </motion.div>

                        <div style={{ display: 'flex', gap: '20px', flexWrap: 'wrap', borderTop: isDark ? '1px solid #1e293b' : '1px solid #e2e8f0', paddingTop: '16px' }}>
                            <div>
                                <div style={{ fontSize: '1.25rem', fontWeight: 900, color: isDark ? '#f8fafc' : '#0f172a' }}>60 FPS</div>
                                <div style={{ fontSize: '0.75rem', color: isDark ? '#94a3b8' : '#64748b', fontWeight: 700 }}>WebGL Engine</div>
                            </div>
                            <div>
                                <div style={{ fontSize: '1.25rem', fontWeight: 900, color: isDark ? '#38bdf8' : '#000F45' }}>99.2%</div>
                                <div style={{ fontSize: '0.75rem', color: isDark ? '#94a3b8' : '#64748b', fontWeight: 700 }}>AI Accuracy</div>
                            </div>
                            <div>
                                <div style={{ fontSize: '1.25rem', fontWeight: 900, color: isDark ? '#f8fafc' : '#0f172a' }}>1-Click</div>
                                <div style={{ fontSize: '0.75rem', color: isDark ? '#94a3b8' : '#64748b', fontWeight: 700 }}>Client Quotes</div>
                            </div>
                        </div>
                    </div>

                    {/* RIGHT COLUMN - HERO IMAGE MOCKUP */}
                    <motion.div
                        initial={{ opacity: 0, scale: 0.98, y: 20 }}
                        animate={{ opacity: 1, scale: 1, y: 0 }}
                        transition={{ delay: 0.24, duration: 0.4 }}
                        style={{
                            position: 'relative',
                            borderRadius: '16px',
                            overflow: 'hidden',
                            boxShadow: '0 16px 40px rgba(15, 23, 42, 0.14)',
                            border: '1px solid rgba(0, 0, 0, 0.1)',
                            background: '#0f172a',
                            width: '100%'
                        }}
                    >
                        <div style={{
                            background: '#1e293b',
                            padding: '8px 14px',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            borderBottom: '1px solid rgba(255,255,255,0.08)'
                        }}>
                            <div style={{ display: 'flex', gap: '5px' }}>
                                <span style={{ width: '9px', height: '9px', borderRadius: '50%', background: '#ef4444' }} />
                                <span style={{ width: '9px', height: '9px', borderRadius: '50%', background: '#f59e0b' }} />
                                <span style={{ width: '9px', height: '9px', borderRadius: '50%', background: '#10b981' }} />
                            </div>
                            <div style={{
                                background: 'rgba(255,255,255,0.08)',
                                color: '#94a3b8',
                                padding: '2px 14px',
                                borderRadius: '6px',
                                fontSize: '0.75rem',
                                fontWeight: 600
                            }}>
                                tileverz.com/visualizer-3d
                            </div>
                            <div style={{ fontSize: '0.7rem', fontWeight: 800, color: '#10b981', display: 'flex', alignItems: 'center', gap: '4px' }}>
                                <span style={{ width: '5px', height: '5px', borderRadius: '50%', background: '#10b981' }} /> 60 FPS WebGL
                            </div>
                        </div>

                        <div style={{ position: 'relative', overflow: 'hidden', width: '100%', height: 'clamp(240px, 45vh, 420px)' }}>
                            <img
                                src="/assets/feature_hero_preview.jpg"
                                alt="Tileverz 3D Room Surface Visualizer Engine"
                                style={{
                                    width: '100%',
                                    height: '100%',
                                    objectFit: 'cover',
                                    display: 'block'
                                }}
                            />

                            <div style={{
                                position: 'absolute',
                                top: '12px',
                                left: '12px',
                                background: 'rgba(15, 23, 42, 0.88)',
                                backdropFilter: 'blur(8px)',
                                padding: '8px 12px',
                                borderRadius: '10px',
                                border: '1px solid rgba(255,255,255,0.15)',
                                color: '#ffffff',
                                textAlign: 'left',
                                display: 'flex',
                                alignItems: 'center',
                                gap: '8px'
                            }}>
                                <div style={{ background: '#000F45', padding: '5px', borderRadius: '6px' }}>
                                    <Sparkles size={14} color="#ffffff" />
                                </div>
                                <div>
                                    <div style={{ fontSize: '0.78rem', fontWeight: 800 }}>Calacatta Marble + Heritage Oak</div>
                                    <div style={{ fontSize: '0.68rem', color: '#94a3b8' }}>Multi-Surface PBR Reflection Render</div>
                                </div>
                            </div>

                            <div style={{
                                position: 'absolute',
                                bottom: '12px',
                                right: '12px',
                                background: 'rgba(255, 255, 255, 0.96)',
                                backdropFilter: 'blur(8px)',
                                padding: '8px 12px',
                                borderRadius: '10px',
                                color: '#0f172a',
                                textAlign: 'left',
                                boxShadow: '0 6px 18px rgba(0,0,0,0.12)',
                                display: 'flex',
                                alignItems: 'center',
                                gap: '8px'
                            }}>
                                <CheckCircle2 size={18} color="#16a34a" />
                                <div>
                                    <div style={{ fontSize: '0.78rem', fontWeight: 900 }}>BOM Calculated: 420 Sq Ft</div>
                                    <div style={{ fontSize: '0.68rem', color: '#64748b' }}>Exact 24"x48" Tile Count: 53 Boxes</div>
                                </div>
                            </div>
                        </div>
                    </motion.div>
                </div>
            </header>

            {/* INTERACTIVE PLAYGROUND - RESPONSIVE GRID */}
            <section id="playground" style={{ padding: '44px 5%', background: isDark ? '#090d16' : '#ffffff', borderBottom: isDark ? '1px solid #1e293b' : '1px solid rgba(0,0,0,0.05)' }}>
                <div style={{ maxWidth: '1400px', margin: '0 auto' }}>
                    <div style={{ textAlign: 'center', marginBottom: '24px' }}>
                        <span style={{ fontSize: '0.75rem', fontWeight: 900, color: isDark ? '#38bdf8' : '#000F45', letterSpacing: '0.15em', textTransform: 'uppercase' }}>Interactive Demo</span>
                        <h2 style={{ fontSize: 'clamp(1.5rem, 3.5vw, 2.2rem)', fontWeight: 900, color: isDark ? '#f8fafc' : '#0f172a', letterSpacing: '-0.02em', marginTop: '4px' }}>
                            Test the Pattern &amp; Grout Engine Live
                        </h2>
                        <p style={{ color: isDark ? '#94a3b8' : '#64748b', fontSize: '0.92rem', maxWidth: '520px', margin: '6px auto 0' }}>
                            Select textures, switch layout patterns, and adjust grout lines to see instant surface rendering.
                        </p>
                    </div>

                    <div style={{
                        display: 'grid',
                        gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))',
                        gap: '24px',
                        background: isDark ? '#111827' : '#f8fafc',
                        border: isDark ? '1px solid #1e293b' : '1px solid #e2e8f0',
                        borderRadius: '18px',
                        padding: '18px',
                        boxShadow: '0 6px 20px rgba(0,0,0,0.03)'
                    }}>
                        {/* CANVAS PREVIEW */}
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                            <div style={{
                                position: 'relative',
                                height: 'clamp(220px, 35vh, 300px)',
                                borderRadius: '14px',
                                overflow: 'hidden',
                                background: selectedTexture.bg,
                                border: `2px solid ${selectedTexture.borderTone}`,
                                boxShadow: 'inset 0 2px 8px rgba(0,0,0,0.08)',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center'
                            }}>
                                <div style={{
                                    position: 'absolute',
                                    inset: 0,
                                    backgroundImage: `
                                        linear-gradient(to right, ${selectedGrout.hex} ${groutWidth}px, transparent ${groutWidth}px),
                                        linear-gradient(to bottom, ${selectedGrout.hex} ${groutWidth}px, transparent ${groutWidth}px)
                                    `,
                                    backgroundSize: selectedPattern.id === 'straight' ? '55px 55px' :
                                        selectedPattern.id === 'herringbone' ? '65px 32px' :
                                            selectedPattern.id === 'diagonal' ? '45px 45px' : '75px 38px',
                                    transform: selectedPattern.id === 'diagonal' ? 'rotate(45deg) scale(1.4)' :
                                        selectedPattern.id === 'herringbone' ? 'rotate(15deg) scale(1.1)' :
                                            selectedPattern.id === 'chevron' ? 'rotate(-30deg) scale(1.2)' : 'none',
                                    opacity: 0.85,
                                    transition: 'all 0.25s ease'
                                }} />

                                <div style={{
                                    position: 'absolute',
                                    inset: 0,
                                    background: 'radial-gradient(circle at 30% 20%, rgba(255,255,255,0.4) 0%, transparent 60%)',
                                    pointerEvents: 'none'
                                }} />

                                <div style={{
                                    position: 'absolute',
                                    top: '12px',
                                    left: '12px',
                                    background: 'rgba(15, 23, 42, 0.85)',
                                    backdropFilter: 'blur(6px)',
                                    color: '#ffffff',
                                    padding: '5px 12px',
                                    borderRadius: '14px',
                                    fontSize: '0.72rem',
                                    fontWeight: 700,
                                    display: 'flex',
                                    alignItems: 'center',
                                    gap: '5px',
                                    zIndex: 2
                                }}>
                                    <Sparkles size={12} color="#f59e0b" /> Live Render Preview
                                </div>

                                <div style={{
                                    position: 'absolute',
                                    bottom: '12px',
                                    right: '12px',
                                    background: 'rgba(255, 255, 255, 0.95)',
                                    backdropFilter: 'blur(6px)',
                                    color: '#0f172a',
                                    padding: '6px 12px',
                                    borderRadius: '8px',
                                    fontSize: '0.75rem',
                                    fontWeight: 800,
                                    boxShadow: '0 2px 6px rgba(0,0,0,0.08)',
                                    zIndex: 2
                                }}>
                                    {selectedTexture.name} • {selectedPattern.name}
                                </div>
                            </div>

                            <div style={{
                                display: 'flex',
                                justifyContent: 'space-between',
                                alignItems: 'center',
                                background: '#ffffff',
                                padding: '10px 14px',
                                borderRadius: '10px',
                                border: '1px solid #e2e8f0',
                                fontSize: '0.8rem',
                                fontWeight: 700,
                                color: '#475569',
                                flexWrap: 'wrap',
                                gap: '8px'
                            }}>
                                <span>Grout: <strong style={{ color: '#0f172a' }}>{groutWidth} mm</strong></span>
                                <span>Tone: <strong style={{ color: '#0f172a' }}>{selectedGrout.name}</strong></span>
                                <span>Scale: <strong style={{ color: '#0f172a' }}>1:1 Physical</strong></span>
                            </div>
                        </div>

                        {/* CONTROLS */}
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                            <div>
                                <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: 900, color: '#0f172a', marginBottom: '8px', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                                    1. Choose Material Texture
                                </label>
                                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(110px, 1fr))', gap: '6px' }}>
                                    {PLAYGROUND_TEXTURES.map((tex) => {
                                        const isSelected = selectedTexture.id === tex.id;
                                        return (
                                            <button
                                                key={tex.id}
                                                onClick={() => setSelectedTexture(tex)}
                                                style={{
                                                    display: 'flex',
                                                    alignItems: 'center',
                                                    gap: '6px',
                                                    padding: '8px 10px',
                                                    borderRadius: '8px',
                                                    border: isSelected ? '2px solid #000F45' : '1px solid #cbd5e1',
                                                    background: isSelected ? 'rgba(0, 15, 69, 0.05)' : '#ffffff',
                                                    cursor: 'pointer',
                                                    textAlign: 'left'
                                                }}
                                            >
                                                <span style={{
                                                    width: '16px',
                                                    height: '16px',
                                                    borderRadius: '50%',
                                                    background: tex.bg,
                                                    border: '1px solid rgba(0,0,0,0.2)',
                                                    flexShrink: 0
                                                }} />
                                                <span style={{ fontSize: '0.75rem', fontWeight: isSelected ? 800 : 600, color: isSelected ? '#000F45' : '#334155' }}>
                                                    {tex.name.split(' ')[0]} {tex.name.split(' ')[1]}
                                                </span>
                                            </button>
                                        );
                                    })}
                                </div>
                            </div>

                            <div>
                                <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: 900, color: '#0f172a', marginBottom: '8px', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                                    2. Choose Layout Pattern
                                </label>
                                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '6px' }}>
                                    {PLAYGROUND_PATTERNS.map((pat) => {
                                        const isSelected = selectedPattern.id === pat.id;
                                        const IconComp = pat.icon;
                                        return (
                                            <button
                                                key={pat.id}
                                                onClick={() => setSelectedPattern(pat)}
                                                style={{
                                                    display: 'flex',
                                                    alignItems: 'center',
                                                    gap: '8px',
                                                    padding: '9px 10px',
                                                    borderRadius: '8px',
                                                    border: isSelected ? '2px solid #000F45' : '1px solid #cbd5e1',
                                                    background: isSelected ? '#000F45' : '#ffffff',
                                                    color: isSelected ? '#ffffff' : '#334155',
                                                    fontWeight: 800,
                                                    fontSize: '0.8rem',
                                                    cursor: 'pointer'
                                                }}
                                            >
                                                <IconComp size={16} color={isSelected ? '#ffffff' : '#000F45'} />
                                                {pat.name}
                                            </button>
                                        );
                                    })}
                                </div>
                            </div>

                            <div>
                                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
                                    <label style={{ fontSize: '0.78rem', fontWeight: 900, color: '#0f172a', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                                        3. Custom Grout &amp; Joint Width
                                    </label>
                                    <span style={{ fontSize: '0.8rem', fontWeight: 900, color: '#000F45' }}>{groutWidth} mm</span>
                                </div>

                                <div style={{ display: 'flex', gap: '8px', marginBottom: '10px' }}>
                                    {PLAYGROUND_GROUTS.map((gr) => {
                                        const isSelected = selectedGrout.id === gr.id;
                                        return (
                                            <button
                                                key={gr.id}
                                                onClick={() => setSelectedGrout(gr)}
                                                title={gr.name}
                                                style={{
                                                    flex: 1,
                                                    display: 'flex',
                                                    flexDirection: 'column',
                                                    alignItems: 'center',
                                                    gap: '3px',
                                                    padding: '6px',
                                                    borderRadius: '6px',
                                                    border: isSelected ? '2px solid #000F45' : '1px solid #e2e8f0',
                                                    background: '#ffffff',
                                                    cursor: 'pointer'
                                                }}
                                            >
                                                <span style={{
                                                    width: '20px',
                                                    height: '20px',
                                                    borderRadius: '50%',
                                                    background: gr.hex,
                                                    border: `1px solid ${gr.border}`
                                                }} />
                                                <span style={{ fontSize: '0.68rem', fontWeight: 700, color: '#475569' }}>{gr.name.split(' ')[0]}</span>
                                            </button>
                                        );
                                    })}
                                </div>

                                <input
                                    type="range"
                                    min="1"
                                    max="8"
                                    value={groutWidth}
                                    onChange={(e) => setGroutWidth(Number(e.target.value))}
                                    style={{ width: '100%', accentColor: '#000F45', cursor: 'pointer' }}
                                />
                            </div>
                        </div>
                    </div>
                </div>
            </section>

            {/* TABBED FEATURE EXPLORER - MOBILE RESPONSIVE */}
            <section style={{ padding: '44px 5%', background: isDark ? '#0d1322' : '#fafafa' }}>
                <div style={{ maxWidth: '1400px', margin: '0 auto' }}>
                    <div style={{ textAlign: 'center', marginBottom: '24px' }}>
                        <span style={{ fontSize: '0.75rem', fontWeight: 900, color: isDark ? '#38bdf8' : '#000F45', letterSpacing: '0.15em', textTransform: 'uppercase' }}>Comprehensive Capabilities</span>
                        <h2 style={{ fontSize: 'clamp(1.5rem, 3.5vw, 2.2rem)', fontWeight: 900, color: isDark ? '#f8fafc' : '#0f172a', letterSpacing: '-0.02em', marginTop: '4px' }}>
                            Explore Tileverz Feature Modules
                        </h2>
                        <p style={{ color: isDark ? '#94a3b8' : '#64748b', fontSize: '0.92rem', maxWidth: '540px', margin: '6px auto 0' }}>
                            Purpose-built tools for retailers, manufacturers, interior designers, and commercial contractors.
                        </p>
                    </div>

                    <div style={{ display: 'flex', justifyContent: 'center', gap: '8px', flexWrap: 'wrap', marginBottom: '24px' }}>
                        {FEATURE_CATEGORIES.map((cat) => {
                            const isSelected = activeTabId === cat.id;
                            const IconComp = cat.icon;
                            return (
                                <button
                                    key={cat.id}
                                    onClick={() => setActiveTabId(cat.id)}
                                    style={{
                                        display: 'flex',
                                        alignItems: 'center',
                                        gap: '8px',
                                        padding: '10px 18px',
                                        borderRadius: '10px',
                                        border: isSelected ? (isDark ? '2px solid #38bdf8' : '2px solid #000F45') : (isDark ? '1px solid #1e293b' : '1px solid #e2e8f0'),
                                        background: isSelected ? (isDark ? '#1e293b' : '#ffffff') : (isDark ? '#090d16' : '#f1f5f9'),
                                        color: isSelected ? (isDark ? '#38bdf8' : '#000F45') : (isDark ? '#94a3b8' : '#475569'),
                                        fontWeight: 800,
                                        fontSize: '0.88rem',
                                        cursor: 'pointer',
                                        boxShadow: isSelected ? '0 4px 14px rgba(0,0,0,0.06)' : 'none',
                                        transition: 'all 0.2s ease'
                                    }}
                                >
                                    <IconComp size={16} color={isSelected ? (isDark ? '#38bdf8' : '#000F45') : (isDark ? '#94a3b8' : '#64748b')} />
                                    {cat.tabLabel}
                                </button>
                            );
                        })}
                    </div>

                    <AnimatePresence mode="wait">
                        <motion.div
                            key={activeCategory.id}
                            initial={{ opacity: 0, y: 12 }}
                            animate={{ opacity: 1, y: 0 }}
                            exit={{ opacity: 0, y: -12 }}
                            transition={{ duration: 0.2 }}
                            style={{
                                background: isDark ? '#111827' : '#ffffff',
                                border: isDark ? '1px solid #1e293b' : '1px solid #e2e8f0',
                                borderRadius: '18px',
                                padding: '24px 20px',
                                boxShadow: '0 8px 30px rgba(0,0,0,0.04)'
                            }}
                        >
                            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '24px', alignItems: 'center', marginBottom: '24px' }}>
                                <div>
                                    <span style={{ fontSize: '0.72rem', fontWeight: 900, color: isDark ? '#38bdf8' : '#000F45', letterSpacing: '0.08em', textTransform: 'uppercase' }}>Feature Focus</span>
                                    <h3 style={{ fontSize: '1.5rem', fontWeight: 900, color: isDark ? '#f8fafc' : '#0f172a', marginTop: '2px', marginBottom: '8px' }}>
                                        {activeCategory.title}
                                    </h3>
                                    <p style={{ color: isDark ? '#94a3b8' : '#64748b', fontSize: '0.92rem', lineHeight: 1.55, marginBottom: '16px' }}>
                                        {activeCategory.description}
                                    </p>
                                    <Link to="/room-canvas" style={{
                                        display: 'inline-flex',
                                        alignItems: 'center',
                                        gap: '6px',
                                        background: isDark ? 'rgba(56, 189, 248, 0.12)' : 'rgba(0, 15, 69, 0.05)',
                                        color: isDark ? '#38bdf8' : '#000F45',
                                        border: isDark ? '1px solid rgba(56, 189, 248, 0.3)' : '1px solid rgba(0, 15, 69, 0.15)',
                                        padding: '8px 16px',
                                        borderRadius: '8px',
                                        fontWeight: 800,
                                        fontSize: '0.85rem',
                                        textDecoration: 'none'
                                    }}>
                                        Test This Module <ArrowRight size={14} />
                                    </Link>
                                </div>

                                <div style={{
                                    borderRadius: '14px',
                                    overflow: 'hidden',
                                    boxShadow: '0 8px 24px rgba(0,0,0,0.08)',
                                    border: '1px solid #e2e8f0',
                                    maxHeight: '220px'
                                }}>
                                    <img
                                        src={activeCategory.image}
                                        alt={activeCategory.imageAlt}
                                        style={{
                                            width: '100%',
                                            height: '220px',
                                            objectFit: 'cover',
                                            display: 'block'
                                        }}
                                    />
                                </div>
                            </div>

                            <div style={{
                                display: 'grid',
                                gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
                                gap: '16px'
                            }}>
                                {activeCategory.features.map((feat) => {
                                    const FeatIcon = feat.icon;
                                    return (
                                        <div
                                            key={feat.title}
                                            style={{
                                                background: isDark ? '#0f172a' : '#f8fafc',
                                                border: isDark ? '1px solid #1e293b' : '1px solid #e2e8f0',
                                                borderRadius: '14px',
                                                padding: '16px',
                                                display: 'flex',
                                                flexDirection: 'column',
                                                justifyContent: 'space-between'
                                            }}
                                        >
                                            <div>
                                                <div style={{
                                                    display: 'flex',
                                                    justifyContent: 'space-between',
                                                    alignItems: 'center',
                                                    marginBottom: '12px'
                                                }}>
                                                    <div style={{
                                                        width: '36px',
                                                        height: '36px',
                                                        borderRadius: '10px',
                                                        background: isDark ? 'rgba(56, 189, 248, 0.12)' : 'rgba(0, 15, 69, 0.06)',
                                                        display: 'flex',
                                                        alignItems: 'center',
                                                        justifyContent: 'center',
                                                        color: isDark ? '#38bdf8' : '#000F45'
                                                    }}>
                                                        <FeatIcon size={18} />
                                                    </div>
                                                    <span style={{
                                                        fontSize: '0.68rem',
                                                        fontWeight: 800,
                                                        color: isDark ? '#38bdf8' : '#000F45',
                                                        background: isDark ? 'rgba(56, 189, 248, 0.15)' : 'rgba(0, 15, 69, 0.08)',
                                                        padding: '3px 8px',
                                                        borderRadius: '10px'
                                                    }}>
                                                        {feat.tag}
                                                    </span>
                                                </div>

                                                <h4 style={{ fontSize: '0.98rem', fontWeight: 800, color: isDark ? '#f8fafc' : '#0f172a', marginBottom: '6px' }}>
                                                    {feat.title}
                                                </h4>
                                                <p style={{ fontSize: '0.84rem', color: isDark ? '#94a3b8' : '#64748b', lineHeight: 1.5 }}>
                                                    {feat.desc}
                                                </p>
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>
                        </motion.div>
                    </AnimatePresence>
                </div>
            </section>

            {/* 3-STEP WORKFLOW - FLUID RESPONSIVE CARDS */}
            <section style={{ padding: '44px 5%', background: isDark ? 'linear-gradient(180deg, #090d16 0%, #0d1322 100%)' : 'linear-gradient(180deg, #ffffff 0%, #f8fafc 100%)', borderTop: isDark ? '1px solid #1e293b' : '1px solid rgba(0,0,0,0.05)' }}>
                <div style={{ maxWidth: '1400px', margin: '0 auto' }}>
                    <div style={{ textAlign: 'center', marginBottom: '28px' }}>
                        <span style={{ fontSize: '0.75rem', fontWeight: 900, color: isDark ? '#38bdf8' : '#000F45', letterSpacing: '0.15em', textTransform: 'uppercase' }}>Simple 3-Step Process</span>
                        <h2 style={{ fontSize: 'clamp(1.5rem, 3.5vw, 2.2rem)', fontWeight: 900, color: isDark ? '#f8fafc' : '#0f172a', letterSpacing: '-0.02em', marginTop: '4px' }}>
                            How Tileverz Works in Practice
                        </h2>
                    </div>

                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: '20px' }}>
                        {WORKFLOW_STEPS.map((s) => {
                            const StepIcon = s.icon;
                            return (
                                <div
                                    key={s.step}
                                    style={{
                                        background: isDark ? '#111827' : '#ffffff',
                                        border: isDark ? '1px solid #1e293b' : '1px solid #e2e8f0',
                                        borderRadius: '18px',
                                        overflow: 'hidden',
                                        boxShadow: '0 4px 20px rgba(0,0,0,0.03)',
                                        display: 'flex',
                                        flexDirection: 'column',
                                        justifyContent: 'space-between'
                                    }}
                                >
                                    <div style={{ position: 'relative', height: '170px', overflow: 'hidden' }}>
                                        <img
                                            src={s.image}
                                            alt={s.imageAlt}
                                            style={{
                                                width: '100%',
                                                height: '100%',
                                                objectFit: 'cover',
                                                display: 'block'
                                            }}
                                        />
                                        <div style={{
                                            position: 'absolute',
                                            top: '12px',
                                            right: '12px',
                                            background: 'rgba(15, 23, 42, 0.85)',
                                            backdropFilter: 'blur(6px)',
                                            color: '#ffffff',
                                            fontSize: '1.2rem',
                                            fontWeight: 900,
                                            padding: '4px 12px',
                                            borderRadius: '10px'
                                        }}>
                                            {s.step}
                                        </div>
                                    </div>

                                    <div style={{ padding: '20px' }}>
                                        <div style={{
                                            display: 'flex',
                                            alignItems: 'center',
                                            gap: '10px',
                                            marginBottom: '10px'
                                        }}>
                                            <div style={{
                                                width: '36px',
                                                height: '36px',
                                                borderRadius: '10px',
                                                background: isDark ? 'rgba(56, 189, 248, 0.12)' : 'rgba(0, 15, 69, 0.06)',
                                                display: 'flex',
                                                alignItems: 'center',
                                                justifyContent: 'center',
                                                color: isDark ? '#38bdf8' : s.accent
                                            }}>
                                                <StepIcon size={20} />
                                            </div>
                                            <h3 style={{ fontSize: '1.08rem', fontWeight: 900, color: isDark ? '#f8fafc' : '#0f172a' }}>
                                                {s.title}
                                            </h3>
                                        </div>

                                        <p style={{ fontSize: '0.86rem', color: isDark ? '#94a3b8' : '#64748b', lineHeight: 1.5 }}>
                                            {s.desc}
                                        </p>
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                </div>
            </section>

            {/* USE CASES BY ROLE */}
            <section style={{ padding: '44px 5%', background: isDark ? '#090d16' : '#ffffff', borderTop: isDark ? '1px solid #1e293b' : '1px solid rgba(0,0,0,0.05)' }}>
                <div style={{ maxWidth: '1400px', margin: '0 auto' }}>
                    <div style={{ textAlign: 'center', marginBottom: '28px' }}>
                        <span style={{ fontSize: '0.75rem', fontWeight: 900, color: isDark ? '#38bdf8' : '#000F45', letterSpacing: '0.15em', textTransform: 'uppercase' }}>Built For Your Role</span>
                        <h2 style={{ fontSize: 'clamp(1.5rem, 3.5vw, 2.2rem)', fontWeight: 900, color: isDark ? '#f8fafc' : '#0f172a', letterSpacing: '-0.02em', marginTop: '4px' }}>
                            Tailored Solutions Across the Industry
                        </h2>
                    </div>

                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '20px' }}>
                        {USE_CASES_DETAILED.map((uc) => {
                            const UcIcon = uc.icon;
                            return (
                                <div
                                    key={uc.title}
                                    style={{
                                        background: isDark ? '#111827' : '#f8fafc',
                                        border: isDark ? '1px solid #1e293b' : '1px solid #e2e8f0',
                                        borderRadius: '18px',
                                        overflow: 'hidden',
                                        display: 'flex',
                                        flexDirection: 'column',
                                        justifyContent: 'space-between',
                                        boxShadow: '0 4px 20px rgba(0,0,0,0.03)'
                                    }}
                                >
                                    <div>
                                        <div style={{ position: 'relative', height: '140px', overflow: 'hidden' }}>
                                            <img
                                                src={uc.image}
                                                alt={uc.imageAlt}
                                                style={{
                                                    width: '100%',
                                                    height: '100%',
                                                    objectFit: 'cover',
                                                    display: 'block'
                                                }}
                                            />
                                            <span style={{
                                                position: 'absolute',
                                                top: '10px',
                                                right: '10px',
                                                fontSize: '0.68rem',
                                                fontWeight: 800,
                                                color: '#ffffff',
                                                background: 'rgba(15, 23, 42, 0.85)',
                                                backdropFilter: 'blur(4px)',
                                                padding: '4px 10px',
                                                borderRadius: '8px'
                                            }}>
                                                {uc.badge}
                                            </span>
                                        </div>

                                        <div style={{ padding: '18px' }}>
                                            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '8px' }}>
                                                <div style={{
                                                    width: '32px',
                                                    height: '32px',
                                                    borderRadius: '8px',
                                                    background: isDark ? 'rgba(56, 189, 248, 0.12)' : 'rgba(0, 15, 69, 0.06)',
                                                    display: 'flex',
                                                    alignItems: 'center',
                                                    justifyContent: 'center',
                                                    color: isDark ? '#38bdf8' : '#000F45',
                                                    flexShrink: 0
                                                }}>
                                                    <UcIcon size={16} />
                                                </div>
                                                <h3 style={{ fontSize: '1.02rem', fontWeight: 900, color: isDark ? '#f8fafc' : '#0f172a' }}>
                                                    {uc.title}
                                                </h3>
                                            </div>

                                            <p style={{ fontSize: '0.83rem', color: isDark ? '#94a3b8' : '#64748b', lineHeight: 1.45, marginBottom: '14px' }}>
                                                {uc.desc}
                                            </p>

                                            <ul style={{ listStyle: 'none', padding: 0, margin: '0 0 14px 0', display: 'flex', flexDirection: 'column', gap: '6px' }}>
                                                {uc.bullets.map((b) => (
                                                    <li key={b} style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '0.78rem', color: isDark ? '#cbd5e1' : '#334155', fontWeight: 600 }}>
                                                        <CheckCircle2 size={14} color={isDark ? '#38bdf8' : '#000F45'} /> {b}
                                                    </li>
                                                ))}
                                            </ul>
                                        </div>
                                    </div>

                                    <div style={{
                                        padding: '12px 18px',
                                        background: isDark ? '#1e293b' : '#ffffff',
                                        borderTop: isDark ? '1px solid #334155' : '1px solid #e2e8f0',
                                        fontSize: '0.88rem',
                                        fontWeight: 900,
                                        color: isDark ? '#38bdf8' : '#000F45'
                                    }}>
                                        Impact: {uc.stats}
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                </div>
            </section>

            {/* FEATURE COMPARISON MATRIX - TOUCH TOUCH SCROLLABLE */}
            <section style={{ padding: '44px 5%', background: isDark ? 'linear-gradient(180deg, #0d1322 0%, #090d16 100%)' : 'linear-gradient(180deg, #f8fafc 0%, #f1f5f9 100%)', borderTop: isDark ? '1px solid #1e293b' : '1px solid rgba(0,0,0,0.05)' }}>
                <div style={{ maxWidth: '1200px', margin: '0 auto' }}>
                    <div style={{ textAlign: 'center', marginBottom: '28px' }}>
                        <span style={{ fontSize: '0.75rem', fontWeight: 900, color: isDark ? '#38bdf8' : '#000F45', letterSpacing: '0.15em', textTransform: 'uppercase' }}>Side-By-Side Comparison</span>
                        <h2 style={{ fontSize: 'clamp(1.5rem, 3.5vw, 2.2rem)', fontWeight: 900, color: isDark ? '#f8fafc' : '#0f172a', letterSpacing: '-0.02em', marginTop: '4px' }}>
                            Why Tileverz Leads the Market
                        </h2>
                    </div>

                    <div style={{
                        background: isDark ? '#111827' : '#ffffff',
                        border: isDark ? '1px solid #1e293b' : '1px solid #e2e8f0',
                        borderRadius: '18px',
                        overflow: 'hidden',
                        boxShadow: '0 6px 24px rgba(0,0,0,0.04)'
                    }}>
                        <div style={{ overflowX: 'auto', WebkitOverflowScrolling: 'touch' }}>
                            <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', minWidth: '540px' }}>
                                <thead>
                                    <tr style={{ background: '#0f172a', color: '#ffffff' }}>
                                        <th style={{ padding: '14px 20px', fontSize: '0.88rem', fontWeight: 900 }}>Feature Capability</th>
                                        <th style={{ padding: '14px 16px', fontSize: '0.88rem', fontWeight: 900, color: '#38bdf8', textAlign: 'center' }}>Tileverz</th>
                                        <th style={{ padding: '14px 16px', fontSize: '0.82rem', fontWeight: 700, color: '#94a3b8', textAlign: 'center' }}>Physical Samples</th>
                                        <th style={{ padding: '14px 16px', fontSize: '0.82rem', fontWeight: 700, color: '#94a3b8', textAlign: 'center' }}>Basic 2D Apps</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {COMPARISON_ITEMS.map((row, idx) => (
                                        <tr
                                            key={row.feature}
                                            style={{
                                                borderBottom: idx === COMPARISON_ITEMS.length - 1 ? 'none' : (isDark ? '1px solid #1e293b' : '1px solid #e2e8f0'),
                                                background: idx % 2 === 0 ? (isDark ? '#111827' : '#ffffff') : (isDark ? '#0f172a' : '#f8fafc')
                                            }}
                                        >
                                            <td style={{ padding: '12px 20px', fontSize: '0.85rem', fontWeight: 700, color: isDark ? '#f8fafc' : '#0f172a' }}>
                                                {row.feature}
                                            </td>
                                            <td style={{ padding: '12px 16px', textAlign: 'center' }}>
                                                {row.tileverz ? <Check size={18} color={isDark ? '#38bdf8' : '#000F45'} strokeWidth={3} style={{ margin: '0 auto' }} /> : <X size={18} color="#cbd5e1" style={{ margin: '0 auto' }} />}
                                            </td>
                                            <td style={{ padding: '12px 16px', textAlign: 'center' }}>
                                                {row.traditional ? <Check size={18} color="#16a34a" style={{ margin: '0 auto' }} /> : <X size={18} color="#cbd5e1" style={{ margin: '0 auto' }} />}
                                            </td>
                                            <td style={{ padding: '12px 16px', textAlign: 'center' }}>
                                                {row.basic2d ? <Check size={18} color="#16a34a" style={{ margin: '0 auto' }} /> : <X size={18} color="#cbd5e1" style={{ margin: '0 auto' }} />}
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    </div>
                </div>
            </section>

            {/* FREQUENTLY ASKED QUESTIONS */}
            <section style={{ padding: '44px 5%', background: isDark ? '#090d16' : '#ffffff', borderTop: isDark ? '1px solid #1e293b' : '1px solid rgba(0,0,0,0.05)' }}>
                <div style={{ maxWidth: '940px', margin: '0 auto' }}>
                    <div style={{ textAlign: 'center', marginBottom: '28px' }}>
                        <span style={{ fontSize: '0.75rem', fontWeight: 900, color: isDark ? '#38bdf8' : '#000F45', letterSpacing: '0.15em', textTransform: 'uppercase' }}>Got Questions?</span>
                        <h2 style={{ fontSize: 'clamp(1.5rem, 3.5vw, 2.2rem)', fontWeight: 900, color: isDark ? '#f8fafc' : '#0f172a', letterSpacing: '-0.02em', marginTop: '4px' }}>
                            Frequently Asked Questions
                        </h2>
                    </div>

                    <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                        {FAQ_LIST.map((faq, idx) => {
                            const isOpen = openFaqIndex === idx;
                            return (
                                <div
                                    key={faq.q}
                                    style={{
                                        border: isDark ? '1px solid #1e293b' : '1px solid #e2e8f0',
                                        borderRadius: '12px',
                                        background: isOpen ? (isDark ? 'rgba(0, 15, 69, 0.4)' : 'rgba(0, 15, 69, 0.04)') : (isDark ? '#111827' : '#f8fafc'),
                                        overflow: 'hidden'
                                    }}
                                >
                                    <button
                                        onClick={() => toggleFaq(idx)}
                                        style={{
                                            width: '100%',
                                            display: 'flex',
                                            justifyContent: 'space-between',
                                            alignItems: 'center',
                                            padding: '14px 20px',
                                            background: 'none',
                                            border: 'none',
                                            cursor: 'pointer',
                                            textAlign: 'left',
                                            fontSize: '0.95rem',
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
                                                    padding: '0 20px 14px',
                                                    color: isDark ? '#cbd5e1' : '#475569',
                                                    fontSize: '0.88rem',
                                                    lineHeight: 1.5,
                                                    borderTop: isDark ? '1px solid rgba(255, 255, 255, 0.08)' : '1px solid rgba(0, 15, 69, 0.08)',
                                                    paddingTop: '10px'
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

            {/* CALL TO ACTION BANNER */}
            <section style={{ padding: '44px 5%', background: isDark ? '#0d1322' : '#fafafa' }}>
                <div style={{
                    maxWidth: '1400px',
                    margin: '0 auto',
                    background: 'linear-gradient(135deg, #0f172a 0%, #1e293b 100%)',
                    borderRadius: '20px',
                    padding: '40px 24px',
                    textAlign: 'center',
                    color: '#ffffff',
                    position: 'relative',
                    overflow: 'hidden',
                    boxShadow: '0 20px 50px rgba(15,23,42,0.18)'
                }}>
                    <div style={{
                        position: 'absolute',
                        top: '-50%',
                        right: '-10%',
                        width: '450px',
                        height: '450px',
                        borderRadius: '50%',
                        background: 'radial-gradient(circle, rgba(0, 15, 69, 0.5) 0%, transparent 70%)',
                        pointerEvents: 'none'
                    }} />

                    <div style={{ position: 'relative', zIndex: 2, maxWidth: '640px', margin: '0 auto' }}>
                        <h2 style={{ fontSize: 'clamp(1.75rem, 4vw, 2.5rem)', fontWeight: 900, marginBottom: '12px', letterSpacing: '-0.02em' }}>
                            Ready to Transform Your Surface Sales Experience?
                        </h2>
                        <p style={{ fontSize: '1rem', color: '#94a3b8', marginBottom: '24px', lineHeight: 1.5 }}>
                            Try Tileverz room visualizer in your browser right now. No software download required.
                        </p>
                        <div style={{ display: 'flex', gap: '14px', justifyContent: 'center', flexWrap: 'wrap' }}>
                            <Link to="/room-canvas" style={{
                                background: 'linear-gradient(135deg, #000F45 0%, #001a6e 100%)',
                                color: 'white',
                                padding: '14px 30px',
                                borderRadius: '10px',
                                textDecoration: 'none',
                                fontWeight: 800,
                                fontSize: '0.95rem',
                                boxShadow: '0 6px 20px rgba(0, 15, 69, 0.35)'
                            }}>
                                Launch Visualizer Engine
                            </Link>
                            <Link to="/contact" style={{
                                background: 'rgba(255,255,255,0.1)',
                                color: '#ffffff',
                                border: '1px solid rgba(255,255,255,0.2)',
                                padding: '14px 24px',
                                borderRadius: '10px',
                                textDecoration: 'none',
                                fontWeight: 800,
                                fontSize: '0.95rem',
                                backdropFilter: 'blur(8px)'
                            }}>
                                Schedule Enterprise Demo
                            </Link>
                        </div>
                    </div>
                </div>
            </section>

            {/* COMPREHENSIVE FOOTER */}
            <footer style={{ background: '#0f172a', color: '#94a3b8', padding: '40px 5% 24px', borderTop: '1px solid #1e293b' }}>
                <div style={{ maxWidth: '1400px', margin: '0 auto' }}>
                    <div style={{
                        display: 'grid',
                        gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))',
                        gap: '28px',
                        marginBottom: '32px'
                    }}>
                        <div>
                            <Link to="/" style={{ display: 'flex', alignItems: 'center', gap: '8px', textDecoration: 'none', color: '#ffffff', marginBottom: '12px' }}>
                                <Box size={26} color="#38bdf8" />
                                <span style={{ fontSize: '1.25rem', fontWeight: 900 }}>Tile<span style={{ color: '#38bdf8' }}>verz</span></span>
                            </Link>
                            <p style={{ fontSize: '0.82rem', color: '#64748b', lineHeight: 1.5 }}>
                                Next-generation 2D &amp; 3D room visualization engine for tiles, hardwood, marble, and wall coverings.
                            </p>
                        </div>

                        <div>
                            <h4 style={{ color: '#ffffff', fontSize: '0.88rem', fontWeight: 800, marginBottom: '12px' }}>Navigation</h4>
                            <ul style={{ listStyle: 'none', padding: 0, margin: 0, display: 'flex', flexDirection: 'column', gap: '8px', fontSize: '0.82rem' }}>
                                <li><Link to="/" style={{ color: '#94a3b8', textDecoration: 'none' }}>Home</Link></li>
                                <li><Link to="/features" style={{ color: '#ffffff', textDecoration: 'none', fontWeight: 700 }}>Features</Link></li>
                                <li><Link to="/room-canvas" style={{ color: '#94a3b8', textDecoration: 'none' }}>Visualizer App</Link></li>
                                <li><Link to="/contact" style={{ color: '#94a3b8', textDecoration: 'none' }}>Contact &amp; Demo</Link></li>
                            </ul>
                        </div>

                        <div>
                            <h4 style={{ color: '#ffffff', fontSize: '0.88rem', fontWeight: 800, marginBottom: '12px' }}>Solutions</h4>
                            <ul style={{ listStyle: 'none', padding: 0, margin: 0, display: 'flex', flexDirection: 'column', gap: '8px', fontSize: '0.82rem' }}>
                                <li>Retail &amp; Showrooms</li>
                                <li>Manufacturers</li>
                                <li>Architects &amp; Designers</li>
                                <li>Commercial Contractors</li>
                            </ul>
                        </div>

                        <div>
                            <h4 style={{ color: '#ffffff', fontSize: '0.88rem', fontWeight: 800, marginBottom: '12px' }}>Account</h4>
                            <ul style={{ listStyle: 'none', padding: 0, margin: 0, display: 'flex', flexDirection: 'column', gap: '8px', fontSize: '0.82rem' }}>
                                <li><Link to="/login" style={{ color: '#94a3b8', textDecoration: 'none' }}>User Login</Link></li>
                                <li><Link to="/room-canvas" style={{ color: '#94a3b8', textDecoration: 'none' }}>Guest Mode</Link></li>
                            </ul>
                        </div>
                    </div>

                    <div style={{
                        paddingTop: '20px',
                        borderTop: '1px solid #1e293b',
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        flexWrap: 'wrap',
                        gap: '12px',
                        fontSize: '0.78rem',
                        color: '#64748b'
                    }}>
                        <div>&copy; {new Date().getFullYear()} Tileverz Inc. All rights reserved.</div>
                        <div style={{ display: 'flex', gap: '16px' }}>
                            <span>Privacy Policy</span>
                            <span>Terms of Service</span>
                            <span>Security</span>
                        </div>
                    </div>
                </div>
            </footer>
        </div>
    );
};

export default FeaturesView;
