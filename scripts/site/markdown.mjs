/** Turns the main content of a page into Markdown, so AI assistants read exactly what visitors read. */
import { JSDOM } from 'jsdom';
import { SITE } from './shared.mjs';

export function toMarkdown(html, page, selector = 'main') {
  const doc = new JSDOM(html).window.document;
  const root = doc.querySelector(selector);
  root.querySelectorAll('script,style,svg,iframe,button,input,template,.crumbs,.sr,[aria-hidden="true"],.app-initial-loader,.sub-modal,noscript').forEach(e => e.remove());
  const abs = h => (h.startsWith('/') ? SITE + h : h.startsWith('#') ? `${SITE}${page.path}${h}` : h);
  const inline = node => [...node.childNodes].map(n => {
    if (n.nodeType === 3) return n.textContent.replace(/\s+/g, ' ');
    if (n.nodeType !== 1) return '';
    const t = inline(n).trim();
    if (n.tagName === 'BR') return ' ';
    if (n.tagName === 'IMG') return '';
    if (!t) return '';
    if (n.tagName === 'A') return n.getAttribute('href') ? ` [${t}](${abs(n.getAttribute('href'))}) ` : t;
    if (n.tagName === 'B' || n.tagName === 'STRONG') return n.closest('table,li,.buy') && !n.closest('li > b:first-child') ? t : `**${t}**`;
    if (n.tagName === 'CODE') return `\`${t}\``;
    return ` ${t} `;
  }).join('').replace(/ +/g, ' ').replace(/ ([،.:؛,!؟?])/g, '$1');
  const out = [];
  const push = s => { if (s && s.trim()) out.push(s.trim()); };
  const isInline = n => n.nodeType === 3 || /^(A|B|STRONG|SPAN|CODE|EM|BR|IMG|LABEL)$/.test(n.tagName || '');
  const walk = node => {
    let buf = [];
    const flush = () => {
      if (!buf.length) return;
      const box = doc.createElement('span');
      buf.forEach(n => box.append(n.cloneNode(true)));
      push(inline(box));
      buf = [];
    };
    for (const n of [...node.childNodes]) {
      if (isInline(n) && !(n.nodeType === 1 && n.querySelector('h1,h2,h3,h4,p,div'))) { buf.push(n); continue; }
      flush();
      if (n.nodeType !== 1) continue;
      const tag = n.tagName;
      if (/^H[1-4]$/.test(tag)) push(`${'#'.repeat(+tag[1])} ${inline(n).trim()}`);
      else if (tag === 'P' || tag === 'FIGCAPTION' || tag === 'ADDRESS') push(inline(n));
      else if (tag === 'BLOCKQUOTE') push(`> ${inline(n)}`);
      else if (tag === 'PRE') push(`\`\`\`\n${n.textContent.trim()}\n\`\`\``);
      else if (tag === 'UL' || tag === 'OL') push([...n.children].map((li, i) => `${tag === 'OL' ? `${i + 1}.` : '-'} ${inline(li).trim()}`).join('\n'));
      else if (tag === 'TABLE') {
        if (n.caption) push(`**${inline(n.caption).trim()}**`);
        const rows = [...n.rows].map(r => `| ${[...r.cells].map(c => inline(c).trim() || ' ').join(' | ')} |`);
        rows.splice(1, 0, `|${' --- |'.repeat(n.rows[0].cells.length)}`);
        push(rows.join('\n'));
      } else if (tag === 'SUMMARY' && !n.querySelector('h3')) continue;
      else walk(n);
    }
    flush();
  };
  walk(root);
  return `---\ntitle: ${JSON.stringify(page.title)}\ndescription: ${JSON.stringify(page.description)}\nurl: ${SITE}${page.path}\nlanguage: ${page.lang}\nupdated: ${page.modified}\n---\n\n${out.join('\n\n')}\n`;
}
