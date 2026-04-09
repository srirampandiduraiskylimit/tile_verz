import React, { useState, useEffect } from 'react';
import { Search, Filter } from 'lucide-react';
import { useAppDispatch, useAppSelector } from '../../store/hooks';
import { fetchTiles } from '../../store/slices/tilesSlice';

const CatalogView = () => {
    const dispatch = useAppDispatch();
    const { items: tiles, loading, error } = useAppSelector((state) => state.tiles);
    const [searchTerm, setSearchTerm] = useState('');

    useEffect(() => {
        dispatch(fetchTiles());
    }, [dispatch]);

    return (
        <div style={{ padding: '2rem' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '2rem' }}>
                <h1 style={{ fontSize: '2rem', margin: 0 }}>Tile Catalog</h1>
                <div style={{ display: 'flex', gap: '1rem' }}>
                    <div style={{ position: 'relative' }}>
                        <Search size={18} style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)', color: '#64748b' }} />
                        <input
                            type="text"
                            placeholder="Search tiles..."
                            value={searchTerm}
                            onChange={(e) => setSearchTerm(e.target.value)}
                            style={{
                                background: '#ffffff',
                                border: '1px solid #e2e8f0',
                                borderRadius: '0.5rem',
                                padding: '0.75rem 1rem 0.75rem 2.5rem',
                                color: '#0f172a',
                                width: '300px'
                            }}
                        />
                    </div>
                    <button style={{
                        background: '#ffffff',
                        border: '1px solid #e2e8f0',
                        borderRadius: '0.5rem',
                        padding: '0.75rem 1rem',
                        color: '#0f172a',
                        display: 'flex',
                        alignItems: 'center',
                        gap: '0.5rem',
                        cursor: 'pointer'
                    }}>
                        <Filter size={18} /> Filters
                    </button>
                </div>
            </div>

            {loading && (
                <div style={{ textAlign: 'center', padding: '3rem', color: '#64748b' }}>
                    Loading tiles...
                </div>
            )}
            {error && (
                <div style={{ textAlign: 'center', padding: '3rem', color: '#ef4444' }}>
                    Error loading tiles: {error.message || error}
                </div>
            )}
            {!loading && !error && (
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(250px, 1fr))', gap: '2rem' }}>
                    {tiles
                        .filter(tile => 
                            !searchTerm || 
                            tile.name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
                            tile.tileType?.toLowerCase().includes(searchTerm.toLowerCase())
                        )
                        .map(tile => (
                            <div key={tile._id || tile.id} style={{
                                background: '#ffffff',
                                borderRadius: '1rem',
                                overflow: 'hidden',
                                border: '1px solid #e2e8f0',
                                transition: 'transform 0.2s',
                                cursor: 'pointer',
                                boxShadow: '0 1px 3px rgba(0,0,0,0.06)'
                            }}
                                onMouseEnter={e => e.currentTarget.style.transform = 'translateY(-4px)'}
                                onMouseLeave={e => e.currentTarget.style.transform = 'translateY(0)'}
                            >
                                <div style={{ height: '200px', background: '#f8fafc' }}>
                                    {tile.texture?.tile?.url ? (
                                        <img 
                                            src={tile.texture.tile.url} 
                                            alt={tile.name || 'Tile'} 
                                            style={{ width: '100%', height: '100%', objectFit: 'cover' }} 
                                        />
                                    ) : (
                                        <div style={{ 
                                            width: '100%', 
                                            height: '100%', 
                                            display: 'flex', 
                                            alignItems: 'center', 
                                            justifyContent: 'center',
                                            color: '#64748b'
                                        }}>
                                            No Image
                                        </div>
                                    )}
                                </div>
                                <div style={{ padding: '1.25rem' }}>
                                    <h3 style={{ margin: '0 0 0.5rem 0' }}>{tile.name || 'Unnamed Tile'}</h3>
                                    <div style={{ display: 'flex', justifyContent: 'space-between', color: '#64748b', fontSize: '0.875rem' }}>
                                        <span>
                                            {tile.tileSize?.width && tile.tileSize?.height 
                                                ? `${tile.tileSize.width}x${tile.tileSize.height}mm (${Math.round(tile.tileSize.width / 10)}x${Math.round(tile.tileSize.height / 10)}cm)`
                                                : 'N/A'
                                            }
                                        </span>
                                        <span>{tile.tileType || 'N/A'}</span>
                                    </div>
                                </div>
                            </div>
                        ))}
                    {tiles.length === 0 && !loading && (
                        <div style={{ gridColumn: '1 / -1', textAlign: 'center', padding: '3rem', color: '#64748b' }}>
                            No tiles found. Start by uploading tiles in the admin panel.
                        </div>
                    )}
                </div>
            )}
        </div>
    );
};

export default CatalogView;
