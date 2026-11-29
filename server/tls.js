// HTTPS for testing on a phone. Phones only allow the microphone on secure
// (https) pages, and http://192.168.x.x is not secure. So for local testing we
// make a self-signed certificate for this computer's own addresses.
//
//   npm run https   ->  http://localhost:3000  and  https://<this-computer's-IP>:3443
//
// The phone will warn that the certificate is not trusted (it is made here,
// not by a public authority): tap "Advanced" -> "Proceed". For a real
// deployment, put the app behind a proper certificate (a reverse proxy or a
// hosting platform) instead.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

// This computer's addresses on the local network (Wi-Fi / LAN), IPv4 only.
export function lanAddresses() {
  return Object.values(os.networkInterfaces()).flat()
    .filter((a) => a && a.family === 'IPv4' && !a.internal && !a.address.startsWith('172.17.')) // skip Docker's bridge
    .map((a) => a.address);
}

// Returns { key, cert } for the HTTPS server, making (or remaking) a
// certificate when there is none or this computer's address has changed.
export function ensureCertificate(dir) {
  fs.mkdirSync(dir, { recursive: true });
  const keyFile = path.join(dir, 'key.pem');
  const certFile = path.join(dir, 'cert.pem');
  const forFile = path.join(dir, 'made-for.txt');
  const ips = lanAddresses();
  const madeFor = ['localhost', '127.0.0.1', ...ips].join(',');
  const fresh = fs.existsSync(keyFile) && fs.existsSync(certFile) && fs.existsSync(forFile) && fs.readFileSync(forFile, 'utf8') === madeFor;
  if (!fresh) {
    const san = ['DNS:localhost', 'IP:127.0.0.1', ...ips.map((ip) => `IP:${ip}`)].join(',');
    // No shell: arguments are passed directly to openssl.
    execFileSync('openssl', [
      'req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-sha256', '-days', '365',
      '-keyout', keyFile, '-out', certFile,
      '-subj', '/CN=Heli Saaku local test',
      '-addext', `subjectAltName=${san}`,
    ], { stdio: 'ignore' });
    fs.chmodSync(keyFile, 0o600);
    fs.writeFileSync(forFile, madeFor);
  }
  return { key: fs.readFileSync(keyFile), cert: fs.readFileSync(certFile), ips };
}
