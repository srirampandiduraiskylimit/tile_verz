import { useEffect } from 'react';

const SEO = ({ title, description, keywords }) => {
    useEffect(() => {
        const defaultTitle = 'Tilesverz | Premium tile & room visualizer';
        document.title = title
            ? (/tilesverz/i.test(title) ? title : `${title} | Tilesverz`)
            : defaultTitle;

        let metaDescription = document.querySelector('meta[name="description"]');
        if (!metaDescription) {
            metaDescription = document.createElement('meta');
            metaDescription.name = 'description';
            document.head.appendChild(metaDescription);
        }
        metaDescription.content = description || 'Experience the future of interior design with our high-fidelity 3D and 2D tile visualizer. Transform your space with premium marble, ceramic, and porcelain tiles.';

        let metaKeywords = document.querySelector('meta[name="keywords"]');
        if (!metaKeywords) {
            metaKeywords = document.createElement('meta');
            metaKeywords.name = 'keywords';
            document.head.appendChild(metaKeywords);
        }
        metaKeywords.content = keywords || 'tiles, visualizer, 3D interior design, 2D floor plan, marble tiles, ceramic tiles, room visualizer';
    }, [title, description, keywords]);

    return null;
};

export default SEO;
