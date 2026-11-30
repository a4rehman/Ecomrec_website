const https = require('https');

function get(url) {
  return new Promise((resolve) => {
    const req = https.get(url, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
        'Accept': 'image/avif,image/webp,image/apng,image/svg+xml,image/*,*/*;q=0.8',
        'Referer': 'https://www.saweracollection.com/'
      }
    }, (res) => {
      let dataLen = 0;
      let bodySample = '';
      res.on('data', chunk => {
        dataLen += chunk.length;
        if (bodySample.length < 500) bodySample += chunk.toString('utf8');
      });
      res.on('end', () => resolve({
        statusCode: res.statusCode,
        headers: res.headers,
        len: dataLen,
        body: bodySample,
        statusMessage: res.statusMessage
      }));
    });
    req.on('error', (err) => resolve({ error: err.message }));
    req.setTimeout(12000, () => {
      req.destroy();
      resolve({ error: 'timeout' });
    });
  });
}

async function main() {
  // Fetch homepage HTML
  console.log('Fetching live homepage...');
  const home = await get('https://www.saweracollection.com/');
  const html = home.body;

  // Extract clean Cloudinary URLs from data
  const rawUrls = [...home.body.matchAll(/https:\/\/res\.cloudinary\.com\/[a-zA-Z0-9_\/.,-]+/g)].map(m => m[0]);
  const cleanCloudinary = [...new Set(rawUrls)].filter(u => u.includes('/image/upload/') && (u.endsWith('.jpg') || u.endsWith('.png') || u.endsWith('.webp')));

  console.log(`Found ${cleanCloudinary.length} clean Cloudinary image URLs.`);

  // Test 1: Cloudinary direct burst of 50 images
  console.log('\n--- TEST 1: Direct Cloudinary Burst (50 concurrent) ---');
  const cloudRes = await Promise.all(cleanCloudinary.slice(0, 50).map(u => get(u)));
  const cloudCounts = {};
  cloudRes.forEach(r => {
    const k = r.statusCode || r.error;
    cloudCounts[k] = (cloudCounts[k] || 0) + 1;
  });
  console.log('Cloudinary status counts:', cloudCounts);
  const cloud429 = cloudRes.filter(r => r.statusCode === 429);
  console.log('Cloudinary 429 count:', cloud429.length);

  // Test 2: Next.js Image Optimization on saweracollection.com (50 concurrent)
  console.log('\n--- TEST 2: saweracollection.com /_next/image Burst (50 concurrent) ---');
  const nextUrls = cleanCloudinary.slice(0, 50).map(u => {
    return `https://www.saweracollection.com/_next/image?url=${encodeURIComponent(u)}&w=640&q=80`;
  });
  const nextRes = await Promise.all(nextUrls.map(u => get(u)));
  const nextCounts = {};
  nextRes.forEach(r => {
    const k = r.statusCode || r.error;
    nextCounts[k] = (nextCounts[k] || 0) + 1;
  });
  console.log('saweracollection.com next/image status counts:', nextCounts);
  const next429 = nextRes.filter(r => r.statusCode === 429);
  console.log('next/image 429 count:', next429.length);
  if (next429.length > 0) {
    console.log('Sample next/image 429:', next429[0]);
  }

  // Test 3: LiteSpeed rapid sequential burst (simulating browser asset loader)
  console.log('\n--- TEST 3: Rapid Sequential Burst to saweracollection.com (60 requests) ---');
  let sawera429Count = 0;
  for (let i = 0; i < 60; i++) {
    const u = nextUrls[i % nextUrls.length];
    const r = await get(u);
    if (r.statusCode === 429) {
      sawera429Count++;
      if (sawera429Count === 1) {
        console.log(`First 429 encountered at request #${i}:`, {
          server: r.headers['server'],
          retryAfter: r.headers['retry-after'],
          body: r.body.slice(0, 200)
        });
      }
    }
  }
  console.log(`Sequential burst 429 count: ${sawera429Count} / 60`);
}

main().catch(console.error);
