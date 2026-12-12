import MarkdownIt, { type Token } from 'markdown-it';
import { h, type VNode } from 'vue';

const markdown = new MarkdownIt({ html: false });
const validateLink = markdown.validateLink;
markdown.validateLink = (url) => !/^data:/i.test(url) && validateLink(url);

type MarkdownNodes = (VNode | string)[];

function renderTokens(tokens: Token[], root: MarkdownNodes): MarkdownNodes {
  const parents: MarkdownNodes[] = [];
  let children = root;

  for (const token of tokens) {
    if (token.hidden) continue;

    if (token.nesting === 1) {
      const tag =
        token.type === 'heading_open' ? `h${Math.min(Number(token.tag[1]) + 1, 6)}` : token.tag;
      const attrs =
        token.tag === 'a'
          ? { href: token.attrGet('href'), title: token.attrGet('title') }
          : token.tag === 'ol'
            ? { start: token.attrGet('start') }
            : null;
      const nested: MarkdownNodes = [];
      children.push(h(tag, attrs, nested));
      parents.push(children);
      children = nested;
    } else if (token.nesting === -1) {
      children = parents.pop() ?? root;
    } else {
      switch (token.type) {
        case 'inline':
          renderTokens(token.children ?? [], children);
          break;
        case 'image':
          // Keep the alternative text without loading a remote image.
          children.push(
            markdown.renderer.renderInlineAsText(token.children ?? [], markdown.options, {})
          );
          break;
        case 'text':
          children.push(token.content);
          break;
        case 'softbreak':
          children.push('\n');
          break;
        case 'hardbreak':
          children.push(h('br'));
          break;
        case 'hr':
          children.push(h('hr'));
          break;
        case 'code_inline':
          children.push(h('code', token.content));
          break;
        case 'code_block':
        case 'fence':
          children.push(h('pre', [h('code', token.content)]));
          break;
      }
    }
  }

  return root;
}

export function renderMarkdown(source: string): MarkdownNodes {
  return renderTokens(markdown.parse(source, {}), []);
}
