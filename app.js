const API_BASE = "https://www.themealdb.com/api/json/v1/1";

// App State
let selectedMealType = "dinner";
let selectedEnergy = "zero";
let currentPool = [];
let lastMode = "ingredient"; // "ingredient" | "random"
const recipeCache = new Map();

// DOM Elements
const mainHeading = document.getElementById("main-heading");
const stepPick = document.getElementById("step-pick");
const stepChoose = document.getElementById("step-choose");
const stepCook = document.getElementById("step-cook");
const statusMsg = document.getElementById("status-msg");
const mealsGrid = document.getElementById("meals-grid");
const mealBadge = document.getElementById("meal-badge");
const energyBadge = document.getElementById("energy-badge");
const backupDialog = document.getElementById("backup-dialog");
const backupForm = document.getElementById("backup-form");
const backupInput = document.getElementById("backup-input");

const mealTypeLabels = {
  breakfast: "🥞 Breakfast",
  lunch: "🥪 Lunch",
  dinner: "🍽️ Dinner",
};

const energyLabels = {
  zero: "🪫 Zero Energy",
  quick: "⚡ Quickest",
  normal: "🍳 Normal",
};

// Switch between the 3 views
function showStep(stepElement) {
  [stepPick, stepChoose, stepCook].forEach((el) => el.classList.add("hidden"));
  stepElement.classList.remove("hidden");
  window.scrollTo({ top: 0, behavior: "smooth" });
}

// Shuffle and pick 3 items
function pickThree(items) {
  return shuffle(items).slice(0, 3);
}

function shuffle(items) {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function getRecipeEffort(meal) {
  const ingredientCount = Array.from({ length: 20 }, (_, index) =>
    meal[`strIngredient${index + 1}`]?.trim()
  ).filter(Boolean).length;
  const stepCount = (meal.strInstructions || "")
    .split(/\r?\n|\.\s+/)
    .map((step) => step.trim())
    .filter((step) => step.length > 3).length;

  return { ingredientCount, stepCount };
}

function rankMealsForEnergy(meals) {
  if (selectedEnergy === "normal") return pickThree(meals);

  return shuffle(meals)
    .sort((first, second) => {
      const firstEffort = getRecipeEffort(first);
      const secondEffort = getRecipeEffort(second);
      const firstScore = selectedEnergy === "zero"
        ? firstEffort.ingredientCount + firstEffort.stepCount
        : firstEffort.stepCount * 2 + firstEffort.ingredientCount;
      const secondScore = selectedEnergy === "zero"
        ? secondEffort.ingredientCount + secondEffort.stepCount
        : secondEffort.stepCount * 2 + secondEffort.ingredientCount;
      return firstScore - secondScore;
    })
    .slice(0, 3);
}

async function getRecipeDetails(mealId) {
  if (!recipeCache.has(mealId)) {
    recipeCache.set(mealId, fetch(`${API_BASE}/lookup.php?i=${mealId}`)
      .then((res) => res.json())
      .then((data) => {
        if (!data.meals?.[0]) throw new Error("Recipe details unavailable");
        return data.meals[0];
      }));
  }
  return recipeCache.get(mealId);
}

async function chooseMealsForEnergy(meals) {
  if (selectedEnergy === "normal") return pickThree(meals);

  const candidates = shuffle(meals).slice(0, 12);
  const results = await Promise.allSettled(candidates.map((meal) =>
    meal.strInstructions ? meal : getRecipeDetails(meal.idMeal)
  ));
  const detailedMeals = results
    .filter((result) => result.status === "fulfilled")
    .map((result) => result.value);

  return detailedMeals.length >= 3
    ? rankMealsForEnergy(detailedMeals)
    : pickThree(meals);
}

// Meal Type pill selection
document.querySelectorAll(".meal-type-pill").forEach((pill) => {
  pill.addEventListener("click", () => {
    document.querySelectorAll(".meal-type-pill").forEach((p) => p.classList.remove("active"));
    pill.classList.add("active");
    selectedMealType = pill.dataset.meal;

    const capitalized = selectedMealType.charAt(0).toUpperCase() + selectedMealType.slice(1);
    mainHeading.textContent = `What’s for ${capitalized}?`;
  });
});

// Energy pill selection
document.querySelectorAll(".energy-pill").forEach((pill) => {
  pill.addEventListener("click", () => {
    document.querySelectorAll(".energy-pill").forEach((p) => p.classList.remove("active"));
    pill.classList.add("active");
    selectedEnergy = pill.dataset.energy;
  });
});

// Fetch meals by 1 ingredient
document.getElementById("search-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  const ingredient = document.getElementById("ingredient-input").value.trim();
  if (!ingredient) {
    statusMsg.textContent = "Type 1 ingredient first—or hit Surprise Me.";
    return;
  }

    statusMsg.textContent = selectedEnergy === "normal"
      ? `Finding 3 ${selectedMealType} ideas...`
      : `Finding lower-effort ${selectedMealType} ideas...`;
  lastMode = "ingredient";

  try {
    const res = await fetch(`${API_BASE}/filter.php?i=${encodeURIComponent(ingredient)}`);
    const data = await res.json();

    if (!data.meals) {
      statusMsg.textContent = `No matches for "${ingredient}". Try a simpler word like eggs, chicken, or rice.`;
      return;
    }

    statusMsg.textContent = "";
    currentPool = data.meals;
    renderThreeCards(await chooseMealsForEnergy(currentPool));
  } catch {
    statusMsg.textContent = "Could not reach recipe service. Check your connection.";
  }
});

// Fetch 3 random meals tailored to Meal Type ("Surprise Me")
async function fetchThreeRandom() {
  statusMsg.textContent = selectedEnergy === "normal"
    ? `Rolling 3 ${selectedMealType} ideas...`
    : `Finding lower-effort ${selectedMealType} ideas...`;
  lastMode = "random";

  try {
    // Breakfast has an exact category in TheMealDB
    if (selectedMealType === "breakfast") {
      const res = await fetch(`${API_BASE}/filter.php?c=Breakfast`);
      const data = await res.json();
      currentPool = data.meals;
      renderThreeCards(await chooseMealsForEnergy(currentPool));
      statusMsg.textContent = "";
      return;
    }

    // For Lunch & Dinner, pull random meals and skip Breakfast/Dessert categories
    const collected = [];
    const seenIds = new Set();
    let attempts = 0;

    const targetCount = selectedEnergy === "normal" ? 3 : 9;
    while (collected.length < targetCount && attempts < 30) {
      attempts++;
      const res = await fetch(`${API_BASE}/random.php`);
      const data = await res.json();
      const meal = data.meals[0];

      const isExcluded = ["Breakfast", "Dessert"].includes(meal.strCategory);
      if (!isExcluded && !seenIds.has(meal.idMeal)) {
        seenIds.add(meal.idMeal);
        collected.push(meal);
      }
    }

  currentPool = collected;
  renderThreeCards(await chooseMealsForEnergy(currentPool));
  statusMsg.textContent = "";
  } catch {
    statusMsg.textContent = "Could not load random meals right now.";
  }
}

document.getElementById("surprise-btn").addEventListener("click", fetchThreeRandom);

// Spin Again (3 New)
document.getElementById("spin-again-btn").addEventListener("click", async () => {
  if (lastMode === "random" && selectedMealType !== "breakfast") {
    fetchThreeRandom();
  } else if (currentPool.length > 0) {
    renderThreeCards(await chooseMealsForEnergy(currentPool));
  } else {
    fetchThreeRandom();
  }
});

// Render the 3 choice cards
function renderThreeCards(meals) {
  mealBadge.textContent = mealTypeLabels[selectedMealType];
  energyBadge.textContent = energyLabels[selectedEnergy];
  document.getElementById("spin-again-btn").classList.remove("hidden");
  mealsGrid.innerHTML = "";

  meals.forEach((meal) => {
    const card = document.createElement("article");
    card.className = "meal-card";
    card.innerHTML = `
      <img src="${meal.strMealThumb}" alt="${meal.strMeal}" />
      <div class="meal-card-body">
        <h3>${meal.strMeal}</h3>
        <button class="btn-primary" type="button">Cook This</button>
      </div>
    `;

    card.querySelector("button").addEventListener("click", () => {
      mealsGrid.replaceChildren(card);
      document.getElementById("spin-again-btn").classList.add("hidden");
      loadFullRecipe(meal.idMeal);
    });
    mealsGrid.appendChild(card);
  });

  showStep(stepChoose);
}

// Fetch full details for the 1 chosen meal
async function loadFullRecipe(mealId) {
  try {
    const meal = await getRecipeDetails(mealId);

    document.getElementById("cook-title").textContent = meal.strMeal;
    const cookImg = document.getElementById("cook-img");
    cookImg.classList.remove("hidden");
    cookImg.src = meal.strMealThumb;
    cookImg.alt = meal.strMeal;

    // Build checkable ingredients
    const ingList = document.getElementById("cook-ingredients");
    ingList.innerHTML = "";
    for (let i = 1; i <= 20; i++) {
      const ing = meal[`strIngredient${i}`]?.trim();
      const measure = meal[`strMeasure${i}`]?.trim();
      if (ing) {
        const li = document.createElement("li");
        li.textContent = `☐ ${measure ? `${measure} ` : ""}${ing}`;
        li.addEventListener("click", () => {
          li.classList.toggle("checked");
          li.textContent = li.textContent.replace(
            /^[☐☑]/,
            li.classList.contains("checked") ? "☑" : "☐"
          );
        });
        ingList.appendChild(li);
      }
    }

    // Split instructions into short scannable steps
    const stepsList = document.getElementById("cook-steps");
    stepsList.innerHTML = "";
    const rawSteps = meal.strInstructions
      .split(/\r?\n|\.\s+/)
      .map((s) => s.trim())
      .filter((s) => s.length > 3);

    rawSteps.forEach((step) => {
      const li = document.createElement("li");
      li.textContent = step.endsWith(".") ? step : `${step}.`;
      stepsList.appendChild(li);
    });

    showStep(stepCook);
  } catch {
    alert("Could not load that recipe. Try another card!");
  }
}

// Emergency Backup Meal (saved per meal type in localStorage)
document.getElementById("fallback-btn").addEventListener("click", () => {
  const storageKey = `adhd_emergency_${selectedMealType}`;
  const defaults = {
    breakfast: "Toast with peanut butter & a banana",
    lunch: "Cheese, crackers, and apple slices",
    dinner: "Buttered toast & scrambled eggs",
  };

  backupDialog.dataset.storageKey = storageKey;
  backupDialog.dataset.mealType = selectedMealType;
  backupInput.value = localStorage.getItem(storageKey) || defaults[selectedMealType];
  document.getElementById("backup-dialog-title").textContent =
    `Emergency ${selectedMealType} backup`;
  document.getElementById("backup-label").textContent =
    `Set your zero-effort ${selectedMealType} meal`;
  backupDialog.showModal();
  backupInput.focus();
});

document.getElementById("cancel-backup-btn").addEventListener("click", () => {
  backupDialog.close();
});

backupForm.addEventListener("submit", (event) => {
  event.preventDefault();
  const saved = backupInput.value.trim();
  if (!saved) {
    backupInput.focus();
    return;
  }

  const mealType = backupDialog.dataset.mealType;
  localStorage.setItem(backupDialog.dataset.storageKey, saved);
  backupDialog.close();

  document.getElementById("cook-title").textContent = `🆘 Emergency ${
    mealType.charAt(0).toUpperCase() + mealType.slice(1)
  }: ${saved}`;
  document.getElementById("cook-img").classList.add("hidden");
  document.getElementById("cook-ingredients").innerHTML = `<li>☐ Whatever you need for: ${saved}</li>`;
  document.getElementById("cook-steps").innerHTML = `
    <li>Permission granted to keep ${mealType} super simple.</li>
    <li>Make or grab <strong>${saved}</strong> and call it done.</li>
  `;
  showStep(stepCook);
});

// Back buttons
document.getElementById("back-to-pick-btn").addEventListener("click", () => showStep(stepPick));
document.getElementById("back-to-choose-btn").addEventListener("click", () => {
  document.getElementById("cook-img").classList.remove("hidden");
  showStep(stepChoose);
});