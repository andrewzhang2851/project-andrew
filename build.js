const fs = require('node:fs/promises');
const path = require('node:path');

async function build() {
  const output = path.join(__dirname, 'dist');
  await fs.mkdir(output, { recursive: true });
  for (const name of ['index.html', 'style.css', 'library.js', 'app.js']) {
    const source = await fs.readFile(path.join(__dirname, name), 'utf8');
    const content = name === 'index.html'
      ? source.replace('<head>', '<head>\n  <meta name="app-static" content="true">')
      : source;
    await fs.writeFile(path.join(output, name), content);
  }
  console.log('静态网站已生成到 dist/');
}
build().catch(error => { console.error(error); process.exitCode = 1; });
