window.listEditMode = false;
let listSortable = null;

function updateListItem(id, value) {
    if (!navigator.onLine) {
        revertCheckbox(id, value ? 1 : 0);
        showSnackbar('list', true, 'error', _('You are offline'), null, false);
        return;
    }

    var value = value ? 1 : 0;

    var formData = new FormData();
    formData.append("content", value);
    formData.append("listType", window.listType);

    fetch("/api/v2/item/" + id, {
        method: "PUT",
        body: formData,
    })
        .then(async (response) => {
            try {
                const result = await response.json();
                if (result.status === "success") {
                    document.getElementById("div-render-list-items").innerHTML = result.data.rendered_items;
                    showSnackbar('list', true, 'green', result.message, result, false);
                } else {
                    if (result.data && result.data.rendered_items) {
                        document.getElementById("div-render-list-items").innerHTML = result.data.rendered_items;
                    } else {
                        revertCheckbox(id, value);
                    }
                    showSnackbar('list', true, 'error', result.message, result, true);
                }
            } catch (error) {
                revertCheckbox(id, value);
                showSnackbar('list', true, 'error', _('Server not reachable'), null, false);
            }
        })
        .catch((error) => {
            revertCheckbox(id, value);
            if (error == "TypeError: Failed to fetch") {
                error = _('Server not reachable');
            }
            showSnackbar('list', true, 'error', error, null, false);
        });
}

function revertCheckbox(id, failedValue) {
    const links = document.querySelectorAll('#div-render-list-items a.row');
    links.forEach(link => {
        if (link.getAttribute('onclick') && link.getAttribute('onclick').includes("'" + id + "'")) {
            const checkbox = link.querySelector('input[type="checkbox"]');
            if (checkbox) {
                checkbox.checked = failedValue === 1 ? false : true;
            }
        }
    });
}

function toggleListEditMode() {
    window.listEditMode = !window.listEditMode;
    applyListEditModeUI();
}

function applyListEditModeUI() {
    const container = document.getElementById('div-render-list-items');
    if (container) container.classList.toggle('list-edit-mode', window.listEditMode);

    const icon = document.getElementById('icon-toggle-list-edit-mode');
    if (icon) icon.textContent = window.listEditMode ? 'check' : 'edit';

    if (window.listEditMode) {
        initListSortable();
    } else {
        destroyListSortable();
    }
}

function initListSortable() {
    const container = document.getElementById('list-items-sortable');
    if (!container || typeof Sortable === 'undefined') return;
    destroyListSortable();
    listSortable = new Sortable(container, {
        handle: '.list-drag-handle',
        draggable: '.list-item-wrap',
        animation: 150,
        filter: '.list-row-done, .list-done-header',
        preventOnFilter: false,
        forceFallback: true,
        fallbackTolerance: 3,
        onEnd: handleListReorderEnd,
    });
}

function destroyListSortable() {
    if (listSortable) {
        try { listSortable.destroy(); } catch (e) {}
        listSortable = null;
    }
}

function handleListReorderEnd() {
    const container = document.getElementById('list-items-sortable');
    if (!container) return;
    const openIds = Array.from(container.querySelectorAll('.list-item-wrap[data-content="0"]'))
        .map(el => el.dataset.itemId);
    const doneIds = Array.from(container.querySelectorAll('.list-item-wrap[data-content="1"]'))
        .map(el => el.dataset.itemId);
    sendListReorder([...openIds, ...doneIds]);
}

function sendListReorder(orderedIds) {
    if (!navigator.onLine) {
        showSnackbar('list', true, 'error', _('You are offline'), null, false);
        return;
    }
    if (!orderedIds.length) return;

    const formData = new FormData();
    formData.append('listType', window.listType);
    formData.append('order', orderedIds.join(','));

    fetch('/api/v2/items/reorder', {
        method: 'POST',
        body: formData,
    })
        .then(async (response) => {
            const result = await response.json();
            if (result.status === 'success') {
                // Mit der Server-Antwort neu rendern, damit Trennlinien und
                // Erledigt-Bereich wieder konsistent sind; Edit-Modus bleibt aktiv.
                if (result.data && result.data.rendered_items) {
                    document.getElementById('div-render-list-items').innerHTML = result.data.rendered_items;
                    applyListEditModeUI();
                }
                showSnackbar('list', true, 'green', result.message, result, false);
            } else {
                showSnackbar('list', true, 'error', result.message, result, true);
            }
        })
        .catch((error) => {
            if (error == "TypeError: Failed to fetch") {
                error = _('Server not reachable');
            }
            showSnackbar('list', true, 'error', error, null, false);
        });
}

function handleListTitleEditKey(event, input) {
    if (event.key === 'Enter') {
        event.preventDefault();
        input.blur();
    } else if (event.key === 'Escape') {
        event.preventDefault();
        input.value = input.dataset.originalTitle || '';
        input.blur();
    }
}

function commitListTitleEdit(input) {
    const newTitle = (input.value || '').trim();
    const originalTitle = input.dataset.originalTitle || '';
    if (!newTitle) {
        input.value = originalTitle;
        return;
    }
    if (newTitle === originalTitle) return;
    if (!navigator.onLine) {
        input.value = originalTitle;
        showSnackbar('list', true, 'error', _('You are offline'), null, false);
        return;
    }

    const id = input.dataset.itemId;
    const formData = new FormData();
    formData.append('title', newTitle);
    formData.append('listType', window.listType);

    fetch('/api/v2/item/' + id, {
        method: 'PUT',
        body: formData,
    })
        .then(async (response) => {
            const result = await response.json();
            if (result.status === 'success') {
                const row = input.closest('.list-row');
                const span = row ? row.querySelector('.list-item-title') : null;
                if (span) span.textContent = newTitle;
                input.dataset.originalTitle = newTitle;
                showSnackbar('list', true, 'green', result.message, result, false);
            } else {
                input.value = originalTitle;
                showSnackbar('list', true, 'error', result.message, result, true);
            }
        })
        .catch((error) => {
            input.value = originalTitle;
            if (error == "TypeError: Failed to fetch") {
                error = _('Server not reachable');
            }
            showSnackbar('list', true, 'error', error, null, false);
        });
}
