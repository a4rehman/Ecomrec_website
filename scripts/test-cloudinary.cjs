const https = require('https');

async function main() {
  const rawHtml = await new Promise((resolve) => {
    https.get('https://www.saweracollection.com/', (res) => {
      let b = '';
      res.on('data', c => b += c);
      res.on('end', () => resolve(b));
    });
  });

  const cloudinaryUrls = [...rawHtml.matchAll(/(https:\/\/res\.cloudinary\.com\/[^\s"'<>]+)/g)]
    .map(m => m[1]);

  console.log('Total Cloudinary URL occurrences in HTML:', cloudinaryUrls.length);
  const uniqueCloudinary = [...new Set(cloudinaryUrls)];
  console.log('Unique Cloudinary URLs:', uniqueCloudinary.length);
  console.log('Sample Cloudinary URLs:', uniqueCloudinary.slice(0, 10));

  // Let's test Cloudinary concurrent requests
  console.log('\nTesting 40 concurrent requests to res.cloudinary.com directly...');
  const results = await Promise.all(uniqueCloudinary.slice(0, 40).map(async (u, idx) => {
    return new Promise((resolve) => {
      https.get(u, (res) => {
        let len = 0;
        res.on('data', c => len += c.length);
        res.on('end', () => resolve({ idx, status: res.statusCode, headers: res.headers, len }));
      }).on('error', err => resolve({ idx, error: err.message }));
    });
  }));

  const statusCounts = {};
  results.forEach(r => {
    const k = r.status || r.error;
    statusCounts[k] = (statusCounts[k] || 0) + 1;
  });
  console.log('Cloudinary status counts:', statusCounts);
  const non200 = results.filter(r => r.status !== 200);
  if (non200.length > 0) {
    console.log('Sample Cloudinary non-200:', non200);
  }
}

main().catch(console.error);
