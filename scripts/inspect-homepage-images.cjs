const https = require('https');

https.get('https://www.saweracollection.com/', (res) => {
  let body = '';
  res.on('data', c => body += c);
  res.on('end', () => {
    console.log('Homepage response size:', body.length);
    // Find all <img ...>
    const imgs = [...body.matchAll(/<img\s+[^>]*>/gi)].map(m => m[0]);
    console.log(`\nFound ${imgs.length} <img> tags on homepage:`);
    imgs.slice(0, 15).forEach((tag, i) => {
      const srcMatch = tag.match(/src="([^"]+)"/);
      const loadingMatch = tag.match(/loading="([^"]+)"/);
      const fetchMatch = tag.match(/fetchpriority="([^"]+)"/i);
      console.log(`[${i+1}] src: ${srcMatch ? srcMatch[1].slice(0, 80) : 'none'} | loading: ${loadingMatch ? loadingMatch[1] : 'none'} | fetchpriority: ${fetchMatch ? fetchMatch[1] : 'none'}`);
    });

    // Find all <picture>
    const pictures = [...body.matchAll(/<picture[^>]*>[\s\S]*?<\/picture>/gi)].map(m => m[0]);
    console.log(`\nFound ${pictures.length} <picture> tags on homepage:`);
    pictures.forEach((pic, i) => {
      console.log(`\nPicture [${i+1}]:\n${pic.slice(0, 400)}...`);
    });

    // Find all <link rel="preload" ...>
    const preloads = [...body.matchAll(/<link\s+[^>]*rel="preload"[^>]*>/gi)].map(m => m[0]);
    console.log(`\nFound ${preloads.length} <link rel="preload"> tags:`);
    preloads.forEach((p, i) => console.log(`[${i+1}] ${p}`));
  });
});
