import { filledIn } from '@/lib/blockStyle';
import BookButton from './BookButton';
import { NEW_BOOKING, bookButtonLook, bookingLook } from './bookingLook';
import './booking.css';

function Services({ title, services, showAbout }) {
  return (
    <div className="site-services">
      {title && <h3>{title}</h3>}
      <ul>
        {services.map(({ name, price, time, about }, at) => (
          <li key={at}>
            <span className="site-service-name">{name}</span>
            {price && <span className="site-service-price">{price}</span>}
            {time && <span className="site-service-detail">{time}</span>}
            {showAbout && about && <span className="site-service-detail">{about}</span>}
          </li>
        ))}
      </ul>
    </div>
  );
}

// What a business offers on Boox, and the button that starts a booking. `shown` is what
// lib/boox.js read. `frame` is what the editor adds around it, and `children` stand in for the
// services while there are none to show there.
export default function BookingView({ given, shown, live = true, frame: { ref, outline, onContextMenu } = {}, children }) {
  const props = filledIn(NEW_BOOKING, given);
  const { services = [], addOns = [], name, booking, behind } = shown || {};
  const kinds = [...new Set(services.map(({ kind }) => kind))];
  return (
    <div
      ref={ref} id={props.id || undefined} title={props.title || undefined} className={['site-booking', props.layout === 'tiles' && 'is-tiles', props.className].filter(Boolean).join(' ')}
      style={{ ...bookingLook(given), outline, outlineOffset: outline && 2 }} onContextMenu={onContextMenu}
    >
      {children}
      {props.showServices && kinds.map((kind) => (
        // One kind is the whole list, and needs no name.
        <Services key={kind} title={kinds.length > 1 ? kind || 'More' : ''} services={services.filter((service) => service.kind === kind)} showAbout={props.showAbout} />
      ))}
      {props.showServices && props.showAddOns && addOns.length > 0 && <Services title="Add-ons" services={addOns} showAbout={props.showAbout} />}
      {shown && <BookButton to={booking} name={name} behind={behind} live={live} look={bookButtonLook(props)}>{props.buttonText || NEW_BOOKING.buttonText}</BookButton>}
    </div>
  );
}
