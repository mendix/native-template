// Secret detection for the guard: file names (staged files) and high-confidence token shapes (staged diff, prompts).
// Names only are ever reported, never the matched text.

export const SECRET_FILE_PATTERNS = [
    { name: 'environment file', re: /(^|\/)\.env(\.(?!example$|sample$|template$|dist$)[^/]+)?$/i },
    { name: 'keystore', re: /\.(keystore|jks)$/i },
    { name: 'signing certificate or key', re: /\.(p12|p8|pfx)$/i },
    { name: 'provisioning profile', re: /\.mobileprovision$/i },
    { name: 'Firebase config (Android)', re: /(^|\/)google-services\.json$/i },
    { name: 'Firebase config (iOS)', re: /(^|\/)GoogleService-Info\.plist$/i },
    { name: 'maps API key file', re: /(^|\/)google-maps-api-key$/i },
    { name: 'SSH private key', re: /(^|\/)id_(rsa|dsa|ecdsa|ed25519)$/i },
];

// High-confidence shapes only. The label is what a message may say.
export const TOKEN_PATTERNS = [
    { name: 'private key block', re: /-----BEGIN (?:RSA |EC |DSA |OPENSSH |PGP |ENCRYPTED )?PRIVATE KEY(?: BLOCK)?-----/ },
    { name: 'cloud access key ID', re: /\b(?:AKIA|ASIA)[0-9A-Z]{16}\b/ },
    { name: 'GitHub token', re: /\bgh[pousr]_[A-Za-z0-9]{36,}\b/ },
    { name: 'GitHub fine-grained token', re: /\bgithub_pat_[A-Za-z0-9_]{50,}\b/ },
    { name: 'chat service token', re: /\bxox[abprs]-[A-Za-z0-9-]{10,}/ },
    { name: 'Google API key', re: /\bAIza[0-9A-Za-z_-]{35}\b/ },
    { name: 'payment live key', re: /\b[sr]k_live_[0-9A-Za-z]{24,}\b/ },
    { name: 'npm token', re: /\bnpm_[A-Za-z0-9]{36}\b/ },
];

// Weaker shape: only ever an `ask` in a staged diff, never used on prompts.
export const JWT_PATTERN = { name: 'JWT-shaped string', re: /\beyJ[A-Za-z0-9_-]{10,}\.eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}/ };

export function globToRegExp(glob) {
    let out = '';
    for (let i = 0; i < glob.length; i++) {
        const c = glob[i];
        if (c === '*') {
            if (glob[i + 1] === '*') {
                i++;
                if (glob[i + 1] === '/') {
                    i++;
                    out += '(?:.*/)?';
                } else out += '.*';
            } else out += '[^/]*';
        } else if (c === '?') out += '[^/]';
        else out += c.replace(/[.+^${}()|[\]\\]/g, '\\$&');
    }
    return new RegExp(`^${out}$`);
}

export function matchesAny(globs, text) {
    return globs.some(g => globToRegExp(g).test(text));
}

export function secretFileHits(names, skipPaths = []) {
    const hits = [];
    for (const raw of names) {
        const name = raw.replace(/\\/g, '/');
        if (matchesAny(skipPaths, name)) continue;
        const p = SECRET_FILE_PATTERNS.find(x => x.re.test(name));
        if (p) hits.push({ file: name, pattern: p.name });
    }
    return hits;
}

export function tokenHits(text, { jwt = false } = {}) {
    const hits = [];
    for (const p of TOKEN_PATTERNS) if (p.re.test(text)) hits.push({ pattern: p.name, level: 'deny' });
    if (jwt && JWT_PATTERN.re.test(text)) hits.push({ pattern: JWT_PATTERN.name, level: 'ask' });
    return hits;
}
