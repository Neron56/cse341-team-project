
document.addEventListener('DOMContentLoaded', () => {
    const tripsList = document.getElementById('trips-list');
    const loading = document.getElementById('trips-loading');
    const errorMessage = document.getElementById('trips-error');
    const template = document.getElementById('trip-card-template');
    const regionFilter = document.getElementById('region-filter');
    const seasonFilter = document.getElementById('season-filter');
    const searchInput = document.getElementById('trip-search');
    const sortSelect = document.getElementById('trip-sort');
    const orderSelect = document.getElementById('trip-order');
    const previousButton = document.getElementById('trips-prev');
    const nextButton = document.getElementById('trips-next');
    const pageStatus = document.getElementById('trips-page-status');

    let allTrips = [];
    let currentPage = 1;
    let pagination = null;

    async function loadTrips() {
        try {
            const params = new URLSearchParams({ page: String(currentPage), limit: '10' });
            if (searchInput.value.trim()) params.set('q', searchInput.value.trim());
            if (regionFilter.value !== 'all') params.set('region', regionFilter.value);
            if (seasonFilter.value !== 'all') params.set('season', seasonFilter.value);
            params.set('sort', sortSelect.value);
            params.set('order', orderSelect.value);
            const response = await fetch(`/api/trips?${params}`);

            if (!response.ok) {
                throw new Error('Failed to load trips.');
            }

            const result = await response.json();
            allTrips = result.data;
            pagination = result.pagination;

            populateFilters();
            displayTrips(allTrips);
            updatePagination();
        } catch (error) {
            errorMessage.textContent = error.message;
            errorMessage.hidden = false;
        } finally {
            loading.hidden = true;
        }
    }

    function populateFilters() {
        if (regionFilter.options.length > 1 || seasonFilter.options.length > 1) return;
        const regions = [...new Set(allTrips.map(trip => trip.region))];
        const seasons = [...new Set(allTrips.map(trip => trip.bestSeason))];

        regions.forEach(region => {
            const option = document.createElement('option');
            option.value = region;
            option.textContent = region.charAt(0).toUpperCase() + region.slice(1);
            regionFilter.appendChild(option);
        });

        seasons.forEach(season => {
            const option = document.createElement('option');
            option.value = season;
            option.textContent = season.charAt(0).toUpperCase() + season.slice(1);
            seasonFilter.appendChild(option);
        });
    }

    function displayTrips(trips) {
        tripsList.innerHTML = '';

        if (trips.length === 0) {
            tripsList.textContent = 'No trips found.';
            return;
        }

        trips.forEach(trip => {
            const card = template.content.cloneNode(true);

            card.querySelector('[data-field="name"]').textContent = trip.name;
            card.querySelector('[data-field="region"]').textContent = trip.region;
            card.querySelector('[data-field="startStation"]').textContent = trip.startStation;
            card.querySelector('[data-field="endStation"]').textContent = trip.endStation;
            card.querySelector('[data-field="duration"]').textContent = trip.duration;
            card.querySelector('[data-field="distance"]').textContent = trip.distance;
            card.querySelector('[data-field="bestSeason"]').textContent = `Best in ${trip.bestSeason}`;
            card.querySelector('[data-field="description"]').textContent = trip.description;

            const highlights = card.querySelector('[data-field="highlights"]');

            trip.highlights.forEach(highlight => {
                const tag = document.createElement('span');
                tag.className = 'highlight-tag';
                tag.textContent = highlight;
                highlights.appendChild(tag);
            });

            const detailsLink = card.querySelector('[data-field="details-link"]');
            detailsLink.href = `/trips/${encodeURIComponent(trip.id)}`;

            tripsList.appendChild(card);
        });
    }

    function updatePagination() {
        if (!pagination) return;
        previousButton.disabled = !pagination.hasPreviousPage;
        nextButton.disabled = !pagination.hasNextPage;
        pageStatus.textContent =
            pagination.total === 0
                ? 'Page 1 of 1 (0 trips)'
                : `Page ${pagination.page} of ${pagination.totalPages} (${pagination.total} trips)`;
    }

    let searchTimer;
    searchInput.addEventListener('input', () => {
        window.clearTimeout(searchTimer);
        searchTimer = window.setTimeout(() => {
            currentPage = 1;
            loadTrips();
        }, 250);
    });
    regionFilter.addEventListener('change', () => {
        currentPage = 1;
        loadTrips();
    });
    seasonFilter.addEventListener('change', () => {
        currentPage = 1;
        loadTrips();
    });
    sortSelect.addEventListener('change', () => {
        currentPage = 1;
        loadTrips();
    });
    orderSelect.addEventListener('change', () => {
        currentPage = 1;
        loadTrips();
    });
    previousButton.addEventListener('click', () => {
        if (pagination?.hasPreviousPage) {
            currentPage -= 1;
            loadTrips();
        }
    });
    nextButton.addEventListener('click', () => {
        if (pagination?.hasNextPage) {
            currentPage += 1;
            loadTrips();
        }
    });

    loadTrips();
});
