(function(){
  // Initialize namespace
  window.App = window.App || {};

  // Storage utilities with namespacing and safety
  const NS = 'saffron-pantry:v1';

  function safeParse(json, fallback){
    try { return JSON.parse(json); } catch(e){ return fallback; }
  }

  const AppStorage = {
    key: NS,
    load: function(){
      const raw = localStorage.getItem(this.key);
      const data = safeParse(raw, null);
      return data;
    },
    save: function(state){
      try {
        localStorage.setItem(this.key, JSON.stringify(state));
      } catch(e){
        console.error('Failed to save state', e);
      }
    },
    seedIfEmpty: function(seed){
      if (!this.load()) {
        this.save(seed);
      }
    }
  };

  // ID generation
  function uid(prefix){
    return (prefix || 'id') + '_' + Math.random().toString(36).slice(2, 9) + Date.now().toString(36).slice(-4);
  }

  // Date helpers for weekly planning (weeks start on Monday)
  function toISODate(d){
    const dt = new Date(d.getTime());
    dt.setHours(0,0,0,0);
    return dt.toISOString().slice(0,10);
  }
  function getWeekStart(date){
    const d = new Date(date.getTime());
    const day = d.getDay();
    // JS: 0 Sun, 1 Mon...
    const diff = (day === 0 ? -6 : 1) - day; // shift to Monday
    d.setDate(d.getDate() + diff);
    d.setHours(0,0,0,0);
    return d;
  }
  function getWeekDays(weekStartDate){
    const days = [];
    for (let i=0;i<7;i++){
      const d = new Date(weekStartDate.getTime());
      d.setDate(weekStartDate.getDate() + i);
      days.push({
        date: toISODate(d),
        label: d.toLocaleDateString(undefined, { weekday: 'short' }),
        full: d.toLocaleDateString(undefined, { weekday: 'long', month: 'short', day: 'numeric' })
      });
    }
    return days;
  }

  function formatDateRange(weekStartDate){
    const start = new Date(weekStartDate.getTime());
    const end = new Date(weekStartDate.getTime());
    end.setDate(end.getDate() + 6);
    const opts = { month: 'short', day: 'numeric' };
    return start.toLocaleDateString(undefined, opts) + ' - ' + end.toLocaleDateString(undefined, opts);
  }

  // Ingredient utilities
  function normalizeName(name){
    if (!name) return '';
    let n = String(name).trim().toLowerCase();
    // very light normalization
    n = n.replace(/\s+/g, ' ');
    return n;
  }

  function toNumber(val){
    if (val == null || val === '') return NaN;
    // support simple fractions like 1/2 or 1 1/2
    const s = String(val).trim();
    const matchMixed = s.match(/^(\d+)\s+(\d+\/\d+)$/);
    if (matchMixed){
      const whole = parseFloat(matchMixed[1]);
      const frac = matchMixed[2].split('/');
      return whole + (parseFloat(frac[0]) / parseFloat(frac[1]));
    }
    const matchFrac = s.match(/^(\d+\/\d+)$/);
    if (matchFrac){
      const f = matchFrac[1].split('/');
      return parseFloat(f[0]) / parseFloat(f[1]);
    }
    const num = Number(s.replace(',', '.'));
    return isNaN(num) ? NaN : num;
  }

  function aggregateIngredients(recipes, planner, weekStartISO){
    // Build set of recipeIds planned for selected week
    const plannedIds = [];
    const weekStart = new Date(weekStartISO);
    const days = getWeekDays(weekStart);
    days.forEach(d => {
      const dayPlan = planner[d.date];
      if (!dayPlan) return;
      ['Breakfast','Lunch','Dinner','Other'].forEach(meal => {
        const arr = dayPlan[meal] || [];
        arr.forEach(id => plannedIds.push(id));
      });
    });

    const byKey = new Map();
    plannedIds.forEach(id => {
      const recipe = recipes.find(r => r.id === id);
      if (!recipe || !Array.isArray(recipe.ingredients)) return;
      recipe.ingredients.forEach(ing => {
        const name = (ing && ing.name) ? String(ing.name) : '';
        const unit = (ing && ing.unit) ? String(ing.unit) : '';
        const qtyRaw = (ing && ing.quantity) ? ing.quantity : '';
        const key = normalizeName(name) + '::' + unit.trim().toLowerCase();
        const prev = byKey.get(key) || { name: name.trim(), unit: unit.trim(), quantity: 0, hasQty: false, from: [] };
        const num = toNumber(qtyRaw);
        if (!isNaN(num)) {
          prev.quantity += num;
          prev.hasQty = true;
        } else {
          // if no numeric qty, just keep as 1 count (for display we show name only)
          if (!prev.hasQty) prev.quantity = 0; // keep 0 if not numeric
        }
        if (prev.from.indexOf(recipe.id) === -1) prev.from.push(recipe.id);
        byKey.set(key, prev);
      });
    });

    const items = Array.from(byKey.values()).map(x => ({
      id: uid('g'),
      name: x.name,
      unit: x.unit,
      quantity: x.quantity,
      checked: false,
      from: x.from
    }));

    // Sort by name for neatness
    items.sort((a,b) => a.name.localeCompare(b.name));
    return items;
  }

  // Seed data
  const seed = {
    recipes: [
      {
        id: uid('r'),
        title: 'Crispy Chickpea Bowls',
        favorite: true,
        tags: ['Quick','Vegetarian','30-min'],
        ingredients: [
          { name: 'Chickpeas', quantity: '2', unit: 'cans' },
          { name: 'Cumin', quantity: '1', unit: 'tsp' },
          { name: 'Paprika', quantity: '1', unit: 'tsp' },
          { name: 'Greek yogurt', quantity: '1/2', unit: 'cup' },
          { name: 'Lemon', quantity: '1', unit: '' },
          { name: 'Rice', quantity: '1', unit: 'cup' }
        ],
        steps: 'Roast chickpeas with spices. Cook rice. Mix yogurt with lemon. Assemble bowls.',
        createdAt: Date.now()
      },
      {
        id: uid('r'),
        title: 'Lemon Garlic Chicken',
        favorite: false,
        tags: ['Family','Weeknight'],
        ingredients: [
          { name: 'Chicken thighs', quantity: '1.5', unit: 'lb' },
          { name: 'Garlic', quantity: '4', unit: 'cloves' },
          { name: 'Lemon', quantity: '1', unit: '' },
          { name: 'Olive oil', quantity: '2', unit: 'tbsp' }
        ],
        steps: 'Sear chicken. Add garlic and lemon. Roast until done.',
        createdAt: Date.now()
      },
      {
        id: uid('r'),
        title: 'Tomato Basil Pasta',
        favorite: false,
        tags: ['Comfort','Pasta','30-min'],
        ingredients: [
          { name: 'Pasta', quantity: '12', unit: 'oz' },
          { name: 'Tomatoes', quantity: '4', unit: '' },
          { name: 'Basil', quantity: '', unit: '' },
          { name: 'Parmesan', quantity: '1/2', unit: 'cup' }
        ],
        steps: 'Boil pasta. Cook tomatoes. Toss with basil and parmesan.',
        createdAt: Date.now()
      }
    ],
    tags: ['Quick','Vegetarian','30-min','Family','Weeknight','Comfort','Pasta'],
    planner: {},
    groceries: { weekStart: null, items: [] },
    ui: { activeTab: 'recipesView', favoritesOnly: false, filters: { search: '', tags: [] }, weekStartISO: null }
  };

  // Expose helpers
  window.App.AppStorage = AppStorage;
  window.App.Utils = {
    uid: uid,
    toISODate: toISODate,
    getWeekStart: getWeekStart,
    getWeekDays: getWeekDays,
    formatDateRange: formatDateRange,
    aggregateIngredients: aggregateIngredients
  };

  // Seed on first load
  (function ensureSeed(){
    const now = new Date();
    const start = getWeekStart(now);
    seed.ui.weekStartISO = toISODate(start);
    AppStorage.seedIfEmpty(seed);
  })();
})();
