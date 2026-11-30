export default {
  async headers() {
    return [
      {
        source: '/',
        headers: [
          {
            key: 'Link',
            value: `<${process.env.NEXT_PUBLIC_SITE_URL || 'https://www.saweracollection.com'}/llms.txt>; rel=\"alternate\"; type=\"text/plain\", <${process.env.NEXT_PUBLIC_SITE_URL || 'https://www.saweracollection.com'}/index.md>; rel=\"alternate\"; type=\"text/markdown\"`,
          },
        ],
      },
    ];
  },
};
  async headers() {
    return [
      {
        source: '/',
        headers: [
          {
            key: 'Link',
            value: `<${process.env.NEXT_PUBLIC_SITE_URL || 'https://www.saweracollection.com'}/llms.txt>; rel="alternate"; type="text/plain", <${process.env.NEXT_PUBLIC_SITE_URL || 'https://www.saweracollection.com'}/index.md>; rel="alternate"; type="text/markdown"`,
          },
        ],
      },
    ];
  },
};
