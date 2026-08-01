const fs = require('fs');
let code = fs.readFileSync('server.ts', 'utf8');

const regex = /\/\/ Middleware to verify Library Admin or Super Admin[\s\S]*?\/\/ API routes/m;
const replacement = `// API routes`;

if(regex.test(code)){
  fs.writeFileSync('server.ts', code.replace(regex, replacement));
  console.log("Success patch server");
} else {
  console.log("Not found patch server!");
}
