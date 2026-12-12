import { expect, test } from 'bun:test';
import { createSSRApp, h } from 'vue';
import { renderToString } from 'vue/server-renderer';
import { renderMarkdown } from '../../src/utils/markdown';

function render(source: string) {
  return renderToString(createSSRApp(() => h('div', renderMarkdown(source))));
}

test('renders Markdown headings, nested formatting, lists and links', async () => {
  const html = await render('# Ride\n\n- **Fast *finish***\n- [Route][route]\n\n[route]: https://example.com');
  expect(html).toContain('<h2>Ride</h2>');
  expect(html).toContain('<ul><li><strong>Fast <em>finish</em></strong></li>');
  expect(html).toContain('<a href="https://example.com">Route</a>');
});

test('renders raw HTML as text and leaves unsafe destinations inactive', async () => {
  const html = await render(
    '<img src="photo.png">\n\n[Blocked](javascript:alert%281%29)\n\n![**Photo**](https://example.com/photo.png)'
  );
  expect(html).toContain('&lt;img');
  expect(html).not.toContain('<img');
  expect(html).not.toContain('<a');
  expect(html).toContain('<p>Photo</p>');
});
