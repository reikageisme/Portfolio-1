const express = require('express');
const fs = require('fs');
const path = require('path');

const app = express();
const port = process.env.PORT || 3000;
const PUBLIC_DIR = path.join(__dirname, 'public');
const DATA_FILE = path.join(__dirname, 'data', 'profile.json');
const MUSIC_DIR = path.join(PUBLIC_DIR, 'music');
const AUDIO_EXT = new Set(['.mp3', '.ogg', '.m4a', '.wav', '.webm', '.opus']);

app.disable('x-powered-by');
app.set('trust proxy', true);

// Security headers for every response
app.use((req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Frame-Options', 'DENY');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=(), payment=()');
    res.setHeader('Cross-Origin-Opener-Policy', 'same-origin');
    next();
});

// Static files. Videos/images are big and rarely change: let browsers cache them.
app.use(express.static(PUBLIC_DIR, {
    setHeaders(res, filePath) {
        const ext = path.extname(filePath).toLowerCase();
        if (['.mp4', '.webm', '.jpg', '.jpeg', '.png', '.gif', '.webp', '.mp3', '.ogg', '.m4a'].includes(ext)) {
            res.setHeader('Cache-Control', 'public, max-age=604800');
        } else {
            res.setHeader('Cache-Control', 'no-cache');
        }
    }
}));

// Anti-scraping for the API: block obvious automated clients
const BLOCKED_AGENTS = ['curl', 'wget', 'postman', 'python', 'java', 'libwww', 'ruby', 'go-http-client', 'axios', 'node-fetch', 'httpie', 'scrapy'];
app.use('/api', (req, res, next) => {
    const ua = (req.headers['user-agent'] || '').toLowerCase().trim();
    if (!ua || BLOCKED_AGENTS.some(agent => ua.includes(agent))) {
        return res.status(403).json({ error: 'Access denied: automated requests are not allowed.' });
    }
    res.setHeader('Cache-Control', 'no-cache');
    next();
});

// Profile data lives in data/profile.json — edit it and refresh, no restart or reseed needed.
app.get('/api/profile', async (req, res) => {
    try {
        const raw = await fs.promises.readFile(DATA_FILE, 'utf8');
        res.type('json').send(raw);
    } catch (error) {
        console.error('Cannot read profile data:', error.message);
        res.status(500).json({ error: 'Internal server error' });
    }
});

// Tracks dropped into public/music/ are picked up automatically by the player.
app.get('/api/music', async (req, res) => {
    try {
        const files = await fs.promises.readdir(MUSIC_DIR);
        const tracks = files
            .filter(f => AUDIO_EXT.has(path.extname(f).toLowerCase()))
            .sort()
            .map(f => ({
                title: path.basename(f, path.extname(f)).replace(/[_-]+/g, ' ').trim(),
                src: 'music/' + encodeURIComponent(f)
            }));
        res.json(tracks);
    } catch {
        res.json([]);
    }
});

app.use('/api', (req, res) => res.status(404).json({ error: 'Not found' }));

// Everything else serves the single page
app.get('*', (req, res) => {
    res.sendFile(path.join(PUBLIC_DIR, 'index.html'));
});

app.listen(port, () => {
    console.log(`Server is running at http://localhost:${port}`);
});
