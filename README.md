# Pizzeria

A calm, touch-friendly pizzeria for phones and tablets. Make pizzas, salads and desserts, give each one a name, and put them on the menu.

Pick what to make with the buttons at the top: 🍕 pizza, 🥗 salad or 🍨 dessert.

- **Pizza:** pick the crust (thin, thick, stuffed or whole wheat) and the shape (round, square or heart). Then pick the sauce (tomato, white, pesto, BBQ or none) and the cheese (mozzarella, cheddar, four cheese, goat cheese or none). Toppings: pepperoni, mushroom, olive, pepper, onion, pineapple, ham, sausage, tomato, basil, corn and jalapeño.
- **Salad:** pick a bowl color and pattern, the greens (lettuce, spinach, kale, rocket or mixed) and a dressing (ranch, vinaigrette, Caesar, balsamic or honey mustard). Toppings: tomato, cucumber, carrot, crouton, egg, olive, corn, cheese, avocado, strawberry, blueberries and walnut.
- **Dessert:** gelato in a cone, a cup (in any color) or a glass. Pick one, two or three scoops and a flavor for each: vanilla, chocolate, strawberry, pistachio, mint chip, lemon, blueberry, cookies & cream or bubblegum. Add a sauce (chocolate, caramel, strawberry or blueberry). Toppings: sprinkles, cherry, wafer, cream, strawberry, choc chips, nuts, mint leaf, cookie, heart, star and a candle.
- **Toppings:** tap the dish to add one, and drag to move it. Toppings come in small, medium or big.
- **Names:** tap the sign above the dish (or the Name tab) to type a name, or press 🎲 to make one up, like "Sunny Mushroom Pizza".
- **Undo** reverses the last change. **New** starts a fresh one, and Undo can bring the old one back.
- **⭐ Save** puts it on the menu, with its name. The menu lists the pizzas, salads and desserts. Tap one to make it again, and Save again to update it.

Sounds are off unless turned on with the 🔇 button. They are soft tones, and each topping always plays the same note. There are no timers or scores. Everything is saved on the device and nothing is sent anywhere. It works offline and can be added to the home screen.

## Run locally

```bash
python3 -m http.server 8000
```

Then open http://localhost:8000.

## Deploy

GitHub Pages: **Settings → Pages → Deploy from a branch → `main` / (root)**. The site is served at `https://<username>.github.io/pizzeria/`.

## Files

- `js/pizza.js`: drawing for pizzas, salads, desserts and their toppings (in unit coordinates)
- `js/app.js`: making a dish, names, undo, the menu and saving
- `css/style.css`: layout (panel below in portrait, beside in landscape)
- `sw.js`, `manifest.webmanifest`, `icons/`: offline support and home-screen app

## License

[CC BY-NC-SA 4.0](LICENSE): free to copy, share and change with credit, but not to sell or use commercially. Changed versions must use the same license.
