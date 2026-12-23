import { labelName } from '@/lib/formFields';
import { filledIn } from '@/lib/blockStyle';
import { siteLink } from '@/lib/siteMenu';
import { boxAttributes, boxLook, pageLook, startsAs as boxStarts } from '../user/Layout/boxLook';
import { NEW_BLOCK } from '../user/Layout/newBlock';
import { NEW_TEXT, WORDS_BOX, headingOf, letterLook, linesOf, startsAs as textStarts, textAttributes, textLook, wordsIn } from '../user/Text/textLook';
import { NEW_PARAGRAPH, paragraphLook, startsAs as paragraphStarts, writingLook } from '../user/Text/paragraphLook';
import { NEW_IMAGE, imageLook, pictureLook, startsAs as imageStarts } from '../user/Media/imageLook';
import { NEW_VIDEO, screenLook, videoLook } from '../user/Media/videoLook';
import Player from '../user/Media/Player';
import { NEW_SLIDES, slidesLook } from '../user/Media/slidesLook';
import SlidesView from '../user/Media/SlidesView';
import { NEW_LINK, linkAttributes, linkLook, startsAs as linkStarts } from '../user/Interactive/linkLook';
import { NEW_BUTTON, buttonStyle } from '../user/Interactive/buttonStyle';
import LinkWords from '../user/Interactive/LinkWords';
import MenuView from '../user/Nav/MenuView';
import { NEW_MENU, settled } from '../user/Nav/menuStyle';
import { NEW_FORM, QUESTIONS_BOX } from '../user/form/boxStyle';
import FormView from '../user/form/FormView';
import { NEW_QUESTION, questionWords } from '../user/form/newQuestion';
import QuestionView from '../user/form/QuestionView';
import BookingView from '../user/booking/BookingView';
import { NEW_BOOKING } from '../user/booking/bookingLook';
import '../user/phone.css';

// A finished page, drawn from its saved blocks without any of the editor. Only the menu,
// slideshows, forms and booking button run in the visitor's browser. A page with something else in it (see `canDraw`) is
// still shown by the full version.

const boxed = (name) => function Boxed({ given, children }) {
  const props = boxStarts(name, given);
  return <div className={props.className || undefined} style={boxLook(props)} {...boxAttributes(props, true)}>{children}</div>;
};

function Page({ given, children }) {
  const props = boxStarts('Root', given);
  return <div className={props.className || undefined} style={pageLook(props)} {...boxAttributes(props, true)}>{children}</div>;
}

function Words({ given }) {
  const props = textStarts(given);
  const Tag = headingOf(props);
  const Inner = wordsIn(Tag);
  return (
    <Tag className={props.className || undefined} style={textLook(props)} {...textAttributes(props, true)}>
      <Inner style={WORDS_BOX}><span style={{ ...letterLook(props), ...linesOf(props.text) }}>{props.text}</span></Inner>
    </Tag>
  );
}

function Writing({ given }) {
  const { content, className, id, title } = paragraphStarts(given);
  return (
    <div className={className || undefined} style={paragraphLook(given)} id={id || undefined} title={title || undefined}>
      <div dangerouslySetInnerHTML={{ __html: content }} style={writingLook(true)} />
    </div>
  );
}

function Picture({ given }) {
  const props = imageStarts(given);
  return (
    <div className={props.className || undefined} style={imageLook(given)} id={props.id} title={props.title}>
      {/* The owner's own picture, from wherever they keep it. */}
      <img src={props.src} alt={props.alt} style={pictureLook(props)} />
    </div>
  );
}

function Screen({ given }) {
  const props = filledIn(NEW_VIDEO, given);
  return (
    <div className={props.className || undefined} style={videoLook(given)} id={props.id || undefined} title={props.title || undefined}>
      <div style={screenLook(props)}><Player {...props} src={props.videoSrc} look={{ objectFit: props.objectFit }} /></div>
    </div>
  );
}

function Slides({ given, children }) {
  const props = filledIn(NEW_SLIDES, given);
  return (
    <div className={props.className || undefined} style={slidesLook(given)} id={props.id || undefined} title={props.title || undefined}>
      <SlidesView given={props} />
      {children}
    </div>
  );
}

function LinkOut({ given, site }) {
  const props = linkStarts(given);
  const attributes = linkAttributes(props, site);
  return <a className={`site-link ${props.className}`} style={linkLook(given)} {...attributes}><LinkWords look={props} goesTo={attributes.href} /></a>;
}

const Drawing = ({ box, paths }) => <svg viewBox={box} width="1em" height="1em" fill="currentColor" aria-hidden="true">{paths.map((path, i) => <path key={i} {...path} />)}</svg>;

function Press({ given, site }) {
  const { text, navigationType, navigationUrl, navigationPage, scrollTarget, openInNewTab, disabled, id, className, cursor, iconDrawing, iconPosition } = given;
  const ariaLabel = given.ariaLabel || (!text && iconDrawing?.name);
  const goesTo = siteLink({ external: navigationUrl, internal: navigationPage, scroll: scrollTarget && `#${scrollTarget.replace(/^#/, '')}` }[navigationType], site);
  const shared = { id: id || undefined, 'aria-label': ariaLabel || undefined, className: className || undefined, style: { ...given.style, ...buttonStyle(given), cursor: cursor || 'pointer' } };
  const drawing = iconDrawing && <Drawing {...iconDrawing} />;
  const words = <>{iconPosition !== 'after' && drawing}{text && <span>{text}</span>}{iconPosition === 'after' && drawing}</>;
  if (goesTo) return <a href={goesTo} {...(openInNewTab && { target: '_blank', rel: 'noopener noreferrer' })} {...shared}>{words}</a>;
  return <button type="button" disabled={disabled || undefined} {...shared}>{words}</button>;
}

const Questions = ({ children }) => <div style={QUESTIONS_BOX}>{children}</div>;

const DRAWN = {
  Root: Page, Box: boxed('Box'), FlexBox: boxed('FlexBox'), GridBox: boxed('GridBox'), Text: Words, Paragraph: Writing, Image: Picture, Video: Screen, Carousel: Slides, Link: LinkOut,
  Button: Press, CraftButton: Press, NavBar: MenuView, Form: FormView, FormInput: QuestionView, FormInputDropArea: Questions,
  Booking: ({ given, live }) => <BookingView given={given} shown={given.shown} live={live} />
};

// What a block has where nothing was saved for it, the same as when the editor opens it.
const STARTS = {
  ...NEW_BLOCK, Text: NEW_TEXT, Paragraph: NEW_PARAGRAPH, Image: NEW_IMAGE, Video: NEW_VIDEO, Carousel: NEW_SLIDES, Link: NEW_LINK,
  Button: NEW_BUTTON, CraftButton: NEW_BUTTON, NavBar: NEW_MENU, Form: NEW_FORM, FormInput: NEW_QUESTION, Booking: NEW_BOOKING
};

const kindOf = (block) => block.type?.resolvedName || block.type;
const settingsOf = (block) => ({ ...STARTS[kindOf(block)], ...block.props });
const insideOf = (block) => [...(block.nodes || []), ...Object.values(block.linkedNodes || {})];

// A form's own part of the page: all it needs to read the answers to its questions.
function under(nodes, id) {
  const all = {};
  const take = (one) => { if (nodes[one]) { all[one] = nodes[one]; insideOf(nodes[one]).forEach(take); } };
  take(id);
  return all;
}

function draw(id, { nodes, site, livePage, live }) {
  const block = nodes[id];
  if (!block || block.hidden) return null;
  const all = (ids) => ids.map((one) => draw(one, { nodes, site, livePage, live }));
  const kind = kindOf(block);
  const given = settingsOf(block);
  const Drawn = DRAWN[kind];
  if (kind === 'NavBar') return <Drawn key={id} id={id} given={given} site={site} live={live} />;
  if (kind === 'Form') return <Drawn key={id} id={id} given={given} site={site} live={live} livePage={livePage} blocks={under(nodes, id)}>{all(insideOf(block))}</Drawn>;
  if (kind === 'Booking') return <Drawn key={id} given={given} live={live} />;
  if (kind === 'FormInput') {
    const words = block.linkedNodes?.[labelName(block.linkedNodes, id)];
    return <Drawn key={id} id={id} given={given} live={live} label={nodes[words] ? all([words]) : <Words given={{ ...NEW_TEXT, ...questionWords(given) }} />} />;
  }
  return <Drawn key={id} given={given} site={site}>{all(insideOf(block))}</Drawn>;
}

// `site` is { pages, siteName, base, at }. `live` is off where it's only being looked at.
export default function PageView({ nodes, site, livePage, live = true }) {
  return draw('ROOT', { nodes, site, livePage, live });
}

const follows = (props) => Boolean(props.textBindingPath || props.userPropBindingPath) || JSON.stringify(props.userProps || '').includes('"watchers":[{');
const NEEDS_MORE = {
  Button: (props) => Boolean(props.customScript || props.controls?.length),
  NavBar: (props) => settled(NEW_MENU, props).cart.enabled
};
NEEDS_MORE.CraftButton = NEEDS_MORE.Button;

// Whether every block of a page can be drawn here.
export const canDraw = (nodes) => Boolean(nodes?.ROOT) && Object.values(nodes).every((block) => {
  const props = settingsOf(block);
  return block.hidden || (DRAWN[kindOf(block)] && !follows(props) && !NEEDS_MORE[kindOf(block)]?.(props));
});
