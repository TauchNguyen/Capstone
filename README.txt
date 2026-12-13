# What’s for Dinner?

A simple, easy to use meal picker that helps users decide what to eat when they have limited time or energy. Choose a meal type and energy level, optionally enter an ingredient, and get three meal options to choose from.

## Features

- Choose breakfast, lunch, or dinner
- Select an energy level:
  - **Zero Energy** — prioritizes simpler meals with fewer ingredients and steps
  - **Quickest** — favors meals that appear faster and easier to prepare
  - **Normal** — returns a varied selection
- Find up to three meals containing an ingredient you already have
- Use **Surprise Me** to generate random meal options
- Shuffle the available options with **Spin Again**
- View full recipes with ingredients and step-by-step directions
- Tap ingredients to check them off while cooking
- Set a personalized emergency backup meal for each meal type
- Save emergency backup meals in browser `localStorage`
- Responsive layout for desktop and mobile screens
- Accessible status updates and native dialog controls

## How to Use

1. Select a meal type and energy level.
2. Either:
   - Enter one ingredient and select **Find 3**, or
   - Select **Surprise Me (3 Random)**.
3. Review the three meal cards and select **Cook This** on one.
4. Follow the displayed ingredient and step lists. Tap ingredients as you prepare them.
5. Use **Emergency Backup** whenever you need a no-pressure fallback meal.

## Technologies Used

- **HTML5** — page structure and dialogs
- **CSS3** — responsive layout, theme, cards, controls, and mobile styles
- **Vanilla JavaScript** — application state, UI interactions, recipe filtering, and recipe rendering
- **TheMealDB API** — meal search, random recipes, and full recipe details
- **Browser APIs** — `fetch`, `localStorage`, and the native HTML `dialog` element

## Project Files

- `index.html` — application markup and interface states
- `style.css` — visual design and responsive styles
- `app.js` — meal selection, API requests, ranking, recipe display, and backup logic

## API

This project uses the free TheMealDB API:

- Base URL: `https://www.themealdb.com/api/json/v1/1`
- Ingredient filter: `/filter.php?i=<ingredient>`
- Category filter: `/filter.php?c=<category>`
- Random meal: `/random.php`
- Full recipe details: `/lookup.php?i=<meal-id>`
