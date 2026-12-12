const mongoose = require('mongoose');
const config = require('../config/config');
const User = require('../models/User');
const Domain = require('../models/Domain');
const Listing = require('../models/Listing');
const Request = require('../models/Request');
const Reservation = require('../models/Reservation');

function photo(emoji, c1, c2) {
  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="600">` +
    `<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1">` +
    `<stop offset="0" stop-color="${c1}"/><stop offset="1" stop-color="${c2}"/>` +
    `</linearGradient></defs>` +
    `<rect width="800" height="600" fill="url(#g)"/>` +
    `<circle cx="400" cy="300" r="175" fill="rgba(255,255,255,0.22)"/>` +
    `<text x="400" y="370" font-size="185" text-anchor="middle">${emoji}</text>` +
    `</svg>`;
  return 'data:image/svg+xml,' + encodeURIComponent(svg);
}

const PALETTE = {
  'Academics': ['#3b82f6', '#1e40af'],
  'Projects & Electronics': ['#8b5cf6', '#5b21b6'],
  'Hostel & Campus Life': ['#10b981', '#065f46'],
  'Sports & Fitness': ['#f97316', '#9a3412'],
  'Other Student Resources': ['#ec4899', '#9d174d'],
};

const OWNERS = [
  { name: 'Arjun Patel', email: 'demo.arjun@anurag.edu.in', bio: 'CSE final year - loves tinkering with electronics', verified: true },
  { name: 'Diya Reddy', email: 'demo.diya@anurag.edu.in', bio: 'Hostel B wing - always ready to lend a hand', verified: true },
  { name: 'Kabir Singh', email: 'demo.kabir@anurag.edu.in', bio: 'Mechanical dept - cycle and sports enthusiast' },
  { name: 'Meera Iyer', email: 'demo.meera@anurag.edu.in', bio: 'Library regular - books in, books out', verified: true },
  { name: 'Rohan Gupta', email: 'demo.rohan@anurag.edu.in', bio: 'Robotics club member - sensors and soldering irons' },
  { name: 'Ishita Verma', email: 'demo.ishita@anurag.edu.in', bio: 'Fine arts - drafting, design, doodles' },
];

const LISTINGS = [
  {
    owner: 0, title: 'Arduino Uno Starter Kit (with sensors)',
    description: 'Complete starter kit with Arduino Uno R3, breadboard, 40+ sensors (ultrasonic, DHT11, IR), jumper wires and a printed quick-start guide. Perfect for ECE mini projects. Pickup at Computer Lab Building.',
    type: 'sell', price: 500, condition: 'like_new', domain: 'Projects & Electronics', category: 'Arduino',
    tags: ['arduino', 'electronics', 'project', 'sensors'], location: 'Computer Lab Building', views: 120, daysAgo: 12,
    photos: [photo('🔌', '#8b5cf6', '#5b21b6')],
  },
  {
    owner: 1, title: 'Scientific Calculator fx-991EX (Casio)',
    description: 'Casio fx-991EX ClassWiz, 419 functions, fully working, screen scratch-free. Allowed in most exam halls. Selling because I graduated to the engineering model.',
    type: 'sell', price: 350, condition: 'good', domain: 'Academics', category: 'Calculators',
    tags: ['calculator', 'casio', 'exam'], location: 'Academic Block Lobby', views: 86, daysAgo: 11,
    photos: [photo('🧮', '#3b82f6', '#1e40af')],
  },
  {
    owner: 3, title: 'Lab Coat (Size L, white)',
    description: 'White cotton lab coat, size L, washed and ironed. Needed for chemistry and physics lab sessions. Lend for the semester - return by end of term, keep it clean please.',
    type: 'lend', condition: 'good', domain: 'Academics', category: 'Laboratory Equipment',
    tags: ['lab', 'coat', 'lend'], location: 'Academic Block Lobby', views: 64, daysAgo: 10,
    photos: [photo('🥼', '#3b82f6', '#1e40af')],
  },
  {
    owner: 2, title: 'Hero Sprint 26T Cycle',
    description: '26-inch gear cycle, recently serviced, new brake pads, minor scratches on the frame. Great for campus commuting. Renting out by the day - lock and key included.',
    type: 'rent', rentPrice: 40, rentDuration: 'day', deposit: 500, condition: 'good', domain: 'Sports & Fitness', category: 'Cycles',
    tags: ['cycle', 'rent', 'transport'], location: 'Sports Complex', views: 102, daysAgo: 9,
    photos: [photo('🚲', '#f97316', '#9a3412')],
  },
  {
    owner: 4, title: 'MacBook Air M1 (2020, 8GB/256GB)',
    description: 'Space grey MacBook Air M1, 8GB RAM, 256GB SSD, battery health 91%. Comes with charger and a sleeve. No dents, always used with a case. Reserved for a buyer meeting this week.',
    type: 'sell', price: 42000, condition: 'like_new', domain: 'Hostel & Campus Life', category: 'Electronics',
    tags: ['laptop', 'macbook', 'apple'], location: 'Hostel Gate', views: 118, daysAgo: 9, status: 'reserved', reservedBy: 1, reservedInDays: 2,
    photos: [photo('💻', '#10b981', '#065f46')],
  },
  {
    owner: 3, title: 'Engineering Mathematics Vol-1 (B.S. Grewal)',
    description: 'Higher Engineering Mathematics by B.S. Grewal - the classic yellow book. All pages intact, some pencil workings in early chapters (useful actually!). Free to a good home, first come first served.',
    type: 'donate', condition: 'fair', domain: 'Academics', category: 'Books',
    tags: ['book', 'maths', 'free', 'donate'], location: 'Library Entrance', views: 77, daysAgo: 8,
    photos: [photo('📖', '#3b82f6', '#1e40af')],
  },
  {
    owner: 4, title: 'Raspberry Pi 4 (4GB) with case + 32GB card',
    description: 'Raspberry Pi 4 Model B, 4GB RAM, includes plastic case, 32GB SanDisk card preloaded with Raspberry Pi OS, USB-C power supply. Ideal for home server or ML experiments.',
    type: 'sell', price: 4500, condition: 'new', domain: 'Projects & Electronics', category: 'Raspberry Pi',
    tags: ['raspberry pi', 'sbc', 'project'], location: 'Computer Lab Building', views: 58, daysAgo: 8,
    photos: [photo('🍇', '#8b5cf6', '#5b21b6')],
  },
  {
    owner: 1, title: 'Study Table + Chair (hostel set)',
    description: 'Sturdy wooden study table (120x60cm) + ergonomic chair, 1 year old, one small chip on the table edge (pictured in real life). Perfect hostel setup, must pick up from Hostel Gate - bring friends to carry it.',
    type: 'sell', price: 1200, condition: 'good', domain: 'Hostel & Campus Life', category: 'Furniture',
    tags: ['furniture', 'table', 'hostel'], location: 'Hostel Gate', views: 91, daysAgo: 7,
    photos: [photo('🪑', '#10b981', '#065f46')],
  },
  {
    owner: 2, title: 'Badminton Racket Set (Yonex x2 + shuttlecocks)',
    description: 'Two Yonex rackets (one lightly strung, one spare) with a tube of 6 feather shuttlecocks and a cover. Free to borrow for weekend matches at the Sports Complex - just return all pieces.',
    type: 'lend', condition: 'good', domain: 'Sports & Fitness', category: 'Sports Equipment',
    tags: ['badminton', 'racket', 'sports'], location: 'Sports Complex', views: 45, daysAgo: 6,
    photos: [photo('🏸', '#f97316', '#9a3412')],
  },
  {
    owner: 5, title: 'Drawing Kit - drafting board, T-scale, compass',
    description: 'Engineering drawing kit: A3 drafting board, mini drafter, T-scale, compass set, set squares and protractor. Used for one semester of engineering graphics, everything works.',
    type: 'sell', price: 600, condition: 'good', domain: 'Academics', category: 'Drawing Materials',
    tags: ['drawing', 'drafting', 'design'], location: 'Academic Block Lobby', views: 39, daysAgo: 6, status: 'sold',
    photos: [photo('📐', '#3b82f6', '#1e40af')],
  },
  {
    owner: 0, title: 'JBL Go 3 Bluetooth Speaker',
    description: 'Pocket-size JBL Go 3, punchy bass, IP67 water resistant, ~8h battery. Renting by the day for hostel parties and study sessions (you handle the volume, I handle the speaker).',
    type: 'rent', rentPrice: 25, rentDuration: 'day', condition: 'like_new', domain: 'Hostel & Campus Life', category: 'Electronics',
    tags: ['speaker', 'bluetooth', 'music'], location: 'Cafeteria', views: 73, daysAgo: 5,
    photos: [photo('🔊', '#10b981', '#065f46')],
  },
  {
    owner: 3, title: 'Stationery Bundle (pens, sticky notes, files)',
    description: 'Bundle of 12 gel pens, 5 sticky-note pads, 4 document files and a stapler. All new / unused. Giving it away - whoever is making a fresh start this semester, come get it at the Main Gate.',
    type: 'donate', condition: 'new', domain: 'Other Student Resources', category: 'Stationery',
    tags: ['stationery', 'free', 'donate'], location: 'Main Gate', views: 54, daysAgo: 4,
    photos: [photo('🖇️', '#ec4899', '#9d174d')],
  },
  {
    owner: 2, title: 'Fitbit Charge 5',
    description: 'Fitbit Charge 5 with original band + extra sport band, battery lasts ~6 days, no screen scratches. Great for tracking runs around the campus track. Selling because I switched to a watch.',
    type: 'sell', price: 3000, condition: 'like_new', domain: 'Sports & Fitness', category: 'Fitness',
    tags: ['fitness', 'smartwatch', 'tracker'], location: 'Sports Complex', views: 67, daysAgo: 3,
    photos: [photo('⌚', '#f97316', '#9a3412')],
  },
  {
    owner: 1, title: 'TI-84 Plus CE Graphing Calculator',
    description: 'Texas Instruments TI-84 Plus CE, colour screen, loaded with exam-approved apps. Renting for the mid-term season - includes hard case. Currently reserved for a junior until this weekend.',
    type: 'rent', rentPrice: 60, rentDuration: 'week', condition: 'good', domain: 'Academics', category: 'Calculators',
    tags: ['calculator', 'graphing', 'ti-84'], location: 'Library Entrance', views: 88, daysAgo: 2, status: 'reserved', reservedBy: 4, reservedInDays: 3,
    photos: [photo('📈', '#3b82f6', '#1e40af')],
  },
  {
    owner: 0, title: 'Soldering Station + Iron (temperature controlled)',
    description: 'Adjustable-temperature soldering station with stand, sponge, tips and a roll of lead-free solder. Used for two robotics builds, heats up in 15 seconds. Everything works perfectly.',
    type: 'sell', price: 850, condition: 'good', domain: 'Projects & Electronics', category: 'Tools',
    tags: ['soldering', 'tools', 'electronics'], location: 'Computer Lab Building', views: 49, daysAgo: 1,
    photos: [photo('🔧', '#8b5cf6', '#5b21b6')],
  },
];

const DEMO_REQUESTS = [
  {
    owner: 5, title: 'Digital Multimeter for circuit lab',
    description: 'Need a working digital multimeter (any decent brand) for our circuit analysis lab submissions over the next two weeks. Will return with batteries replaced.',
    type: 'borrow', daysAhead: 9, domain: 'Projects & Electronics', category: 'Components',
    tags: ['multimeter', 'lab', 'electronics'], location: 'Computer Lab Building',
  },
  {
    owner: 1, title: 'Mini fridge for hostel room (rent)',
    description: 'Looking to rent a small fridge for the semester - hostel room B-214. Willing to pay a monthly rent and a deposit. Pickup and drop handled by me.',
    type: 'rent', daysAhead: 20, duration: '1 semester', domain: 'Hostel & Campus Life', category: 'Room Essentials',
    tags: ['fridge', 'hostel', 'rent'], location: 'Hostel Gate',
  },
  {
    owner: 3, title: 'DBMS textbook for midterms (Korth)',
    description: 'Need Fundamentals of Database Systems (Korth) for the DBMS midterms - any edition is fine, will take good care of it and return within a week.',
    type: 'borrow', daysAhead: 6, domain: 'Academics', category: 'Books',
    tags: ['book', 'dbms', 'study'], location: 'Library Entrance',
  },
  {
    owner: 2, title: 'Buying: graph paper pads + drafting tools',
    description: 'Need 3 graph paper pads (A4) and a set of coloured pencils before the graphics assignment deadline. Willing to buy new or like-new from anyone near the Admin Block.',
    type: 'buy', daysAhead: 4, domain: 'Academics', category: 'Drawing Materials',
    tags: ['graph-paper', 'drawing', 'assignment'], location: 'Admin Block',
  },
];

const DEMO_TITLES = LISTINGS.map((l) => l.title);
const REQUEST_TITLES = DEMO_REQUESTS.map((r) => r.title);

async function main() {
  await mongoose.connect(config.MONGODB_URI);
  console.log('MongoDB connected');

  const ownerIds = [];
  for (const o of OWNERS) {
    let u = await User.findOne({ email: o.email });
    if (!u) {
      u = await User.create({
        name: o.name,
        email: o.email,
        password: 'Demo@123',
        bio: o.bio,
        verified: !!o.verified,
        role: 'student',
      });
      console.log('created owner', o.email);
    }
    ownerIds.push(u._id);
  }

  const domains = await Domain.find();
  const domainByName = Object.fromEntries(domains.map((d) => [d.name, d]));

  const wiped = await Listing.deleteMany({});
  const wipedRes = await Reservation.deleteMany({});
  console.log(`wiped listings=${wiped.deletedCount} reservations=${wipedRes.deletedCount}`);

  const docs = LISTINGS.map((l) => {
    const dom = domainByName[l.domain];
    if (!dom) throw new Error('Domain not found: ' + l.domain);
    const cat = dom.categories.find((c) => c.name === l.category) || dom.categories[0];
    const now = Date.now();
    const created = new Date(now - l.daysAgo * 86400000 - Math.floor(Math.random() * 5) * 3600000);
    const doc = {
      owner: ownerIds[l.owner],
      title: l.title,
      description: l.description,
      photos: l.photos,
      type: l.type,
      price: l.price,
      rentPrice: l.rentPrice,
      rentDuration: l.rentDuration,
      deposit: l.deposit || 0,
      condition: l.condition,
      domain: dom._id,
      category: cat.name,
      subcategory: (cat.items && cat.items[0] && cat.items[0].name) || '',
      tags: l.tags,
      status: l.status || 'available',
      location: l.location,
      views: l.views,
      availability: 'demo',
      _createdAt: created,
    };
    if (l.status === 'reserved') {
      doc.reservedBy = ownerIds[l.reservedBy];
      doc.reservedUntil = new Date(now + l.reservedInDays * 86400000);
    }
    return doc;
  });

  const created = [];
  for (const d of docs) {
    const createdAt = d._createdAt;
    delete d._createdAt;
    const ins = await Listing.create(d);
    await Listing.collection.updateOne({ _id: ins._id }, { $set: { createdAt, updatedAt: createdAt } });
    created.push(ins);
  }
  console.log('inserted listings', created.length);

  let reservations = 0;
  for (const d of docs) {
    if (d.status === 'reserved') {
      await Reservation.create({
        listing: created[docs.indexOf(d)]._id,
        user: d.reservedBy,
        expiresAt: d.reservedUntil,
        status: 'active',
      });
      reservations++;
    }
  }
  console.log('inserted reservations', reservations);

  const deletedReqs = await Request.deleteMany({ title: { $in: REQUEST_TITLES } });
  const reqDocs = [];
  for (const r of DEMO_REQUESTS) {
    const dom = domainByName[r.domain];
    const cat = dom.categories.find((c) => c.name === r.category) || dom.categories[0];
    reqDocs.push({
      requester: ownerIds[r.owner],
      title: r.title,
      description: r.description,
      type: r.type,
      requiredDate: new Date(Date.now() + r.daysAhead * 86400000),
      duration: r.duration,
      domain: dom._id,
      category: cat.name,
      tags: r.tags,
      status: 'active',
    });
  }
  await Request.insertMany(reqDocs);
  console.log(`requests: removed=${deletedReqs.deletedCount} inserted=${reqDocs.length}`);

  for (let i = 0; i < OWNERS.length; i++) {
    const count = await Listing.countDocuments({ owner: ownerIds[i] });
    await User.updateOne({ _id: ownerIds[i] }, { $set: { 'reputation.listings': count } });
  }

  const totals = {
    users: await User.countDocuments(),
    listings: await Listing.countDocuments(),
    requests: await Request.countDocuments(),
    reservations: await Reservation.countDocuments(),
  };
  console.log('FINAL', JSON.stringify(totals));
  await mongoose.disconnect();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
