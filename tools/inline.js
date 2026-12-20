// Keep this manifest aligned with the URLs in the web app and the CSS.
export const assets = {
  'winter.webp': 'image/webp',
  'portrait.webp': 'image/webp',
  'snow.svg': 'image/svg+xml',
  'title.ttf': 'font/ttf',
  'models/village.glb': 'model/gltf-binary',
}

// Replacements are functions to keep literal dollar signs in minified JavaScript.
export function inlinePage({ html, style, js, licenses, readAsset }) {
  const script = /<script [^>]*src="[^"]*"><\/script>/
  const css = /<link rel="stylesheet" [^>]*>/
  if (!script.test(html) || !css.test(html) || !html.includes('</body>'))
    throw new Error('Unexpected Vite HTML layout')
  let page = html
    .replace(
      script,
      () => '<script type="module">' + js.replaceAll('</script', '<\\/script') + '</script>',
    )
    .replace(css, () => '<style>' + style + '</style>')
    .replace(
      '</body>',
      () => '<pre hidden>' + licenses.replaceAll('&', '&amp;').replaceAll('<', '&lt;') + '</pre></body>',
    )
  for (const [file, type] of Object.entries(assets)) {
    const data = 'data:' + type + ';base64,' + readAsset(file).toString('base64')
    if (!page.includes('./' + file)) throw new Error('Missing asset in offline build: ' + file)
    page = page.replaceAll('../' + file, data).replaceAll('./' + file, data)
  }
  if (/<(?:link|script|img)\b[^>]*\b(?:href|src)="(?!data:|#)|url\(\s*["']?\.\.?\//i.test(page)) {
    throw new Error('The offline page still references an external resource')
  }
  return page
}
