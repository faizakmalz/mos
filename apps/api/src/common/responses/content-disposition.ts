/**
 * Builds a safe `Content-Disposition` header value.
 *
 * Two problems this addresses:
 *
 * 1. Header injection. A stored `fileName` comes from the uploaded file and was
 *    interpolated straight into the header, so a name containing CR/LF could
 *    split the response. All control characters are removed.
 *
 * 2. Non-ASCII names. The legacy `filename=` parameter only reliably carries
 *    Latin-1, so non-ASCII characters are transliterated for the fallback and the
 *    real name is passed through RFC 5987 `filename*`, which browsers prefer.
 */
export function contentDisposition(fileName: string, disposition = 'attachment'): string {
  const raw = (fileName ?? '').toString()

  // Strip CR/LF and every other control character before it reaches the header.
  // Matching control characters is the mitigation itself, not an accident.
  // eslint-disable-next-line no-control-regex
  const withoutControls = raw.replace(/[\u0000-\u001f\u007f]/g, '')

  // ASCII fallback: quotes and backslashes would terminate the quoted-string, and
  // path separators are meaningless (and misleading) in a download name.
  const fallback =
    withoutControls
      .replace(/[^\x20-\x7e]/g, '_')
      .replace(/["\\]/g, '')
      .replace(/[\\/]/g, '_')
      .trim() || 'download'

  const encoded = encodeURIComponent(withoutControls).replace(
    /['()*]/g,
    (ch) => `%${ch.charCodeAt(0).toString(16).toUpperCase()}`,
  )

  return `${disposition}; filename="${fallback}"; filename*=UTF-8''${encoded}`
}