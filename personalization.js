(function () {
  const BASE_PER_MEAL = 38;
  const DELIVERY_FLAT = 15;

  const dietMultipliers = {
    standard: 1,
    vegetarian: 1.06,
    vegan: 1.1,
    keto: 1.14,
    highprotein: 1.12,
  };

  const weightGoalMultipliers = {
    loss: 1.0,
    maintenance: 1.04,
    gain: 1.09,
  };

  const durationWeeks = {
    1: { label: "1 week", bulk: 1 },
    2: { label: "2 weeks", bulk: 0.94 },
    4: { label: "4 weeks", bulk: 0.88 },
  };

  let allergens = [];
  const PREFS_KEY = "lyfbite-prefs-v1";

  function clamp(n, min, max) {
    return Math.min(max, Math.max(min, n));
  }

  function formatDhs(n) {
    return (
      new Intl.NumberFormat("en-AE", {
        style: "decimal",
        minimumFractionDigits: 0,
        maximumFractionDigits: 0,
      }).format(Math.round(n)) + " Dhs"
    );
  }

  function renderAllergens() {
    const tagsContainer = document.getElementById("allergens-tags");
    if (!tagsContainer) return;

    tagsContainer.innerHTML = "";
    allergens.forEach((tag, index) => {
      const tagEl = document.createElement("div");
      tagEl.className = "tag";
      tagEl.innerHTML = `${tag} <span data-index="${index}">&times;</span>`;
      tagsContainer.appendChild(tagEl);
    });
  }

  function getInputs() {
    const mealsPerDay = parseInt(
      document.querySelector('input[name="meals-per-day"]:checked')?.value || "3",
      10
    );
    const daysPerWeek = parseInt(
      document.querySelector('input[name="days-per-week"]:checked')?.value || "5",
      10
    );
    const diet =
      document.querySelector('input[name="diet-style"]:checked')?.value ||
      "standard";
    const duration = parseInt(
      document.querySelector('input[name="plan-duration"]:checked')?.value ||
        "1",
      10
    );

    const weightGoal =
      document.querySelector('input[name="weight-goal"]:checked')?.value ||
      "maintenance";

    const heightCm = parseFloat(
      document.getElementById("height-cm")?.value || "170"
    );
    const weightKg = parseFloat(
      document.getElementById("weight-kg")?.value || "70"
    );
    const caloricGoal = parseFloat(
      document.getElementById("caloric-goal")?.value || "2200"
    );
    const spiceRating = parseInt(
      document.getElementById("spice-rating")?.value || "2",
      10
    );

    const snacks = document.getElementById("opt-snacks")?.checked;
    const breakfastBoost = document.getElementById("opt-breakfast")?.checked;
    const lowSodium = document.getElementById("opt-low-sodium")?.checked;
    const organic = document.getElementById("opt-organic")?.checked;

    return {
      mealsPerDay,
      daysPerWeek,
      diet,
      duration,
      weightGoal,
      heightCm,
      weightKg,
      caloricGoal,
      spiceRating,
      snacks,
      breakfastBoost,
      lowSodium,
      organic,
    };
  }

  function savePrefs(inputs) {
    try {
      localStorage.setItem(
        PREFS_KEY,
        JSON.stringify({
          ...inputs,
          allergens,
          savedAt: Date.now(),
        })
      );
    } catch {
      // ignore
    }
  }

  function calculateMultipliers(inputs) {
    const heightM = inputs.heightCm > 0 ? inputs.heightCm / 100 : 1.7;
    const bmi = inputs.weightKg / (heightM * heightM || 1);

    // Portion/protein intensity approximation from body metrics
    const portionMult = clamp(1 + (inputs.weightKg - 70) * 0.003, 0.85, 1.2);
    const bmiMult =
      bmi < 18.5 ? 0.98 : bmi < 25 ? 1.0 : bmi < 30 ? 1.05 : 1.1;

    // Caloric target drives complexity/ingredient cost
    const calMult = clamp(
      1 + (inputs.caloricGoal - 2200) * 0.00018,
      0.85,
      1.2
    );

    // Spice preference impacts sauce/ingredient swaps
    const spiceMult = clamp(1 + inputs.spiceRating * 0.02, 0.95, 1.12);
    const goalMult = weightGoalMultipliers[inputs.weightGoal] ?? 1;

    return { portionMult, bmiMult, calMult, spiceMult, goalMult };
  }

  function calculate() {
    const inputs = getInputs();
    const weeklyMeals = inputs.mealsPerDay * inputs.daysPerWeek;
    const dietMult = dietMultipliers[inputs.diet] ?? 1;
    const dur = durationWeeks[inputs.duration] || durationWeeks[1];

    const { portionMult, bmiMult, calMult, spiceMult, goalMult } =
      calculateMultipliers(inputs);

    let weeklySubtotal =
      weeklyMeals *
      BASE_PER_MEAL *
      dietMult *
      goalMult *
      calMult *
      portionMult *
      bmiMult *
      spiceMult;

    // Add-ons (tied to weekly planning cadence)
    if (inputs.snacks) weeklySubtotal += 45;
    if (inputs.breakfastBoost) weeklySubtotal += 55;
    if (inputs.lowSodium) weeklySubtotal += weeklyMeals * 2;
    if (inputs.organic) weeklySubtotal += weeklyMeals * 5;

    // Allergy-safe handling (adds special prep per day in the plan)
    if (allergens.length > 0) {
      weeklySubtotal += allergens.length * inputs.daysPerWeek * 6;
    }

    if (weeklyMeals > 0) {
      weeklySubtotal += DELIVERY_FLAT;
    }

    const discountedWeekly = weeklySubtotal * dur.bulk;
    const periodTotal = discountedWeekly * inputs.duration;
    const perMealEquiv = weeklyMeals > 0 ? discountedWeekly / weeklyMeals : 0;

    document.getElementById("price-weekly").textContent =
      formatDhs(discountedWeekly);
    document.getElementById("price-period").textContent =
      formatDhs(periodTotal);
    document.getElementById("price-per-meal").textContent =
      formatDhs(perMealEquiv);
    document.getElementById("summary-meals").textContent = String(weeklyMeals);
    document.getElementById("summary-duration").textContent = dur.label;

    savePrefs(inputs);
  }

  function attachAllergenHandlers() {
    const tagsContainer = document.getElementById("allergens-tags");
    const input = document.getElementById("allergens-input");
    if (!tagsContainer || !input) return;

    input.addEventListener("keydown", (e) => {
      if (e.key !== "Enter") return;
      e.preventDefault();

      const raw = input.value.trim();
      if (!raw) return;

      const parts = raw
        .split(",")
        .map((t) => t.trim())
        .filter(Boolean);

      let changed = false;
      parts.forEach((p) => {
        const normalized = p;
        if (!allergens.includes(normalized)) {
          allergens.push(normalized);
          changed = true;
        }
      });

      if (changed) {
        renderAllergens();
        calculate();
      }

      input.value = "";
    });

    tagsContainer.addEventListener("click", (e) => {
      const target = e.target;
      if (!target || target.tagName !== "SPAN") return;
      const index = target.getAttribute("data-index");
      if (index === null) return;

      allergens.splice(parseInt(index, 10), 1);
      renderAllergens();
      calculate();
    });

    renderAllergens();
  }

  function attachSpiceDisplayHandler() {
    const range = document.getElementById("spice-rating");
    const display = document.getElementById("spice-display");
    if (!range || !display) return;

    const update = () => {
      display.textContent = `${range.value}/5`;
    };

    range.addEventListener("input", () => {
      update();
      calculate();
    });

    update();
  }

  document.addEventListener("DOMContentLoaded", () => {
    document.querySelectorAll("[data-pricing-input]").forEach((el) => {
      el.addEventListener("change", calculate);
      el.addEventListener("input", calculate);
    });

    attachAllergenHandlers();
    attachSpiceDisplayHandler();

    calculate();
  });
})();

