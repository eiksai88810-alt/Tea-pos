const fs = require('fs');

const fixFile = (path) => {
  if (fs.existsSync(path)) {
    let content = fs.readFileSync(path, 'utf8');
    content = content.replace(/role:\s*"ADMIN"/g, 'role: "SUPER_ADMIN"');
    fs.writeFileSync(path, content);
  }
};

fixFile('prisma/seed.ts');
fixFile('scripts/test-database.ts');
