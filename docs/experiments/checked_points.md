# 300 points checked by eye (rule fixed on 12/15, before any point was checked)

**Why.** Every score we have compares the model with borders drawn in 2019. Nobody has checked the answers for recent years. These 300 points
are our first check of 2025, and they decide if the new model (the average of the current model and one with Google's satellite embeddings) may go live.

**Which points.** A random choice from the app's own 10,350 points (`ml/pick_check_points.py`, fixed seed).
- More where it matters or where the models are weak: Tavan Tolgoi 70, Oyu Tolgoi 40, Nariin Sukhait 25, areas 04, 11 and 14 20 each, areas 06 and 07 12 each, the other 15 areas 81.
- About half are points where the two models disagree. Only those can show which model is better. Each point carries a weight, so the result still stands for all 10,350 points.

**What the person sees.** A sharp image with its date, and Sentinel-2 pictures of summer 2019, 2025 and 2026. The page does not show the models' answers, the
2019 border, or the area name. Open `key.csv` only after the checking is finished.

**The question.** What covers most of the 30 × 30 m square in summer 2025?
- **Mine:** pit, dump, coal or ore pile, tailings or mine pond, processing plant, yard or wide haul road of a mine.
- **Not mine:** natural desert, rock, dry river bed, village, public road, narrow vehicle tracks, also when they lie between two pits.
- **Not sure:** the square is half and half, or the images do not show it clearly.

**Added on 12/17, after about 114 points were answered and before any scoring.** The question from the checker showed a gap:
- Ground that machines have scraped bare or levelled for the mine (clear edges, scrape lines) is **mine**. Ground with only a few tracks is **not mine**.
- The larger part of the square decides. If the parts are about equal, or the 2025 picture does not show it, the answer is **not sure**.
- Points 107, 114 and 115 were discussed with the AI assistant, which had not looked up the models' answers for them. The checker made the final choice.

**Added on 12/17, after a first try and before any scoring.** The first try is not used for the decision.
- 219 of its 300 answers took less than 3 seconds, and clear pits, dumps and tailings were marked "not mine". We saw this from the pictures and the answer times.
  Nobody had compared the answers with the models.
- All 300 points are checked again from the start. The page now shows 11 examples from other places and opens the answer buttons after 3 seconds.
  The first try is kept, and we report how often the two tries agree.
- A faint grid of small drill spots on natural ground is **not mine**, because natural ground covers most of the square.

**Added on 12/17, after the second try and before any scoring.**
- The second try looks much better: 81 mine, 185 not mine, 34 not sure (first try: 37, 226, 37). Where both tries were sure, they agree on 88% of 242 points.
- For the last look below, the wait before the buttons open is 1 second instead of 3, as the checker asked. The second person's 30 points were done with 3 seconds.
- But 28 of the 81 "mine" answers were "not mine" in the first try. So the same person looks once more at **every** point where the two tries differ
  (74 points), without seeing the earlier answers. That last answer counts. The choice depends only on the two tries, not on the models.

**Second person.** Another team member checks the first 30 points alone. The order is random, so they are a fair sample.

**Rule.** "Not sure" points are left out. All numbers are weighted. The new model goes live only if all six are true:
1. At least 80% of the points got a sure answer, and no area group lost more than half of its points.
2. The two people agree on at least 80% of the points where both are sure.
3. The new model is right more often than the current one, and the 90% range of the difference (2,000 resamples) stays above zero.
4. It finds at least as large a share of the mine points.
5. Its share of false alarms on "not mine" points is not higher.
6. It finds at least 50% of the mine points at Tavan Tolgoi.

If it fails, the current model stays and we publish the result anyway.

**These points are an exam.** They must never be used for training, or the exam is worth nothing. If we want training points by eye, we pick new ones.

**Limits.** People read images, they do not stand on the ground. The result speaks for 2025, not for 2026; a mark for "different in 2026" is only a hint.
Google has no 2026 embeddings yet, so a switch would also mean showing change to 2025 instead of 2026.
The checker knows the project and has seen the maps, so hiding the answers lowers bias but cannot remove it.

Steps:
```bash
python ml/pick_check_points.py emb_pred.csv area_points_yearly.csv check_points
python ml/check_point_images.py check_points
python ml/build_check_page.py check_points          # writes check_points.html
python ml/score_check_points.py check_points labels_first.csv labels_second.csv labels_last_look.csv
```

## Results
Not checked yet.
