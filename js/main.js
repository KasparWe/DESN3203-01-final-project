// Dandy Brewing Company - scripts
"use strict";

// Lets the CSS know JavaScript is running, so content stays usable without it.
document.documentElement.classList.add("js");

/* ---------- Mobile navigation ---------- */
function initMobileNav() {
  const toggle = document.querySelector(".nav-toggle");
  const nav = document.getElementById("site-nav");
  if (!toggle || !nav) return;

  function setOpen(isOpen) {
    toggle.setAttribute("aria-expanded", String(isOpen));
    nav.classList.toggle("site-nav--open", isOpen);
  }

  toggle.addEventListener("click", function () {
    const isOpen = toggle.getAttribute("aria-expanded") === "true";
    setOpen(!isOpen);
  });

  // Close the menu after choosing a section, so the section is visible.
  nav.addEventListener("click", function (event) {
    if (event.target.closest("a")) {
      setOpen(false);
    }
  });

  document.addEventListener("keydown", function (event) {
    if (event.key === "Escape" && toggle.getAttribute("aria-expanded") === "true") {
      setOpen(false);
      toggle.focus();
    }
  });
}

initMobileNav();

/* ---------- Age verification ---------- */
const MINIMUM_AGE = 18;
const AGE_STORAGE_KEY = "dandyAgeVerified";

// Returns a whole number of years between the birth date and today.
function calculateAge(birthDate, today) {
  let age = today.getFullYear() - birthDate.getFullYear();
  const hadBirthdayThisYear =
    today.getMonth() > birthDate.getMonth() ||
    (today.getMonth() === birthDate.getMonth() && today.getDate() >= birthDate.getDate());

  if (!hadBirthdayThisYear) {
    age -= 1;
  }
  return age;
}

function initAgeGate() {
  const dialog = document.getElementById("age-gate");
  const form = document.getElementById("age-gate-form");
  const input = document.getElementById("birthdate");
  const message = document.getElementById("age-gate-message");
  const submit = document.getElementById("age-gate-submit");
  if (!dialog || !form || typeof dialog.showModal !== "function") return;

  // Returning visitors who already confirmed their age go straight in.
  if (localStorage.getItem(AGE_STORAGE_KEY) === "true") return;

  const today = new Date();
  // Latest allowed date is today, built from local time (toISOString would use UTC).
  const month = String(today.getMonth() + 1).padStart(2, "0");
  const day = String(today.getDate()).padStart(2, "0");
  input.max = today.getFullYear() + "-" + month + "-" + day;

  dialog.showModal();
  document.body.classList.add("is-locked");

  // Stop the Escape key from closing the dialog without an answer.
  dialog.addEventListener("cancel", function (event) {
    event.preventDefault();
  });

  form.addEventListener("submit", function (event) {
    event.preventDefault();
    message.textContent = "";

    if (!input.value) {
      message.textContent = "Please enter your date of birth.";
      input.focus();
      return;
    }

    // "YYYY-MM-DD" is split by hand so the date is read in local time.
    const parts = input.value.split("-").map(Number);
    const birthDate = new Date(parts[0], parts[1] - 1, parts[2]);

    if (birthDate > today || parts[0] < 1900) {
      message.textContent = "That date doesn't look right. Please check it and try again.";
      input.focus();
      return;
    }

    if (calculateAge(birthDate, today) >= MINIMUM_AGE) {
      localStorage.setItem(AGE_STORAGE_KEY, "true");
      dialog.close();
      document.body.classList.remove("is-locked");
    } else {
      message.textContent = "Sorry, you must be 18 or older to visit. Come back and see us when you're of age!";
      input.disabled = true;
      submit.disabled = true;
    }
  });
}

initAgeGate();

/* ---------- Beer tabs and seasonal highlight ---------- */

// Month numbers are 0 (January) to 11 (December).
function getSeason(monthIndex) {
  if (monthIndex === 11 || monthIndex <= 1) return "winter";
  if (monthIndex <= 4) return "spring";
  if (monthIndex <= 7) return "summer";
  return "fall";
}

function initBeerTabs() {
  const tabs = Array.from(document.querySelectorAll(".tabs__tab"));
  if (tabs.length === 0) return;

  function selectTab(selectedTab) {
    tabs.forEach(function (tab) {
      const isSelected = tab === selectedTab;
      const panel = document.getElementById(tab.getAttribute("aria-controls"));
      tab.setAttribute("aria-selected", String(isSelected));
      tab.tabIndex = isSelected ? 0 : -1;
      panel.hidden = !isSelected;
    });
  }

  tabs.forEach(function (tab, index) {
    tab.addEventListener("click", function () {
      selectTab(tab);
    });

    // Left and right arrow keys move between tabs, as screen reader users expect.
    tab.addEventListener("keydown", function (event) {
      let nextIndex = null;
      if (event.key === "ArrowRight") nextIndex = (index + 1) % tabs.length;
      if (event.key === "ArrowLeft") nextIndex = (index - 1 + tabs.length) % tabs.length;
      if (nextIndex !== null) {
        event.preventDefault();
        selectTab(tabs[nextIndex]);
        tabs[nextIndex].focus();
      }
    });
  });

  selectTab(tabs.find(function (tab) {
    return tab.getAttribute("aria-selected") === "true";
  }) || tabs[0]);
}

function highlightSeasonalBeer() {
  const season = getSeason(new Date().getMonth());
  const card = document.querySelector('.beer-card[data-season="' + season + '"]');
  if (!card) return;

  card.classList.add("beer-card--current");

  const badge = document.createElement("p");
  badge.className = "beer-card__badge";
  badge.textContent = "In season now";
  card.prepend(badge);

  // Point people to the current seasonal from the tab label too.
  const seasonalTab = document.getElementById("tab-seasonal");
  if (seasonalTab) {
    const name = card.querySelector(".beer-card__name").textContent;
    seasonalTab.title = "Now pouring: " + name;
    seasonalTab.classList.add("tabs__tab--has-new");
  }
}

initBeerTabs();
highlightSeasonalBeer();

/* ---------- Find Our Beer filter ---------- */

// Checks whether a location's area matches the chosen area filter.
function areaMatches(itemArea, chosenArea) {
  if (chosenArea === "all") return true;
  if (chosenArea === "calgary") return itemArea !== "outside";
  return itemArea === chosenArea;
}

function initLocationFilter() {
  const finder = document.getElementById("finder");
  const count = document.getElementById("location-count");
  const buttons = Array.from(document.querySelectorAll("[data-filter]"));
  const groups = Array.from(document.querySelectorAll(".locations__group"));
  const items = Array.from(document.querySelectorAll(".locations__list li"));
  if (!finder || items.length === 0) return;

  // The filter controls only make sense with JavaScript, so they start hidden.
  finder.hidden = false;

  const chosen = { type: "all", area: "all" };

  function updateButtons() {
    buttons.forEach(function (button) {
      const isActive = chosen[button.dataset.filter] === button.dataset.value;
      button.setAttribute("aria-pressed", String(isActive));
    });
  }

  function applyFilter() {
    let visibleCount = 0;

    items.forEach(function (item) {
      const type = item.closest(".locations__group").dataset.type;
      const typeOk = chosen.type === "all" || chosen.type === type;
      const areaOk = areaMatches(item.dataset.area, chosen.area);
      item.hidden = !(typeOk && areaOk);
      if (!item.hidden) visibleCount += 1;
    });

    // Hide any list (and its quadrant heading) or group left with nothing in it.
    document.querySelectorAll(".locations__list").forEach(function (list) {
      const hasVisible = list.querySelector("li:not([hidden])") !== null;
      list.hidden = !hasVisible;
      const heading = list.previousElementSibling;
      if (heading && heading.tagName === "H4") heading.hidden = !hasVisible;
    });

    groups.forEach(function (group) {
      group.hidden = group.querySelector("li:not([hidden])") === null;
    });

    if (visibleCount === 0) {
      count.textContent = "No spots match that combination. Try \"Bottles to take home\" for the city quadrants, or check liquorconnect.com.";
    } else if (visibleCount === items.length) {
      count.textContent = "Showing all " + visibleCount + " places pouring and selling Dandy.";
    } else {
      count.textContent = "Showing " + visibleCount + " of " + items.length + " places.";
    }
  }

  buttons.forEach(function (button) {
    button.addEventListener("click", function () {
      chosen[button.dataset.filter] = button.dataset.value;
      updateButtons();
      applyFilter();
    });
  });

  updateButtons();
  applyFilter();
}

initLocationFilter();
