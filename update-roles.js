const fs = require('fs');
const files = [
  'app/api/admin-auth/request-otp/route.ts',
  'app/api/audit/logs/route.ts',
  'app/api/dashboard/overview/route.ts',
  'app/api/kitchen/orders/[id]/status/route.ts',
  'app/api/kitchen/orders/route.ts',
  'app/api/orders/[id]/bill/route.ts',
  'app/api/orders/[id]/items/[itemId]/deliver/route.ts',
  'app/api/orders/[id]/items/route.ts',
  'app/api/orders/[id]/payment/cancel/route.ts',
  'app/api/orders/[id]/payment/confirm/route.ts',
  'app/api/orders/[id]/payment/request/route.ts',
  'app/api/orders/active/route.ts',
  'app/api/orders/route.ts',
  'app/api/reports/daily/route.ts'
];

files.forEach(f => {
  try {
    let c = fs.readFileSync(f, 'utf8');
    c = c.replace(/roles:\s*\["ADMIN"\]/g, 'roles: ["SUPER_ADMIN", "MANAGER", "COUNTER"]');
    c = c.replace(/roles:\s*\["ADMIN",\s*"WAITER"\]/g, 'roles: ["SUPER_ADMIN", "MANAGER", "COUNTER", "WAITER"]');
    fs.writeFileSync(f, c);
  } catch(e) {
    console.error(e);
  }
});
