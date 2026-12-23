// A saved page, ready to show to anyone. Server only.
import sanitizeHtml from 'sanitize-html';
import { mendPage } from './mendPage';
import { phoneReady } from './phoneLayout';
import { videoOf } from './videoLinks';

// Published pages open on our own address too, where a script in somebody's page
// could act as whoever is reading it. So writing keeps its looks and nothing that runs.
const WRITING = {
  allowedTags: [...sanitizeHtml.defaults.allowedTags, 'img', 'iframe', 'del', 'ins'],
  allowedAttributes: {
    '*': ['id', 'class', 'style', 'title', 'lang', 'dir', 'align', 'aria-label', 'role'],
    a: ['href', 'name', 'target', 'rel'],
    img: ['src', 'srcset', 'alt', 'width', 'height', 'loading'],
    iframe: ['src', 'width', 'height', 'allowfullscreen', 'allow', 'frameborder', 'loading'],
    ...Object.fromEntries(['td', 'th'].map((cell) => [cell, ['colspan', 'rowspan', 'scope']])),
    ol: ['start', 'type']
  },
  allowedEmptyAttributes: ['alt', 'allowfullscreen'],
  allowedSchemes: ['http', 'https', 'mailto', 'tel', 'sms'],
  allowedSchemesByTag: { iframe: ['https'] },
  allowIframeRelativeUrls: false,
  parseStyleAttributes: false
};
const clean = (html) => (typeof html === 'string' ? sanitizeHtml(html, WRITING) : html);

const CLEANED = {
  Paragraph: (props) => ({ ...props, content: clean(props.content) }),
  Carousel: (props) => ({ ...props, slides: props.slides?.map((slide) => (slide.caption ? { ...slide, caption: clean(slide.caption) } : slide)) }),
  Button: ({ customScript, ...props }, ownAddress) => (ownAddress ? { ...props, customScript } : props)
};
CLEANED.CraftButton = CLEANED.Button;

// The editor shows these empty so they can be filled in. A visitor would only see a grey box.
const FILLED = {
  Video: (props) => Boolean(videoOf(props.videoSrc)),
  Carousel: (props) => Boolean(props.slides?.some((slide) => slide?.url))
};
const worthShowing = (name, props) => !FILLED[name] || FILLED[name](props);

// `ownAddress`: it's being read on the site's own address, away from our sign-in, so a
// button may run the code its owner gave it.
export function forVisitors(saved, { ownAddress = false } = {}) {
  const page = mendPage(saved, worthShowing);
  if (!page) return null;
  for (const block of Object.values(page)) block.props = CLEANED[block.type.resolvedName]?.(block.props, ownAddress) || block.props;
  return phoneReady(page);
}
