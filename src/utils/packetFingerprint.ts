function stableStringify(value: any): string {
  if (value === null || value === undefined) {
    return '';
  }
  if (typeof value !== 'object') {
    return String(value);
  }
  if (Array.isArray(value)) {
    return `[${value.map((item) => stableStringify(item)).join(',')}]`;
  }
  const keys = Object.keys(value).sort();
  return `{${keys.map((key) => `${key}:${stableStringify(value[key])}`).join(',')}}`;
}

function fnv1a64(text: string) {
  let hash = BigInt('0xcbf29ce484222325');
  const prime = BigInt('0x100000001b3');
  for (let index = 0; index < text.length; index += 1) {
    hash ^= BigInt(text.charCodeAt(index));
    hash = BigInt.asUintN(64, hash * prime);
  }
  return hash.toString(16);
}

function buildQueryString(params?: Record<string, any>) {
  if (!params) {
    return '';
  }
  const entries = Object.entries(params)
    .filter(([, value]) => value !== undefined && value !== null && value !== '')
    .sort(([left], [right]) => left.localeCompare(right));
  if (!entries.length) {
    return '';
  }
  return entries
    .map(([key, value]) => `${encodeURIComponent(key)}=${encodeURIComponent(String(value))}`)
    .join('&');
}

function randomNonce() {
  return `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 10)}`;
}

export function buildPacketFingerprint(payload: {
  secret: string;
  method: string;
  url: string;
  params?: Record<string, any>;
  body?: any;
}) {
  const timestamp = String(Date.now());
  const nonce = randomNonce();
  const queryString = buildQueryString(payload.params);
  const normalizedUrl = queryString ? `${payload.url}${payload.url.includes('?') ? '&' : '?'}${queryString}` : payload.url;
  const signature = fnv1a64(
    [
      payload.secret,
      timestamp,
      nonce,
      payload.method.toUpperCase(),
      normalizedUrl,
      stableStringify(payload.body),
    ].join('|')
  );
  return {
    timestamp,
    nonce,
    signature,
  };
}
