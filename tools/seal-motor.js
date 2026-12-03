// Skriver vendor/blissmotor/SHA256SUMS. Körs BARA när motorn medvetet byts mot en ny version från Blissverktyget:
//   node tools/seal-motor.js
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const dir = path.join(__dirname, '..', 'vendor', 'blissmotor');
const files = fs.readdirSync(dir).filter((f) => f.endsWith('.js')).sort();
const lines = files.map((f) => `${crypto.createHash('sha256').update(fs.readFileSync(path.join(dir, f))).digest('hex')}  ${f}`);
fs.writeFileSync(path.join(dir, 'SHA256SUMS'), lines.join('\n') + '\n');
console.log(lines.join('\n'));
