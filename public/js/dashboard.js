(() => {
  const list = document.getElementById('dashboard-bookings');
  const status = document.getElementById('dashboard-status');
  const retry = document.getElementById('dashboard-retry');
  const login = document.getElementById('dashboard-login');

  const renderBooking = (booking) => {
    if (!booking || typeof booking.id !== 'string') {
      throw new Error('Invalid booking response');
    }
    const card = document.createElement('article');
    const heading = document.createElement('h3');
    heading.textContent = `Booking ${booking.id}`;
    card.append(heading);
    const details = document.createElement('dl');
    for (const [label, value] of [
      ['Trip', booking.tripId],
      ['Schedule', booking.scheduleId],
      ['Ticket class', booking.ticketClass],
      ['Travel day', booking.selectedDay]
    ]) {
      const term = document.createElement('dt');
      const description = document.createElement('dd');
      term.textContent = label;
      description.textContent = value == null ? 'Not available' : String(value);
      details.append(term, description);
    }
    card.append(details);
    return card;
  };

  const loadBookings = async () => {
    list.setAttribute('aria-busy', 'true');
    status.textContent = 'Loading your bookings...';
    retry.hidden = true;
    retry.disabled = true;
    login.hidden = true;
    list.replaceChildren();
    try {
      const response = await fetch('/api/dashboard/bookings', {
        credentials: 'same-origin',
        headers: { Accept: 'application/json' },
        cache: 'no-store'
      });
      if (response.status === 401) {
        status.textContent = 'Your session has ended. Sign in again to see your bookings.';
        login.hidden = false;
        return;
      }
      if (!response.ok) throw new Error('Request failed');
      const data = await response.json();
      if (!Array.isArray(data.bookings)) throw new Error('Invalid booking response');
      const cards = data.bookings.map(renderBooking);
      list.replaceChildren(...cards);
      status.textContent = cards.length ? '' : 'No bookings found for your email address.';
    } catch {
      status.textContent = 'Unable to load your bookings. Please try again.';
      retry.hidden = false;
    } finally {
      retry.disabled = false;
      list.setAttribute('aria-busy', 'false');
    }
  };

  retry.addEventListener('click', loadBookings);
  loadBookings();
})();
