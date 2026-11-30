const https = require('https');

function get(url) {
  return new Promise((resolve, reject) => {
    https.get(url, { headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36' } }, (res) => {
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => resolve({ statusCode: res.statusCode, headers: res.headers, body: data }));
    }).on('error', reject);
  });
}

async function main() {
  const home = await get('https://www.saweracollection.com/');
  console.log('Homepage Status:', home.statusCode);
  console.log('Server:', home.headers['server'] || home.headers['x-powered-by'] || 'unknown');
  console.log('Cache-Control:', home.headers['cache-control']);
  console.log('Content-Encoding:', home.headers['content-encoding']);
  console.log('Body Length:', home.body.length);

  // Extract all src and href from HTML
  const imgMatches = [...home.body.matchAll(/<img[^>]+src=["']([^"']+)["']/gi)].map(m => m[1]);
  const srcsetMatches = [...home.body.matchAll(/srcset=["']([^"']+)["']/gi)].flatMap(m => m[1].split(',').map(s => s.trim().split(' ')[0]));
  const scriptMatches = [...home.body.matchAll(/<script[^>]+src=["']([^"']+)["']/gi)].map(m => m[1]);
  const linkMatches = [...home.body.matchAll(/<link[^>]+href=["']([^"']+)["']/gi)].map(m => m[1]);

  console.log('Unique Image Sources:', new Set(imgMatches).size);
  console.log('Sample Image Sources:', [...new Set(imgMatches)].slice(0, 10));
  console.log('Script Sources:', scriptMatches.length);
  console.log('Link Sources:', linkMatches.length);

  // Check how many images are Next.js optimized vs direct
  const allImages = [...new Set([...imgMatches, ...srcsetMatches])];
  console.log('Total unique images in HTML:', allImages.length);

  const nextImages = allImages.filter(u => u.includes('/_next/image'));
  const cloudinaryImages = allImages.filter(u => u.includes('cloudinary.com'));
  const localImages = allImages.filter(u => !u.startsWith('http') && !u.includes('/_next/image'));
  console.log('next/image count:', nextImages.length);
  console.log('Direct Cloudinary count:', cloudinaryImages.length);
  console.log('Local images count:', localImages.length);

  // Let's test a batch of 10 next/image requests concurrently to see if they return 429!
  console.log('\nTesting next/image concurrency (batch of 15)...');
  const testUrls = nextImages.slice(0, 15).map(u => u.startsWith('http') ? u : `https://www.saweracollection.com${u}`);
  const results = await Promise.all(testUrls.map(async (u) => {
    try {
      const r = await get(u);
      return { url: u.slice(0, 60), status: r.statusCode, cache: r.headers['x-nextjs-cache'] || r.headers['cf-cache-status'] || r.headers['cache-control'] };
    } catch (e) {
      return { url: u.slice(0, 60), error: e.message };
    }
  }));
  console.log('Batch results:', results);
}

main().catch(console.error);
