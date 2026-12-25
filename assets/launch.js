// GitHub Pages runs the ES modules directly. The local bundle is only used
// when someone opens a file from the extracted ZIP without a web server.
if (location.protocol === 'file:') {
  const local = document.createElement('script')
  local.src = new URL('local.js', document.currentScript.src)
  document.head.append(local)
} else {
  import(new URL('js/app.js', document.currentScript.src))
}
