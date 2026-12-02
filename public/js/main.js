
const hookTrainsCatalog = async () => {
    const listEl = document.getElementById('trains-list');
    const templateEl = document.getElementById('train-card-template');
    const loadingEl = document.getElementById('trains-loading');
    const errorEl = document.getElementById('trains-error');

    if (!listEl || !templateEl) return;

    try {
        const response = await fetch('/api/trains');

        if (!response.ok) {
            throw new Error(`Failed to load trains (${response.status})`);
        }

        const payload = await response.json();
        const trains = payload.trains || [];
        const fragment = document.createDocumentFragment();

        trains.forEach((train) => {
            const card = templateEl.content.cloneNode(true);
            const imageEl = card.querySelector('[data-field="image"]');

            imageEl.src = train.imageUrl;
            imageEl.alt = train.imageAlt || `${train.name} train`;

            card.querySelector('[data-field="name"]').textContent = train.name;
            card.querySelector('[data-field="operator"]').textContent = train.operator;
            card.querySelector('[data-field="type"]').textContent = train.type;
            card.querySelector('[data-field="speed"]').textContent = `${train.maxSpeedKmh} km/h`;
            card.querySelector('[data-field="seats"]').textContent = `${train.capacity} seats`;
            card.querySelector('[data-field="power"]').textContent = train.powerSource;
            card.querySelector('[data-field="description"]').textContent = train.description;
            card.querySelector('[data-field="best-for"]').textContent = train.bestFor;

            fragment.appendChild(card);
        });

        listEl.replaceChildren(fragment);

        if (loadingEl) loadingEl.hidden = true;
    } catch (error) {
        if (loadingEl) loadingEl.hidden = true;

        if (errorEl) {
            errorEl.hidden = false;
            errorEl.textContent = 'Unable to load trains right now. Please try again in a moment.';
        }
    }
};

// Trip search, filtering, and pagination
const hookTripsPagination = () => {
    const tripsGrid = document.getElementById('routes-grid');

    if (!tripsGrid) return;

    const regionSelect = document.getElementById('region-filter');
    const seasonSelect = document.getElementById('season-filter');
    const searchInput = document.getElementById('trip-search');
    const previousButton = document.getElementById('previous-page');
    const nextButton = document.getElementById('next-page');
    const pageInfo = document.getElementById('page-info');

    let currentPage = 1;
    const limit = 10;
    let filtersLoaded = false;

    const populateSelect = (select, values) => {
        if (!select) return;

        values.forEach((value) => {
            const option = document.createElement('option');
            option.value = value;
            option.textContent = value;
            select.appendChild(option);
        });
    };

    const loadTrips = async () => {
        try {
            tripsGrid.textContent = 'Loading trips...';

            const params = new URLSearchParams({
                page: currentPage,
                limit
            });

            if (regionSelect?.value && regionSelect.value !== 'all') {
                params.set('region', regionSelect.value);
            }

            if (seasonSelect?.value && seasonSelect.value !== 'all') {
                params.set('season', seasonSelect.value);
            }

            if (searchInput?.value.trim()) {
                params.set('search', searchInput.value.trim());
            }

            const response = await fetch(`/api/trips?${params}`);

            if (!response.ok) {
                throw new Error('Unable to load trips.');
            }

            const payload = await response.json();
            const trips = payload.trips || [];
            const pagination = payload.pagination;

            if (!filtersLoaded && payload.filters) {
                populateSelect(regionSelect, payload.filters.regions || []);
                populateSelect(seasonSelect, payload.filters.seasons || []);
                filtersLoaded = true;
            }

            tripsGrid.replaceChildren();

            if (trips.length === 0) {
                tripsGrid.textContent =
                    'No trips found. Try another search or filter.';
            }

            trips.forEach((trip) => {
                const card = document.createElement('div');
                card.className = `route-card ${trip.region}`;

                const header = document.createElement('div');
                header.className = 'route-header';

                const name = document.createElement('h2');
                name.className = 'route-name';
                name.textContent = trip.name;

                const region = document.createElement('span');
                region.className = 'route-region';
                region.textContent = trip.region;

                header.append(name, region);

                const stationInfo = document.createElement('div');
                stationInfo.className = 'station-info';
                stationInfo.textContent =
                    `From: ${trip.startStation} → To: ${trip.endStation}`;

                const details = document.createElement('div');
                details.className = 'route-details';
                details.textContent =
                    `Duration: ${trip.duration} | Distance: ${trip.distance}km | Best in ${trip.bestSeason}`;

                const description = document.createElement('div');
                description.className = 'route-description';
                description.textContent = trip.description;

                const highlights = document.createElement('div');
                highlights.className = 'highlights';

                const highlightsList = document.createElement('div');
                highlightsList.className = 'highlights-list';

                (trip.highlights || []).forEach((highlight) => {
                    const tag = document.createElement('span');
                    tag.className = 'highlight-tag';
                    tag.textContent = highlight;
                    highlightsList.appendChild(tag);
                });

                highlights.appendChild(highlightsList);

                const actions = document.createElement('div');
                actions.className = 'route-actions';

                const link = document.createElement('a');
                link.href = `/trips/${trip.id}`;
                link.className = 'view-details-btn';
                link.textContent = 'View Details & Book →';

                actions.appendChild(link);

                card.append(
                    header,
                    stationInfo,
                    details,
                    description,
                    highlights,
                    actions
                );

                tripsGrid.appendChild(card);
            });

            pageInfo.textContent =
                `Page ${pagination.currentPage} of ${pagination.totalPages}`;

            previousButton.disabled = currentPage <= 1;
            nextButton.disabled =
                currentPage >= pagination.totalPages;
        } catch (error) {
            tripsGrid.textContent =
                'Unable to load trips. Please try again.';
        }
    };

    regionSelect?.addEventListener('change', () => {
        currentPage = 1;
        loadTrips();
    });

    seasonSelect?.addEventListener('change', () => {
        currentPage = 1;
        loadTrips();
    });

    searchInput?.addEventListener('input', () => {
        currentPage = 1;
        loadTrips();
    });

    previousButton.addEventListener('click', () => {
        if (currentPage > 1) {
            currentPage--;
            loadTrips();
        }
    });

    nextButton.addEventListener('click', () => {
        currentPage++;
        loadTrips();
    });

    loadTrips();
};

document.addEventListener('DOMContentLoaded', () => {
    hookTrainsCatalog();
    hookTripsPagination();
});
