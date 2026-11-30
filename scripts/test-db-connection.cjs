require('dotenv').config();
const mariadb = require('mariadb');
const { PrismaMariaDb } = require('@prisma/adapter-mariadb');
const { PrismaClient } = require('@prisma/client');

function parseDbUrl(urlStr){
  const url = new URL(urlStr);
  let password = url.password;
  try{ password = decodeURIComponent(url.password);}catch(e){}
  return {
    host: url.hostname || 'localhost',
    port: url.port ? parseInt(url.port,10) : 3306,
    user: decodeURIComponent(url.username||''),
    password,
    database: url.pathname ? url.pathname.replace(/^\//,'') : undefined,
    connectTimeout: 10000,
  };
}

const dbUrl = process.env.DATABASE_URL;
if(!dbUrl){
  console.error('DATABASE_URL not set');
  process.exit(1);
}
const config = parseDbUrl(dbUrl);
const pool = mariadb.createPool(config);
const adapter = new PrismaMariaDb(pool);
const prisma = new PrismaClient({adapter});

prisma.product.findFirst()
  .then(p=>{ console.log('Connection OK, first product:', p); })
  .catch(e=>{ console.error('DB error:', e.message); })
  .finally(()=> prisma.$disconnect());
