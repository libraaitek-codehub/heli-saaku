// Add or update an officer account.
//   npm run officer:add -- --id ae-hebbal --name "A. Kumar" --designation "Assistant Engineer" --ward Hebbal --ward-no 22
//   (or --zone West, or --all). The password is read from the OFFICER_PASSWORD
//   variable, or typed in when asked; it is stored only as a scrypt hash.
import fs from 'node:fs';
import readline from 'node:readline';
import { hashPassword, DEFAULT_OFFICERS_FILE } from '../server/auth.js';

// Read --name value pairs from the command line.
const args = process.argv.slice(2);
const opt = (name) => { const i = args.indexOf(`--${name}`); return i >= 0 ? args[i + 1] : undefined; };
const id = opt('id');
if (!id || !(opt('ward') || opt('zone') || args.includes('--all'))) {
  console.error('Need --id and one of --ward <name>, --zone <name> or --all');
  process.exit(1);
}

// The password from OFFICER_PASSWORD, or typed in (never as a command-line
// argument, which would end up in the shell history).
async function password() {
  if (process.env.OFFICER_PASSWORD) return process.env.OFFICER_PASSWORD;
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  const p = await new Promise((r) => rl.question('Password (at least 10 characters): ', r));
  rl.close();
  return p;
}

const pw = await password();
if (pw.length < 10) { console.error('Password must be at least 10 characters'); process.exit(1); }

// Add the account, replacing any with the same ID, and save.
const file = process.env.OFFICERS_FILE || DEFAULT_OFFICERS_FILE;
const data = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : { officers: [] };
const account = {
  id, name: opt('name') || id, designation: opt('designation') || 'Ward officer',
  ...(opt('ward') ? { ward: opt('ward'), wardNo: opt('ward-no') || null } : {}),
  ...(opt('zone') ? { zone: opt('zone') } : {}),
  ...(args.includes('--all') ? { all: true } : {}),
  passwordHash: hashPassword(pw),
};
data.officers = [...data.officers.filter((o) => o.id !== id), account];
fs.writeFileSync(file, `${JSON.stringify(data, null, 2)}\n`);
console.log(`Saved officer "${id}" in ${file}`);
