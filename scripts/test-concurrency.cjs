const https = require('https');

function get(url) {
  return new Promise((resolve, reject) => {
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
      res.on('end', () => resolve({ statusCode: res.statusCode, headers: res.headers, len: dataLen, body: bodySample }));
    });
    req.on('error', reject);
    req.setTimeout(15000, () => {
      req.destroy();
      reject(new Error('timeout'));
    });
  });
}

async function main() {
  const rawHtml = await new Promise((resolve) => {
    https.get('https://www.saweracollection.com/', (res) => {
      let b = '';
      res.on('data', c => b += c);
      res.on('end', () => resolve(b));
    });
  });

  const imgUrls = [...rawHtml.matchAll(/(\/_next\/image\?[^"'\s>]+)/g)]
    .map(m => m[1].replace(/&amp;/g, '&'))
    .map(u => `https://www.saweracollection.com${u}`);

  const uniqueUrls = [...new Set(imgUrls)];
  console.log(`Testing 75 concurrent requests...`);
  const t0 = Date.now();
  const results = await Promise.all(uniqueUrls.slice(0, 75).map(async (u, idx) => {
    try {
      const res = await get(u);
      return { idx, status: res.statusCode, len: res.len, server: res.headers['server'], body: res.body };
    } catch (e) {
      return { idx, error: e.message };
    }
  }));
  const elapsed = Date.now() - t0;
  console.log(`Finished 75 requests in ${elapsed}ms:`);
  const statusCounts = {};
  results.forEach(r => {
    const k = r.status || r.error;
    statusCounts[k] = (statusCounts[k] || 0) + 1;
  });
  console.log('Status counts:', statusCounts);
  const sample429 = results.find(r => r.status === 429);
  if (sample429) {
    console.log('Sample 429 details:', {
      server: sample429.server,
      body: sample429.body.slice(0, 300)
    });
  }
}

main().catch(console.error);
