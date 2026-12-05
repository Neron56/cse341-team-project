document.addEventListener('DOMContentLoaded', () => {
  const list = document.getElementById('trains-list');
  const template = document.getElementById('train-card-template');
  const loading = document.getElementById('trains-loading');
  const error = document.getElementById('trains-error');
  const retry = document.getElementById('trains-retry');
  const empty = document.getElementById('trains-empty');
  const status = document.getElementById('trains-status');
  const previous = document.getElementById('trains-previous');
  const next = document.getElementById('trains-next');
  let page = 1;
  let pagination;
  let requestedPage = 1;
  let requestId = 0;

  const render = (trains) => {
    const fragment = document.createDocumentFragment();
    for (const train of trains) {
      const card = template.content.cloneNode(true);
      const image = card.querySelector('[data-field="image"]');
      if (typeof train.imageUrl === 'string' && train.imageUrl.startsWith('/images/')) {
        image.src = train.imageUrl;
      }
      image.alt = train.imageAlt || `${train.name} train`;
      const fields = {
        name: train.name, operator: train.operator, type: train.type,
        speed: `${train.maxSpeedKmh} km/h`, seats: `${train.capacity} seats`,
        power: train.powerSource, description: train.description, 'best-for': train.bestFor
      };
      for (const [field, text] of Object.entries(fields)) {
        card.querySelector(`[data-field="${field}"]`).textContent = text ?? '';
      }
      fragment.append(card);
    }
    list.replaceChildren(fragment);
  };

  const load = async (targetPage) => {
    const currentRequest = ++requestId;
    requestedPage = targetPage;
    loading.hidden = false;
    error.hidden = true;
    retry.hidden = true;
    empty.hidden = true;
    list.replaceChildren();
    status.textContent = '';
    previous.disabled = true;
    next.disabled = true;
    try {
      const params = new URLSearchParams({ page: String(targetPage), limit: '10' });
      const response = await fetch(`/api/trains?${params}`);
      if (!response.ok) throw new Error('Request failed');
      const result = await response.json();
      if (currentRequest !== requestId) return;
      const meta = result.pagination;
      if (!Array.isArray(result.data) || !meta || meta.page !== targetPage || meta.limit !== 10 ||
          !Number.isSafeInteger(meta.totalItems) || meta.totalItems < 0 ||
          !Number.isSafeInteger(meta.totalPages) || meta.totalPages < 0 ||
          typeof meta.hasNextPage !== 'boolean' || typeof meta.hasPreviousPage !== 'boolean') {
        throw new Error('Invalid response');
      }
      if (!result.data.length && meta.totalItems > 0 && targetPage > meta.totalPages) {
        await load(meta.totalPages);
        return;
      }
      page = meta.page;
      pagination = meta;
      render(result.data);
      empty.hidden = result.data.length !== 0;
      status.textContent = meta.totalItems === 0 ? '0 trains' :
        `Page ${page} of ${meta.totalPages} (${meta.totalItems} trains)`;
      previous.disabled = !meta.hasPreviousPage;
      next.disabled = !meta.hasNextPage;
    } catch {
      if (currentRequest !== requestId) return;
      list.replaceChildren();
      error.textContent = 'Unable to load trains. Please retry.';
      error.hidden = false;
      retry.hidden = false;
    } finally {
      if (currentRequest === requestId) loading.hidden = true;
    }
  };

  previous.addEventListener('click', () => {
    if (pagination?.hasPreviousPage) load(page - 1);
  });
  next.addEventListener('click', () => {
    if (pagination?.hasNextPage) load(page + 1);
  });
  retry.addEventListener('click', () => load(requestedPage));
  load(1);
});
