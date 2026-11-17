import React from 'react';
import { Plus, Trash2, Edit } from 'lucide-react';

const ProjectsView = () => {
    const mockProjects = [
        { id: 1, name: 'Modern Kitchen', date: '2023-10-24', thumbnail: '/designs/QUINCY BROWN_F1.png' },
        { id: 2, name: 'Sleek Bathroom', date: '2023-11-02', thumbnail: '/designs/tile1.png' },
        { id: 3, name: 'Living Room Wood', date: '2023-11-15', thumbnail: '/designs/tiles11.png' },
    ];

    return (
        <div style={{ padding: '2rem' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '2rem' }}>
                <h1 style={{ fontSize: '2rem', margin: 0 }}>My Projects</h1>
                <button style={{
                    background: '#000F45',
                    color: 'white',
                    border: 'none',
                    borderRadius: '0.5rem',
                    padding: '0.75rem 1.5rem',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '0.5rem',
                    fontWeight: 'bold',
                    cursor: 'pointer'
                }}>
                    <Plus size={20} /> New Project
                </button>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(300px, 1fr))', gap: '2rem' }}>
                {mockProjects.map(project => (
                    <div key={project.id} style={{
                        background: '#1e293b',
                        borderRadius: '1rem',
                        overflow: 'hidden',
                        border: '1px solid #334155'
                    }}>
                        <div style={{ height: '180px', background: '#0f172a', position: 'relative' }}>
                            <img src={project.thumbnail} alt={project.name} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                        </div>
                        <div style={{ padding: '1.25rem' }}>
                            <h3 style={{ margin: '0 0 0.5rem 0' }}>{project.name}</h3>
                            <p style={{ color: '#64748b', fontSize: '0.875rem', marginBottom: '1.25rem' }}>Created on {project.date}</p>
                            <div style={{ display: 'flex', gap: '1rem' }}>
                                <button style={{
                                    flex: 1,
                                    background: '#f1f5f9',
                                    border: '1px solid #e2e8f0',
                                    color: '#0f172a',
                                    padding: '0.5rem',
                                    borderRadius: '0.4rem',
                                    cursor: 'pointer',
                                    display: 'flex',
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                    gap: '0.4rem'
                                }}>
                                    <Edit size={16} /> Edit
                                </button>
                                <button style={{
                                    padding: '0.5rem',
                                    background: '#ef444410',
                                    border: '1px solid #ef444430',
                                    color: '#ef4444',
                                    borderRadius: '0.4rem',
                                    cursor: 'pointer'
                                }}>
                                    <Trash2 size={16} />
                                </button>
                            </div>
                        </div>
                    </div>
                ))}
            </div>
        </div>
    );
};

export default ProjectsView;
