import express from "express";
import path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const port = process.env.PORT || 5173;

// NOTE: This key is kept server-side (not exposed to the browser).
// For best practice, set SPOONACULAR_API_KEY in your environment.
const SPOONACULAR_API_KEY =
  process.env.SPOONACULAR_API_KEY || "c29c92dbbbc443abb04b87eead98074b";

app.get("/api/meals", async (req, res) => {
  try {
    const number = String(req.query.number || "6");
    const type = String(req.query.type || "dinner");
    const minCalories = String(req.query.minCalories || "300");
    const maxCalories = String(req.query.maxCalories || "900");
    const diet = String(req.query.diet || "");
    const intolerances = String(req.query.intolerances || "");
    const preferQuick = String(req.query.preferQuick || "1") === "1";

    const params = new URLSearchParams({
      apiKey: SPOONACULAR_API_KEY,
      number,
      type,
      addRecipeNutrition: "true",
      minCalories,
      maxCalories,
      sort: "random",
    });

    if (diet) params.set("diet", diet);
    if (intolerances) params.set("intolerances", intolerances);
    if (preferQuick) params.set("maxReadyTime", "30");

    const url = `https://api.spoonacular.com/recipes/complexSearch?${params.toString()}`;
    const r = await fetch(url);
    if (!r.ok) {
      const t = await r.text();
      res.status(r.status).send(t || "Spoonacular error");
      return;
    }
    const data = await r.json();

    const results = Array.isArray(data?.results) ? data.results : [];

    // Convert Spoonacular recipes into “deliverable meal options”
    const items = results.map((it) => {
      const nutrients = it?.nutrition?.nutrients;
      const calories = Array.isArray(nutrients)
        ? nutrients.find((n) => String(n.name).toLowerCase() === "calories")?.amount
        : null;

      return {
        id: it.id,
        name: it.title,
        image: it.image,
        calories: typeof calories === "number" ? calories : null,
        deliveryWindow: "Next delivery window",
      };
    });

    res.json({ items });
  } catch (e) {
    res.status(500).json({ error: "Server error" });
  }
});

// Serve the static site
app.use(express.static(__dirname));

app.listen(port, () => {
  // eslint-disable-next-line no-console
  console.log(`LyfBite running at http://localhost:${port}`);
});

