import React from 'react';
import { Canvas } from '@react-three/fiber';
import { OrbitControls, Environment, Html } from '@react-three/drei';
import { MessageSquare, ArrowRight, Info } from 'lucide-react';
import SEO from '../../components/SEO';

const DemoView = () => {
    return (
        <div className="demo-view-root" style={{ width: '100vw', height: '100vh', background: 'linear-gradient(180deg, rgba(0, 15, 69, 0.04) 0%, rgba(0, 26, 110, 0.03) 40%, #f8fafc 100%)', display: 'flex', flexDirection: 'column' }}>
            <SEO title="Demo" description="Try the Tileverz 3D room visualizer demo. Explore tile patterns in real time." />

            {/* Demo Header */}
            <div className="demo-header" style={{ height: '70px', background: 'white', borderBottom: '1px solid #e2e8f0', display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '0 30px', zIndex: 10 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '15px' }}>
                    <Info size={18} color="#000F45" />
                    <span style={{ fontWeight: '600', color: '#1e293b' }}>Demo Mode: Simple Corner Visualization</span>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
                    <a href="/signup" style={{ padding: '8px 16px', background: '#000F45', color: 'white', borderRadius: '8px', textDecoration: 'none', fontWeight: 800, fontSize: '0.9rem' }}>Try for Free</a>
                    <a href="/contact" style={{ display: 'flex', alignItems: 'center', gap: '8px', color: '#000F45', textDecoration: 'none', fontWeight: 800 }}>
                        Contact Us <MessageSquare size={18} />
                    </a>
                </div>
            </div>

            {/* Viewport */}
            <div style={{ flex: 1, position: 'relative' }}>
                <Canvas shadows camera={{ position: [3, 3, 3], fov: 50 }}>
                    <ambientLight intensity={0.5} />
                    <directionalLight position={[5, 10, 5]} intensity={1} castShadow />
                    <Environment preset="apartment" />

                    {/* Simple Room Corner Model for Demo */}
                    <group>
                        <mesh receiveShadow rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.5, 0]}>
                            <planeGeometry args={[5, 5]} />
                            <meshPhysicalMaterial color="#cbd5e1" roughness={0.0} metalness={0.25} clearcoat={1.0} clearcoatRoughness={0.0} reflectivity={1.0} />
                        </mesh>
                        <mesh receiveShadow position={[0, 1, -2.5]}>
                            <boxGeometry args={[5, 3, 0.1]} />
                            <meshPhysicalMaterial color="#e2e8f0" roughness={0.0} metalness={0.25} clearcoat={1.0} clearcoatRoughness={0.0} reflectivity={1.0} />
                        </mesh>
                        <mesh receiveShadow position={[-2.5, 1, 0]} rotation={[0, Math.PI / 2, 0]}>
                            <boxGeometry args={[5, 3, 0.1]} />
                            <meshPhysicalMaterial color="#e2e8f0" roughness={0.0} metalness={0.25} clearcoat={1.0} clearcoatRoughness={0.0} reflectivity={1.0} />
                        </mesh>
                    </group>

                    <OrbitControls maxDistance={8} minDistance={2} enablePan={false} />

                    <Html position={[0, 1.5, 0]} center>
                        <div style={{ background: 'white', padding: '15px 25px', borderRadius: '12px', boxShadow: '0 10px 25px rgba(0,0,0,0.1)', textAlign: 'center', width: '220px' }}>
                            <p style={{ margin: '0 0 12px 0', fontSize: '14px', color: '#475569' }}>This is a limited demo view.</p>
                            <a href="/login" style={{ background: 'linear-gradient(135deg, #000F45 0%, #001a6e 100%)', color: 'white', padding: '8px 16px', borderRadius: '6px', textDecoration: 'none', fontWeight: 'bold', display: 'block' }}>
                                Unlock 2D & 3D
                            </a>
                        </div>
                    </Html>
                </Canvas>
            </div>

            {/* Footer CTA */}
            <div style={{ position: 'absolute', bottom: '40px', left: '50%', transform: 'translateX(-50%)', background: '#1e293b', color: 'white', padding: '20px 40px', borderRadius: '50px', display: 'flex', alignItems: 'center', gap: '20px', boxShadow: '0 20px 40px rgba(0,0,0,0.2)' }}>
                <span>Ready to start your real project?</span>
                <a href="/contact" style={{ background: '#000F45', color: 'white', padding: '10px 25px', borderRadius: '25px', textDecoration: 'none', fontWeight: 'bolder', display: 'flex', alignItems: 'center', gap: '8px', transition: 'transform 0.2s' }} onMouseEnter={e => e.currentTarget.style.transform = 'scale(1.05)'} onMouseLeave={e => e.currentTarget.style.transform = 'scale(1)'}>
                    Contact Sales <ArrowRight size={18} />
                </a>
            </div>
        </div>
    );
};

export default DemoView;
