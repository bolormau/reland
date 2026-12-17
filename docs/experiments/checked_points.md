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

## Results (12/17): all six rules pass
**Answers.** 283 of 300 sure (94%): 74 mine, 209 not mine, 17 not sure. The second person agrees on 26 of the 29 points where both are sure (90%).

| Weighted to all 10,350 points | Current model | New model |
|---|---|---|
| Finds mine points | 51% (90% range 32 to 69) | 67% (48 to 86) |
| False alarms on "not mine" points | 20.5% | 19.1% |
| Of the points it calls mine, really mine | 28% (17 to 42) | 36% (24 to 50) |
| Right answers | 75.6% | 79.0% |
| Tavan Tolgoi: finds mine points | 34% | 76% |
| Tavan Tolgoi: false alarms | 0% | 8% |

- The gain in right answers is 3.4 points (90% range 1.8 to 4.9).
- Where the two models disagree (136 sure points), the new model is right 99 times and the current one 37 times.

**By size** (this split was made after scoring, so it explains the result and is not part of the test).

| New model | Finds mine points | Of the points it calls mine, really mine |
|---|---|---|
| 3 largest mines | 92% (86 to 97) | 80% (71 to 89) |
| Other 20 areas | 51% (23 to 85) | 22% (8 to 38) |

**Decision (12/18):** the new model goes into the app.

**What this does not mean.**
- **Both models call too many points mine.** By eye about 14% of the points are mine (90% range 10 to 18); the models say 25% and 26%. These are shares of sample points, not of land:
  every area has up to 450 points, so small areas count as much as large ones. At Tavan Tolgoi the mine area by eye (92.5 km²) and by the app (85.5 km²) are close. Most false alarms lie inside the
  2019 borders, where natural ground between pits was drawn as mine. So the models can say where to look first, but their areas are not exact.
- "Right answers" alone must not be a headline: calling every point "not mine" would be right 86% of the time, and would find no mine at all.
- This checks one summer, 2025. It does not check the size of the change between years.

**Does the result depend on our choices?** Looked at after scoring, so these do not decide anything. Rules 3 to 6 still pass with the second try alone, with only the points where both
tries agree, without the five discussed points, with every "not sure" counted as mine or as not mine, and with the second person's answers for their 30 points.
Drawing whole areas again gives a 90% range of +1.1 to +6.1 points. With the rejected first try, rule 3 fails narrowly (-0.2 to +2.9).

**How carefully it was checked.** In the last look (74 points: 41 mine, 29 not mine, 4 not sure), half of the answers took about 3 seconds or less. Two of its points were
discussed with the AI assistant before any scoring; from the pictures and answer times they are most likely 278 and 295 (to check). The checker made the final choice.
