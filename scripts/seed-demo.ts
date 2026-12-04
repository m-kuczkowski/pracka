import { seedDemo, demoRepository } from '../src/lib/server/seed';
await seedDemo(demoRepository());
console.log('DEMO gotowe: 15 fikcyjnych ofert, 2 master CV, historia aplikacji.');
