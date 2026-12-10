// One bounded sanitizer for persisted notes, checkpoint evidence and previews.
// Recognizers consume complete tokens/values in forward passes; none retries an
// unbounded identifier prefix at every character. This is hygiene, not a promise
// to recognize every credential format. Never deliberately store secrets here.
export const REDACTION_INPUT_LIMIT = 64 * 1024; // UTF-16 code units, checked before scanning
export const REDACTION_OVERSIZE = '[REDACTED: text exceeds 65536-character safety limit]';
const MASK = '[REDACTED]';
const whitespace = char => char !== undefined && /\s/u.test(char);
const horizontalWhitespace = char => char !== undefined && /[^\S\r\n\v\f\u2028\u2029]/u.test(char);

function privateKeys(text) {
  const markers = /-----(BEGIN|END) [^-\r\n]*PRIVATE KEY-----/g;
  const chunks = [];
  let copied = 0, start = null;
  for (const match of text.matchAll(markers)) {
    if (match[1] === 'BEGIN' && start === null) start = match.index;
    if (match[1] === 'END' && start !== null) {
      chunks.push(text.slice(copied, start), MASK);
      copied = match.index + match[0].length;
      start = null;
    }
  }
  // An unfinished block must not disclose its tail.
  chunks.push(text.slice(copied, start ?? text.length), ...(start === null ? [] : [MASK]));
  return chunks.join('');
}

const secretNames = new Set(['authorization', 'key', 'token', 'password', 'secret', 'credential', 'credentials',
  'apikey', 'accesstoken', 'authtoken', 'idtoken', 'refreshtoken', 'clientsecret']);
function isSecretName(name) {
  const lower = name.toLowerCase();
  if (secretNames.has(lower)) return true;
  const boundary = Math.max(lower.lastIndexOf('_'), lower.lastIndexOf('-'));
  if (boundary >= 0 && secretNames.has(lower.slice(boundary + 1))) return true;
  // Preserve the original casing to distinguish apiKey from ordinary words
  // such as monkey, hockey and turnkey. Unknown names remain best-effort.
  return /[A-Za-z0-9](?:Authorization|Password|Secret|Token|Key|Credentials?)$/.test(name);
}

function secretAssignments(text) {
  const names = /[A-Za-z0-9_-]+/g;
  const chunks = [];
  let copied = 0, match;
  while ((match = names.exec(text))) {
    if (!isSecretName(match[0])) continue;
    let cursor = names.lastIndex;
    const quote = text[match.index - 1];
    const quotedName = quote === '"' || quote === "'";
    if (quotedName) {
      if (text[cursor] !== quote) continue;
      cursor++;
    }
    const beforeSeparator = quotedName ? whitespace : horizontalWhitespace;
    while (beforeSeparator(text[cursor])) cursor++;
    if (text[cursor] !== ':' && text[cursor] !== '=') continue;
    cursor++;
    while (horizontalWhitespace(text[cursor])) cursor++;
    // A bare heading such as "Key:" does not own the next line. Allow a
    // wrapped quoted value only for an explicitly quoted key, as in JSON.
    if (quotedName && whitespace(text[cursor])) {
      let wrapped = cursor;
      while (whitespace(text[wrapped])) wrapped++;
      if (text[wrapped] === '"' || text[wrapped] === "'") cursor = wrapped;
    }
    const start = cursor;
    if (text.startsWith(MASK, cursor)) { names.lastIndex = cursor + MASK.length; continue; }
    if (text.slice(cursor, cursor + 6).toLowerCase() === 'bearer' && horizontalWhitespace(text[cursor + 6])) {
      cursor += 6;
      while (horizontalWhitespace(text[cursor])) cursor++;
    }
    const valueQuote = text[cursor];
    let replacement = MASK;
    if (valueQuote === '"' || valueQuote === "'") {
      cursor++;
      let closed = false;
      while (cursor < text.length) {
        const char = text[cursor++];
        if (char === '\\') { if (cursor < text.length) cursor++; }
        else if (char === valueQuote) { closed = true; break; }
      }
      // Quoted values may span lines. On an unfinished quote, omit the rest.
      if (closed) replacement = valueQuote + MASK + valueQuote;
    } else {
      while (cursor < text.length && !whitespace(text[cursor]) && !',;}]'.includes(text[cursor])) cursor++;
    }
    if (cursor === start) continue;
    chunks.push(text.slice(copied, start), replacement);
    copied = cursor;
    names.lastIndex = cursor;
  }
  chunks.push(text.slice(copied));
  return chunks.join('');
}

function urlCredentials(text) {
  const words = /[A-Za-z0-9+.-]+/g;
  const scheme = /[A-Za-z][A-Za-z0-9+.-]*:\/\//y;
  const chunks = [];
  let copied = 0, match;
  while ((match = words.exec(text))) {
    const end = words.lastIndex;
    if (!/^[A-Za-z]/.test(match[0]) || text.slice(end, end + 3) !== '://') continue;
    const start = end + 3;
    let cursor = start;
    while (cursor < text.length && !whitespace(text[cursor]) && !'/?#,"\''.includes(text[cursor])) {
      // A semicolon may be part of userinfo. If it introduces another
      // complete scheme instead, leave the next URL for the outer scanner.
      if (text[cursor] === ';') {
        scheme.lastIndex = cursor + 1;
        if (scheme.test(text)) break;
      }
      cursor++;
    }
    const authority = text.slice(start, cursor);
    const at = authority.lastIndexOf('@');
    if (at >= 0 && authority.slice(0, at).includes(':')) {
      chunks.push(text.slice(copied, start), MASK);
      copied = start + at;
    }
    words.lastIndex = cursor;
  }
  chunks.push(text.slice(copied));
  return chunks.join('');
}

function prefixedTokens(text) {
  // Each identifier is consumed once. Scan only fixed-length prefixes at
  // word boundaries, including after a hyphen, then mask the matched tail.
  // JWTs have three disjoint, dot-delimited components.
  const prefix = /\b(?:sk-[A-Za-z0-9_-]{8}|gh[pousr]_[A-Za-z0-9_]{8}|github_pat_[A-Za-z0-9_]{8}|AKIA[A-Z0-9]{16})/;
  return text.replace(/[A-Za-z0-9_-]+/g, word => {
    const match = prefix.exec(word);
    return match ? word.slice(0, match.index) + MASK : word;
  })
    .replace(/\beyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\b/g, MASK);
}

export function redactText(input, max = 1000, { rejectOversize = false } = {}) {
  if (!(max === Infinity || (Number.isInteger(max) && max >= 0))) throw new RangeError('Invalid redaction output limit');
  // Do not invoke arbitrary toString hooks from objects or arrays.
  const raw = input == null ? '' : typeof input === 'string' ? input
    : ['number', 'boolean', 'bigint'].includes(typeof input) ? String(input) : '[REDACTED: unsupported text value]';
  if (raw.length > REDACTION_INPUT_LIMIT) {
    if (rejectOversize) throw new RangeError('Text exceeds the 65536-character safety limit; existing memory was not changed');
    return REDACTION_OVERSIZE.slice(0, max);
  }
  // Sanitize the entire admitted input before output truncation, including any
  // credentials or multiline block crossing the eventual output boundary.
  return prefixedTokens(urlCredentials(secretAssignments(privateKeys(raw)))).slice(0, max);
}
