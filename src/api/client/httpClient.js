// Minimal JSON API fetch wrapper.
// - serializes `body` to JSON and sets Content-Type when present
// - throws on HTTP error (`!res.ok`) so callers can fall back to local state
// - parses the JSON response, tolerating empty bodies
const request = async (path, { method = 'GET', body } = {}) => {
  const options = { method };

  if (body !== undefined) {
    options.headers = { 'Content-Type': 'application/json' };
    options.body = JSON.stringify(body);
  }

  const res = await fetch(path, options);
  if (!res.ok) {
    throw new Error(`Request failed: ${method} ${path} (${res.status})`);
  }

  const text = await res.text();
  return text ? JSON.parse(text) : undefined;
};

export { request };