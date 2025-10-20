(function(){
  window.App = window.App || {};

  // Encapsulate UI and state management
  const MEALS = ['Breakfast','Lunch','Dinner','Other'];

  function loadState(){
    const s = window.App.AppStorage.load();
    // shape guard
    if (!s || typeof s !== 'object') return JSON.parse(JSON.stringify({ recipes: [], tags: [], planner: {}, groceries: { weekStart: null, items: [] }, ui: { activeTab: 'recipesView', favoritesOnly: false, filters: { search: '', tags: [] }, weekStartISO: window.App.Utils.toISODate(window.App.Utils.getWeekStart(new Date())) } }));
    return s;
  }
  function saveState(){
    window.App.AppStorage.save(state);
  }

  let state = loadState();

  // UI helpers
  function setActiveTab(tabId){
    state.ui.activeTab = tabId;
    saveState();
    $('.view').addClass('hidden').removeClass('active');
    $('#' + tabId).removeClass('hidden').addClass('active');
    $('.tab-btn').removeClass('btn-primary').addClass('btn-ghost');
    $('.tab-btn[data-tab="' + tabId + '"]').removeClass('btn-ghost').addClass('btn-primary');
  }

  function renderTagsPalette(){
    const $wrap = $('#tagPalette');
    $wrap.empty();
    const allTags = Array.from(new Set(state.tags)).sort();
    if (!allTags.length){ $wrap.append($('<div class="text-ink/60 text-sm">No tags yet. Tags help you filter and sort your recipes.</div>')); return; }
    allTags.forEach(tag => {
      const selected = state.ui.filters.tags.indexOf(tag) > -1;
      const $chip = $(`<button class="chip ${selected ? 'tag-selected' : ''}" aria-pressed="${selected}">${tag}</button>`);
      $chip.on('click', function(){
        const idx = state.ui.filters.tags.indexOf(tag);
        if (idx > -1) state.ui.filters.tags.splice(idx,1); else state.ui.filters.tags.push(tag);
        saveState();
        renderActiveFilters();
        renderRecipeList();
        renderTagsPalette();
      });
      $wrap.append($chip);
    });
  }

  function renderActiveFilters(){
    const $af = $('#activeFilters').empty();
    const filters = state.ui.filters;
    const chips = [];
    if (filters.search){ chips.push(`<span class="chip">Search: ${$('<div>').text(filters.search).html()}</span>`); }
    if (filters.tags && filters.tags.length){ chips.push(`<span class="chip">Tags: ${filters.tags.join(', ')}</span>`); }
    if (state.ui.favoritesOnly){ chips.push('<span class="chip">Favorites only</span>'); }
    if (chips.length) {
      $af.html(`<div class="flex flex-wrap gap-2 items-center">${chips.join('')}<button class="btn-ghost" id="clearFilters">Clear filters</button></div>`);
      $('#clearFilters').on('click', function(){
        state.ui.filters.search = '';
        state.ui.filters.tags = [];
        state.ui.favoritesOnly = false;
        $('#searchInput').val('');
        $('#favoritesOnly').prop('checked', false);
        saveState();
        renderTagsPalette();
        renderRecipeList();
        renderActiveFilters();
      });
    }
  }

  function recipeCard(recipe){
    const star = recipe.favorite ? 'badge-favorite' : 'text-ink/30';
    const tags = (recipe.tags || []).slice(0,4).map(t => `<span class="chip">${$('<div>').text(t).html()}</span>`).join(' ');
    const ingPreview = (recipe.ingredients || []).slice(0,3).map(i => i.name).join(', ');
    const $card = $(`
      <article class="card p-4 recipe-card transition">
        <div class="flex items-start justify-between gap-3">
          <h3 class="font-semibold text-lg leading-tight">${$('<div>').text(recipe.title).html()}</h3>
          <button class="favorite-btn ${star}" aria-label="Toggle favorite" title="Favorite">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor" xmlns="http://www.w3.org/2000/svg"><path d="M12 .587l3.668 7.568L24 9.748l-6 5.85L19.335 24 12 19.897 4.665 24 6 15.598 0 9.748l8.332-1.593z"/></svg>
          </button>
        </div>
        <p class="text-sm text-ink/70 mt-1">${$('<div>').text(ingPreview).html()}</p>
        <div class="mt-3 flex flex-wrap gap-2">${tags}</div>
        <div class="mt-4 flex items-center gap-2">
          <button class="btn-accent add-to-planner">Add to planner</button>
          <button class="btn-ghost view-details">Details</button>
          <button class="btn-ghost edit-recipe">Edit</button>
        </div>
      </article>
    `);

    $card.find('.favorite-btn').on('click', function(){
      recipe.favorite = !recipe.favorite;
      saveState();
      renderRecipeList();
    });

    $card.find('.add-to-planner').on('click', function(){ openAddToPlanner(recipe); });
    $card.find('.view-details').on('click', function(){ openDetails(recipe); });
    $card.find('.edit-recipe').on('click', function(){ openRecipeModal(recipe); });

    return $card;
  }

  function filterRecipes(){
    let list = state.recipes.slice();
    if (state.ui.favoritesOnly) list = list.filter(r => !!r.favorite);
    const search = (state.ui.filters.search || '').trim().toLowerCase();
    if (search) list = list.filter(r => r.title.toLowerCase().includes(search) || (r.tags || []).some(t => t.toLowerCase().includes(search)));
    const tags = state.ui.filters.tags || [];
    if (tags.length) list = list.filter(r => tags.every(t => (r.tags || []).includes(t)));
    // latest first
    list.sort((a,b) => (b.favorite === a.favorite ? 0 : b.favorite ? 1 : -1) || (b.createdAt - a.createdAt));
    return list;
  }

  function renderRecipeList(){
    const $list = $('#recipeList').empty();
    const items = filterRecipes();
    if (!items.length){
      $list.append($('<div class="text-ink/60">No recipes found. Try clearing filters or add a new one.</div>'));
      return;
    }
    items.forEach(r => $list.append(recipeCard(r)));
  }

  function ensureDay(dateISO){
    if (!state.planner[dateISO]){
      state.planner[dateISO] = { Breakfast: [], Lunch: [], Dinner: [], Other: [] };
    }
  }

  function openAddToPlanner(recipe){
    // Simple selector dialog using native prompt-like UI
    const weekStart = new Date(state.ui.weekStartISO);
    const days = window.App.Utils.getWeekDays(weekStart);
    const $dlg = $(`
      <div class="fixed inset-0 z-50" role="dialog" aria-modal="true">
        <div class="absolute inset-0 bg-black/40"></div>
        <div class="relative max-w-md mx-auto mt-28 bg-white rounded-2xl shadow-smooth border border-black/5 p-5">
          <h3 class="text-lg font-semibold">Add to planner</h3>
          <p class="text-sm text-ink/70">${$('<div>').text(recipe.title).html()}</p>
          <div class="mt-4 grid grid-cols-2 gap-3">
            <div>
              <label class="block text-sm text-ink/70">Day</label>
              <select class="w-full px-3 py-2 rounded-lg border border-black/10 bg-sand focus:outline-none focus:ring-2 focus:ring-saffron/40" id="selectDay">
                ${days.map(d => `<option value="${d.date}">${d.full}</option>`).join('')}
              </select>
            </div>
            <div>
              <label class="block text-sm text-ink/70">Meal</label>
              <select class="w-full px-3 py-2 rounded-lg border border-black/10 bg-sand focus:outline-none focus:ring-2 focus:ring-saffron/40" id="selectMeal">
                ${MEALS.map(m => `<option value="${m}">${m}</option>`).join('')}
              </select>
            </div>
          </div>
          <div class="mt-5 flex justify-end gap-2">
            <button class="btn-ghost" id="cancelAddPlan">Cancel</button>
            <button class="btn-primary" id="confirmAddPlan">Add</button>
          </div>
        </div>
      </div>
    `);
    $('body').append($dlg);
    $dlg.find('#cancelAddPlan').on('click', () => $dlg.remove());
    $dlg.find('#confirmAddPlan').on('click', () => {
      const day = $dlg.find('#selectDay').val();
      const meal = $dlg.find('#selectMeal').val();
      ensureDay(day);
      state.planner[day][meal].push(recipe.id);
      saveState();
      $dlg.remove();
      renderPlanner();
    });
  }

  function openDetails(recipe){
    const tags = (recipe.tags || []).map(t => `<span class="chip">${t}</span>`).join(' ');
    const steps = $('<div>').text(recipe.steps || '').html().replace(/\n/g, '<br>');
    const ings = (recipe.ingredients || []).map(i => `<li>${$('<div>').text(i.quantity ? i.quantity : '').html()} ${$('<div>').text(i.unit || '').html()} ${$('<div>').text(i.name || '').html()}</li>`).join('');
    const $dlg = $(`
      <div class="fixed inset-0 z-50" role="dialog" aria-modal="true">
        <div class="absolute inset-0 bg-black/40"></div>
        <div class="relative max-w-2xl mx-auto mt-16 bg-white rounded-2xl shadow-smooth border border-black/5 p-6">
          <div class="flex items-start justify-between gap-3">
            <h3 class="text-xl font-semibold">${$('<div>').text(recipe.title).html()}</h3>
            <button class="btn-ghost" id="closeDetails">Close</button>
          </div>
          <div class="mt-3 flex flex-wrap gap-2">${tags}</div>
          <div class="mt-4 grid md:grid-cols-2 gap-6">
            <div>
              <h4 class="font-semibold">Ingredients</h4>
              <ul class="mt-2 list-disc list-inside text-ink/80">${ings}</ul>
            </div>
            <div>
              <h4 class="font-semibold">Steps</h4>
              <p class="mt-2 text-ink/80 text-sm leading-relaxed">${steps}</p>
            </div>
          </div>
          <div class="mt-5 flex justify-end">
            <button class="btn-accent" id="planFromDetails">Add to planner</button>
          </div>
        </div>
      </div>
    `);
    $('body').append($dlg);
    $dlg.find('#closeDetails').on('click', () => $dlg.remove());
    $dlg.find('#planFromDetails').on('click', () => { $dlg.remove(); openAddToPlanner(recipe); });
  }

  function openRecipeModal(recipe){
    $('#recipeModal').removeClass('hidden');
    const isEdit = !!recipe;
    $('#recipeModalTitle').text(isEdit ? 'Edit recipe' : 'Add recipe');
    $('#deleteRecipe').toggleClass('hidden', !isEdit);

    // Reset form
    $('#recipeTitle').val(isEdit ? recipe.title : '');
    $('#recipeTags').val(isEdit ? (recipe.tags || []).join(', ') : '');
    $('#recipeSteps').val(isEdit ? (recipe.steps || '') : '');
    $('#recipeFavorite').prop('checked', isEdit ? !!recipe.favorite : false);

    // Ingredients
    const $rows = $('#ingredientRows').empty();
    const addRow = (ing) => {
      const $tpl = $($("#ingredientRowTemplate").html());
      if (ing){
        $tpl.find('[data-name]').val(ing.name || '');
        $tpl.find('[data-qty]').val(ing.quantity || '');
        $tpl.find('[data-unit]').val(ing.unit || '');
      }
      $tpl.find('[data-remove]').on('click', () => { $tpl.remove(); });
      $rows.append($tpl);
    };
    const ingredients = isEdit ? (recipe.ingredients || []) : [];
    if (ingredients.length){ ingredients.forEach(addRow); } else { addRow(); }

    $('#addIngredientRow').off('click').on('click', () => addRow());

    // Save handler
    $('#saveRecipe').off('click').on('click', function(){
      const title = $('#recipeTitle').val().trim();
      if (!title){ alert('Please add a title.'); return; }
      const tagsStr = $('#recipeTags').val().trim();
      const tags = tagsStr ? tagsStr.split(',').map(t => t.trim()).filter(Boolean) : [];
      const favorite = $('#recipeFavorite').prop('checked');
      const steps = $('#recipeSteps').val();
      const ings = [];
      $('#ingredientRows > .grid').each(function(){
        const name = $(this).find('[data-name]').val().trim();
        const qty = $(this).find('[data-qty]').val().trim();
        const unit = $(this).find('[data-unit]').val().trim();
        if (name){ ings.push({ name: name, quantity: qty, unit: unit }); }
      });

      if (isEdit){
        recipe.title = title;
        recipe.tags = tags;
        recipe.favorite = favorite;
        recipe.steps = steps;
        recipe.ingredients = ings;
      } else {
        const r = { id: window.App.Utils.uid('r'), title, tags, favorite, steps, ingredients: ings, createdAt: Date.now() };
        state.recipes.push(r);
      }

      // Merge tags
      tags.forEach(t => { if (state.tags.indexOf(t) === -1) state.tags.push(t); });

      saveState();
      renderRecipeList();
      renderTagsPalette();
      closeRecipeModal();
    });

    $('#deleteRecipe').off('click').on('click', function(){
      if (!isEdit) return;
      if (!confirm('Delete this recipe?')) return;
      // Remove from recipes
      state.recipes = state.recipes.filter(r => r.id !== recipe.id);
      // Remove from planner
      Object.keys(state.planner).forEach(dayISO => {
        const dayPlan = state.planner[dayISO];
        MEALS.forEach(m => { dayPlan[m] = (dayPlan[m] || []).filter(id => id !== recipe.id); });
      });
      saveState();
      renderPlanner();
      renderRecipeList();
      closeRecipeModal();
    });

    $('#closeRecipeModal').off('click').on('click', closeRecipeModal);
  }

  function closeRecipeModal(){ $('#recipeModal').addClass('hidden'); }

  function renderPlanner(){
    const $grid = $('#plannerGrid').empty();
    const weekStart = new Date(state.ui.weekStartISO);
    $('#weekLabel').text(window.App.Utils.formatDateRange(weekStart));
    const days = window.App.Utils.getWeekDays(weekStart);

    days.forEach(d => {
      ensureDay(d.date);
      const $col = $(`
        <div class="card p-3 flex flex-col">
          <div class="flex items-center justify-between">
            <div>
              <div class="text-sm text-ink/60">${d.label}</div>
              <div class="font-semibold">${d.full.split(', ')[1]}</div>
            </div>
            <button class="btn-ghost add-quick" data-date="${d.date}">Quick add</button>
          </div>
          <div class="mt-3 space-y-3 flex-1">
            ${MEALS.map(m => `
              <div class="rounded-xl border border-black/5 bg-white p-2">
                <div class="flex items-center justify-between">
                  <div class="text-sm font-semibold">${m}</div>
                </div>
                <ul class="mt-2 space-y-2" data-list="${m}"></ul>
              </div>
            `).join('')}
          </div>
        </div>
      `);

      // Render items per meal
      MEALS.forEach(m => {
        const ids = state.planner[d.date][m] || [];
        const $ul = $col.find(`ul[data-list="${m}"]`).empty();
        if (!ids.length){ $ul.append('<li class="text-sm text-ink/50">No items</li>'); }
        ids.forEach(id => {
          const rec = state.recipes.find(r => r.id === id);
          const title = rec ? rec.title : 'Unknown';
          const $li = $(`
            <li class="flex items-center justify-between gap-2 bg-sand rounded-lg px-2 py-1">
              <span class="truncate">${$('<div>').text(title).html()}</span>
              <div class="flex items-center gap-2">
                <button class="btn-ghost move-left" title="Move up">◀</button>
                <button class="btn-ghost move-right" title="Move down">▶</button>
                <button class="btn-ghost remove">Remove</button>
              </div>
            </li>
          `);
          $li.find('.remove').on('click', function(){
            const arr = state.planner[d.date][m];
            state.planner[d.date][m] = arr.filter(x => x !== id);
            saveState();
            renderPlanner();
          });
          $li.find('.move-left').on('click', function(){
            const idx = state.planner[d.date][m].indexOf(id);
            if (idx > 0){
              const arr = state.planner[d.date][m];
              [arr[idx-1], arr[idx]] = [arr[idx], arr[idx-1]];
              saveState();
              renderPlanner();
            }
          });
          $li.find('.move-right').on('click', function(){
            const arr = state.planner[d.date][m];
            const idx = arr.indexOf(id);
            if (idx < arr.length - 1){
              [arr[idx+1], arr[idx]] = [arr[idx], arr[idx+1]];
              saveState();
              renderPlanner();
            }
          });
          $ul.append($li);
        });
      });

      $col.find('.add-quick').on('click', function(){
        const dateISO = $(this).data('date');
        // tiny dialog to pick recipe and meal
        const options = state.recipes.map(r => `<option value="${r.id}">${$('<div>').text(r.title).html()}</option>`).join('');
        const $q = $(`
          <div class="fixed inset-0 z-50">
            <div class="absolute inset-0 bg-black/40"></div>
            <div class="relative max-w-md mx-auto mt-28 bg-white rounded-2xl shadow-smooth border border-black/5 p-5">
              <h3 class="text-lg font-semibold">Quick add</h3>
              <div class="mt-3 grid grid-cols-2 gap-3">
                <div>
                  <label class="block text-sm text-ink/70">Recipe</label>
                  <select id="qaRecipe" class="w-full px-3 py-2 rounded-lg border border-black/10 bg-sand focus:outline-none focus:ring-2 focus:ring-saffron/40">${options}</select>
                </div>
                <div>
                  <label class="block text-sm text-ink/70">Meal</label>
                  <select id="qaMeal" class="w-full px-3 py-2 rounded-lg border border-black/10 bg-sand focus:outline-none focus:ring-2 focus:ring-saffron/40">${MEALS.map(m => `<option value="${m}">${m}</option>`).join('')}</select>
                </div>
              </div>
              <div class="mt-5 flex justify-end gap-2">
                <button class="btn-ghost" id="qaCancel">Cancel</button>
                <button class="btn-primary" id="qaAdd">Add</button>
              </div>
            </div>
          </div>
        `);
        $('body').append($q);
        $q.find('#qaCancel').on('click', () => $q.remove());
        $q.find('#qaAdd').on('click', () => {
          const rid = $q.find('#qaRecipe').val();
          const meal = $q.find('#qaMeal').val();
          ensureDay(dateISO);
          state.planner[dateISO][meal].push(rid);
          saveState();
          $q.remove();
          renderPlanner();
        });
      });

      $('#plannerGrid').append($col);
    });
  }

  function renderGroceries(){
    const $list = $('#groceryList').empty();
    const wISO = state.groceries.weekStart || state.ui.weekStartISO;
    const meta = 'Week of ' + window.App.Utils.formatDateRange(new Date(wISO));
    $('#groceriesMeta').text(meta);

    if (!state.groceries.items || !state.groceries.items.length){
      $list.append('<div class="text-ink/60">Your list is empty. Generate it from your planner or add items below.</div>');
      return;
    }

    state.groceries.items.forEach(item => {
      const qty = (item.quantity && item.quantity > 0) ? (Math.round(item.quantity * 100) / 100) : '';
      const $row = $(`
        <div class="py-2 flex items-center gap-2 grocery-item ${item.checked ? 'checked' : ''}" data-id="${item.id}">
          <input type="checkbox" class="h-4 w-4" ${item.checked ? 'checked' : ''} aria-label="Mark purchased" />
          <span class="flex-1 truncate">${$('<div>').text(item.name).html()}</span>
          <input type="text" class="w-16 px-2 py-1 rounded border border-black/10 bg-white text-sm" value="${qty}" aria-label="Quantity" />
          <input type="text" class="w-16 px-2 py-1 rounded border border-black/10 bg-white text-sm" value="${$('<div>').text(item.unit || '').html()}" aria-label="Unit" />
          <button class="btn-ghost remove">Remove</button>
        </div>
      `);
      $row.find('input[type="checkbox"]').on('change', function(){ item.checked = $(this).is(':checked'); saveState(); $row.toggleClass('checked', item.checked); });
      const $qty = $row.find('input[aria-label="Quantity"]');
      const $unit = $row.find('input[aria-label="Unit"]');
      $qty.on('input', function(){
        const v = $(this).val();
        const n = Number(v);
        if (!isNaN(n)) { item.quantity = n; saveState(); }
      });
      $unit.on('input', function(){ item.unit = $(this).val(); saveState(); });
      $row.find('.remove').on('click', function(){
        state.groceries.items = state.groceries.items.filter(x => x.id !== item.id);
        saveState();
        renderGroceries();
      });
      $list.append($row);
    });
  }

  function generateGroceriesFromPlanner(){
    const items = window.App.Utils.aggregateIngredients(state.recipes, state.planner, state.ui.weekStartISO);
    state.groceries = { weekStart: state.ui.weekStartISO, items: items };
    saveState();
    renderGroceries();
  }

  function bindGlobalEvents(){
    // Tabs
    $('.tab-btn').on('click', function(){ setActiveTab($(this).data('tab')); });

    // Search and favorites
    $('#searchInput').on('input', function(){ state.ui.filters.search = $(this).val(); saveState(); renderActiveFilters(); renderRecipeList(); });
    $('#favoritesOnly').on('change', function(){ state.ui.favoritesOnly = $(this).is(':checked'); saveState(); renderActiveFilters(); renderRecipeList(); });

    // Add recipe modal
    $('#addRecipeBtn').on('click', function(){ openRecipeModal(null); });

    // Modal close when overlay clicked (accessibility note: we keep Close button too)
    $('#recipeModal > .absolute').on('click', function(){ closeRecipeModal(); });

    // Planner week navigation
    $('#prevWeek').on('click', function(){ const d = new Date(state.ui.weekStartISO); d.setDate(d.getDate() - 7); state.ui.weekStartISO = window.App.Utils.toISODate(d); saveState(); renderPlanner(); });
    $('#nextWeek').on('click', function(){ const d = new Date(state.ui.weekStartISO); d.setDate(d.getDate() + 7); state.ui.weekStartISO = window.App.Utils.toISODate(d); saveState(); renderPlanner(); });
    $('#jumpToThisWeek').on('click', function(){ const d = window.App.Utils.getWeekStart(new Date()); state.ui.weekStartISO = window.App.Utils.toISODate(d); saveState(); renderPlanner(); });

    // Groceries actions
    $('#generateGroceriesFromPlanner, #regenGroceries').on('click', generateGroceriesFromPlanner);
    $('#clearPurchased').on('click', function(){ state.groceries.items = state.groceries.items.filter(i => !i.checked); saveState(); renderGroceries(); });
    $('#addCustomItem').on('click', function(){
      const name = $('#newItemName').val().trim();
      const qty = $('#newItemQty').val().trim();
      const unit = $('#newItemUnit').val().trim();
      if (!name){ alert('Please provide an item name'); return; }
      const num = Number(qty);
      const q = isNaN(num) ? '' : num;
      state.groceries.items.push({ id: window.App.Utils.uid('g'), name, quantity: q, unit, checked: false, from: [] });
      $('#newItemName').val(''); $('#newItemQty').val(''); $('#newItemUnit').val('');
      saveState();
      renderGroceries();
    });

    $('#copyGroceries').on('click', function(){
      const lines = state.groceries.items.map(i => {
        const qty = i.quantity ? (Math.round(i.quantity * 100)/100) + (i.unit ? ' ' + i.unit : '') : '';
        return '- ' + i.name + (qty ? ' (' + qty + ')' : '');
      });
      const text = 'Grocery list - ' + $('#groceriesMeta').text() + '\n' + lines.join('\n');
      if (navigator.clipboard && navigator.clipboard.writeText){
        navigator.clipboard.writeText(text).then(() => alert('Groceries copied to clipboard')).catch(() => fallbackCopy(text));
      } else { fallbackCopy(text); }
      function fallbackCopy(t){
        const ta = document.createElement('textarea');
        ta.value = t; document.body.appendChild(ta); ta.select(); try { document.execCommand('copy'); alert('Groceries copied to clipboard'); } catch(e){ alert('Copy failed'); } document.body.removeChild(ta);
      }
    });

    $('#printGroceries').on('click', function(){ window.print(); });
  }

  function initialFocus(){
    // Set initial tab
    setActiveTab(state.ui.activeTab || 'recipesView');
    // Hydrate controls
    $('#searchInput').val(state.ui.filters.search || '');
    $('#favoritesOnly').prop('checked', !!state.ui.favoritesOnly);
  }

  // Public API
  window.App.init = function(){
    // Ensure weekStart in UI
    if (!state.ui.weekStartISO){ state.ui.weekStartISO = window.App.Utils.toISODate(window.App.Utils.getWeekStart(new Date())); }
    bindGlobalEvents();
    initialFocus();
  };

  window.App.render = function(){
    renderTagsPalette();
    renderActiveFilters();
    renderRecipeList();
    renderPlanner();
    // Groceries: load existing or reflect current week label
    if (!state.groceries.weekStart){ state.groceries.weekStart = state.ui.weekStartISO; }
    renderGroceries();
  };
})();
