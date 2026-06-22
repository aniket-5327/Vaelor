const fs = require('fs');
const path = require('path');

const filePath = path.join(__dirname, '..', 'src', 'utils', 'niDatabase.ts');
const content = fs.readFileSync(filePath, 'utf8');

const regex = /name:\s*"([^"]+)"/g;
let match;
const names = [];

while ((match = regex.exec(content)) !== null) {
  names.push(match[1]);
}

console.log(`Extracted ${names.length} names.`);

function normalize(name) {
  // lowercase
  let n = name.toLowerCase();
  // remove brackets/parentheses
  n = n.replace(/[\[\]()]/g, '');
  // remove punctuation (e.g. commas, slashes, hyphens, colons, semi-colons, periods, etc.)
  // We can use a regex for punctuation: [.,\/#!$%\^&\*;:{}=\-_`~?]
  n = n.replace(/[.,\/#!$%\^&\*;:{}=\-_`~?]/g, ' ');
  // collapse multiple spaces
  n = n.replace(/\s+/g, ' ');
  // trim whitespace
  n = n.trim();
  return n;
}

const normalizedNames = names.map(normalize);
fs.writeFileSync(path.join(__dirname, 'normalized_names.json'), JSON.stringify(normalizedNames, null, 2));

console.log('Normalized names written to normalized_names.json');
// Print the first 10 for validation
console.log(normalizedNames.slice(0, 10));
