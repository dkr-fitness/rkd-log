# RKD Mesocycle 03

**Dates:** Mon 10/19 – Sun 12/27 (10 weeks; planned as 8 weeks to 12/13, extended 2026-12-13)
**Next:** Meso 04 starts Mon 12/28.
**Follows:** Mesocycle 02 (9/7–10/18), which ran Baseline ×2 then Volume ×4 for muscle gain.
**Basis:** Same Mon/Wed/Fri split structure as Meso 02, plus a scored Saturday. Goblet Squat and Floor Push-Ups are not in this block. The Wednesday squat slot is a straight-bar **Back Squat** (renamed from "Safety Bar Squat" 2026-11-25 — there's no safety bar; it was always a straight-bar back squat). It still logs under the `Safety Bar Squat` key so Last time, the loading rule and past logs link up.

## Design Logic

**Phases.** Ten weeks: Baseline ×2, Volume ×3, Performance ×2, Deload, then one more Performance week and a second Deload. It's the first block with a Performance phase actually in use (Meso 02's plan dropped it) and the first with a Deload.

**Extension (2026-12-13).** The block was planned as eight weeks ending with the week 8 Deload (12/7–12/13), which ran and was logged as planned; those sessions are unchanged. Two weeks were added after it: **week 9 (12/14–12/20) is Performance and repeats week 7's templates** — the same rx on every day, week 7's Tuesday stations and Thursday routine A — and **week 10 (12/21–12/27) is the Deload and repeats week 8's** — Deload rx and retest, the 3-station Tuesday with the Deload medal tiers, Thursday routine B. In the app, `PHASE_PLAN` carries the two extra weeks and `meso03TplWeek()` maps 9 → 7 and 10 → 8 for the week-keyed programming (Tuesday stations, Thursday rotation).

**Main lifts vs accessories.** One lift per training day follows the main-lift progression: Rack Pull (Mon), Back Squat (Wed), Romanian Deadlift (Fri). Everything else follows the accessory progression, except the activation slots and the carry/grip work, which stay fixed.

**Unilateral work.** Single-arm and per-side work runs right side first. The movement names stay as they were, with the single-arm or per-side detail in the prescription, so PR history carries over. The exception is Chest Press, which logs under the existing `SA Chest Press` key so per-arm loads aren't compared against two-arm history.

**Saturday.** Meso 01 and 02 had no scored Saturday; the shared Conditioning Sub was cardio-ramp reference only. In Meso 03, Saturday is a full-range session scored like a lifting day: strength curve, a plan-completion medal (see Lift-day medal, below), and it counts in weekly totals. Effort is still capped at 7/10.

---

## Weekly Structure

| Day | Session |
|---|---|
| Mon | Hinge Lead |
| Tue | Zone 2 stations — 20/10 intervals, rotating weekly |
| Wed | Squat + Push |
| Thu | Zone 2 + Mobility — cardio by WHOOP recovery, mobility routine rotating weekly |
| Fri | Pull + Hinge |
| Sat | Full Range — effort cap 7/10, scored |
| Sun | CS4 — active recovery |

---

## Progression

| Weeks | Phase | Main lifts | Accessories |
|---|---|---|---|
| 1–2 | Baseline | 4×6 @ RPE 6–7 | 3×8–10 |
| 3–5 | Volume | 5×6–8 @ RPE 7–8 | 3×10–12 |
| 6–7, 9 | Performance | 4×4–5 @ RPE 8 | 3×8, heavier |
| 8, 10 | Deload | 3×5 @ RPE 6 | 2×8 |

**Main lifts:** 1–2 ramp sets, not logged, then all working sets at one weight. Ramp sets are never set rows in the app, so they don't count toward the plan score.

**Weight hints (app, every Meso 03 exercise):** set 1's grey hint applies the loading rule below to last time's top working weight (since 2026-11-09), with the reason in a grey line under it. Once set 1 has a weight, sets 2+ hint that same weight instead of last time's pyramid. They're hints only: a typed value is never overwritten, and tapping Same as last (or ±5) in set mode turns the hint into a value. Set 1's reps hint comes from that same top set, so Same as last fills a pair you actually lifted. Sets 2+ keep last time's reps, set for set.

**Loading progression** (rewritten 2026-11-09; shown in the app's Scoring box on every Meso 03 lift day, and applied by set 1's weight hint): Main lifts: every working set at the top of the rep range → add 5 lb next time (Rack Pull 10 lb); otherwise hold. Accessories: same test → add 5 lb (2.5 lb under 20 lb). Saturday: every set done and session RPE 7 or under → add 5 lb (Leg Press 10 lb). Any symptom on a lift, or the Deload week → hold. Single-arm: right side sets the load; left matches.

- "Top of the range" is last time's prescription (week 3's first Volume session judges Baseline's 4 × 6 at 6); a hold aims for this week's top.
- Pain is per exercise: any symptom logged on that lift last time holds it, even one that went away.
- Saturday with no session RPE logged holds.
- Not progressed by the hint: activation, core and Sled Push.
- The reason line reads e.g. "↑ all sets hit 8 last time", "hold: aim for 12", "hold: RPE 8 last time", "hold: symptom logged last time", "hold: Deload week".
- Wed Back Squat and Sat Leg Press keep a standing note: "Hold last week's load if recovery is red or sleep <5.5 h." The hint can't see recovery, so that call is yours.

**Week 3 loads (Nov 2–8, set 2026-10-31) — record only.** That week each loaded card showed "Week 3: <load>" in its rx, with the line "Hit all sets at top of range → add load next week; if not, hold.", and set 1's hint was the target. The tags were removed 2026-11-09 when the hint took over the rule; History keeps the rx each session was saved with.

| Day | Week 3 targets |
|---|---|
| Mon | Rack Pull 185 lb (hold) · Bulgarian SS 25 lb (drop to 20 if set 1 <8) · Hip Thrust 80 lb all sets · Pallof 7.5–10 lb · Suitcase Carry 45 lb/side |
| Wed | Back Squat (then "Safety Bar Squat") 150 lb · SA Chest Press 45 lb · Cable Pullover 15 lb · Rope Pressdown 17.5 lb |
| Fri | Romanian Deadlift 135 lb · Neutral-Grip Row 40 lb · Step-Up 20 lb · Suitcase Carry 45 lb/side · Prone Y 2.5 lb |
| Sat | Leg Press 190 lb · Face Pull 20 lb · SL RDL 35 lb · Backward Walking Lunges 15 lb · Sled Push 0.8 mph (hold) |

Sled Push had no weight target: 0.8 mph is a speed, not a load.

**Starting weights (Baseline, weeks 1–2 only):** each session table below has a Start column, and the app shows it in the rx as "Start ~X". From week 3 it's dropped and the weight hint takes over. Calibrate on the first working set: RPE 8+ → drop 10%. RPE 5 → add 5–10 lb. That line is in the Baseline phase cue (the app's HR target box, Mon/Wed/Fri). Saturday's is fitted to its 7/10 cap instead: first working set above 7/10 → drop 10%.

**Fixed all block:** activation slots (2 sets). Suitcase Carry runs 2 rounds, dropping to 1 in the Deload week.

**Single-arm lifts** (Chest Press, Rope Triceps Pressdown, Neutral-Grip Row): optional extra set, right arm only. Log it with + Set; it doesn't change the prescribed sets or the plan score.

**Deload-week retest (weeks 8 and 10, Mon/Wed/Fri):** repeat Baseline loads for carries and single-arm lifts; log both sides. The pinch hold retests in the HEP, where it's now logged. The app shows this as a banner on those days and tags each affected exercise with "retest". Results go in the plan's Right-Side Tracker tab.

---

## Session Templates

Rx below is the Baseline prescription. Main lifts and accessories follow the progression table. Start is the Baseline-only starting weight.

**Session flow (changed 2026-10-26, for shorter sessions).** Sessions had been running 61–81 min. Main lifts stay standalone blocks on their own bells. Accessories run in rounds:
- **Per-side:** one round = right side, then left straight away, then rest ("right → left → rest").
- **Superset:** A1 → A2 → rest. Set mode already walks it A1, A2, A1, …
- **Rest:** ~60–90 s after each full round. Each accessory block's bell interval is the round's work plus ~75 s.

Set counts didn't change, so neither did the plan score.

**Estimated time** is shown on each lift day. It's 15 min for the HEP Gym block + activation (the session clock starts when WHOOP links on arrival, so logged durations include the HEP), plus each block's bells × interval, plus 3 min of ramp sets per main lift, plus ~1 min per change of station. The app turns it amber over 65 min.

| Day | Baseline / Volume / Performance | Deload |
|---|---|---|
| Mon | ~58 min | ~49 min |
| Wed | ~52 min | ~46 min |
| Fri | ~59 min | ~50 min |
| Sat | ~57 min | ~44 min |

This is a model, not measured. Compare it against logged durations after a week.

### Monday — Hinge Lead

| Block | Exercise | Sets × Reps | Start | Note | Bell |
|---|---|---|---|---|---|
| A · Activation | Band Pull-Aparts | 2×15 | — | Light, first in session | 2:00 |
| B · Main | Rack Pull | 4×6 @ RPE 6–7 | ~185 lb | Double overhand · monitor grip-side · 1–2 ramp sets, not logged · then all working sets at one weight | 12 min ÷ sets |
| C | Bulgarian Split Squat | 3×8–10/leg | ~25 lb each hand | DB in each hand, arms straight · right → left → rest | 3:00 |
| D · Superset | Hip Thrust (A1) | 3×8–10 | Light — find it | Full hip extension, pause at top | 3:15 |
| | Pallof Press (A2) | 3×8–10/side | — | Neutral grip, static hold · right → left, then rest | |
| E | Suitcase Carry | 2×40 yd/side | ~45 lb/side | Right → left → rest · log load per side · Deload 1×, retest | 2:30 |

### Wednesday — Squat + Push

| Block | Exercise | Sets × Reps | Start | Note | Bell |
|---|---|---|---|---|---|
| A · Activation | Scapular Wall Slide | 2×10 | — | Slow, elbows on the wall · first in session | 2:00 |
| B · Main | Back Squat | 4×6 @ RPE 6–7 | ~135–145 lb | Straight bar · grip wide enough that elbows stay comfortable · back off if there's pain or pinky/ring-finger tingling · 1–2 ramp sets, not logged · then all working sets at one weight | 12 min ÷ sets |
| C · Superset | Chest Press (A1) | 3×8–10/side | ~40–45 lb | Single-arm floor press, right → left · floor sets the 90° stop, pain-free only · optional extra set, right arm only | 3:45 |
| | Cable Pullover (A2) | 3×8–10 | ~12.5–15 lb | **Arms nearly straight — lats without elbow bend** | |
| D | Rope Triceps Pressdown | 3×8–10/side | ~12.5–15 lb | Single-arm, **pushdown only (no overhead)** · right → left → rest · optional extra set, right arm only | 2:30 |

Plate Pinch Hold was dropped from Wednesday on 2026-10-26. It's logged daily in the HEP Gym block (`b1_platepinch`), so it no longer counts in Wednesday's plan total. The key, PR tile and history are unchanged.

### Friday — Pull + Hinge

| Block | Exercise | Sets × Reps | Start | Note | Bell |
|---|---|---|---|---|---|
| A · Activation | Prone Y-Raises | 2×15 | — | Light, first in session | 2:00 |
| B · Main | Romanian Deadlift | 4×6 @ RPE 6–7 | ~135 lb | **Barbell** (existing key; Meso 02 history is mostly barbell) · 1–2 ramp sets, not logged · then all working sets at one weight | 12 min ÷ sets |
| C · Superset | Neutral-Grip Row (cable or DB) (A1) | 3×8–10/side | ~40–45 lb | Single-arm, right → left · **stop at first sign of pain** · sit tall ~90°, no rocking · quick squeeze, no long hold at the end · optional extra set, right arm only | 3:45 |
| | Core (Dead Bug or similar) (A2) | 3×8–10/side | — | Ribs down, slow | |
| D | DB Step-Up | 3×8–10/leg | ~20 lb each hand | Two DBs at sides, arms straight · working foot flat on box, trailing foot toe-taps only · right → left → rest | 2:45 |
| E | Suitcase Carry | 2×40 yd/side | ~45 lb/side | Right → left → rest · log load per side · Deload 1×, retest | 2:30 |

### Saturday — Full Range (effort cap 7/10)

Fixed sets all block; the Deload week takes 2 sets of everything (Sled Push 2 rounds). It doesn't follow the progression table. Only the tempo cue changes by phase, and Face Pull has none.

| Block | Exercise | Sets × Reps | Start | Note | Bell |
|---|---|---|---|---|---|
| A · Activation | Scapular Wall Slide | 2×10 | — | Slow, elbows on the wall · effort cap 7/10 all session | 2:00 |
| B | Leg Press | 3×10 | ~180–200 lb | Full depth · log plates only, same machine weekly · tailbone stays on pad | 2:00 |
| C · Superset | Single-Leg RDL (A1) | 3×8/leg | ~35 lb | Balance-forward · DB in the hand opposite the working leg · right → left | 3:45 |
| | Face Pull (cable rope) (A2) | 3×12 | — | Rope at eye level · neutral grip, thumbs back, loose hands · split stance · elbows lead to shoulder height, hands by ears · 1 s pause, no long hold · no tempo cue | |
| D | Backward Walking Lunges | 3×8/leg | ~15 lb each hand, arms straight | Full range · alternates legs, so no right → left cue | 2:00 |
| E | Sled Push (or treadmill push) | 5 × 50 s work / 60 s rest | — | Sled: arms straight · Treadmill option: motor on, 0.8 mph, hands low on the curved rails, slight elbow bend OK, short steps, safety clip on · ~50 s ≈ 20 yd · shoulders down, drive with legs · log load × yards | 1:50 |
| F | Optional cooldown | 5 min | — | Easy bike or incline walk · skip it if short on time. Was an 8–10 min Cardio Ramp; the sled covers conditioning | 5:00 straight |

| Phase | Tempo cue |
|---|---|
| Baseline | 3 s lowering |
| Volume | 1 s pause at the bottom |
| Performance | Normal tempo (Leg Press: slightly heavier) |
| Deload | No tempo cue; 2 sets each |

---

## Conditioning

**Tuesday — Zone 2 stations (since 2026-11-09):** this block's Tuesday is its own template (`meso03Tue`); the shared `tue` stays as-is for history and outside the window.

- **Format:** 5 min easy bike, then each station 20 s work / 10 s rest × 8 (no rest after the 8th), 1 min to switch. One Play on the session page runs the warm-up and every station, switches included, with no taps between (the one-play stations run, since 2026-12-13; it replaced the "Load the 20/10 × 8 timer" button). Order: machine → lunge → squat/hinge → footwork → core/carry.
- **Info line:** "Steady effort, not all-out: HR in Z2 (60s %HRR, about 130–143 bpm), peak low Z3 (low 70s %HRR). No rower, SkiErg, battle ropes, wall balls, ball slams, forearm planks or hand-loaded crawls (elbows). Carries light."
- **Logging:** one row per station, load × rounds completed (8). Every station logs under the shared key `Conditioning Station`, with the station as its display name. Conditioning, not lifts: no PR tile, no PR flag, and no Last time line or weight hints (they'd show another station's numbers).
- **Medal (on total strap time, warm-up included):** Gold ≥25 min, Z3 ≤5, no Z4/Z5 · Silver ≥20 min, Z3 ≤8, Z4+Z5 ≤1 · Bronze ≥15 min · else Partial. **Deload:** Gold ≥15 · Silver ≥12 · Bronze ≥9 min, same zone limits. RKD still accrues on the strength curve and counts in weekly totals. Earlier Tuesday logs keep the medals they were stamped with.

| Wk | Machine | Lunge | Squat / hinge | Footwork | Core / carry |
|---|---|---|---|---|---|
| 1 | *(no card — uses week 2's)* | | | | |
| 2 | Assault bike (legs drive, hands light) | Rocket lunge | Squat with overhead reach (bodyweight, arms straight) | Side lunge | Step-ups |
| 3 | Stair climber | Reverse lunge | Sumo squat | Lateral shuffle | Dead bug |
| 4 | Upright bike | Curtsy lunge | Glute-bridge march | Carioca | Light suitcase carry (switch sides each round) |
| 5 | Treadmill push 0.8 mph | Walking lunge | Light KB deadlift (arms straight) | High-knee march | Bird dog |
| 6 | Assault bike (legs drive, hands light) | Skater lunge | Squat with overhead reach (bodyweight, arms straight) | Box step-ups | Pallof walkout |
| 7 | Incline walk 10–12% | Split-squat pulses | Bodyweight good morning | Low line hops | Light farmer carry |
| 8 Deload | Upright bike | Reverse lunge | — | — | Dead bug |
| 9 | *(week 7's card)* | | | | |
| 10 Deload | *(week 8's card)* | | | | |

Each station carries a hotel swap for travel (e.g. stair climber → incline walk, bike or elliptical). *The hotel swaps are drafted, not clinician-reviewed.*

**Thursday — Zone 2 + Mobility (since 2026-11-25):** this block's Thursday is its own template (`meso03Thu`); the shared `thu` (straight Zone 2, medal on % of session time in Z2) stays as-is for history and outside the window, and every Thursday already logged keeps its medal.

- **Rule:** "Check WHOOP recovery first: green → Zone 2, 18–20 min · yellow/red → easy 15-min walk instead. Mobility either way. If you did Tuesday, strongly consider full rest today — one optional session per week is plenty during heavy weeks (6, 7 and 9)."
- **Cardio half (picked on the day):** green = 18–20 min Zone 2 (bike, treadmill, incline walk or easy jog; no rower/SkiErg) with the live zone card: 15–20 min Z2, ≤5 min Z3, zero Z4/Z5. Yellow/red = 15-min easy walk, no zone target. Either is one row, minutes logged in the second box.
- **Mobility half:** set rows like a lift day — reps or seconds in the second box, weight blank. Rotates by block week: **A** weeks 1, 4, 7, 9 · **B** weeks 2, 5, 8, 10 · **C** weeks 3, 6 (weeks 9–10 repeat 7–8). Swappable on the day until something is logged in the routine. **Every routine:** "Keep weight off the elbows; if pinky/ring finger tingles, shorten the range." No hand-loaded positions.
- **Medal:** plan completion across both halves — sets done ÷ sets prescribed, a pain entry not marked "went away" counts that movement complete. Gold = 100% · Bronze = 80%+ · below that, Partial (no Silver, no progression counted, as on Saturday). RKD still accrues on the strength curve and counts in weekly totals. "Log full rest day" stays.

| Routine | Movement | Rx | Cue |
|---|---|---|---|
| **A · Hips + Upper Back** | 90/90 Hip Switches | 2 × 6/side | Sit tall, hands-free if you can |
| | Half-Kneeling Hip Flexor Stretch | 2 × 30–45 s/side | Squeeze the back glute, reach the same-side arm up |
| | Lunge with T-Spine Reach | 2 × 5/side | Long lunge, hands off the floor, rotate and reach the front-side arm to the ceiling, 1 breath at the top |
| | Standing Cat-Cow | 1 × 8 | Hands on thighs, knees soft, slow |
| | Open Books | 2 × 8/side | Knees stacked, eyes follow the hand |
| | Child's Pose Side Reach | 1 × 30 s each (center / left / right) | Arms long |
| | Supported Deep Squat Hold | 2 × 30–45 s | Hold a rack post, arms straight |
| **B · Ankles + Squat Depth** | Knee-to-Wall Ankle Rocks | 2 × 10/side | Heel down |
| | Wall Calf Stretch | 1 × 45 s/side | Straight knee, then bent knee |
| | Supine Hamstring Floss | 2 × 8/side | Band or strap, point and flex the foot |
| | Half-Kneeling Adductor Rock-Back | 2 × 8/side | One leg out to the side, hands on hips |
| | Cossack Squat | 2 × 5/side | Bodyweight, hold a post if needed |
| | Supported Deep Squat Pry | 2 × 30 s | Arms straight on a post, shift side to side |
| **C · Shoulders + Scap (elbow-friendly)** | Foam Roller T-Spine Extension | 1 × 8 | Arms crossed on the chest, not behind the head |
| | Half-Kneeling T-Spine Rotation | 2 × 6/side | Arms crossed on the chest, rotate toward the front knee, hips stay square |
| | Wall Scap Push-Up | 2 × 10 | Arms straight, push the wall away |
| | Straight-Arm Low Doorway Pec Stretch | 2 × 30 s/side | Arm low on the frame for the lower chest; soften the elbow if it tingles |
| | Standing Lat Stretch on Rack | 2 × 30 s | Hands on a rack post at hip height, arms straight, sit the hips back and let the chest drop |
| | Foam Roller Snow Angels | 1 × 8 | Lying lengthwise, arms mostly straight — never force the right shoulder |

**Saturday:** see above. This block's Saturday is its own template (`meso03Sat`). The shared Sat Conditioning Sub stays as-is for history and outside this window, and it's still unscored.

**Sunday:** CS4, active recovery. Never scored.

**Lift-day medal (Mon/Wed/Fri/Sat):** plan completion, not heart rate. RKD still accrues on the strength curve and counts in weekly totals, but the medal is sets done ÷ sets prescribed across every exercise, activation and the right-side slots included. A pain entry not marked "went away" counts that exercise as complete. A progression is a top set that beats Last time on load, or on reps at the same load, with no pain logged on it. Gold = 100% + a progression · Silver = 100% · Bronze = 80%+ · below that, Partial. Saturday (cap 7/10) and the Deload weeks (8 and 10) take Gold at 100% with no progression needed.

---

## Exercises

**New this block:**
- Plate Pinch Hold: new key, PR = longest hold in seconds. On Wednesday until 2026-10-26, now HEP-only. Cleared: it causes no pain. Its Form Reference entry is drafted and not clinician-reviewed.
- Sled Push now has a key (`Sled Push`), so its sets are logged structurally. It isn't PR-tracked.

**Newly PR-tracked:** Safety Bar Squat (e1RM). It had a key and a Form Reference entry from Meso 01 but no PR slot. Since 2026-11-25 the tile reads **Back Squat (Meso 3)** — Meso 02's Back Squat keeps its own key and tile, so the two histories stay separate.

**Reused keys (PR history carries over):** Rack Pull, Bulgarian SS, Hip Thrust, Pallof, Suitcase Carry, Band Pull-Aparts, Scapular Wall Slide, SA Chest Press (displayed as Chest Press), Rope Triceps Pressdown, Cable Pullover, Prone Y-Raises, Romanian Deadlift (DB), Neutral-Grip Row, Step-Up, Bird Dog, Leg Press, SL RDL, Backward Walking Lunges, Face Pull (displayed as Face Pull (cable rope)), Sled Push (displayed as Sled Push (or treadmill push)).

**Not in this block:** Goblet Squat, Floor Push-Ups. (Back Squat was on this list until 2026-11-25; the Wednesday squat is now named for what it is.)

---

## Open Items

- **Single-arm work on bilateral keys.** Rope Triceps Pressdown and Neutral-Grip Row are single-arm this block but log under the same keys as their earlier two-arm versions, so per-arm loads will read low against those PRs.
- **Scapular Wall Isometric pre-lift gate** is dropped this block; Meso 02 opened every lifting day with it.
