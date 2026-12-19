/* =====================================================================
   MOT Arete: the all-in-one MOT health app (offline PWA), plain JavaScript.
   ---------------------------------------------------------------------
   - Home screen: heading and Stoic line, then a full-width Me tile titled
     with the first name, then section tiles in A-Z order: Breathe,
     Meditate, Nutrition, Sleep, Stretch, Workout (Meditate and Sleep coming
     soon). Tiles are hideable. A small Switch control sits on the Me tile
     only when Shared device mode is on (off by default). Reminders sit
     below the tiles.
   - v1.4.1: Demo clips can be paused and resumed with a tap, including in
     a full-screen overlay opened from a small expand button. Closing the
     overlay leaves the stretch, workout, rest and set timers as they were.
     iPadOS / iOS WebKit autoplay is more reliable: muted + playsinline,
     programmatic mute on the element, and a tap-to-play badge if the
     browser still blocks play().
   - v1.4.0: Live workout and stretch timers can play the same compact
     looping demo, with hide/show. Rest between sets shows an "Up next"
     preview. Demo coach is Tina (Female) or Karl (Male), default Tina.
     Each move maps per coach; if Karl has no clip yet, Tina's clip plays
     with a short note. The ten Tina files stay in assets/videos.
   - v1.3.9: Exercise and stretch detail can play a silent looping demo clip.
     Ten Tina demos: Kettlebell Swing (Two Hand), Pistol Squat, Deadlift
     (Barbell), Overhead Squat (Barbell), Power Clean (Barbell), and the
     Athlean-X Daily 5 moves (hip rotations, QL stretch, squat reach, deep
     squat with hamstring stretch, hip flexor stretch). Clips live in
     assets/videos and are keyed by exercise or stretch id, so later
     batches only need a new file and one mapping row.
   - v1.3.8: Stretching Library gains Athlean-X Daily 5 Exercises 31/05/26,
     a five-minute floor routine with no kit, plus its five moves. The same
     five are added to the Exercise Library under Mobility. New items start
     switched off; nothing a profile already has is removed.
   - v1.3.7: Exercises splits into My Exercises and a shared Exercise Library
     (versioned with libV, new entries arrive on update and nothing a profile
     has is ever removed). Exercises carry a category, a muscle group and the
     equipment ids they need. Whatever a profile already used (logged, in a
     routine, or its own) is moved into My Exercises once.
   - v1.3.6: One shared Equipment Library for every profile, owner-populated.
     New generic items (Smith half cage with dual cables, second bumper set,
     kneeling ab crunch, reverse hyper / back extension combo, knee pad, band
     hanger). The expandable stock layer now covers dumbbells, kettlebells,
     adjustable dumbbells, Olympic plates, both bumper lots, fractional plates,
     power bands, glute bands, tricep/cable ropes and massage balls. Everything
     starts off; each profile picks what it has. No gym presets.
   - v1.3.5: Dumbbells (fixed), Adjustable dumbbells and Kettlebells have an
     expandable stock layer: tap the parent to list individual weights (or a
     min–max range), each with its own on/off switch and a pair/single quantity.
     Built so plates, bumpers and bands can use the same layer later.
   - v1.3.4: A full Equipment Library (generic master list, A–Z, tagged by
     category, each item with a show-in-My-Equipment switch). New items start
     off. Meditate and Sleep are first working versions, no longer Coming soon.
   - v1.3.3: Safari AutoFill classification. The Welcome contact form has
     only First name and Last name (real labels, matching id/name/autocomplete,
     no autocorrect/spellcheck attributes, which hide the QuickType bar). The
     PIN is in its own form and is a masked text box, not a password field,
     so Safari does not treat the page as a sign-up form.
   - v1.3.2: typing, blur, change, iOS QuickType and a keyboard/viewport
     resize never rebuild the Welcome or My Details fields, so the same
     input node stays in the document and the keyboard stays open.
   - v1.3.1: Welcome and My Details name fields live in a real form and carry
     type, name, autocomplete and autocapitalize, so iOS QuickType, autofill
     and paste actually fill the box. The PIN box uses autocomplete
     new-password (new) or off (unlock), never one-time-code, and still
     accepts only six digits.
   - v1.3.0 Nutrition: daily log and targets (calories, protein, carbs, fat,
     fibre), water, caffeine, supplements with a daily tick-off, alcohol
     (units, 14-unit guide) and a cheats and treats log. Medication is a
     separate list on Me > Profile.
   - v1.2.1 libraries: each of Workout, Equipment and Stretch has a master
     Library and a per-profile "My" list (db.my) picked with on/off switches.
     Exercises and stretches carry kit tags; "Only what I can do" hides
     anything needing kit that is not switched on in My Equipment.
   - Several profiles per device, each with its own data under
     motarete.prof.<id>. A device registry lives at motarete.meta.v1.
     Existing single-user motarete.v1 data is absorbed into the first
     profile created. MOT Gym (motgym.v1) is copied in the same way when
     both apps share the same origin; otherwise use a backup export/import.
   - A profile is opened with a 6-digit PIN stored only as a salted SHA-256
     hash (never the plain digits). Profiles that came from an import file
     have no PIN yet, so their date of birth as six digits (ddmmyy) is the
     PIN. A device admin PIN (also hashed, set under Settings > Account)
     can reset a PIN back to the date of birth.
   - The UI is rebuilt from state with render(); clicks are handled by one
     delegated listener using data-act="..." attributes; typing in inputs
     updates state directly (no re-render) so the keyboard stays open.
   ===================================================================== */
"use strict";

const APP_VERSION = "1.4.1";
const KEY = "motarete.v1";
const LEGACY_KEY = "motgym.v1";   // MOT Gym, copied in once on first launch
const LEGACY_IDB = "motgym";
/* KEY is the old single-user store, read once and absorbed into the first profile. */

/* ---------------- exercise library (same ids as the Page) ---------------- */
const PARTS = ["Chest", "Back", "Legs", "Shoulders", "Arms", "Core", "Cardio", "Other"];
const TYPES = { weight: "Weight × reps", cardio: "Distance & time", duration: "Duration (hold)" };
const SEED = {
  Chest: ["Bench Press (Barbell)", "Bench Press (Dumbbell)", "Incline Bench Press (Barbell)", "Incline Bench Press (Dumbbell)", "Decline Bench Press (Barbell)", "Chest Press (Machine)", "Incline Chest Press (Machine)", "Chest Fly (Dumbbell)", "Cable Crossover", "Pec Deck (Machine)", "Push Up", "Chest Dip"],
  Back: ["Deadlift (Barbell)", "Pull Up", "Chin Up", "Assisted Pull Up (Machine)", "Lat Pulldown (Cable)", "Close Grip Lat Pulldown (Cable)", "Bent Over Row (Barbell)", "Bent Over Row (Dumbbell)", "Single Arm Row (Dumbbell)", "Seated Row (Cable)", "Seated Row (Machine)", "T-Bar Row", "Straight Arm Pulldown (Cable)", "Rack Pull", "Back Extension", "Shrug (Barbell)", "Shrug (Dumbbell)"],
  Legs: ["Squat (Barbell)", "Front Squat (Barbell)", "Goblet Squat (Dumbbell)", "Hack Squat (Machine)", "Leg Press", "Romanian Deadlift (Barbell)", "Romanian Deadlift (Dumbbell)", "Sumo Deadlift (Barbell)", "Leg Extension (Machine)", "Lying Leg Curl (Machine)", "Seated Leg Curl (Machine)", "Bulgarian Split Squat", "Walking Lunge (Dumbbell)", "Hip Thrust (Barbell)", "Glute Kickback (Cable)", "Hip Abductor (Machine)", "Hip Adductor (Machine)", "Standing Calf Raise", "Seated Calf Raise"],
  Shoulders: ["Overhead Press (Barbell)", "Shoulder Press (Dumbbell)", "Shoulder Press (Machine)", "Arnold Press (Dumbbell)", "Lateral Raise (Dumbbell)", "Lateral Raise (Cable)", "Front Raise (Dumbbell)", "Reverse Fly (Dumbbell)", "Reverse Pec Deck (Machine)", "Face Pull (Cable)", "Upright Row (Barbell)"],
  Arms: ["Bicep Curl (Barbell)", "Bicep Curl (Dumbbell)", "Bicep Curl (Cable)", "EZ Bar Curl", "Hammer Curl (Dumbbell)", "Preacher Curl", "Incline Curl (Dumbbell)", "Concentration Curl", "Triceps Pushdown (Cable)", "Triceps Rope Pushdown (Cable)", "Overhead Triceps Extension (Cable)", "Overhead Triceps Extension (Dumbbell)", "Skullcrusher (EZ Bar)", "Close Grip Bench Press", "Triceps Dip", "Wrist Curl"],
  Core: ["Crunch", "Cable Crunch", "Sit Up", "Decline Crunch", "Hanging Leg Raise", "Hanging Knee Raise", "Ab Wheel Rollout", "Russian Twist", "Pallof Press (Cable)", "Plank:duration", "Side Plank:duration", "Dead Hang:duration"],
  Cardio: ["Treadmill Run:cardio", "Treadmill Walk (Incline):cardio", "Outdoor Run:cardio", "Outdoor Walk:cardio", "Cycling (Stationary):cardio", "Rowing Machine:cardio", "Elliptical:cardio", "Stair Climber:cardio", "Assault Bike:cardio", "Skipping Rope:duration"]
};
const EXLIB = [  // [name, category, muscle group, type (w weight, d duration, c cardio), kit ids]. Ids are x-<slug>. Add rows to grow the library; nothing a profile has is ever removed.
  ["Back Squat (Low Bar)", "Barbell", "Legs", "w", ["eq-barbell"]],
  ["Pause Squat (Barbell)", "Barbell", "Legs", "w", ["eq-barbell"]],
  ["Zercher Squat (Barbell)", "Barbell", "Legs", "w", ["eq-barbell"]],
  ["Overhead Squat (Barbell)", "Barbell", "Legs", "w", ["eq-barbell"]],
  ["Split Squat (Barbell)", "Barbell", "Legs", "w", ["eq-barbell"]],
  ["Reverse Lunge (Barbell)", "Barbell", "Legs", "w", ["eq-barbell"]],
  ["Walking Lunge (Barbell)", "Barbell", "Legs", "w", ["eq-barbell"]],
  ["Good Morning (Barbell)", "Barbell", "Back", "w", ["eq-barbell"]],
  ["Stiff-Leg Deadlift (Barbell)", "Barbell", "Legs", "w", ["eq-barbell"]],
  ["Deficit Deadlift (Barbell)", "Barbell", "Back", "w", ["eq-barbell"]],
  ["Snatch-Grip Deadlift (Barbell)", "Barbell", "Back", "w", ["eq-barbell"]],
  ["Hip Thrust (Hip-Thrust Bench)", "Barbell", "Legs", "w", ["eq-barbell", "eq-hipthrust"]],
  ["Glute Bridge (Barbell)", "Barbell", "Legs", "w", ["eq-barbell", "eq-mat"]],
  ["Pendlay Row (Barbell)", "Barbell", "Back", "w", ["eq-barbell"]],
  ["Yates Row (Barbell)", "Barbell", "Back", "w", ["eq-barbell"]],
  ["Underhand Row (Barbell)", "Barbell", "Back", "w", ["eq-barbell"]],
  ["Push Press (Barbell)", "Barbell", "Shoulders", "w", ["eq-barbell"]],
  ["Seated Overhead Press (Barbell)", "Barbell", "Shoulders", "w", ["eq-barbell", "eq-bench"]],
  ["Floor Press (Barbell)", "Barbell", "Chest", "w", ["eq-barbell"]],
  ["Pause Bench Press (Barbell)", "Barbell", "Chest", "w", ["eq-barbell", "eq-bench"]],
  ["Reverse Curl (Barbell)", "Barbell", "Arms", "w", ["eq-barbell"]],
  ["Lying Triceps Extension (Barbell)", "Barbell", "Arms", "w", ["eq-barbell", "eq-bench"]],
  ["Standing Calf Raise (Barbell)", "Barbell", "Legs", "w", ["eq-barbell"]],
  ["Power Clean (Barbell)", "Barbell", "Legs", "w", ["eq-barbell"]],
  ["Hang Clean (Barbell)", "Barbell", "Legs", "w", ["eq-barbell"]],
  ["Power Snatch (Barbell)", "Barbell", "Legs", "w", ["eq-barbell"]],
  ["Clean and Jerk (Barbell)", "Barbell", "Legs", "w", ["eq-barbell"]],
  ["Thruster (Barbell)", "Barbell", "Legs", "w", ["eq-barbell"]],
  ["EZ Bar Reverse Curl", "Barbell", "Arms", "w", ["eq-ezbar"]],
  ["EZ Bar Preacher Curl", "Barbell", "Arms", "w", ["eq-ezbar", "eq-preacher"]],
  ["EZ Bar Spider Curl", "Barbell", "Arms", "w", ["eq-ezbar", "eq-bench"]],
  ["EZ Bar Upright Row", "Barbell", "Shoulders", "w", ["eq-ezbar"]],
  ["EZ Bar Overhead Triceps Extension", "Barbell", "Arms", "w", ["eq-ezbar"]],
  ["EZ Bar Bent Over Row", "Barbell", "Back", "w", ["eq-ezbar"]],
  ["Trap-Bar Shrug", "Barbell", "Back", "w", ["eq-trapbar"]],
  ["Trap-Bar Squat", "Barbell", "Legs", "w", ["eq-trapbar"]],
  ["Trap-Bar Romanian Deadlift", "Barbell", "Legs", "w", ["eq-trapbar"]],
  ["Trap-Bar Farmer's Carry", "Barbell", "Other", "d", ["eq-trapbar"]],
  ["Trap-Bar Reverse Lunge", "Barbell", "Legs", "w", ["eq-trapbar"]],
  ["Landmine Press (Single Arm)", "Barbell", "Shoulders", "w", ["eq-landmine"]],
  ["Landmine Row", "Barbell", "Back", "w", ["eq-landmine"]],
  ["Landmine Reverse Lunge", "Barbell", "Legs", "w", ["eq-landmine"]],
  ["Landmine Split Squat", "Barbell", "Legs", "w", ["eq-landmine"]],
  ["Landmine Single-Leg RDL", "Barbell", "Legs", "w", ["eq-landmine"]],
  ["Landmine Meadows Row", "Barbell", "Back", "w", ["eq-landmine"]],
  ["Landmine Floor Press", "Barbell", "Chest", "w", ["eq-landmine"]],
  ["Landmine Lateral Raise", "Barbell", "Shoulders", "w", ["eq-landmine"]],
  ["Safety Bar Squat", "Barbell", "Legs", "w", ["eq-ssb"]],
  ["Safety Bar Good Morning", "Barbell", "Back", "w", ["eq-ssb"]],
  ["Swiss Bar Neutral-Grip Press", "Barbell", "Chest", "w", ["eq-swiss", "eq-bench"]],
  ["Swiss Bar Overhead Press", "Barbell", "Shoulders", "w", ["eq-swiss"]],
  ["Swiss Bar Row", "Barbell", "Back", "w", ["eq-swiss"]],
  ["Swiss Bar Triceps Extension", "Barbell", "Arms", "w", ["eq-swiss", "eq-bench"]],
  ["Hip Thrust (Adjustable Bench)", "Barbell", "Legs", "w", ["eq-barbell", "eq-bench-fid"]],
  ["Floor Press (Dumbbell)", "Dumbbell", "Chest", "w", ["eq-dumbbells"]],
  ["Neutral-Grip Press (Dumbbell)", "Dumbbell", "Chest", "w", ["eq-dumbbells", "eq-bench"]],
  ["Incline Chest Fly (Dumbbell)", "Dumbbell", "Chest", "w", ["eq-dumbbells", "eq-bench"]],
  ["Decline Bench Press (Dumbbell)", "Dumbbell", "Chest", "w", ["eq-dumbbells", "eq-bench"]],
  ["Squeeze Press (Dumbbell)", "Dumbbell", "Chest", "w", ["eq-dumbbells", "eq-bench"]],
  ["Pullover (Dumbbell)", "Dumbbell", "Chest", "w", ["eq-dumbbells", "eq-bench"]],
  ["Renegade Row (Dumbbell)", "Dumbbell", "Back", "w", ["eq-dumbbells"]],
  ["Three-Point Row (Dumbbell)", "Dumbbell", "Back", "w", ["eq-dumbbells", "eq-bench"]],
  ["Deadlift (Dumbbell)", "Dumbbell", "Legs", "w", ["eq-dumbbells"]],
  ["Single-Leg Romanian Deadlift (Dumbbell)", "Dumbbell", "Legs", "w", ["eq-dumbbells"]],
  ["Stiff-Leg Deadlift (Dumbbell)", "Dumbbell", "Legs", "w", ["eq-dumbbells"]],
  ["Squat (Dumbbell)", "Dumbbell", "Legs", "w", ["eq-dumbbells"]],
  ["Front Squat (Dumbbell)", "Dumbbell", "Legs", "w", ["eq-dumbbells"]],
  ["Sumo Squat (Dumbbell)", "Dumbbell", "Legs", "w", ["eq-dumbbells"]],
  ["Step-Up (Dumbbell)", "Dumbbell", "Legs", "w", ["eq-dumbbells", "eq-bench"]],
  ["Reverse Lunge (Dumbbell)", "Dumbbell", "Legs", "w", ["eq-dumbbells"]],
  ["Split Squat (Dumbbell)", "Dumbbell", "Legs", "w", ["eq-dumbbells"]],
  ["Lateral Lunge (Dumbbell)", "Dumbbell", "Legs", "w", ["eq-dumbbells"]],
  ["Curtsy Lunge (Dumbbell)", "Dumbbell", "Legs", "w", ["eq-dumbbells"]],
  ["Hip Thrust (Dumbbell)", "Dumbbell", "Legs", "w", ["eq-dumbbells", "eq-bench"]],
  ["Glute Bridge (Dumbbell)", "Dumbbell", "Legs", "w", ["eq-dumbbells", "eq-mat"]],
  ["Standing Calf Raise (Dumbbell)", "Dumbbell", "Legs", "w", ["eq-dumbbells"]],
  ["Thruster (Dumbbell)", "Dumbbell", "Legs", "w", ["eq-dumbbells"]],
  ["Snatch (Single Arm, Dumbbell)", "Dumbbell", "Shoulders", "w", ["eq-dumbbells"]],
  ["Clean and Press (Dumbbell)", "Dumbbell", "Shoulders", "w", ["eq-dumbbells"]],
  ["Push Press (Dumbbell)", "Dumbbell", "Shoulders", "w", ["eq-dumbbells"]],
  ["Seated Shoulder Press (Dumbbell)", "Dumbbell", "Shoulders", "w", ["eq-dumbbells", "eq-bench"]],
  ["Single-Arm Shoulder Press (Dumbbell)", "Dumbbell", "Shoulders", "w", ["eq-dumbbells"]],
  ["Cuban Press (Dumbbell)", "Dumbbell", "Shoulders", "w", ["eq-dumbbells"]],
  ["Seated Lateral Raise (Dumbbell)", "Dumbbell", "Shoulders", "w", ["eq-dumbbells", "eq-bench"]],
  ["Leaning Lateral Raise (Dumbbell)", "Dumbbell", "Shoulders", "w", ["eq-dumbbells"]],
  ["Zottman Curl (Dumbbell)", "Dumbbell", "Arms", "w", ["eq-dumbbells"]],
  ["Cross-Body Hammer Curl (Dumbbell)", "Dumbbell", "Arms", "w", ["eq-dumbbells"]],
  ["Spider Curl (Dumbbell)", "Dumbbell", "Arms", "w", ["eq-dumbbells", "eq-bench"]],
  ["Seated Curl (Dumbbell)", "Dumbbell", "Arms", "w", ["eq-dumbbells", "eq-bench"]],
  ["Alternating Curl (Dumbbell)", "Dumbbell", "Arms", "w", ["eq-dumbbells"]],
  ["Triceps Kickback (Dumbbell)", "Dumbbell", "Arms", "w", ["eq-dumbbells"]],
  ["Lying Triceps Extension (Dumbbell)", "Dumbbell", "Arms", "w", ["eq-dumbbells", "eq-bench"]],
  ["Tate Press (Dumbbell)", "Dumbbell", "Arms", "w", ["eq-dumbbells", "eq-bench"]],
  ["Wrist Extension (Dumbbell)", "Dumbbell", "Arms", "w", ["eq-dumbbells"]],
  ["Suitcase Carry (Dumbbell)", "Dumbbell", "Other", "d", ["eq-dumbbells"]],
  ["Overhead Carry (Dumbbell)", "Dumbbell", "Shoulders", "d", ["eq-dumbbells"]],
  ["Waiter Carry (Dumbbell)", "Dumbbell", "Shoulders", "d", ["eq-dumbbells"]],
  ["Side Bend (Dumbbell)", "Dumbbell", "Core", "w", ["eq-dumbbells"]],
  ["Woodchop (Dumbbell)", "Dumbbell", "Core", "w", ["eq-dumbbells"]],
  ["Dumbbell Swing", "Dumbbell", "Legs", "w", ["eq-dumbbells"]],
  ["Adjustable Dumbbell Press (Incline)", "Dumbbell", "Chest", "w", ["eq-adj-db", "eq-bench-fid"]],
  ["Adjustable Dumbbell Row (Single Arm)", "Dumbbell", "Back", "w", ["eq-adj-db"]],
  ["Kettlebell Swing (Two Hand)", "Kettlebell", "Legs", "w", ["eq-kettlebell"]],
  ["Kettlebell Swing (One Hand)", "Kettlebell", "Legs", "w", ["eq-kettlebell"]],
  ["Kettlebell Clean", "Kettlebell", "Legs", "w", ["eq-kettlebell"]],
  ["Kettlebell Snatch", "Kettlebell", "Shoulders", "w", ["eq-kettlebell"]],
  ["Kettlebell Press (One Arm)", "Kettlebell", "Shoulders", "w", ["eq-kettlebell"]],
  ["Kettlebell Push Press", "Kettlebell", "Shoulders", "w", ["eq-kettlebell"]],
  ["Kettlebell Turkish Get-Up", "Kettlebell", "Other", "w", ["eq-kettlebell"]],
  ["Kettlebell Halo", "Kettlebell", "Shoulders", "w", ["eq-kettlebell"]],
  ["Kettlebell Windmill", "Kettlebell", "Core", "w", ["eq-kettlebell"]],
  ["Kettlebell Front Squat", "Kettlebell", "Legs", "w", ["eq-kettlebell"]],
  ["Kettlebell Deadlift", "Kettlebell", "Legs", "w", ["eq-kettlebell"]],
  ["Kettlebell Sumo Deadlift", "Kettlebell", "Legs", "w", ["eq-kettlebell"]],
  ["Kettlebell Single-Leg Deadlift", "Kettlebell", "Legs", "w", ["eq-kettlebell"]],
  ["Kettlebell Row (One Arm)", "Kettlebell", "Back", "w", ["eq-kettlebell"]],
  ["Kettlebell Thruster", "Kettlebell", "Legs", "w", ["eq-kettlebell"]],
  ["Kettlebell Farmer's Carry", "Kettlebell", "Other", "d", ["eq-kettlebell"]],
  ["Kettlebell Suitcase Carry", "Kettlebell", "Other", "d", ["eq-kettlebell"]],
  ["Kettlebell Rack Carry", "Kettlebell", "Other", "d", ["eq-kettlebell"]],
  ["Kettlebell Overhead Carry", "Kettlebell", "Shoulders", "d", ["eq-kettlebell"]],
  ["Kettlebell Bottoms-Up Press", "Kettlebell", "Shoulders", "w", ["eq-kettlebell"]],
  ["Kettlebell Curl", "Kettlebell", "Arms", "w", ["eq-kettlebell"]],
  ["Kettlebell Reverse Lunge (Racked)", "Kettlebell", "Legs", "w", ["eq-kettlebell"]],
  ["Kettlebell Hip Thrust", "Kettlebell", "Legs", "w", ["eq-kettlebell", "eq-bench"]],
  ["Kettlebell Russian Twist", "Kettlebell", "Core", "w", ["eq-kettlebell", "eq-mat"]],
  ["Kettlebell Figure Eight", "Kettlebell", "Legs", "w", ["eq-kettlebell"]],
  ["Single-Arm Cable Row", "Cable", "Back", "w", ["eq-cable", "eq-dhandle"]],
  ["Close-Grip Seated Row (V-Handle)", "Cable", "Back", "w", ["eq-cable", "eq-vhandle"]],
  ["Seated Row (Low Row Station)", "Cable", "Back", "w", ["eq-lowrow"]],
  ["Straight-Arm Pulldown (Rope)", "Cable", "Back", "w", ["eq-cable", "eq-rope"]],
  ["Single-Arm Lat Pulldown (Cable)", "Cable", "Back", "w", ["eq-cable", "eq-dhandle"]],
  ["Reverse-Grip Lat Pulldown (Cable)", "Cable", "Back", "w", ["eq-cable"]],
  ["Lat Pulldown (Dedicated Station)", "Cable", "Back", "w", ["eq-latpulldown"]],
  ["Cable Pull-Through", "Cable", "Legs", "w", ["eq-cable", "eq-rope"]],
  ["Cable Hip Abduction", "Cable", "Legs", "w", ["eq-cable", "eq-anklecuff"]],
  ["Cable Hip Adduction", "Cable", "Legs", "w", ["eq-cable", "eq-anklecuff"]],
  ["Cable Leg Curl (Standing)", "Cable", "Legs", "w", ["eq-cable", "eq-anklecuff"]],
  ["Cable Squat", "Cable", "Legs", "w", ["eq-cable"]],
  ["Low-to-High Cable Fly", "Cable", "Chest", "w", ["eq-cable"]],
  ["High-to-Low Cable Fly", "Cable", "Chest", "w", ["eq-cable"]],
  ["Single-Arm Cable Press", "Cable", "Chest", "w", ["eq-cable", "eq-dhandle"]],
  ["Cable Chest Press (Standing)", "Cable", "Chest", "w", ["eq-cable"]],
  ["Cable Rear-Delt Fly", "Cable", "Shoulders", "w", ["eq-cable", "eq-dhandle"]],
  ["Cable Front Raise (Rope)", "Cable", "Shoulders", "w", ["eq-cable", "eq-rope"]],
  ["Cable Upright Row (Straight Bar)", "Cable", "Shoulders", "w", ["eq-cable", "eq-straightbar"]],
  ["Single-Arm Cable Shoulder Press", "Cable", "Shoulders", "w", ["eq-cable", "eq-dhandle"]],
  ["Cable External Rotation", "Cable", "Shoulders", "w", ["eq-cable"]],
  ["Cable Internal Rotation", "Cable", "Shoulders", "w", ["eq-cable"]],
  ["Triceps Pushdown (Straight Bar)", "Cable", "Arms", "w", ["eq-cable", "eq-straightbar"]],
  ["Triceps Pushdown (V-Handle)", "Cable", "Arms", "w", ["eq-cable", "eq-vhandle"]],
  ["Triceps Pushdown (Single Arm)", "Cable", "Arms", "w", ["eq-cable", "eq-dhandle"]],
  ["Reverse-Grip Triceps Pushdown (Cable)", "Cable", "Arms", "w", ["eq-cable", "eq-straightbar"]],
  ["Triceps Pushdown (Long Rope)", "Cable", "Arms", "w", ["eq-cable", "eq-ropelong"]],
  ["Triceps Rope Pushdown (Overhead, Cable)", "Cable", "Arms", "w", ["eq-cable", "eq-rope"]],
  ["Triceps Kickback (Cable)", "Cable", "Arms", "w", ["eq-cable", "eq-dhandle"]],
  ["Cable Curl (Straight Bar)", "Cable", "Arms", "w", ["eq-cable", "eq-straightbar"]],
  ["Single-Arm Cable Curl", "Cable", "Arms", "w", ["eq-cable", "eq-dhandle"]],
  ["Overhead Cable Curl", "Cable", "Arms", "w", ["eq-cable", "eq-dhandle"]],
  ["Cable Preacher Curl", "Cable", "Arms", "w", ["eq-cable", "eq-preacher"]],
  ["Cable Shrug", "Cable", "Back", "w", ["eq-cable", "eq-straightbar"]],
  ["Cable Row (Wide Grip)", "Cable", "Back", "w", ["eq-cable", "eq-straightbar"]],
  ["Cable Row (High, Rope)", "Cable", "Back", "w", ["eq-cable", "eq-rope"]],
  ["Leg Press (Single Leg)", "Machine", "Legs", "w", ["eq-legpress"]],
  ["Leg Press (Wide Stance)", "Machine", "Legs", "w", ["eq-legpress"]],
  ["Leg Press (Close Stance)", "Machine", "Legs", "w", ["eq-legpress"]],
  ["Leg Press Calf Raise", "Machine", "Legs", "w", ["eq-legpress"]],
  ["Standing Calf Raise (Machine)", "Machine", "Legs", "w", ["eq-calf-standing"]],
  ["Single-Leg Curl (Machine)", "Machine", "Legs", "w", ["eq-legcurl"]],
  ["Single-Leg Extension (Machine)", "Machine", "Legs", "w", ["eq-legext"]],
  ["Glute Press (Machine)", "Machine", "Legs", "w", ["eq-machine"]],
  ["Chest-Supported Row (Machine)", "Machine", "Back", "w", ["eq-machine"]],
  ["High Row (Machine)", "Machine", "Back", "w", ["eq-machine"]],
  ["Lat Pulldown (Machine)", "Machine", "Back", "w", ["eq-machine"]],
  ["Pullover (Machine)", "Machine", "Back", "w", ["eq-machine"]],
  ["Lateral Raise (Machine)", "Machine", "Shoulders", "w", ["eq-machine"]],
  ["Biceps Curl (Machine)", "Machine", "Arms", "w", ["eq-machine"]],
  ["Triceps Extension (Machine)", "Machine", "Arms", "w", ["eq-machine"]],
  ["Seated Dip (Machine)", "Machine", "Arms", "w", ["eq-machine"]],
  ["Assisted Chin Up (Machine)", "Machine", "Back", "w", ["eq-assist"]],
  ["Assisted Dip (Machine)", "Machine", "Arms", "w", ["eq-assist"]],
  ["Back Extension (Machine)", "Machine", "Back", "w", ["eq-machine"]],
  ["Reverse Hyper", "Machine", "Back", "w", ["eq-reverse-hyper"]],
  ["Reverse Hyper (Hips, Slow Tempo)", "Machine", "Legs", "w", ["eq-reverse-hyper"]],
  ["Single-Leg Reverse Hyper", "Machine", "Legs", "w", ["eq-reverse-hyper"]],
  ["GHD Back Extension", "Machine", "Back", "w", ["eq-ghd"]],
  ["GHD Hip Extension", "Machine", "Legs", "w", ["eq-ghd"]],
  ["Nordic Hamstring Curl", "Machine", "Legs", "w", ["eq-ghd"]],
  ["Leg Developer Curl (Attachment)", "Machine", "Legs", "w", ["eq-ghd"]],
  ["Leg Developer Extension (Attachment)", "Machine", "Legs", "w", ["eq-ghd"]],
  ["Hack Squat (Narrow Stance)", "Machine", "Legs", "w", ["eq-hacksquat"]],
  ["T-Bar Row (Chest Supported)", "Machine", "Back", "w", ["eq-tbar"]],
  ["Smith Squat", "Smith", "Legs", "w", ["eq-smith"]],
  ["Smith Front Squat", "Smith", "Legs", "w", ["eq-smith"]],
  ["Smith Split Squat", "Smith", "Legs", "w", ["eq-smith"]],
  ["Smith Reverse Lunge", "Smith", "Legs", "w", ["eq-smith"]],
  ["Smith Romanian Deadlift", "Smith", "Legs", "w", ["eq-smith"]],
  ["Smith Deadlift", "Smith", "Legs", "w", ["eq-smith"]],
  ["Smith Hip Thrust", "Smith", "Legs", "w", ["eq-smith", "eq-bench"]],
  ["Smith Hip Thrust (Floor)", "Smith", "Legs", "w", ["eq-smith", "eq-mat"]],
  ["Smith Leg Press (Floor, Vertical)", "Smith", "Legs", "w", ["eq-smith", "eq-mat"]],
  ["Smith Single-Leg Press (Floor, Vertical)", "Smith", "Legs", "w", ["eq-smith", "eq-mat"]],
  ["Smith Calf Raise", "Smith", "Legs", "w", ["eq-smith"]],
  ["Smith Sumo Squat", "Smith", "Legs", "w", ["eq-smith"]],
  ["Smith Hack Squat", "Smith", "Legs", "w", ["eq-smith"]],
  ["Smith Decline Press", "Smith", "Chest", "w", ["eq-smith", "eq-bench"]],
  ["Smith Close-Grip Bench Press", "Smith", "Arms", "w", ["eq-smith", "eq-bench"]],
  ["Smith Pause Bench Press", "Smith", "Chest", "w", ["eq-smith", "eq-bench"]],
  ["Smith Bent-Over Row", "Smith", "Back", "w", ["eq-smith"]],
  ["Smith Underhand Row", "Smith", "Back", "w", ["eq-smith"]],
  ["Smith Shrug", "Smith", "Back", "w", ["eq-smith"]],
  ["Smith Upright Row", "Smith", "Shoulders", "w", ["eq-smith"]],
  ["Smith Seated Shoulder Press", "Smith", "Shoulders", "w", ["eq-smith", "eq-bench"]],
  ["Smith Inverted Row", "Smith", "Back", "w", ["eq-smith"]],
  ["Smith Incline Push Up", "Smith", "Chest", "w", ["eq-smith"]],
  ["Smith Skullcrusher", "Smith", "Arms", "w", ["eq-smith", "eq-bench"]],
  ["Smith Good Morning", "Smith", "Back", "w", ["eq-smith"]],
  ["Band Face Pull", "Bands", "Shoulders", "w", ["eq-band", "eq-dooranchor"]],
  ["Band Seated Row", "Bands", "Back", "w", ["eq-band"]],
  ["Band Lat Pulldown (Kneeling)", "Bands", "Back", "w", ["eq-band", "eq-dooranchor"]],
  ["Band Straight-Arm Pulldown", "Bands", "Back", "w", ["eq-band", "eq-dooranchor"]],
  ["Band Chest Press (Standing)", "Bands", "Chest", "w", ["eq-band", "eq-dooranchor"]],
  ["Band Chest Fly", "Bands", "Chest", "w", ["eq-band", "eq-dooranchor"]],
  ["Band Overhead Press", "Bands", "Shoulders", "w", ["eq-band"]],
  ["Band Lateral Raise", "Bands", "Shoulders", "w", ["eq-band"]],
  ["Band Front Raise", "Bands", "Shoulders", "w", ["eq-band"]],
  ["Band Reverse Fly", "Bands", "Shoulders", "w", ["eq-band"]],
  ["Band External Rotation", "Bands", "Shoulders", "w", ["eq-band"]],
  ["Band Internal Rotation", "Bands", "Shoulders", "w", ["eq-band"]],
  ["Band Upright Row", "Bands", "Shoulders", "w", ["eq-band"]],
  ["Band Biceps Curl", "Bands", "Arms", "w", ["eq-band"]],
  ["Band Triceps Pushdown", "Bands", "Arms", "w", ["eq-band", "eq-dooranchor"]],
  ["Band Overhead Triceps Extension", "Bands", "Arms", "w", ["eq-band"]],
  ["Band Squat", "Bands", "Legs", "w", ["eq-band"]],
  ["Band Deadlift", "Bands", "Legs", "w", ["eq-band"]],
  ["Band Good Morning", "Bands", "Back", "w", ["eq-band"]],
  ["Band Pull-Through", "Bands", "Legs", "w", ["eq-band", "eq-dooranchor"]],
  ["Band Hamstring Curl (Standing)", "Bands", "Legs", "w", ["eq-band", "eq-dooranchor"]],
  ["Banded Glute Bridge", "Bands", "Legs", "w", ["eq-glutband", "eq-mat"]],
  ["Banded Hip Thrust", "Bands", "Legs", "w", ["eq-glutband", "eq-bench"]],
  ["Banded Lateral Walk", "Bands", "Legs", "w", ["eq-glutband"]],
  ["Banded Monster Walk", "Bands", "Legs", "w", ["eq-glutband"]],
  ["Banded Clamshell", "Bands", "Legs", "w", ["eq-glutband", "eq-mat"]],
  ["Banded Fire Hydrant", "Bands", "Legs", "w", ["eq-glutband", "eq-mat"]],
  ["Banded Squat", "Bands", "Legs", "w", ["eq-glutband"]],
  ["Banded Donkey Kick", "Bands", "Legs", "w", ["eq-glutband", "eq-mat"]],
  ["Banded Seated Hip Abduction", "Bands", "Legs", "w", ["eq-glutband"]],
  ["Band Assisted Pull Up", "Bands", "Back", "w", ["eq-band", "eq-pullup"]],
  ["Band Resisted Push Up", "Bands", "Chest", "w", ["eq-band"]],
  ["Banded Bench Press", "Bands", "Chest", "w", ["eq-barbell", "eq-bench", "eq-band"]],
  ["Banded Deadlift (Barbell)", "Bands", "Legs", "w", ["eq-barbell", "eq-band"]],
  ["Band Shrug", "Bands", "Back", "w", ["eq-band"]],
  ["Band Pull-Apart (Overhead)", "Bands", "Shoulders", "w", ["eq-band"]],
  ["Incline Push Up", "Bodyweight", "Chest", "w", ["eq-bench"]],
  ["Decline Push Up", "Bodyweight", "Chest", "w", ["eq-bench"]],
  ["Diamond Push Up", "Bodyweight", "Arms", "w", []],
  ["Wide Push Up", "Bodyweight", "Chest", "w", []],
  ["Pike Push Up", "Bodyweight", "Shoulders", "w", []],
  ["Archer Push Up", "Bodyweight", "Chest", "w", []],
  ["Knee Push Up", "Bodyweight", "Chest", "w", []],
  ["Ring Push Up", "Bodyweight", "Chest", "w", ["eq-rings"]],
  ["Ring Dip", "Bodyweight", "Arms", "w", ["eq-rings"]],
  ["Ring Row", "Bodyweight", "Back", "w", ["eq-rings"]],
  ["Ring Pull Up", "Bodyweight", "Back", "w", ["eq-rings"]],
  ["Ring Face Pull", "Bodyweight", "Shoulders", "w", ["eq-rings"]],
  ["Ring Biceps Curl", "Bodyweight", "Arms", "w", ["eq-rings"]],
  ["Ring Triceps Extension", "Bodyweight", "Arms", "w", ["eq-rings"]],
  ["Ring Support Hold", "Bodyweight", "Arms", "d", ["eq-rings"]],
  ["Bench Dip", "Bodyweight", "Arms", "w", ["eq-bench"]],
  ["Inverted Row", "Bodyweight", "Back", "w", ["eq-pullup"]],
  ["Neutral-Grip Pull Up", "Bodyweight", "Back", "w", ["eq-pullup"]],
  ["Wide-Grip Pull Up", "Bodyweight", "Back", "w", ["eq-pullup"]],
  ["Scapular Pull Up", "Bodyweight", "Back", "w", ["eq-pullup"]],
  ["Active Hang", "Bodyweight", "Back", "d", ["eq-pullup"]],
  ["Flexed-Arm Hang", "Bodyweight", "Back", "d", ["eq-pullup"]],
  ["Superman", "Bodyweight", "Back", "w", ["eq-mat"]],
  ["Reverse Snow Angel", "Bodyweight", "Back", "w", ["eq-mat"]],
  ["Suspension Face Pull", "Bodyweight", "Shoulders", "w", ["eq-trx"]],
  ["Suspension Chest Press", "Bodyweight", "Chest", "w", ["eq-trx"]],
  ["Suspension Chest Fly", "Bodyweight", "Chest", "w", ["eq-trx"]],
  ["Suspension Biceps Curl", "Bodyweight", "Arms", "w", ["eq-trx"]],
  ["Suspension Triceps Extension", "Bodyweight", "Arms", "w", ["eq-trx"]],
  ["Suspension Squat", "Bodyweight", "Legs", "w", ["eq-trx"]],
  ["Suspension Hamstring Curl", "Bodyweight", "Legs", "w", ["eq-trx"]],
  ["Suspension Lunge", "Bodyweight", "Legs", "w", ["eq-trx"]],
  ["Suspension Y Fly", "Bodyweight", "Shoulders", "w", ["eq-trx"]],
  ["Bodyweight Squat", "Bodyweight", "Legs", "w", []],
  ["Jump Squat", "Bodyweight", "Legs", "w", []],
  ["Split Squat", "Bodyweight", "Legs", "w", []],
  ["Reverse Lunge", "Bodyweight", "Legs", "w", []],
  ["Walking Lunge", "Bodyweight", "Legs", "w", []],
  ["Lateral Lunge", "Bodyweight", "Legs", "w", []],
  ["Curtsy Lunge", "Bodyweight", "Legs", "w", []],
  ["Step-Up (Bench)", "Bodyweight", "Legs", "w", ["eq-bench"]],
  ["Pistol Squat", "Bodyweight", "Legs", "w", []],
  ["Wall Sit", "Bodyweight", "Legs", "d", []],
  ["Glute Bridge", "Bodyweight", "Legs", "w", ["eq-mat"]],
  ["Single-Leg Glute Bridge", "Bodyweight", "Legs", "w", ["eq-mat"]],
  ["Hip Thrust (Bodyweight)", "Bodyweight", "Legs", "w", ["eq-hipthrust"]],
  ["Single-Leg Hip Thrust", "Bodyweight", "Legs", "w", ["eq-hipthrust"]],
  ["Single-Leg Calf Raise", "Bodyweight", "Legs", "w", []],
  ["Tibialis Raise", "Bodyweight", "Legs", "w", []],
  ["Slider Reverse Lunge", "Bodyweight", "Legs", "w", ["eq-sliders"]],
  ["Slider Lateral Lunge", "Bodyweight", "Legs", "w", ["eq-sliders"]],
  ["Slider Fly", "Bodyweight", "Chest", "w", ["eq-sliders"]],
  ["Slider Push Up", "Bodyweight", "Chest", "w", ["eq-sliders"]],
  ["Handstand Hold (Wall)", "Bodyweight", "Shoulders", "d", []],
  ["Wall Walk", "Bodyweight", "Shoulders", "w", []],
  ["Hanging Decompression", "Bodyweight", "Back", "d", ["eq-pullup"]],
  ["Dead Bug", "Core", "Core", "w", ["eq-mat"]],
  ["Bird Dog", "Core", "Core", "w", ["eq-mat"]],
  ["Bicycle Crunch", "Core", "Core", "w", ["eq-mat"]],
  ["Reverse Crunch", "Core", "Core", "w", ["eq-mat"]],
  ["Lying Leg Raise", "Core", "Core", "w", ["eq-mat"]],
  ["Flutter Kick", "Core", "Core", "d", ["eq-mat"]],
  ["V-Up", "Core", "Core", "w", ["eq-mat"]],
  ["Hollow Body Hold", "Core", "Core", "d", ["eq-mat"]],
  ["Hollow Body Rock", "Core", "Core", "w", ["eq-mat"]],
  ["Side Plank Hip Dip", "Core", "Core", "w", ["eq-mat"]],
  ["Plank Shoulder Tap", "Core", "Core", "w", ["eq-mat"]],
  ["Plank Walk-Out", "Core", "Core", "w", []],
  ["Copenhagen Plank", "Core", "Core", "d", ["eq-bench"]],
  ["Toes to Bar", "Core", "Core", "w", ["eq-pullup"]],
  ["Hanging Windshield Wiper", "Core", "Core", "w", ["eq-pullup"]],
  ["Hanging Oblique Raise", "Core", "Core", "w", ["eq-pullup"]],
  ["Leg Raise (Dip Bars)", "Core", "Core", "w", ["eq-dipbars"]],
  ["Knee Raise (Dip Bars)", "Core", "Core", "w", ["eq-dipbars"]],
  ["L-Sit Hold (Dip Bars)", "Core", "Core", "d", ["eq-dipbars"]],
  ["Kneeling Ab Wheel Rollout (Knee Pad)", "Core", "Core", "w", ["eq-abwheel", "eq-kneepad"]],
  ["Standing Ab Wheel Rollout", "Core", "Core", "w", ["eq-abwheel"]],
  ["Weighted Sit Up (Plate)", "Core", "Core", "w", ["eq-plates", "eq-mat"]],
  ["Decline Sit Up", "Core", "Core", "w", ["eq-bench-fid"]],
  ["Decline Reverse Crunch", "Core", "Core", "w", ["eq-bench-fid"]],
  ["Incline Leg Raise", "Core", "Core", "w", ["eq-bench-fid"]],
  ["GHD Sit Up", "Core", "Core", "w", ["eq-ghd"]],
  ["Body Saw (Sliders)", "Core", "Core", "w", ["eq-sliders"]],
  ["Slider Mountain Climber", "Core", "Core", "w", ["eq-sliders"]],
  ["Slider Pike", "Core", "Core", "w", ["eq-sliders"]],
  ["Suspension Pike", "Core", "Core", "w", ["eq-trx"]],
  ["Suspension Body Saw", "Core", "Core", "w", ["eq-trx"]],
  ["Ring Fall-Out", "Core", "Core", "w", ["eq-rings"]],
  ["Kneeling Crunch (Ab Cruncher)", "Core", "Core", "w", ["eq-cable", "eq-abcrunch-kneeling"]],
  ["Kneeling Twist (Ab Cruncher)", "Core", "Core", "w", ["eq-cable", "eq-abcrunch-kneeling"]],
  ["Kneeling Oblique Crunch (Ab Cruncher)", "Core", "Core", "w", ["eq-cable", "eq-abcrunch-kneeling"]],
  ["Cable Crunch (Standing)", "Core", "Core", "w", ["eq-cable", "eq-rope"]],
  ["Cable Woodchop (High to Low)", "Core", "Core", "w", ["eq-cable"]],
  ["Cable Woodchop (Low to High)", "Core", "Core", "w", ["eq-cable"]],
  ["Pallof Hold (Cable)", "Core", "Core", "d", ["eq-cable"]],
  ["Pallof Press (Overhead, Cable)", "Core", "Core", "w", ["eq-cable"]],
  ["Cable Side Bend", "Core", "Core", "w", ["eq-cable", "eq-dhandle"]],
  ["Half-Kneeling Cable Lift", "Core", "Core", "w", ["eq-cable"]],
  ["Landmine Twist", "Core", "Core", "w", ["eq-landmine"]],
  ["Landmine Anti-Rotation Hold", "Core", "Core", "d", ["eq-landmine"]],
  ["Band Pallof Press", "Core", "Core", "w", ["eq-band", "eq-dooranchor"]],
  ["Band Woodchop", "Core", "Core", "w", ["eq-band", "eq-dooranchor"]],
  ["Band Anti-Rotation Hold", "Core", "Core", "d", ["eq-band", "eq-dooranchor"]],
  ["Machine Crunch", "Core", "Core", "w", ["eq-machine"]],
  ["Rotary Torso (Machine)", "Core", "Core", "w", ["eq-machine"]],
  ["Medicine Ball Rotational Throw", "Core", "Core", "w", ["eq-medball"]],
  ["Sit Up (Medicine Ball)", "Core", "Core", "w", ["eq-medball", "eq-mat"]],
  ["Plank (Forearms, Pad)", "Core", "Core", "d", ["eq-kneepad"]],
  ["SkiErg Intervals (4×4)", "Conditioning", "Cardio", "c", ["eq-skierg"]],
  ["SkiErg Steady (Zone 2)", "Conditioning", "Cardio", "c", ["eq-skierg"]],
  ["SkiErg Sprint Intervals", "Conditioning", "Cardio", "c", ["eq-skierg"]],
  ["SkiErg Time Trial", "Conditioning", "Cardio", "c", ["eq-skierg"]],
  ["SkiErg (Single Arm)", "Conditioning", "Cardio", "d", ["eq-skierg"]],
  ["Cross-Trainer (Intervals)", "Conditioning", "Cardio", "c", ["eq-crosstrainer"]],
  ["Cross-Trainer (Steady)", "Conditioning", "Cardio", "c", ["eq-crosstrainer"]],
  ["Cross-Trainer (Reverse Stride)", "Conditioning", "Cardio", "c", ["eq-crosstrainer"]],
  ["Rowing Intervals (500 m)", "Conditioning", "Cardio", "c", ["eq-rower"]],
  ["Rowing Steady (Zone 2)", "Conditioning", "Cardio", "c", ["eq-rower"]],
  ["Rowing Sprint (Short)", "Conditioning", "Cardio", "c", ["eq-rower"]],
  ["Cycling Intervals (Stationary)", "Conditioning", "Cardio", "c", ["eq-exbike"]],
  ["Cycling Steady (Zone 2, Stationary)", "Conditioning", "Cardio", "c", ["eq-exbike"]],
  ["Assault Bike Intervals", "Conditioning", "Cardio", "c", ["eq-airbike"]],
  ["Assault Bike Steady", "Conditioning", "Cardio", "c", ["eq-airbike"]],
  ["Treadmill Intervals", "Conditioning", "Cardio", "c", ["eq-treadmill"]],
  ["Treadmill Incline Run", "Conditioning", "Cardio", "c", ["eq-treadmill"]],
  ["Treadmill Steady (Zone 2)", "Conditioning", "Cardio", "c", ["eq-treadmill"]],
  ["Stair Climber (Steady)", "Conditioning", "Cardio", "c", ["eq-stair"]],
  ["Outdoor Cycling", "Conditioning", "Cardio", "c", []],
  ["Hill Walk", "Conditioning", "Cardio", "c", []],
  ["Trail Run", "Conditioning", "Cardio", "c", []],
  ["Hiking", "Conditioning", "Cardio", "c", []],
  ["Rucking", "Conditioning", "Cardio", "c", []],
  ["Swimming", "Conditioning", "Cardio", "c", []],
  ["Skipping (Single Unders)", "Conditioning", "Cardio", "d", ["eq-skiprope"]],
  ["Skipping (Double Unders)", "Conditioning", "Cardio", "d", ["eq-skiprope"]],
  ["Skipping (Alternate Foot)", "Conditioning", "Cardio", "d", ["eq-skiprope"]],
  ["Skipping (Boxer Step)", "Conditioning", "Cardio", "d", ["eq-skiprope"]],
  ["Skipping (High Knees)", "Conditioning", "Cardio", "d", ["eq-skiprope"]],
  ["Skipping Intervals (30/30)", "Conditioning", "Cardio", "d", ["eq-skiprope"]],
  ["Punch Bag Rounds", "Conditioning", "Cardio", "d", ["eq-punch"]],
  ["Punch Bag Power Rounds", "Conditioning", "Cardio", "d", ["eq-punch"]],
  ["Punch Bag Speed Rounds", "Conditioning", "Cardio", "d", ["eq-punch"]],
  ["Jab-Cross Drill (Bag)", "Conditioning", "Cardio", "d", ["eq-punch"]],
  ["Hooks and Uppercuts (Bag)", "Conditioning", "Cardio", "d", ["eq-punch"]],
  ["Slip and Counter Drill", "Conditioning", "Cardio", "d", ["eq-punch"]],
  ["Shadow Boxing Rounds", "Conditioning", "Cardio", "d", []],
  ["Reflex Ball Drill", "Conditioning", "Cardio", "d", ["eq-reflex"]],
  ["Burpee", "Conditioning", "Cardio", "w", []],
  ["Mountain Climber", "Conditioning", "Cardio", "d", []],
  ["Jumping Jacks", "Conditioning", "Cardio", "d", []],
  ["High Knees", "Conditioning", "Cardio", "d", []],
  ["Bear Crawl", "Conditioning", "Cardio", "d", []],
  ["Shuttle Run", "Conditioning", "Cardio", "c", []],
  ["Box Jump", "Conditioning", "Legs", "w", ["eq-plyobox"]],
  ["Depth Jump", "Conditioning", "Legs", "w", ["eq-plyobox"]],
  ["Broad Jump", "Conditioning", "Legs", "w", []],
  ["Lateral Bound", "Conditioning", "Legs", "w", []],
  ["Skater Jump", "Conditioning", "Legs", "w", []],
  ["Medicine Ball Slam", "Conditioning", "Cardio", "w", ["eq-medball"]],
  ["Wall Ball Shot", "Conditioning", "Cardio", "w", ["eq-wallball"]],
  ["Sandbag Clean", "Conditioning", "Legs", "w", ["eq-sandbag"]],
  ["Sandbag Bear Hug Carry", "Conditioning", "Other", "d", ["eq-sandbag"]],
  ["Sandbag Shoulder Carry", "Conditioning", "Other", "d", ["eq-sandbag"]],
  ["Sandbag Squat (Bear Hug)", "Conditioning", "Legs", "w", ["eq-sandbag"]],
  ["Sledgehammer Tyre Strike", "Conditioning", "Cardio", "d", ["eq-sledge"]],
  ["Battle Rope Alternating Waves", "Rope flow", "Cardio", "d", ["eq-battlerope"]],
  ["Battle Rope Double Waves", "Rope flow", "Cardio", "d", ["eq-battlerope"]],
  ["Battle Rope Slams", "Rope flow", "Cardio", "d", ["eq-battlerope"]],
  ["Battle Rope Side-to-Side Waves", "Rope flow", "Cardio", "d", ["eq-battlerope"]],
  ["Battle Rope Outward Circles", "Rope flow", "Cardio", "d", ["eq-battlerope"]],
  ["Battle Rope Inward Circles", "Rope flow", "Cardio", "d", ["eq-battlerope"]],
  ["Battle Rope Jumping Jacks", "Rope flow", "Cardio", "d", ["eq-battlerope"]],
  ["Battle Rope Squat Slams", "Rope flow", "Cardio", "d", ["eq-battlerope"]],
  ["Battle Rope Clap Waves", "Rope flow", "Cardio", "d", ["eq-battlerope"]],
  ["Battle Rope Seated Waves", "Rope flow", "Cardio", "d", ["eq-battlerope"]],
  ["Rope Flow (Figure Eight)", "Rope flow", "Shoulders", "d", ["eq-battlerope"]],
  ["Rope Flow (Side Swing)", "Rope flow", "Shoulders", "d", ["eq-battlerope"]],
  ["Rope Flow (Overhead Circle)", "Rope flow", "Shoulders", "d", ["eq-battlerope"]],
  ["Rope Flow (Cross-Body Weave)", "Rope flow", "Shoulders", "d", ["eq-battlerope"]],
  ["Rope Flow (Wrap and Release)", "Rope flow", "Shoulders", "d", ["eq-battlerope"]],
  ["Rope Flow (Forward and Back Swing)", "Rope flow", "Shoulders", "d", ["eq-battlerope"]],
  ["Rope Flow (Footwork Drill)", "Rope flow", "Cardio", "d", ["eq-battlerope"]],
  ["Cat-Cow", "Mobility", "Back", "w", ["eq-mat"]],
  ["Child's Pose", "Mobility", "Back", "d", ["eq-mat"]],
  ["Thread the Needle", "Mobility", "Back", "d", ["eq-mat"]],
  ["Thoracic Rotation (Quadruped)", "Mobility", "Back", "w", ["eq-mat"]],
  ["Supine Spinal Twist", "Mobility", "Back", "d", ["eq-mat"]],
  ["Knees to Chest", "Mobility", "Back", "d", ["eq-mat"]],
  ["Happy Baby", "Mobility", "Legs", "d", ["eq-mat"]],
  ["Cobra Stretch", "Mobility", "Back", "d", ["eq-mat"]],
  ["Downward Dog", "Mobility", "Other", "d", ["eq-mat"]],
  ["Inchworm", "Mobility", "Other", "w", []],
  ["World's Greatest Stretch", "Mobility", "Legs", "w", ["eq-mat"]],
  ["Hip 90/90 Switch", "Mobility", "Legs", "w", ["eq-mat"]],
  ["Pigeon Pose", "Mobility", "Legs", "d", ["eq-mat"]],
  ["Couch Stretch", "Mobility", "Legs", "d", ["eq-mat"]],
  ["Half-Kneeling Hip Flexor Stretch", "Mobility", "Legs", "d", ["eq-kneepad"]],
  ["Deep Squat Hold", "Mobility", "Legs", "d", []],
  ["Hip Rotations (Deep Hip Flexion)", "Mobility", "Legs", "w", []],
  ["QL Stretch", "Mobility", "Back", "w", []],
  ["Squat Reach", "Mobility", "Back", "w", []],
  ["Deep Squat with Hamstring Stretch", "Mobility", "Legs", "w", []],
  ["Hip Flexor Stretch (Lunge Shift)", "Mobility", "Legs", "w", []],
  ["Cossack Squat", "Mobility", "Legs", "w", []],
  ["Hamstring Stretch (Strap)", "Mobility", "Legs", "d", ["eq-strap"]],
  ["Calf Stretch (Wall)", "Mobility", "Legs", "d", []],
  ["Ankle Dorsiflexion Rock", "Mobility", "Legs", "w", []],
  ["Frog Stretch", "Mobility", "Legs", "d", ["eq-mat"]],
  ["Butterfly Stretch", "Mobility", "Legs", "d", ["eq-mat"]],
  ["Adductor Rock-Back", "Mobility", "Legs", "w", ["eq-mat"]],
  ["Standing Quad Stretch", "Mobility", "Legs", "d", []],
  ["Figure-Four Stretch", "Mobility", "Legs", "d", ["eq-mat"]],
  ["Lizard Pose", "Mobility", "Legs", "d", ["eq-mat"]],
  ["Shoulder Pass-Through (Band)", "Mobility", "Shoulders", "w", ["eq-band"]],
  ["Shoulder Pass-Through (Strap)", "Mobility", "Shoulders", "w", ["eq-strap"]],
  ["Wall Angel", "Mobility", "Shoulders", "w", []],
  ["Sleeper Stretch", "Mobility", "Shoulders", "d", ["eq-mat"]],
  ["Doorway Pec Stretch", "Mobility", "Chest", "d", []],
  ["Cross-Body Shoulder Stretch", "Mobility", "Shoulders", "d", []],
  ["Wrist Flexor and Extensor Stretch", "Mobility", "Arms", "d", []],
  ["Wrist Circles", "Mobility", "Arms", "w", []],
  ["Neck Side Tilt", "Mobility", "Other", "d", []],
  ["Neck Rotation", "Mobility", "Other", "w", []],
  ["Hip Circles (Standing)", "Mobility", "Legs", "w", []],
  ["Block Squat Hold (Yoga Block)", "Mobility", "Legs", "d", ["eq-yogablock"]],
  ["Supported Bridge (Yoga Block)", "Mobility", "Back", "d", ["eq-yogablock", "eq-mat"]],
  ["Thoracic Extension (Foam Roller)", "Mobility", "Back", "d", ["eq-foamroller"]],
  ["Foam Roll (Upper Back)", "Mobility", "Back", "d", ["eq-foamroller"]],
  ["Foam Roll (Lats)", "Mobility", "Back", "d", ["eq-foamroller"]],
  ["Foam Roll (Quads)", "Mobility", "Legs", "d", ["eq-foamroller"]],
  ["Foam Roll (Hamstrings)", "Mobility", "Legs", "d", ["eq-foamroller"]],
  ["Foam Roll (Glutes)", "Mobility", "Legs", "d", ["eq-foamroller"]],
  ["Foam Roll (Calves)", "Mobility", "Legs", "d", ["eq-foamroller"]],
  ["Massage Ball (Glutes)", "Mobility", "Legs", "d", ["eq-massageballs"]],
  ["Massage Ball (Upper Back)", "Mobility", "Back", "d", ["eq-massageballs"]],
  ["Massage Ball (Chest)", "Mobility", "Chest", "d", ["eq-massageballs"]],
  ["Massage Ball (Feet)", "Mobility", "Legs", "d", ["eq-massageballs"]],
  ["Massage Stick (Quads)", "Mobility", "Legs", "d", ["eq-massagestick"]],
  ["Massage Stick (Calves)", "Mobility", "Legs", "d", ["eq-massagestick"]],
  ["Massage Stick (Hamstrings)", "Mobility", "Legs", "d", ["eq-massagestick"]],
  ["Massage Gun (Upper Back)", "Mobility", "Back", "d", ["eq-massagegun"]],
  ["Massage Gun (Glutes)", "Mobility", "Legs", "d", ["eq-massagegun"]],
];
const EX_CATS = ["Barbell", "Dumbbell", "Kettlebell", "Cable", "Machine", "Smith", "Bands", "Bodyweight", "Conditioning", "Core", "Mobility", "Rope flow"];
const EX_SEED_ID = /^(x|p)-/;   // library ids; anything else (c-…) is your own
const EX_MACHINE_IDS = ["eq-legpress", "eq-hacksquat", "eq-legext", "eq-legcurl", "eq-abductor", "eq-adductor", "eq-pecdeck", "eq-chestpress", "eq-shoulderpress", "eq-assist", "eq-machine", "eq-tbar", "eq-calf-seated", "eq-calf-standing", "eq-reverse-hyper", "eq-ghd"];
/* Category for an exercise that has none stored (older library rows, starter routine moves). */
function exAutoCat(e) {
  const n = (e.needs || []), has = (...ids) => ids.some((i) => n.includes(i)), nm = String(e.name || "").toLowerCase();
  if (/chin tuck|neck isometric|wall slide|thoracic extension/.test(nm)) return "Mobility";
  if (e.part === "Cardio") return "Conditioning";
  if (e.part === "Core") return "Core";
  if (has("eq-smith")) return "Smith";
  if (has("eq-band", "eq-glutband")) return "Bands";
  if (has("eq-kettlebell")) return "Kettlebell";
  if (has("eq-cable", "eq-rope", "eq-ropelong", "eq-latpulldown", "eq-lowrow", "eq-latbar", "eq-straightbar", "eq-dhandle", "eq-vhandle")) return "Cable";
  if (has("eq-dumbbells", "eq-adj-db")) return "Dumbbell";
  if (has("eq-barbell", "eq-ezbar", "eq-trapbar", "eq-landmine", "eq-ssb", "eq-swiss", "eq-camber", "eq-techbar")) return "Barbell";
  if (has.apply(null, EX_MACHINE_IDS)) return "Machine";
  return "Bodyweight";
}
/* body measurements: [key, label, unit] */
const BM = [["weight", "Body weight", "kg"], ["bodyfat", "Body fat", "%"], ["neck", "Neck", "cm"], ["chest", "Chest", "cm"], ["waist", "Waist", "cm"], ["hips", "Hips", "cm"], ["arm", "Arm (biceps)", "cm"], ["thigh", "Thigh", "cm"], ["calf", "Calf", "cm"]];

/* ---------------- small helpers ---------------- */
const $ = (s) => document.querySelector(s);
const slug = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
const pad = (n) => String(n).padStart(2, "0");
const fmtD = (t) => { const d = new Date(t); return pad(d.getDate()) + "-" + pad(d.getMonth() + 1) + "-" + String(d.getFullYear()).slice(2); }; // dd-mm-yy
const fmtT = (t) => { const d = new Date(t); return pad(d.getHours()) + ":" + pad(d.getMinutes()); };
const fmtDur = (ms) => { const m = Math.max(0, Math.round(ms / 60000)); const h = Math.floor(m / 60); return h ? h + "h " + (m % 60) + "m" : (m % 60) + "m"; };
const clock = (s0) => { const s = Math.max(0, Math.round(s0)); const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), x = s % 60; return (h ? h + ":" + pad(m) : String(m)) + ":" + pad(x); };
const num = (v) => { v = String(v).trim(); if (v === "") return null; const n = parseFloat(v.replace(",", ".")); return isFinite(n) ? n : null; };
const r2 = (n) => Math.round(n * 100) / 100;
const fN = (n) => (n == null ? "" : String(r2(n)));
const fK = (n) => Math.round(n).toLocaleString("en-GB");
const e1rm = (w, r) => (!w || !r || r < 1 ? 0 : r === 1 ? w : w * (1 + r / 30)); // Epley
const isoDay = (t) => { const d = new Date(t); return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate()); };
const dayT = (iso) => new Date(iso + "T12:00").getTime();
const clone = (o) => JSON.parse(JSON.stringify(o));
/* escape any user text before putting it in HTML */
const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

function seedExercises() {
  const out = [], seen = new Set();
  Object.keys(SEED).forEach((p) => SEED[p].forEach((raw) => { const [name, type] = raw.split(":"); out.push({ id: "x-" + slug(name), name, part: p, type: type || "weight", custom: false }); }));
  out.forEach((e) => { e.needs = autoNeeds(e); e.cat = exAutoCat(e); seen.add(e.id); });
  const TY = { w: "weight", d: "duration", c: "cardio" };
  EXLIB.forEach(([name, cat, part, ty, needs]) => {
    const id = "x-" + slug(name); if (seen.has(id)) return; seen.add(id);
    out.push({ id, name, part, type: TY[ty] || "weight", custom: false, cat, needs: needs.slice() });
  });
  return out;
}
const EXLIB_CAT = {}; // id -> category for the shipped library
EXLIB.forEach(([name, cat]) => { EXLIB_CAT["x-" + slug(name)] = cat; });
/* Silent looping demo clips, keyed by exercise or stretch id, then by coach.
   Tina files stay at assets/videos/<id>.mp4 (unchanged). Add a Karl clip later
   by dropping assets/videos/karl/<id>.mp4 and setting karl on that row.
   Athlean 5 stretch ids alias the same files as the Mobility library rows.
   Moves with no row keep the usual detail sheet. */
const DEMO_COACHES = [
  { id: "karl", label: "Karl (Male)", short: "Karl" },
  { id: "tina", label: "Tina (Female)", short: "Tina" }
];
const tinaClip = (file) => ({ tina: file });
const EX_DEMO = {
  "x-deadlift-barbell": tinaClip("x-deadlift-barbell.mp4"),
  "x-kettlebell-swing-two-hand": tinaClip("x-kettlebell-swing-two-hand.mp4"),
  "x-overhead-squat-barbell": tinaClip("x-overhead-squat-barbell.mp4"),
  "x-pistol-squat": tinaClip("x-pistol-squat.mp4"),
  "x-power-clean-barbell": tinaClip("x-power-clean-barbell.mp4"),
  "x-hip-rotations-deep-hip-flexion": tinaClip("x-hip-rotations-deep-hip-flexion.mp4"),
  "x-ql-stretch": tinaClip("x-ql-stretch.mp4"),
  "x-squat-reach": tinaClip("x-squat-reach.mp4"),
  "x-deep-squat-with-hamstring-stretch": tinaClip("x-deep-squat-with-hamstring-stretch.mp4"),
  "x-hip-flexor-stretch-lunge-shift": tinaClip("x-hip-flexor-stretch-lunge-shift.mp4"),
  "st-hip-rotations": tinaClip("x-hip-rotations-deep-hip-flexion.mp4"),
  "st-ql-stretch": tinaClip("x-ql-stretch.mp4"),
  "st-squat-reach": tinaClip("x-squat-reach.mp4"),
  "st-deep-squat-hamstring": tinaClip("x-deep-squat-with-hamstring-stretch.mp4"),
  "st-hip-flexor-shift": tinaClip("x-hip-flexor-stretch-lunge-shift.mp4")
};
function demoCoach() {
  return (db && db.settings && db.settings.demoCoach === "karl") ? "karl" : "tina";
}
function demoClipFile(row, coach) {
  if (!row) return "";
  if (typeof row === "string") return coach === "tina" ? row : "";
  return row[coach] || "";
}
/* Resolve the clip for the chosen coach. Karl falls back to Tina when his
   clip is not in yet, so the card never goes blank. */
function exDemoInfo(id) {
  const row = EX_DEMO[id];
  if (!row) return null;
  const want = demoCoach();
  const own = demoClipFile(row, want);
  if (own) return { src: "assets/videos/" + own, fallback: false, coach: want, want: want };
  if (want === "karl") {
    const tina = demoClipFile(row, "tina");
    if (tina) return { src: "assets/videos/" + tina, fallback: true, coach: "tina", want: "karl" };
  }
  return null;
}
const exDemoSrc = (id) => { const info = exDemoInfo(id); return info ? info.src : ""; };
function demoCoachPickerHtml(mode) {
  const cur = demoCoach();
  const inline = mode === "inline";
  const stack = mode === "stack";
  const compact = mode === true || mode === "compact" || inline || stack;
  return '<div class="seg demo-coach-seg' + (stack ? " stack" : inline ? " inline" : compact ? " compact" : "") + '" role="group" aria-label="Demo coach">' +
    DEMO_COACHES.map((c) => '<button type="button" class="' + (cur === c.id ? "on" : "") + '" data-act="demoCoach" data-v="' + c.id + '" aria-pressed="' + (cur === c.id) + '" aria-label="' + c.label + '">' + (compact ? c.short : c.label) + "</button>").join("") +
    "</div>";
}
function demoFallbackNote(info) {
  return info && info.fallback ? '<div class="demo-fallback-note">Showing Tina (Karl clip coming soon)</div>' : "";
}
function defaults() {
  const o = { app: "MOT Arete", format: "jkm-gymlog", schema: 1, units: { weight: "kg", distance: "km", length: "cm" },
    settings: { rest: 150, sound: true, vibrate: true, theme: "dark", awake: true, rpe: false, blockStart: "", deloadEvery: 6, lastBackup: null, bar: 20,
      displayName: "", z2lo: 115, z2hi: 128, z2target: 210, stoic: true, setupDone: false, progLoaded: false,
      features: defaultFeatures(), installNudgeDismissed: false, backupNudgeDismissed: false, libV: 6, demoCoach: "tina" },
    profile: defaultProfile(),
    exercises: seedExercises(), workouts: [], templates: [], body: [], bp: [], kit: seedKit(),
    stretches: seedStretches(), stretchRoutines: seedStretchRoutines(), stretchLog: [], breathLog: [],
    sits: seedSits(), meditateLog: [], sleepLog: [],
    my: { workouts: {}, equipment: {}, stretching: defaultMyStretching(), sits: defaultMySits(), stock: {}, exercises: {} }, nutrition: defaultNutrition(), medication: [], active: null, rest: null };
  progExercisesInto(o);
  return o;
}
/* Make any loaded/imported object safe to use (fills gaps, adds new seed exercises). */
function migrate(j) {
  const legacy = !(j.settings && j.settings.libV);   // a v1.1.x profile: keep everything visible
  const oldV = (j.settings && j.settings.libV) || 0;
  const d = defaults();
  j.settings = Object.assign(d.settings, j.settings || {});
  ["workouts", "templates", "body", "exercises", "bp", "kit"].forEach((k) => { if (!Array.isArray(j[k])) j[k] = []; });
  if (j.settings.z2lo == null) j.settings.z2lo = 115;
  if (j.settings.z2target == null) j.settings.z2target = 210;
  if (j.settings.stoic == null) j.settings.stoic = true;
  if (j.settings.z2hi == null) j.settings.z2hi = 128;
  j.profile = Object.assign(defaultProfile(), j.profile || {});
  j.settings.features = Object.assign(defaultFeatures(), j.settings.features || {});
  if (j.settings.stoic === false) j.settings.features.stoic = false;
  if (j.settings.installNudgeDismissed == null) j.settings.installNudgeDismissed = false;
  if (j.settings.backupNudgeDismissed == null) j.settings.backupNudgeDismissed = false;
  if (j.settings.demoCoach !== "karl") j.settings.demoCoach = "tina";
  if (j.workouts.length || j.templates.length || (j.bp && j.bp.length) || j.settings.setupDone) j.settings.setupDone = true;
  const have = new Set(j.exercises.map((e) => e.id));
  const haveName = new Set(j.exercises.map((e) => String(e.name || "").trim().toLowerCase()));
  /* new library rows arrive here; an exercise of yours with the same name is kept instead of adding a twin */
  d.exercises.forEach((e) => { if (!have.has(e.id) && !haveName.has(String(e.name).toLowerCase())) j.exercises.push(e); });
  libMigrate(j, legacy);
  exMigrate(j, oldV);
  nutMigrate(j);
  j.settings.libV = 6;
  j.units = d.units; j.app = d.app; j.format = d.format; j.schema = 1; j.rest = null;
  if (j.active === undefined) j.active = null;
  delete j.exportedAt; delete j.note;
  return j;
}

/* ---------------- storage: localStorage + IndexedDB mirror ---------------- */
let db;
let meta = emptyMeta();
let pendingLegacy = null;
let saveTimer = null;
function lsLoad(key) { try { const r = localStorage.getItem(key); return r ? migrate(JSON.parse(r)) : null; } catch (e) { return null; } }
/* One-off copy of MOT Gym data, only when it is already in this browser on this site (same origin). The old copy is never changed. Different sites (for example mix-jkm.github.io and mot-apps.github.io) do not share storage, so a backup export/import is used there. */
async function loadLegacy() {
  let d = lsLoad(LEGACY_KEY);
  if (!d) {
    try {
      const names = indexedDB.databases ? await indexedDB.databases() : null;
      if (!names || names.some((x) => x.name === LEGACY_IDB)) {
        const raw = await idb("readonly", (st) => st.get(LEGACY_KEY), LEGACY_IDB);
        d = raw ? migrate(JSON.parse(raw)) : null;
      }
    } catch (e) { d = null; }
  }
  if (d) { d.settings.migratedFrom = LEGACY_KEY; d.settings.stoic = true; }
  return d;
}
function idb(mode, fn, name) {
  return new Promise((res) => {
    try {
      const rq = indexedDB.open(name || "motarete", 1);
      rq.onupgradeneeded = () => rq.result.createObjectStore("kv");
      rq.onsuccess = () => { const tx = rq.result.transaction("kv", mode); const st = tx.objectStore("kv"); const r = fn(st); tx.oncomplete = () => res(r && r.result); tx.onerror = () => res(null); };
      rq.onerror = () => res(null);
    } catch (e) { res(null); }
  });
}
/* Save now to localStorage; IndexedDB copy is written a moment later. */
function save() {
  if (!meta.currentId || !db) return;
  const k = profileKey(meta.currentId);
  try { localStorage.setItem(k, JSON.stringify(db)); } catch (e) { toast("Could not save: storage full or blocked"); }
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => idb("readwrite", (st) => st.put(JSON.stringify(db), k)), 800);
  const rec = meta.profiles.find((p) => p.id === meta.currentId);
  if (rec && db.profile) {
    let dirty = false;
    if (rec.name !== db.profile.name) { rec.name = db.profile.name; dirty = true; }
    if (rec.dob !== db.profile.dob) { rec.dob = db.profile.dob; dirty = true; }
    const hasPin = !!(db.profile.pin && db.profile.pin.hash);
    if (rec.hasPin !== hasPin) { rec.hasPin = hasPin; dirty = true; }
    if (dirty) saveMeta();
  }
}
/* Change db through this so it always saves. */
function update(fn) { fn(db); save(); }

/* ---------- profiles, codes, features (device-local) ---------- */
const META_KEY = "motarete.meta.v1";
const PROFILE_PREFIX = "motarete.prof.";
const HOME_LINE = "Arete: excellence of body and mind";
const profileKey = (id) => PROFILE_PREFIX + id;
const restKey = () => (meta.currentId ? profileKey(meta.currentId) + ".rest" : "motarete.rest.tmp");

/* Feature flags live on each profile so they are easy to add to later:
   put a new entry in FEATURES and it appears under Settings › Features. */
const FEATURES = [
  { id: "sharedDevice", label: "Shared device mode", blurb: "Show the profile list every time this app is opened, and lock this profile after a stretch of no use. The “Stay on this profile” tick is not used while this is on. When this is on, you can also switch profiles by tapping the name on the home screen. Off by default.", def: false,
    extra: { id: "lockMinutes", label: "Lock after (minutes of no use)", type: "number", def: 5, min: 1, max: 120 } },
  { id: "stoic", label: "Daily Stoic line", blurb: "Show a short quote on the home screen.", def: true },
  { id: "tileStretch", label: "Stretch tile", blurb: "Show the Stretch tile on the home screen.", def: true },
  { id: "tileNutrition", label: "Nutrition tile", blurb: "Show the Nutrition tile on the home screen.", def: true },
  { id: "tileBreathe", label: "Breathe tile", blurb: "Show the Breathe tile on the home screen.", def: true },
  { id: "tileMeditate", label: "Meditate tile", blurb: "Show the Meditate tile on the home screen.", def: true },
  { id: "tileSleep", label: "Sleep tile", blurb: "Show the Sleep tile on the home screen.", def: true },
  { id: "zone2Target", label: "Zone 2 target", blurb: "Show a weekly Zone 2 minutes target in Stats.", def: true },
  { id: "weeklySnapshot", label: "Weekly snapshot on Me", blurb: "Weight against your goal, blood pressure and Zone 2 minutes for this week, at the top of Me.", def: true },
  { id: "nutritionSnapshot", label: "Nutrition in weekly snapshot", blurb: "Average calories and protein, and alcohol units, on the Me “This week” card.", def: true },
  { id: "sleepSnapshot", label: "Sleep in weekly snapshot", blurb: "Last night and this week’s average sleep, on the Me “This week” card.", def: true },
  { id: "onlyMyKit", label: "Only what I can do", blurb: "Hide exercises, routines and stretches that need kit you have not switched on in My Equipment. Bodyweight is always available.", def: true },
  { id: "nudgeInstall", label: "Add to Home Screen reminder", blurb: "Occasionally suggest adding MOT Arete to the Home Screen.", def: true },
  { id: "nudgeBackup", label: "Backup reminder", blurb: "Suggest a backup once you have some data on this profile.", def: true }
];

function defaultFeatures() {
  const o = {};
  FEATURES.forEach((f) => { o[f.id] = f.def; if (f.extra) o[f.extra.id] = f.extra.def; });
  return o;
}
function defaultProfile() {
  return { name: "", dob: "", height: null, weight: null, waist: null, rhr: null, activity: "", goal: "", goalWeight: null, firstName: "", lastName: "", phone: "", email: "", pin: null };
}
function emptyMeta() { return { profiles: [], currentId: null, stayOnProfile: false, adminPin: null }; }
function feat(id) {
  const def = FEATURES.find((f) => f.id === id);
  const bag = (db && db.settings && db.settings.features) || {};
  if (id === "stoic" && bag.stoic == null && db && db.settings && db.settings.stoic != null) return db.settings.stoic !== false;
  if (bag[id] == null) return def ? def.def : false;
  return bag[id];
}
function featNum(id, fallback) {
  const bag = (db && db.settings && db.settings.features) || {};
  const n = num(bag[id]);
  return n == null ? (fallback == null ? 5 : fallback) : n;
}

function titleCaseLine(s) {
  const small = /^(of|and|the|a|an|to|in|on|for|or|but)$/i;
  const words = String(s || "").split(" ");
  return words.map((w, i) => {
    const m = w.match(/^([^A-Za-z]*)(.*?)([^A-Za-z]*)$/);
    if (!m || !m[2]) return w;
    const core = m[2];
    if (i > 0 && i < words.length - 1 && small.test(core)) return m[1] + core.toLowerCase() + m[3];
    return m[1] + core.charAt(0).toUpperCase() + core.slice(1).toLowerCase() + m[3];
  }).join(" ");
}

function validYMD(y, m, d) {
  if (!y || m < 1 || m > 12 || d < 1 || d > 31) return null;
  const dt = new Date(Date.UTC(y, m - 1, d));
  if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== m - 1 || dt.getUTCDate() !== d) return null;
  const now = new Date();
  if (dt > Date.UTC(now.getFullYear(), now.getMonth(), now.getDate())) return null;
  if (y < 1900) return null;
  return y + "-" + pad(m) + "-" + pad(d);
}
function parseDob(s) {
  if (s == null) return null;
  s = String(s).trim();
  if (!s) return null;
  let m = s.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (m) return validYMD(+m[1], +m[2], +m[3]);
  const digits = s.replace(/\D/g, "");
  if (digits.length === 6) {
    const dd = +digits.slice(0, 2), mm = +digits.slice(2, 4), yy = +digits.slice(4, 6);
    const year = yy >= 30 ? 1900 + yy : 2000 + yy;
    return validYMD(year, mm, dd);
  }
  if (digits.length === 8) return validYMD(+digits.slice(4, 8), +digits.slice(2, 4), +digits.slice(0, 2));
  return null;
}
function dobToCode(iso) {
  if (!iso || !/^\d{4}-\d{2}-\d{2}$/.test(iso)) return "";
  const [y, m, d] = iso.split("-");
  return d + m + String(y).slice(2);
}
function fmtDob(iso) {
  if (!iso) return "";
  const [y, m, d] = iso.split("-");
  return d + "/" + m + "/" + String(y).slice(2);
}
/* One Date of birth box, always shown as dd/mm/yy. Slashes are inserted as the six digits are typed.
   When the same date is used as the default profile code, it is the six digits only (ddmmyy). */
function formatDobTyping(raw) {
  const d = String(raw == null ? "" : raw).replace(/\D/g, "").slice(0, 6);
  if (d.length <= 2) return d;
  if (d.length <= 4) return d.slice(0, 2) + "/" + d.slice(2);
  return d.slice(0, 2) + "/" + d.slice(2, 4) + "/" + d.slice(4);
}
function maskDobField(el) {
  const next = formatDobTyping(el.value);
  if (el.value !== next) {
    el.value = next;
    try { el.setSelectionRange(next.length, next.length); } catch (e) { /* ignore */ }
  }
  return next;
}
function shownDob(val) {
  if (!val) return "";
  const iso = parseDob(val);
  return iso ? fmtDob(iso) : formatDobTyping(val);
}
function dobField(dataIn, dataK, value) {
  return '<label class="muted">Date of birth<input class="f dob-in" type="text" inputmode="numeric" maxlength="8" autocomplete="off" data-in="' + dataIn + '" data-k="' + dataK + '" placeholder="dd/mm/yy" value="' + esc(shownDob(value)) + '"></label>';
}
/* Name and PIN fields for iOS Safari / QuickType / autofill / paste:
   they must sit in a real <form>, and they need type, name and autocomplete.
   Do not rebuild the field on each keystroke (that drops insertReplacementText). */
function nameField(dataIn, dataK, value, opts) {
  opts = opts || {};
  const auto = opts.auto || "off";
  const typ = opts.type || "text";
  const name = opts.name || auto;
  const id = opts.id || name;
  const cap = (typ === "text" && (auto === "given-name" || auto === "family-name" || auto === "name")) ? "words" : "off";
  /* No autocorrect / spellcheck attributes here: on iOS they hide the QuickType bar. */
  return '<input class="f' + (opts.cls ? " " + opts.cls : "") + '" type="' + typ + '" id="' + esc(id) + '" name="' + esc(name) + '" autocomplete="' + auto +
    '" autocapitalize="' + cap + '" data-in="' + dataIn + '" data-k="' + dataK +
    '" value="' + esc(value || "") + '"' +
    (opts.ph ? ' placeholder="' + esc(opts.ph) + '"' : "") +
    (opts.aria ? ' aria-label="' + esc(opts.aria) + '"' : "") +
    (opts.style ? ' style="' + opts.style + '"' : "") + ">";
}
/* A real <label for>, visually hidden (the placeholder is what people see). */
function srLabel(id, text) { return '<label class="sr" for="' + esc(id) + '">' + esc(text) + "</label>"; }
function pinField(dataIn, dataK, value, opts) {
  opts = opts || {};
  const auto = opts.auto || "off";
  const name = opts.name || (auto === "new-password" ? "new-password" : "pin");
  const idAttr = opts.id ? ' id="' + esc(opts.id) + '"' : "";
  /* mask: a plain text box drawn as dots (CSS), so Safari does not see a
     password field and treat the page as a sign-up / login form. */
  const typ = opts.mask ? "text" : "password";
  return '<input class="f pin-in' + (opts.mask ? " pin-mask" : "") + '" type="' + typ + '"' + idAttr + ' name="' + esc(name) + '" inputmode="numeric" pattern="[0-9]*" maxlength="6" autocomplete="' + auto +
    '" autocapitalize="off" autocorrect="off" spellcheck="false" data-in="' + dataIn + '" data-k="' + dataK +
    '" value="' + esc(value || "") + '" placeholder="••••••" aria-label="' + esc(opts.aria || "6-digit PIN") + '">';
}
function maskPinField(el) {
  const v = String(el.value || "").replace(/\D/g, "").slice(0, 6);
  if (el.value !== v) el.value = v;
  return v;
}
const DOB_HINT = "Shown as dd/mm/yy. Type the six digits and the slashes are added for you.";
function ageYears(iso, at) {
  if (!iso) return null;
  const [y, m, d] = iso.split("-").map(Number);
  const now = at ? new Date(at) : new Date();
  let a = now.getFullYear() - y;
  if (now.getMonth() + 1 < m || (now.getMonth() + 1 === m && now.getDate() < d)) a--;
  return a;
}
function z2Hint() {
  const p = db && db.profile;
  if (!p || !p.dob) return null;
  const age = ageYears(p.dob);
  if (age == null || age < 8 || age > 100) return null;
  const hrMax = Math.round(208 - 0.7 * age); /* Tanaka; no sex used */
  const rhr = p.rhr;
  let lo, hi, method;
  if (rhr && rhr >= 30 && rhr < hrMax - 10) {
    lo = Math.round(rhr + 0.6 * (hrMax - rhr));
    hi = Math.round(rhr + 0.7 * (hrMax - rhr));
    method = "your age and resting heart rate";
  } else {
    lo = Math.round(hrMax * 0.6);
    hi = Math.round(hrMax * 0.7);
    method = "your age";
  }
  return { age, hrMax, lo, hi, method };
}
function bmiOf(p) {
  if (!p || !p.height || !p.weight || p.height < 80 || p.weight < 20) return null;
  return r2(p.weight / Math.pow(p.height / 100, 2));
}

/* Salted SHA-256 via Web Crypto. The plain 6-digit PIN is never stored. */
function toHex(buf) { return Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, "0")).join(""); }
function fromHex(hex) {
  const a = new Uint8Array((hex || "").length / 2);
  for (let i = 0; i < a.length; i++) a[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  return a;
}
function timingSafeEq(a, b) {
  if (typeof a !== "string" || typeof b !== "string" || a.length !== b.length) return false;
  let x = 0;
  for (let i = 0; i < a.length; i++) x |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return x === 0;
}
async function hashPin(pin, saltBytes) {
  const pinB = new TextEncoder().encode(String(pin));
  const data = new Uint8Array(saltBytes.length + pinB.length);
  data.set(saltBytes, 0); data.set(pinB, saltBytes.length);
  const dig = await crypto.subtle.digest("SHA-256", data);
  return toHex(dig);
}
async function makePinRecord(pin) {
  const salt = new Uint8Array(16);
  crypto.getRandomValues(salt);
  return { salt: toHex(salt), hash: await hashPin(pin, salt), algo: "SHA-256" };
}
async function verifyHash(rec, pin) {
  if (!rec || !rec.salt || !rec.hash) return false;
  try { return timingSafeEq(await hashPin(pin, fromHex(rec.salt)), rec.hash); } catch (e) { return false; }
}
function only6(s) { const d = String(s || "").replace(/\D/g, ""); return /^\d{6}$/.test(d) ? d : ""; }

async function verifyProfileCode(data, entered) {
  const pinRec = data && data.profile && data.profile.pin;
  if (pinRec && pinRec.hash) {
    const pin = only6(entered);
    return pin ? verifyHash(pinRec, pin) : false;
  }
  const want = data && data.profile && data.profile.dob;
  if (!want) return false;
  const iso = parseDob(entered);
  if (iso && iso === want) return true;
  return String(entered || "").replace(/\D/g, "") === dobToCode(want);
}

/*
 * TODO(Phase 2): email-based self-reset needs a server and is not available
 * in this offline, on-device build. Do not send any profile data, dates of
 * birth, codes or PINs off the device. See README “Phase 2: cloud accounts”.
 */
function requestEmailReset() {
  toast("Reset by email is not available yet. This app stays on this device. Use Reset code with the device admin PIN.");
}

function isGymDb(j) { return !!(j && typeof j === "object" && (j.format === "jkm-gymlog" || Array.isArray(j.workouts))); }
async function readGymFrom(key, idbName) {
  try { const r = localStorage.getItem(key); if (r) { const j = JSON.parse(r); if (isGymDb(j)) return migrate(j); } } catch (e) { /* ignore */ }
  try {
    const raw = await idb("readonly", (st) => st.get(key), idbName);
    if (raw) { const j = typeof raw === "string" ? JSON.parse(raw) : raw; if (isGymDb(j)) return migrate(j); }
  } catch (e) { /* ignore */ }
  return null;
}
function clearOldUserKey() {
  try { localStorage.removeItem(KEY); } catch (e) { /* ignore */ }
  try { localStorage.removeItem(KEY + ".rest"); } catch (e) { /* ignore */ }
  idb("readwrite", (st) => st.delete(KEY));
}
function saveMeta() {
  try { localStorage.setItem(META_KEY, JSON.stringify(meta)); } catch (e) { /* ignore */ }
  idb("readwrite", (st) => st.put(JSON.stringify(meta), META_KEY));
}
function loadMetaSync() {
  try { const r = localStorage.getItem(META_KEY); if (r) { const j = JSON.parse(r); if (j && Array.isArray(j.profiles)) return Object.assign(emptyMeta(), j); } } catch (e) { /* ignore */ }
  return null;
}
async function loadMeta() {
  let m = loadMetaSync();
  if (!m) {
    try {
      const raw = await idb("readonly", (st) => st.get(META_KEY));
      if (raw) { const j = JSON.parse(raw); if (j && Array.isArray(j.profiles)) m = Object.assign(emptyMeta(), j); }
    } catch (e) { m = null; }
  }
  return m || emptyMeta();
}
async function loadProfileData(id) {
  const k = profileKey(id);
  let d = lsLoad(k);
  if (!d) {
    try { const raw = await idb("readonly", (st) => st.get(k)); d = raw ? migrate(JSON.parse(raw)) : null; if (d) try { localStorage.setItem(k, JSON.stringify(d)); } catch (e) { /* ignore */ } }
    catch (e) { d = null; }
  }
  return d;
}
function loadRest() {
  try { ui.rest = JSON.parse(localStorage.getItem(restKey()) || "null"); } catch (e) { ui.rest = null; }
}
function hasRealData() {
  if (!db) return false;
  if ((db.workouts && db.workouts.length) || (db.bp && db.bp.length) || (db.body && db.body.length)) return true;
  const p = db.profile || {};
  return !!(p.height || p.weight || p.waist || p.rhr);
}
function homeSections() {
  return SECTIONS.filter((x) => {
    if (x.id === "me") return false;   // Me has its own full-width tile above the grid
    if (x.id === "nutrition") return feat("tileNutrition") !== false;
    if (x.id === "stretch") return feat("tileStretch") !== false;
    if (x.id === "breathe") return feat("tileBreathe") !== false;
    if (x.id === "meditate") return feat("tileMeditate") !== false;
    if (x.id === "sleep") return feat("tileSleep") !== false;
    return true;
  }).slice().sort((a, b) => a.name.localeCompare(b.name, "en"));
}
/* First name only on the home screen. Falls back to the first word of the profile name. */
function homeFirstName() {
  const p = (db && db.profile) || {}, first = String(p.firstName || "").trim();
  if (first) return first;
  const n = String(p.name || (db && db.settings && db.settings.displayName) || "").trim();
  return n ? n.split(/\s+/)[0] : "";
}
function isStandalone() { return window.matchMedia("(display-mode: standalone)").matches || !!navigator.standalone; }

async function wipeAllLocal() {
  stopRest();
  const ids = (meta.profiles || []).map((p) => p.id);
  ids.forEach((id) => {
    try { localStorage.removeItem(profileKey(id)); } catch (e) { /* ignore */ }
    try { localStorage.removeItem(profileKey(id) + ".rest"); } catch (e) { /* ignore */ }
  });
  try { localStorage.removeItem(META_KEY); } catch (e) { /* ignore */ }
  clearOldUserKey();
  await idb("readwrite", (st) => {
    ids.forEach((id) => { st.delete(profileKey(id)); st.delete(profileKey(id) + ".rest"); });
    st.delete(META_KEY);
    st.delete(KEY);
  });
  meta = emptyMeta();
  pendingLegacy = null;
  db = defaults();
  ui.picking = true;
  ui.unlockId = null;
  ui.currentUnlocked = false;
  ui.setPage = null;
  ui.sec = "home";
  ui.summary = null;
  ui.setup = null;
  ui.kitEdit = null;
  ui.picker = {};
}

let lastActive = Date.now();
function bumpActive() { lastActive = Date.now(); }
function tickAutoLock() {
  if (!meta.currentId || ui.picking || !db) return;
  if (!feat("sharedDevice")) return;
  const mins = Math.max(1, featNum("lockMinutes", 5));
  if (Date.now() - lastActive >= mins * 60 * 1000) lockToPicker("Locked after a period of no use");
}
function lockToPicker(msg) {
  if (db && meta.currentId) save();
  meta.currentId = null;
  meta.stayOnProfile = false;
  saveMeta();
  ui.picking = true;
  ui.currentUnlocked = false;
  ui.unlockId = null;
  ui.setPage = null;
  if (msg) toast(msg);
  render();
}

function syncPickerFromDom() {
  const f = ui.picker = ui.picker || {};
  [["first", "given-name"], ["last", "family-name"], ["pin", "welcome-pin"]].forEach(([k, id]) => {
    const el = document.getElementById(id);
    if (el && el.getAttribute("data-in") === "picker" && !String(f[k] || "") && el.value) f[k] = el.value;
  });
}
async function createProfileFromForm(andImport) {
  syncPickerFromDom();
  const f = ui.picker || {};
  const first = String(f.first || "").trim(), last = String(f.last || "").trim();
  if (!first) { toast("Enter your first name"); return false; }
  const pin = only6(f.pin);
  if (!pin) { toast("Choose a 6-digit PIN"); return false; }
  const id = uid();
  let data;
  if (pendingLegacy) {
    data = migrate(pendingLegacy);
    const from = data.settings.migratedFrom || KEY;
    pendingLegacy = null;
    if (from === KEY) clearOldUserKey();
  } else {
    data = defaults();
  }
  const rec = await makePinRecord(pin);
  data.profile = Object.assign(defaultProfile(), data.profile || {}, { name: first, firstName: first, lastName: last, pin: rec });
  data.settings.displayName = first;
  data.settings.setupDone = true;
  meta.profiles.push({ id, name: first, dob: data.profile.dob || "", hasPin: true });
  meta.currentId = id;
  const shared = !!(data.settings.features && data.settings.features.sharedDevice);
  meta.stayOnProfile = shared ? false : f.stay !== false;
  db = data;
  saveMeta();
  save();
  ui.picking = false;
  ui.currentUnlocked = true;
  ui.unlockId = null;
  ui.sec = "home";
  ui.setPage = null;
  ui.picker = {};
  loadRest();
  bumpActive();
  render();
  if (andImport) setTimeout(() => { ui.fileMode = "json"; $("#fileIn").click(); }, 50);
  return true;
}

async function openProfile(id, entered, stay) {
  const rec = meta.profiles.find((p) => p.id === id);
  if (!rec) { toast("That profile was not found"); return false; }
  const data = await loadProfileData(id);
  if (!data) { toast("Could not load that profile"); return false; }
  const ok = await verifyProfileCode(data, entered);
  if (!ok) { toast("That PIN does not match"); return false; }
  if (meta.currentId && meta.currentId !== id && db && ui.currentUnlocked) save();
  db = data;
  meta.currentId = id;
  const shared = feat("sharedDevice");
  meta.stayOnProfile = shared ? false : !!stay;
  saveMeta();
  ui.picking = false;
  ui.currentUnlocked = true;
  ui.unlockId = null;
  ui.sec = "home";
  ui.setPage = null;
  ui.picker = {};
  loadRest();
  bumpActive();
  render();
  return true;
}

/* ---------- profile picker, Me, settings pages ---------- */
function vPicker() {
  const f = ui.picker || (ui.picker = { first: "", last: "", pin: "", stay: true });
  const list = meta.profiles || [];
  const canCancel = !!(ui.currentUnlocked && meta.currentId);
  const pinBox = (k, val, auto, name) => pinField("picker", k, val, { auto: auto, name: name });
  let h = "";
  if (list.length && !ui.adding) {
    h += '<div class="card"><div class="h3">Who is this for?</div><div class="muted">Choose a profile on this device. Each person has their own data.</div>';
    list.forEach((p) => {
      const age = ageYears(p.dob);
      h += '<button class="btn block left" data-act="pickUnlock" data-id="' + p.id + '"><span class="grow"><b>' + esc(p.name) + '</b>' + (age != null ? '<span class="muted"> · ' + age + " years</span>" : "") + "</span><span>›</span></button>";
    });
    h += "</div>";
    if (ui.unlockId) {
      const p = list.find((x) => x.id === ui.unlockId) || {};
      h += '<form class="id-form" action="#" method="post" autocomplete="off" data-submit="unlockGo"><div class="card" style="border-color:var(--acc)"><div class="h3">' + esc(p.name || "Profile") + "</div>" + pinBox("code", f.code, "off", "pin");
      if (!p.hasPin) h += '<div class="muted" style="margin-top:6px">Your PIN is your date of birth as six digits (ddmmyy) until you set your own.</div>';
      h += '<label class="toggle stay-tick" style="width:100%;margin-top:10px"><span class="grow">Stay on this profile</span><input type="checkbox" data-in="picker" data-k="stay"' + (f.stay !== false ? " checked" : "") + ' style="width:22px;height:22px"></label>' +
        '<div class="muted">If this profile uses Shared device mode, the list is shown every time and this tick is ignored.</div>' +
        '<button type="submit" class="btn pri big block" data-act="unlockGo">Open profile</button>' +
        '<button type="button" class="btn block" data-act="pickCancel">Cancel</button></div></form>';
    }
    h += '<button class="btn block" data-act="addProfile">Add another person</button>';
    if (canCancel) h += '<button class="btn block" data-act="pickerBack">Back</button>';
    h += '<div class="muted" style="margin-top:10px;text-align:center">Arete ' + APP_VERSION + "</div>";
    return h;
  }
  /* create / add form: first name, last name, PIN. Nothing else. */
  h += '<div class="welcome"><h2>' + (list.length ? "Add a person" : "Welcome to Arete") + "</h2>" + (list.length ? "" : '<div class="welcome-sub">Your All-In-One Health App</div>') + "</div>";
  if (pendingLegacy && !list.length) h += '<div class="found-line">Found your earlier workouts — they’ll be added to this profile</div>';
  /* Two forms in one card: contact fields alone (no password), PIN on its own.
     The Create button is a submit button for the contact form. */
  h += '<div class="card">' +
    '<form id="welcomeContact" class="id-form" action="#" method="post" autocomplete="on" data-submit="createProfile">' +
    srLabel("given-name", "First name") + nameField("picker", "first", f.first, { auto: "given-name", id: "given-name", ph: "First name", aria: "First name" }) +
    srLabel("family-name", "Last name") + nameField("picker", "last", f.last, { auto: "family-name", id: "family-name", ph: "Last name", aria: "Last name", style: "margin-top:8px" }) +
    "</form>" +
    '<form id="welcomePin" class="id-form" action="#" method="post" autocomplete="off" data-submit="createProfile" style="margin-top:8px">' +
    srLabel("welcome-pin", "6-digit PIN") + pinField("picker", "pin", f.pin, { auto: "off", name: "pin", id: "welcome-pin", mask: true }) +
    "</form></div>";
  h += '<label class="toggle stay-tick" style="width:100%"><span class="grow">Stay on this profile</span><input type="checkbox" data-in="picker" data-k="stay"' + (f.stay !== false ? " checked" : "") + ' style="width:22px;height:22px"></label>';
  h += '<button type="submit" form="welcomeContact" class="btn pri big block" data-act="createProfile">Create profile</button>';
  h += '<button type="button" class="btn block" data-act="importForNew">I have a backup to import</button>';
  if (list.length) h += '<button type="button" class="btn block" data-act="pickCancel">Cancel</button>';
  h += '<div class="muted" style="margin-top:10px;text-align:center">Arete ' + APP_VERSION + "</div></form>";
  return h;
}

function slimNudge(kind, label) {
  return '<div class="nudge-slim" data-nudge="' + kind + '">' +
    '<button type="button" class="nudge-go" data-act="' + (kind === "install" ? "openInstall" : "openBackup") + '"><span class="grow">' + esc(label) + '</span><span class="nudge-chev" aria-hidden="true">›</span></button>' +
    '<button type="button" class="nudge-x" data-act="dismissNudge" data-k="' + kind + '" aria-label="Dismiss">×</button>' +
    "</div>";
}
function nudgeCards() {
  let h = "";
  const s = db.settings || {};
  if (feat("nudgeInstall") && !isStandalone() && !s.installNudgeDismissed) {
    h += slimNudge("install", "Add Arete to your Home Screen");
  }
  if (feat("nudgeBackup") && hasRealData() && !s.lastBackup && !s.backupNudgeDismissed) {
    h += slimNudge("backup", "Back up this profile");
  }
  return h;
}
function vInstall() {
  return '<div class="card"><div class="h3">Add Arete to your Home Screen</div>' +
    "<div>Installing MOT Arete from the browser means it opens like an app, works offline, and is harder for the browser to clear than a Safari tab.</div></div>" +
    '<div class="card"><div class="h3">iPhone or iPad</div><div>In <b>Safari</b> tap Share (□↑), then <b>Add to Home Screen</b>, then Add.</div></div>' +
    '<div class="card"><div class="h3">Mac</div><div>In <b>Safari</b> choose File, then <b>Add to Dock</b>.</div></div>' +
    '<button class="btn block" data-act="home">Back to home</button>';
}
function vBackupHelp() {
  return '<div class="card"><div class="h3">Back up this profile</div>' +
    "<div>Your data lives only on this device. Make a backup file and keep it somewhere safe (AirDrop or Save to Files). You can import it later on this device or another one.</div>" +
    '<button class="btn pri big block" data-act="exportJSON">Back up now</button></div>' +
    '<button class="btn block" data-act="home">Back to home</button>';
}

function vHome() {
  const s = db.settings, q = feat("stoic") !== false && s.stoic !== false ? quoteFor(dayIndex()) : null;
  const meName = homeFirstName() || "Me", shared = feat("sharedDevice");
  let h = '<div class="home-head">' + markSVG(84) +
    '<div class="home-brand">' + esc(titleCaseLine(HOME_LINE)) + "</div></div>";
  if (q) h += '<div class="card quote"><blockquote>“' + niceQ(q.t) + '”</blockquote><div class="q-by">' + esc(q.a) + '</div><div class="q-src">' + esc(q.s) + '</div><div class="muted q-tr">Translation: ' + esc(q.tr) + "</div></div>";
  if (db.active) h += '<button class="btn block left resume" data-act="go" data-v="workout">' + icon("workout") + '<span class="grow">Workout in progress: ' + esc(db.active.name) + '</span><span>Resume ›</span></button>';
  /* the full-width Me tile, titled with the first name */
  h += '<div class="me-wrap"><button class="tile tile-me" data-act="go" data-v="me">' + icon("me", "tile-i") +
    '<span class="tile-txt"><span class="tile-n">' + esc(meName) + '</span><span class="tile-b">Profile and Stats</span></span></button>' +
    (shared ? '<button type="button" class="me-switch" data-act="switchProfile" aria-label="Switch profile">Switch</button>' : "") + "</div>";
  h += '<div class="tiles">' + homeSections().map((x) => '<button class="tile' + (x.live ? "" : " soon") + '" data-act="go" data-v="' + x.id + '">' + icon(x.id, "tile-i") +
    '<span class="tile-n">' + x.name + '</span><span class="tile-b">' + (x.live ? esc(x.blurb) : "Coming soon") + "</span></button>").join("") + "</div>";
  h += '<div class="home-nudges">' + nudgeCards() + "</div>";
  h += '<div class="muted" style="text-align:center;margin-top:14px">Your data stays on this device. No sign-in, no tracking.</div>';
  return h;
}

const ACTIVITY = [["", "Skip"], ["sedentary", "Sedentary"], ["light", "Light"], ["moderate", "Moderate"], ["active", "Active"], ["very", "Very active"]];
const GOALS = [["", "Skip"], ["strength", "Strength"], ["fat-loss", "Fat loss"], ["longevity", "Longevity"]];

function fieldReason(label, key, input, reason) {
  return '<label class="muted" style="display:block;margin-top:10px">' + label + input + "</label><div class=\"reason\">" + reason + "</div>";
}

function vProfile() {
  const p = db.profile || defaultProfile();
  const age = ageYears(p.dob);
  const hint = z2Hint();
  const bmi = bmiOf(p);
  let h = '<div class="card"><div class="h3">Profile</div>';
  h += '<label class="muted">Name<input class="f" data-in="prof" data-k="name" value="' + esc(p.name || "") + '"></label>';
  h += '<div style="margin-top:8px">' + dobField("prof", "dob", p.dob || "") + "</div>";
  h += '<div class="muted" style="margin-top:6px">' + DOB_HINT + " " + (age != null ? "Age: <b>" + age + "</b>." : "Age is worked out from this.") + "</div>";
  h += fieldReason("Height (cm)", "height",
    '<input class="f" inputmode="decimal" data-in="prof" data-k="height" value="' + fN(p.height) + '">',
    "Used with your weight if you want a BMI figure, and for future body stats. You can skip this.");
  h += fieldReason("Weight (kg)", "weight",
    '<input class="f" inputmode="decimal" data-in="prof" data-k="weight" value="' + fN(p.weight) + '">',
    "A starting weight for your records. You can skip this and log weight later under Stats.");
  h += fieldReason("Goal weight (kg)", "goalWeight",
    '<input class="f" inputmode="decimal" data-in="prof" data-k="goalWeight" value="' + fN(p.goalWeight) + '">',
    "Used for the weekly snapshot at the top of this screen. You can skip this.");
  h += fieldReason("Waist (cm)", "waist",
    '<input class="f" inputmode="decimal" data-in="prof" data-k="waist" value="' + fN(p.waist) + '">',
    "A simple waist measurement you can track over time. You can skip this.");
  h += fieldReason("Resting heart rate (bpm)", "rhr",
    '<input class="f" inputmode="numeric" data-in="prof" data-k="rhr" value="' + fN(p.rhr) + '">',
    "Used with your age to suggest a Zone 2 heart-rate range. You can skip this.");
  h += '<label class="muted" style="display:block;margin-top:10px">Activity level<select class="f" data-in="prof" data-k="activity">' +
    ACTIVITY.map(([v, l]) => '<option value="' + v + '"' + (p.activity === v ? " selected" : "") + ">" + l + "</option>").join("") + "</select></label>" +
    '<div class="reason">Helps describe how much you move day to day. You can skip this.</div>';
  h += '<label class="muted" style="display:block;margin-top:10px">Goal<select class="f" data-in="prof" data-k="goal">' +
    GOALS.map(([v, l]) => '<option value="' + v + '"' + (p.goal === v ? " selected" : "") + ">" + l + "</option>").join("") + "</select></label>" +
    '<div class="reason">So Stats and, later, other sections can follow what you are aiming for. You can skip this.</div>';
  if (bmi) h += '<div class="muted" style="margin-top:10px">BMI from the height and weight you entered: <b>' + bmi + "</b>. This is only a rough figure from those two numbers.</div>";
  h += "</div>";
  h += vDemoCoachCard();
  h += vMedication();
  if (hint) {
    h += '<div class="card"><div class="h3">Zone 2 hint</div><div>Based on ' + esc(hint.method) + ", a typical Zone 2 range is <b>" + hint.lo + "–" + hint.hi + " bpm</b> (estimated maximum " + hint.hrMax + " bpm). The talk test still decides Zone 2: you should be able to speak in full sentences.</div>" +
      '<button class="btn sm block" data-act="useZ2Hint" style="margin-top:8px">Use this range</button>' +
      '<div class="muted" style="margin-top:6px">This does not change your range until you tap the button. The estimate uses age and, if you entered one, resting heart rate only.</div></div>';
  }
  return h;
}

function vMe() {
  return (feat("weeklySnapshot") !== false ? weeklySnapshot() : "") + vProfile() + '<div class="h3 me-stats-h">Stats</div>' + vStats();
}

function vSettingsHome() {
  const s = db.settings, standalone = isStandalone();
  const daysSince = s.lastBackup ? Math.floor((Date.now() - s.lastBackup) / 864e5) : null;
  let h = "";
  if (!standalone && feat("nudgeInstall") !== false) h += '<div class="card" style="border-color:var(--acc)"><div class="h3">📲 Install as an app</div><div style="font-size:15px"><b>iPhone:</b> in Safari tap Share (□↑) › <b>Add to Home Screen</b> › Add.<br><b>iMac:</b> in Safari choose File › <b>Add to Dock</b>.<br><span class="muted">Then it opens full-screen, works offline and needs no sign-in.</span></div></div>';
  h += '<div class="card"><div class="h3">This profile</div>' +
    '<button class="btn block left" data-act="switchProfile"><span class="grow">Switch profile</span><span>›</span></button>' +
    '<button class="btn block left" data-act="logOut"><span class="grow">Log out of this profile</span><span>›</span></button>' +
    '<div class="muted">Switch keeps this profile ready if “Stay on this profile” is on. Log out always shows the profile list next time.</div></div>';
  h += vDemoCoachCard();
  h += '<div class="card"><button class="btn block left" data-act="setPage" data-v="details"><span class="grow">My Details</span><span>›</span></button>' +
    '<button class="btn block left" data-act="setPage" data-v="account"><span class="grow">Account</span><span>›</span></button>' +
    '<button class="btn block left" data-act="setPage" data-v="features"><span class="grow">Features</span><span>›</span></button></div>';
  h += vMyLists();
  h += '<div class="card"><div class="h3">Backup &amp; iPhone ↔ iMac</div>' +
    '<div class="muted">No cloud account: data lives only on each device, for this profile. ' + (daysSince == null ? "<b>No backup yet.</b>" : "Last backup " + fmtD(s.lastBackup) + (daysSince ? " (" + daysSince + " days ago)" : " (today)") + ".") + "</div>" +
    '<button class="btn pri big block" data-act="exportJSON">⬆ Back up / send to iMac</button>' +
    '<div class="muted" style="margin-top:6px">Opens the share sheet: choose <b>AirDrop</b> to another device, or <b>Save to Files</b>. On the other device open MOT Arete › Settings › Import.</div>' +
    '<button class="btn big block" data-act="importFile">⬇ Import a backup file</button>' +
    '<div class="muted" style="margin-top:6px">Import merges into this profile: nothing is deleted, matching items are updated. Works with MOT Gym and Gym Log Page backups too (jkm-gymlog format).</div>' +
    '<details style="margin-top:10px"><summary>Paste, copy and CSV options</summary>' +
    '<button class="btn block" data-act="copyJSON">Copy backup to clipboard</button>' +
    '<textarea class="f" style="margin-top:8px" data-in="paste" placeholder="Paste a backup JSON">' + esc(ui.paste) + "</textarea>" +
    '<div class="row" style="margin-top:8px"><button class="btn grow" data-act="pasteMerge">Merge in</button><button class="btn grow bad' + (armed("pasterep") ? " armed" : "") + '" data-act="pasteReplace">' + (armed("pasterep") ? "Tap again: replace all" : "Replace all") + "</button></div>" +
    '<div class="row" style="margin-top:8px"><button class="btn sm grow" data-act="exportCSV">Workouts CSV</button><button class="btn sm grow" data-act="exportBodyCSV">Body CSV</button><button class="btn sm grow" data-act="exportBPCSV">BP CSV</button></div></details></div>';
  h += '<div class="card"><div class="h3">On this device</div><div class="muted">' + db.workouts.length + " workouts · " + db.templates.length + " routines · " + db.exercises.filter((e) => e.custom).length + " custom exercises · " + db.body.length + " body entries · " + (db.bp || []).length + " BP readings · " + (db.kit || []).length + " kit items · " + meta.profiles.length + " profile" + (meta.profiles.length === 1 ? "" : "s") + "</div>" +
    (s.migratedFrom ? '<div class="muted" style="margin-top:4px">Earlier data was copied in for this profile. The old MOT Gym copy, if any, was left untouched.</div>' : "") +
    '<div class="muted" id="persistInfo" style="margin-top:4px"></div>' +
    '<button class="btn block" data-act="checkUpdate">Check for app update</button>' +
    '<button class="btn block bad' + (armed("wipe") ? " armed" : "") + '" data-act="wipe">' + (armed("wipe") ? "Tap again to delete EVERYTHING" : "Delete all data on this device") + "</button>" +
    '<div class="muted" style="margin-top:10px">MOT Arete ' + APP_VERSION + " · offline · no sign-in · no tracking</div></div>";
  return h;
}

function vMyDetails() {
  const p = db.profile || defaultProfile();
  return '<div class="card"><div class="h3">My Details</div><div class="muted">Optional, and stored only on this device for this profile. Nothing is sent anywhere.</div>' +
    '<form class="id-form" action="#" method="post" autocomplete="on">' +
    '<label class="muted" for="given-name" style="display:block;margin-top:8px">First name' + nameField("prof", "firstName", p.firstName, { auto: "given-name", id: "given-name" }) + "</label>" +
    '<label class="muted" for="family-name" style="display:block;margin-top:8px">Last name' + nameField("prof", "lastName", p.lastName, { auto: "family-name", id: "family-name" }) + "</label>" +
    '<label class="muted" for="tel" style="display:block;margin-top:8px">Phone' + nameField("prof", "phone", p.phone, { type: "tel", auto: "tel", name: "tel", id: "tel" }) + "</label>" +
    '<label class="muted" for="email" style="display:block;margin-top:8px">Email' + nameField("prof", "email", p.email, { type: "email", auto: "email", name: "email", id: "email" }) + "</label></form></div>";
}

function vAccount() {
  const p = db.profile || defaultProfile();
  const hasPin = !!(p.pin && p.pin.hash), hasAdmin = !!(meta.adminPin && meta.adminPin.hash);
  const pin = (k, label, auto, name) => '<label class="muted" style="display:block;margin-top:8px">' + label + pinField("secForm", k, "", { auto: auto || "off", name: name, aria: label }) + "</label>";
  let h = '<div class="card"><div class="h3">PIN</div>' +
    "<div>" + (hasPin ? "This profile opens with the 6-digit PIN you chose." : "This profile opens with your date of birth as six digits (ddmmyy) until you choose a PIN.") + " A PIN is stored only as a salted SHA-256 hash on this device. The digits themselves are never saved.</div></div>";
  h += '<form class="id-form" action="#" method="post" autocomplete="off"><div class="card"><div class="h3">Change PIN</div>' + pin("current", "Current PIN", "off", "current-pin") + pin("next", "New 6-digit PIN", "new-password", "new-password") + pin("next2", "Confirm new PIN", "new-password", "new-password-confirm") +
    '<button type="button" class="btn pri block" data-act="changeCode" style="margin-top:10px">Save new PIN</button></div></form>';
  h += '<form class="id-form" action="#" method="post" autocomplete="off"><div class="card"><div class="h3">Reset PIN</div>' +
    "<div>Sets this profile’s PIN back to its date of birth (ddmmyy). This needs the device admin PIN, not the profile PIN.</div>" +
    (p.dob ? "" : '<div class="muted" style="margin-top:6px">Add a date of birth under Me › Profile first, so there is something to reset to.</div>') +
    pin("admin", "Device admin PIN", "off", "admin-pin") + '<button type="button" class="btn block" data-act="resetCode" style="margin-top:10px">Reset PIN to date of birth</button></div></form>';
  h += '<form class="id-form" action="#" method="post" autocomplete="off"><div class="card"><div class="h3">Admin PIN</div>' +
    "<div>" + (hasAdmin ? "Used only to reset a profile PIN on this device. Stored as a salted hash." : "Not set yet. Choose one now: it is needed to reset a PIN on this device. Stored as a salted hash, never as the digits.") + "</div>" +
    (hasAdmin ? pin("adminCur", "Current admin PIN", "off", "admin-pin-current") : "") + pin("adminNew", hasAdmin ? "New 6-digit admin PIN" : "6-digit admin PIN", "new-password", "new-admin-pin") + pin("adminNew2", "Confirm admin PIN", "new-password", "new-admin-pin-confirm") +
    '<button type="button" class="btn block" data-act="changeAdmin" style="margin-top:10px">' + (hasAdmin ? "Save admin PIN" : "Set admin PIN") + "</button></div></form>";
  /* TODO(Phase 2): email-based self-reset needs a server. See README “Phase 2: cloud accounts”. Do not wire this to a mail sender. */
  h += '<div class="card"><div class="h3">Reset by email</div><div class="muted">Not available yet: it would need a server, and this build stays on your device.</div>' +
    '<button class="btn block" data-act="emailResetStub" disabled>Reset by email (not available)</button>' +
    '<div class="muted" style="margin-top:6px">TODO (Phase 2): only after a cloud account layer exists. See the README.</div></div>';
  return h;
}

function vFeatures() {
  let h = '<div class="card"><div class="h3">Features</div><div class="muted">These switches apply only to this profile, on this device. Adding a new row to the feature list in the app code is enough to show another switch here.</div></div>';
  FEATURES.forEach((f) => {
    const isOn = !!feat(f.id);
    h += '<div class="card" style="padding:4px 14px"><button class="toggle" style="width:100%;background:none;border:0;padding:0;text-align:left" data-act="featToggle" data-k="' + f.id + '"><span class="grow">' + esc(f.label) + "</span>" + sw(isOn) + "</button>" +
      '<div class="muted" style="padding:4px 0 10px">' + esc(f.blurb) + "</div>";
    if (f.extra && isOn) {
      const x = f.extra;
      h += '<label class="muted" style="display:block;padding-bottom:10px">' + esc(x.label) + '<input class="f" inputmode="numeric" data-in="featNum" data-k="' + x.id + '" value="' + esc(featNum(x.id, x.def)) + '"></label>';
    }
    h += "</div>";
  });
  return h;
}

function vDemoCoachCard() {
  return '<div class="card"><div class="h3">Demo coach</div>' +
    '<div class="muted" style="margin-bottom:8px">Choose who demonstrates the moves. Tina is the default. If Karl is selected and his clip is not ready yet, Tina’s clip plays instead.</div>' +
    demoCoachPickerHtml(false) + "</div>";
}

function vSettings() {
  const page = ui.setPage;
  if (page === "details") return vMyDetails();
  if (page === "account") return vAccount();
  if (page === "features") return vFeatures();
  return vSettingsHome();
}


/* =====================================================================
   LIBRARIES (v1.2.0): Equipment, Workouts and Stretching
   ---------------------------------------------------------------------
   Each section has a master Library (everything) and a per-profile "My"
   list picked from it with on/off switches, kept in db.my:
     db.my.workouts[id]   routines        (db.templates + the starter routines)
     db.my.equipment[id]  kit             (db.kit)
     db.my.stretching[id] routines + moves (db.stretchRoutines, db.stretches)
   Exercises, stretches and routines carry kit tags (needs: [equipment ids]).
   "Only what I can do" (Features, on by default) hides anything that needs
   kit that is not switched on in My Equipment. Bodyweight is always on.
   ===================================================================== */
const EQ_BODY = "eq-bodyweight";
const EQ_CATS = ["Bodyweight", "Bars", "Plates", "Dumbbells", "Kettlebells", "Benches", "Racks & machines", "Cables & attachments", "Bands & suspension", "Conditioning", "Cardio", "Floor & mats", "Recovery", "Trackers"];
/* Master Equipment Library. Generic names only: no private or branded inventory. Each row is [id, name, category, notes]. */
const EQ_SEED = [
  [EQ_BODY, "Bodyweight", "Bodyweight", "Always available: exercises that need no kit."],
  ["eq-barbell", "Barbell", "Bars", "Olympic or standard barbell, including a 20 kg Olympic needle or bearing bar."],
  ["eq-camber", "Cambered bar", "Bars", ""],
  ["eq-ezbar", "EZ bar", "Bars", "Including a 12 kg Olympic EZ bar."],
  ["eq-ssb", "Safety squat bar", "Bars", ""],
  ["eq-swiss", "Swiss / multi-grip bar", "Bars", ""],
  ["eq-techbar", "Technique bar", "Bars", "A lighter bar for learning the lifts."],
  ["eq-trapbar", "Trap bar / hex bar", "Bars", "Including a half hex bar, about 35 kg empty."],
  ["eq-bumpers", "Bumper plates", "Plates", "Open to pick each weight."],
  ["eq-bumpers-2", "Bumper plates (second set)", "Plates", "A second, separate lot of bumper plates. Open to pick each weight."],
  ["eq-fracplates", "Fractional plates", "Plates", "Change plates under 1.25 kg. Open to pick each weight."],
  ["eq-plates", "Olympic plates", "Plates", "Iron or rubber-coated discs. Open to pick each weight."],
  ["eq-adj-db", "Adjustable dumbbells", "Dumbbells", ""],
  ["eq-dumbbells", "Dumbbells", "Dumbbells", "Fixed-weight pairs."],
  ["eq-dbrack", "Dumbbell rack", "Dumbbells", "Including a vertical rack."],
  ["eq-kettlebell", "Kettlebells", "Kettlebells", "Including competition bells."],
  ["eq-bench", "Bench", "Benches", "Flat or adjustable."],
  ["eq-bench-fid", "Adjustable bench", "Benches", "FID: flat, incline and decline."],
  ["eq-hipthrust", "Hip-thrust bench", "Benches", "About 30 × 25 × 60 cm."],
  ["eq-preacher", "Preacher bench", "Benches", ""],
  ["eq-abductor", "Hip abductor machine", "Racks & machines", ""],
  ["eq-adductor", "Hip adductor machine", "Racks & machines", ""],
  ["eq-assist", "Assisted pull-up / dip machine", "Racks & machines", ""],
  ["eq-calf-seated", "Seated calf machine", "Racks & machines", ""],
  ["eq-calf-standing", "Standing calf machine", "Racks & machines", ""],
  ["eq-chestpress", "Chest press machine", "Racks & machines", ""],
  ["eq-dipbars", "Dip bars", "Racks & machines", ""],
  ["eq-ghd", "GHD / hyperextension", "Racks & machines", "A Roman chair, GHD or hyper bench, including a leg-developer attachment."],
  ["eq-reverse-hyper", "Reverse hyper / back extension (combo)", "Racks & machines", "A combo unit for reverse hypers and back extensions."],
  ["eq-hacksquat", "Hack squat", "Racks & machines", ""],
  ["eq-legcurl", "Leg curl machine", "Racks & machines", "Lying or seated."],
  ["eq-legext", "Leg extension machine", "Racks & machines", ""],
  ["eq-legpress", "Leg press machine", "Racks & machines", ""],
  ["eq-machine", "Selectorised machine", "Racks & machines", "Any pin-loaded machine not listed separately."],
  ["eq-pecdeck", "Pec deck", "Racks & machines", ""],
  ["eq-pullup", "Pull-up bar", "Racks & machines", "Also used for hangs and inverted rows."],
  ["eq-rack", "Power rack / cage", "Racks & machines", ""],
  ["eq-shoulderpress", "Shoulder press machine", "Racks & machines", ""],
  ["eq-smith", "Smith machine", "Racks & machines", ""],
  ["eq-smith-cage", "Smith machine half cage with dual cables", "Racks & machines", "A Smith half cage with a cable stack, lat pulldown and low row."],
  ["eq-squatrack", "Squat rack / half rack", "Racks & machines", ""],
  ["eq-tbar", "T-bar row", "Racks & machines", ""],
  ["eq-abcrunch", "Ab crunch harness", "Cables & attachments", "A kneeling or cable crunch attachment."],
  ["eq-abcrunch-kneeling", "Kneeling ab crunch machine", "Cables & attachments", "A padded kneeling crunch or twist attachment for a cable."],
  ["eq-anklecuff", "Ankle cuff", "Cables & attachments", ""],
  ["eq-cable", "Cable station", "Cables & attachments", "A cable column, stack or functional trainer."],
  ["eq-dhandle", "D-handle", "Cables & attachments", ""],
  ["eq-landmine", "Landmine", "Cables & attachments", "Including a stand-alone landmine base."],
  ["eq-latbar", "Lat pulldown bar", "Cables & attachments", ""],
  ["eq-latpulldown", "Lat pulldown", "Cables & attachments", "A dedicated lat pulldown station."],
  ["eq-lowrow", "Seated / low row", "Cables & attachments", "A dedicated low-row station."],
  ["eq-rope", "Tricep / cable ropes", "Cables & attachments", "Open to pick each length: 35 cm single-ended, 70 cm or 90 cm double-ended, or a longer rope."],
  ["eq-ropelong", "Long rope attachment", "Cables & attachments", "A longer cable rope, about 90 cm or more."],
  ["eq-straightbar", "Straight bar attachment", "Cables & attachments", ""],
  ["eq-vhandle", "V-handle", "Cables & attachments", "A close-grip or narrow V attachment."],
  ["eq-dooranchor", "Door anchor", "Bands & suspension", ""],
  ["eq-glutband", "Glute / mini band", "Bands & suspension", "Open to pick light, medium or heavy."],
  ["eq-rings", "Gymnastic rings", "Bands & suspension", ""],
  ["eq-band", "Resistance band", "Bands & suspension", "Power bands and tubing. Open to pick each size."],
  ["eq-trx", "Suspension trainer", "Bands & suspension", "Straps for rows, presses and holds."],
  ["eq-ceiling", "Ceiling mount / hook", "Bands & suspension", "For a suspension trainer or rings."],
  ["eq-bandhanger", "Band storage hanger", "Bands & suspension", "A rack or hanger for storing bands."],
  ["eq-abwheel", "Ab wheel", "Conditioning", "Including a thick knee-pad mat."],
  ["eq-battlerope", "Battle / flow ropes", "Conditioning", ""],
  ["eq-medball", "Medicine ball", "Conditioning", ""],
  ["eq-plyobox", "Plyo box", "Conditioning", ""],
  ["eq-punch", "Punch bag / dummy", "Conditioning", ""],
  ["eq-reflex", "Reflex ball", "Conditioning", ""],
  ["eq-sandbag", "Sandbag", "Conditioning", ""],
  ["eq-skiprope", "Skipping rope", "Conditioning", ""],
  ["eq-sledge", "Sledgehammer and tyre", "Conditioning", ""],
  ["eq-sliders", "Sliders", "Conditioning", ""],
  ["eq-wallball", "Wall ball", "Conditioning", ""],
  ["eq-airbike", "Air bike", "Cardio", "A fan bike."],
  ["eq-crosstrainer", "Cross-trainer", "Cardio", "Elliptical."],
  ["eq-exbike", "Exercise bike", "Cardio", ""],
  ["eq-rower", "Rower", "Cardio", ""],
  ["eq-skierg", "SkiErg", "Cardio", ""],
  ["eq-stair", "Stair climber", "Cardio", ""],
  ["eq-treadmill", "Treadmill", "Cardio", ""],
  ["eq-mat", "Mat", "Floor & mats", "Floor work. Including a 6 mm yoga mat, about 183 × 61 cm."],
  ["eq-crashmat", "Folding gym mat", "Floor & mats", "A thicker crash or folding mat."],
  ["eq-yogablock", "Yoga block", "Floor & mats", ""],
  ["eq-kneepad", "Knee pad", "Floor & mats", "A thick pad for ab-wheel or floor work, not a full gym mat."],
  ["eq-foamroller", "Foam roller", "Recovery", ""],
  ["eq-massageballs", "Massage balls", "Recovery", "Trigger-point or spiky balls. Open to pick each type and size."],
  ["eq-massagestick", "Massage stick", "Recovery", "A roller stick, not a foam roller."],
  ["eq-massagegun", "Massage gun", "Recovery", ""],
  ["eq-strap", "Stretch strap", "Recovery", ""],
  ["eq-activityband", "Activity band", "Trackers", ""],
  ["eq-bpmonitor", "Blood-pressure monitor", "Trackers", ""],
  ["eq-gymtimer", "Gym timer", "Trackers", "An interval or gym clock."],
  ["eq-hrstrap", "Heart-rate strap", "Trackers", ""],
  ["eq-scale", "Smart scale", "Trackers", ""],
  ["eq-smartring", "Smart ring", "Trackers", ""]
];
function seedKit() { return EQ_SEED.map(([id, name, cat, notes]) => ({ id, name, kind: cat, cat, notes, exIds: [], custom: false })); }

/* Generic stock layer under a library item. The same shape can later hold
   plates, bumpers or bands; only dumbbells (fixed), adjustable dumbbells
   (a min–max range) and kettlebells use it in this version. Public ladders
   are generic and start off. */
const EQ_STOCK = {
  "eq-dumbbells": { type: "weights", unit: "pair", label: "Dumbbell", noun: "weight", ladder: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 12.5, 15, 17.5, 20, 22.5, 25, 27.5, 30, 32.5, 35, 37.5, 40, 42.5, 45, 47.5, 50] },
  "eq-adj-db": { type: "range", unit: "pair", min: 2.5, max: 24 },
  "eq-kettlebell": { type: "weights", unit: "single", label: "Kettlebell", noun: "weight", ladder: [4, 6, 8, 10, 12, 14, 16, 18, 20, 24, 28, 32, 36, 40, 48] },
  "eq-plates": { type: "weights", unit: "pair", label: "Olympic plate", noun: "plate", ladder: [1.25, 2.5, 5, 10, 15, 20, 25] },
  "eq-bumpers": { type: "weights", unit: "pair", label: "Bumper plate", noun: "plate", ladder: [5, 10, 15, 20, 25] },
  "eq-bumpers-2": { type: "weights", unit: "pair", label: "Bumper plate", noun: "plate", ladder: [5, 10, 15, 20, 25] },
  "eq-fracplates": { type: "weights", unit: "pair", label: "Fractional plate", noun: "plate", ladder: [0.25, 0.5, 0.75, 1] },
  "eq-band": { type: "list", unit: "single", noun: "band", addPlaceholder: "Add a band size or name", items: [
    { id: "13mm", label: "Power band 13 mm (2–16 kg)" },
    { id: "22mm", label: "Power band 22 mm (4–23 kg)" },
    { id: "32mm", label: "Power band 32 mm (11–36 kg)" },
    { id: "44mm", label: "Power band 44 mm (23–54 kg)" },
    { id: "64mm", label: "Power band 64 mm (27–68 kg)" },
    { id: "83mm", label: "Power band 83 mm (32–79 kg)" }
  ] },
  "eq-glutband": { type: "list", unit: "single", noun: "band", addPlaceholder: "Add a glute band", items: [
    { id: "light", label: "Glute band, light" },
    { id: "medium", label: "Glute band, medium" },
    { id: "heavy", label: "Glute band, heavy" }
  ] },
  "eq-rope": { type: "list", unit: "single", units: ["single", "double"], noun: "rope", addPlaceholder: "Add a rope length", items: [
    { id: "35", label: "Tricep rope 35 cm", unit: "single" },
    { id: "70", label: "Tricep rope 70 cm", unit: "double" },
    { id: "90", label: "Tricep rope 90 cm", unit: "double" }
  ] },
  "eq-massageballs": { type: "list", unit: "single", noun: "item", addPlaceholder: "Add a ball type or size", items: [
    { id: "trigger", label: "Trigger-point massage balls" },
    { id: "spiky-6", label: "Spiky massage ball 6 cm" },
    { id: "spiky-8", label: "Spiky massage ball 8 cm" },
    { id: "spiky-10", label: "Spiky massage ball 10 cm" }
  ] }
};
function eqStockSpec(id) { return EQ_STOCK[id] || null; }
function kgKey(kg) { const n = Number(kg); return isFinite(n) ? String(n) : ""; }
function stockBag(id) {
  const s = db && db.my && db.my.stock && db.my.stock[id];
  return s && typeof s === "object" ? s : { items: {}, custom: [], range: {} };
}
function stockEnsure(d, id) {
  d.my = d.my || {};
  d.my.stock = d.my.stock || {};
  if (!d.my.stock[id] || typeof d.my.stock[id] !== "object") d.my.stock[id] = { items: {}, custom: [], range: {} };
  const b = d.my.stock[id];
  if (!b.items || typeof b.items !== "object") b.items = {};
  if (!Array.isArray(b.custom)) b.custom = [];
  if (!b.range || typeof b.range !== "object") b.range = {};
  return b;
}
function stockUnits(spec, unit) {
  if (spec && spec.units && spec.units.length) return spec.units;
  if (unit === "double") return ["single", "double"];
  return ["pair", "single"];
}
function cycleUnit(cur, units) {
  const u = units && units.length ? units : ["pair", "single"];
  const i = u.indexOf(cur);
  return u[(i < 0 ? 0 : i + 1) % u.length];
}
function unitLabel(u) { return u === "single" ? "Single" : u === "double" ? "Double" : "Pair"; }
function stockRowLabel(spec, r) {
  if (r.label) return r.label;
  return (spec && spec.label ? spec.label : "Weight") + " " + fN(r.kg) + " kg";
}
function stockList(id) {
  const spec = eqStockSpec(id);
  if (!spec || (spec.type !== "weights" && spec.type !== "list")) return [];
  const bag = stockBag(id);
  let rows;
  if (spec.type === "list") {
    rows = (spec.items || []).map((it) => {
      const rec = (bag.items || {})[it.id] || {};
      return { sid: it.id, label: it.label, unit: rec.unit || it.unit || spec.unit, on: !!rec.on, custom: false };
    });
  } else {
    rows = spec.ladder.map((kg) => {
      const rec = (bag.items || {})[kgKey(kg)] || {};
      return { sid: kgKey(kg), kg, unit: rec.unit || spec.unit, on: !!rec.on, custom: false };
    });
  }
  (bag.custom || []).forEach((c) => {
    rows.push({ sid: c.id, kg: c.kg, label: c.label || (c.kg != null ? fN(c.kg) + " kg" : ""), unit: c.unit || spec.unit, on: !!c.on, custom: true, notes: c.notes || "" });
  });
  if (spec.type === "weights") rows.sort((a, b) => (a.kg - b.kg) || String(a.sid).localeCompare(String(b.sid)));
  return rows;
}
function stockOnCount(id) {
  const spec = eqStockSpec(id);
  if (!spec) return { on: 0, total: 0 };
  if (spec.type === "range") {
    const r = stockBag(id).range || {}, min = r.min != null ? r.min : spec.min, max = r.max != null ? r.max : spec.max;
    return { on: r.on ? 1 : 0, total: 1, min, max, unit: r.unit || spec.unit, rangeOn: !!r.on };
  }
  const list = stockList(id);
  return { on: list.filter((x) => x.on).length, total: list.length };
}
function stockNoun(spec, n) {
  const w = (spec && spec.noun) || "weight";
  return n === 1 ? w : (w.charAt(w.length - 1) === "s" ? w : w + "s");
}
function stockSummary(id) {
  const spec = eqStockSpec(id);
  if (!spec) return "";
  const c = stockOnCount(id);
  if (spec.type === "range") {
    if (c.min != null && c.max != null) return (c.rangeOn ? "" : "Range off · ") + fN(c.min) + "–" + fN(c.max) + " kg";
    return "Set a min–max range";
  }
  return c.on + " of " + c.total + " " + stockNoun(spec, c.total);
}
function stockOwnedKg(id) { return stockList(id).filter((x) => x.on && x.kg != null).map((x) => x.kg); }
function ownedWeightSuggestions(ex) {
  const needs = (ex && ex.needs) || [], kg = [];
  ["eq-dumbbells", "eq-kettlebell"].forEach((id) => {
    if (needs.includes(id)) stockOwnedKg(id).forEach((w) => { if (kg.indexOf(w) < 0) kg.push(w); });
  });
  kg.sort((a, b) => a - b);
  return kg;
}
function stockMatchesQ(k, q) {
  if (!q || !eqStockSpec(k.id)) return false;
  const spec = eqStockSpec(k.id);
  if (spec.type === "range") {
    const c = stockOnCount(k.id);
    return (fN(c.min) + "–" + fN(c.max) + " kg").toLowerCase().includes(q);
  }
  return stockList(k.id).some((r) => (stockRowLabel(spec, r) + " " + (r.unit || "")).toLowerCase().includes(q) || (r.kg != null && String(r.kg).includes(q)));
}
function unitBtn(id, sid, unit, extra, spec) {
  const lab = unitLabel(unit);
  return '<button class="btn sm eq-unit" data-act="eqStockUnit" data-id="' + id + '" data-sid="' + esc(sid) + '"' + (extra || "") + ' aria-label="Quantity: ' + lab + '">' + lab + "</button>";
}

/* Works out which kit an exercise needs from its name (only used when the exercise has no tags yet, or when refreshing stock tags). */
function autoNeeds(ex) {
  const n = String(ex.name || "").toLowerCase(), out = [];
  const add = (id) => { if (!out.includes(id)) out.push(id); };
  const is = (re) => re.test(n);
  if (is(/treadmill/)) add("eq-treadmill");
  else if (is(/rowing machine|\brower\b/)) add("eq-rower");
  else if (is(/elliptical|cross-trainer|cross trainer/)) add("eq-crosstrainer");
  else if (is(/stair climber/)) add("eq-stair");
  else if (is(/assault bike|air bike/)) add("eq-airbike");
  else if (is(/cycling \(stationary\)|exercise bike|spin bike/)) add("eq-exbike");
  else if (is(/skierg/)) add("eq-skierg");
  else if (is(/skipping/)) add("eq-skiprope");
  if (is(/smith/)) add("eq-smith");
  if (is(/leg press/)) add("eq-legpress");
  if (is(/hack squat/)) add("eq-hacksquat");
  if (is(/leg extension/)) add("eq-legext");
  if (is(/lying leg curl|seated leg curl/)) add("eq-legcurl");
  if (is(/hip abductor/)) add("eq-abductor");
  if (is(/hip adductor/)) add("eq-adductor");
  if (is(/pec deck|reverse pec deck/)) add("eq-pecdeck");
  if (is(/chest press \(machine\)|incline chest press \(machine\)/)) add("eq-chestpress");
  if (is(/shoulder press \(machine\)/)) add("eq-shoulderpress");
  if (is(/assisted pull up \(machine\)/)) add("eq-assist");
  if (is(/seated row \(machine\)/)) add("eq-machine");
  if (is(/t-bar/)) add("eq-tbar");
  if (is(/back extension|hyperextension|\bghd\b/)) add("eq-ghd");
  if (is(/seated calf/)) add("eq-calf-seated");
  if (is(/trap-bar|trap bar|hex-bar|hex bar|half hex/)) add("eq-trapbar");
  else if (is(/ez bar/)) add("eq-ezbar");
  else if (is(/landmine/)) add("eq-landmine");
  else if (is(/barbell|pendlay|rack pull|hip thrust/) && !is(/machine|smith|dumbbell|cable|kettlebell/)) add("eq-barbell");
  if (is(/dumbbell|farmer/) && !is(/machine/)) add("eq-dumbbells");
  if (is(/kettlebell/)) add("eq-kettlebell");
  if (is(/cable|pushdown|face pull|pulldown|pallof|crossover|glute kickback/)) add("eq-cable");
  if ((is(/rope/) && !is(/skipping|battle/)) || is(/face pull|overhead triceps extension \(cable\)|triceps rope|rope hammer|rope biceps/)) add("eq-rope");
  if (is(/trx/)) add("eq-trx");
  else if (is(/pull up|chin up|dead hang|hanging|inverted row/)) add("eq-pullup");
  if (is(/chest dip|triceps dip/) && !is(/machine/)) add("eq-dipbars");
  if (is(/bench press|incline|decline|chest fly|chest-supported|preacher|concentration|y-t-w|hip thrust|thoracic extension|bulgarian|skull|\(bench\)/)) add("eq-bench");
  if (is(/band|pull-apart/)) add("eq-band");
  if (is(/slider/)) add("eq-sliders");
  if (is(/ab wheel/)) add("eq-abwheel");
  if (is(/close grip bench/)) { add("eq-barbell"); add("eq-bench"); }
  if (is(/cable crunch/)) add("eq-cable");
  else if (is(/\bcrunch\b|sit up|\bplank\b|russian twist/)) add("eq-mat");
  return out;
}
function retagStockNeeds(j) {
  (j.exercises || []).forEach((e) => {
    if (e.custom) return;
    const keep = (e.needs || []).filter((id) => !/^eq-/.test(id));
    e.needs = Array.from(new Set(autoNeeds(e).concat(keep)));
  });
}

/* Tag any exercise that has no kit tags yet (idempotent). Old kit-item links are folded in once. */
function tagExercises(j) {
  (j.exercises || []).forEach((e) => { if (!Array.isArray(e.needs)) e.needs = e.custom && !e.starter && !/^p-/.test(e.id) ? [] : autoNeeds(e); });
}

/* ---------------- starter stretches (original wording) ---------------- */
const STRETCH_AREAS = ["Neck", "Shoulders", "Chest", "Back", "Hips", "Legs", "Full body"];
/* [slug, name, area, seconds, each side?, kit, how-to] */
const STRETCH_SEED = [
  ["chin-tuck-wall", "Chin tuck (wall)", "Neck", 60, false, [], "Stand with your back and head against a wall. Draw your chin straight back with your eyes level. Hold for 3 seconds, release, repeat."],
  ["neck-press-four-ways", "Neck press (four ways)", "Neck", 60, false, [], "Rest a hand on your forehead and press lightly for 5 seconds. Repeat with the hand behind your head, then at each side. Light effort only."],
  ["neck-side-tilt", "Neck side tilt", "Neck", 25, true, [], "Sit tall. Lower one ear towards the same shoulder until the other side of the neck feels a gentle stretch. Keep the far shoulder down."],
  ["neck-turn", "Neck turn", "Neck", 20, true, [], "Slowly turn your head to look over one shoulder. Stop where it feels comfortable, hold, then come back to the middle."],
  ["wall-slide", "Wall slide", "Shoulders", 75, false, [], "Stand with your back, head and arms against a wall, elbows bent. Slide your arms up and down while keeping contact. Stay in a pain-free range."],
  ["band-pull-apart", "Band pull-apart", "Shoulders", 75, false, ["eq-band"], "Hold a light band at chest height with straight arms. Pull it apart by squeezing your shoulder blades together, shoulders down, then return slowly."],
  ["cross-body-shoulder", "Cross-body shoulder stretch", "Shoulders", 30, true, [], "Bring one arm across your chest and hold it with the other. Keep both shoulders level and breathe slowly."],
  ["overhead-triceps", "Overhead triceps stretch", "Shoulders", 20, true, [], "Reach one hand down your back with the elbow pointing up. Ease the elbow back gently with the other hand."],
  ["wrist-flexor", "Wrist flexor stretch", "Shoulders", 20, true, [], "Hold one arm out, palm up. Use the other hand to draw the fingers back gently until you feel the forearm stretch."],
  ["doorway-chest", "Doorway chest stretch", "Chest", 40, false, [], "Rest your forearms on a door frame with elbows at about shoulder height. Step through a little until the chest feels open."],
  ["open-book", "Open book", "Chest", 30, true, ["eq-mat"], "Lie on your side with knees bent and arms together in front. Open the top arm across to the other side, following it with your eyes."],
  ["thoracic-extension-bench", "Thoracic extension (bench)", "Back", 90, false, ["eq-bench"], "Kneel at the end of a bench with your elbows on it. Let your chest sink towards the floor and breathe slowly, hands supporting your head. Try three positions, five breaths each."],
  ["cat-camel", "Cat-camel", "Back", 45, false, ["eq-mat"], "On hands and knees, round your back, then let it dip. Move slowly with your breathing."],
  ["childs-pose", "Child's pose", "Back", 60, false, ["eq-mat"], "Sit back onto your heels with your arms stretched ahead and your forehead down. Breathe into your back."],
  ["thread-the-needle", "Thread the needle", "Back", 30, true, ["eq-mat"], "From hands and knees, slide one arm under your body along the floor, turning your chest. Return and repeat on the same side."],
  ["knee-rock", "Lying knee rock", "Back", 45, false, ["eq-mat"], "On your back, hug both knees in and rock them gently from side to side."],
  ["lying-spinal-twist", "Lying spinal twist", "Back", 40, true, ["eq-mat"], "On your back, let both bent knees fall to one side while your shoulders stay flat on the floor."],
  ["seated-twist", "Seated twist", "Back", 30, true, [], "Sit tall and turn your upper body to one side, using the chair back or your knee for gentle help."],
  ["standing-side-bend", "Standing side bend", "Back", 20, true, [], "Reach one arm overhead and lean away, keeping both feet planted and your hips level."],
  ["kneeling-hip-flexor", "Kneeling hip-flexor stretch", "Hips", 40, true, ["eq-mat"], "Kneel on one knee, tuck your pelvis under and shift forward until the front of the hip lengthens."],
  ["figure-4", "Figure-4 stretch", "Hips", 45, true, ["eq-mat"], "On your back, rest one ankle across the opposite knee, then draw both legs towards you."],
  ["happy-baby", "Happy baby", "Hips", 45, false, ["eq-mat"], "On your back, hold the outsides of your feet with your knees wide and let your hips relax."],
  ["supine-hamstring", "Supine hamstring stretch", "Legs", 40, true, ["eq-mat"], "On your back, lift one leg and hold behind the thigh or with a towel. Straighten it as far as is comfortable."],
  ["standing-quad", "Standing quad stretch", "Legs", 30, true, [], "Hold one ankle behind you with your knees together and stand tall. Use a wall for balance."],
  ["calf-wall", "Calf wall stretch", "Legs", 40, true, [], "Hands on a wall, one foot back with the heel down and the leg straight. Lean in until the calf stretches."],
  ["forward-fold", "Standing forward fold", "Legs", 30, false, [], "Hinge from your hips with soft knees and let your upper body hang. Do not force it."],
  ["overhead-reach", "Overhead reach", "Full body", 20, false, [], "Stand tall, interlace your fingers and reach up as you breathe in. Lower slowly as you breathe out."],
  ["belly-breathing", "Belly breathing (lying)", "Full body", 90, false, ["eq-mat"], "Lie on your back with a hand on your belly. Breathe slowly so the hand rises and falls, with a longer breath out than in."],
  ["hip-rotations", "Hip rotations (deep hip flexion)", "Hips", 40, true, [], "On the floor on your feet and hands, in a deep hip-flexed position. Spin your knees to one side and use the down hand, or the back of the elbow on the floor, to ease a little further into internal rotation. Spin the other way and use the inside of the elbow to ease into external rotation. Five slow reps each way. Stay comfortable and do not force it."],
  ["ql-stretch", "QL stretch", "Back", 30, true, [], "From hands and feet, slide one leg back and drop that hip towards the floor, keeping the arm fairly straight. You should feel a gentle stretch along the side of the lower back. Five slow reps. Do not force it."],
  ["squat-reach", "Squat reach", "Back", 30, true, [], "From a deep squat, brace one arm against the inside of that leg. Turn your chest open and reach the free arm up as high as is comfortable. Five slow reps. This opens the mid-back. Keep the neck easy and stop if it bothers you."],
  ["deep-squat-hamstring", "Deep squat with hamstring stretch", "Legs", 50, false, [], "Sink into a deep squat with your arms out and your chest and head towards the floor, for the mid-back. Then bring your hands in and drive your knees back to stretch the hamstrings. Heels down if you can; if your calves are tight, let the heels rise and work the range over time. Five slow reps. Do not force it."],
  ["hip-flexor-shift", "Hip flexor stretch (lunge shift)", "Hips", 30, true, [], "Step one leg forward. Lean your chest towards the front knee, then shift back and push the hips forward so the front of the back-leg hip lengthens. Five slow reps. Keep it gentle through the lower back."]
];
/* [slug, name, notes, [[move slug, seconds override or 0]...]] */
const STRETCH_ROUTINE_SEED = [
  ["posture-primer", "Posture primer (6 min)", "Straight after Zone 2 on lifting days, or any time you have six minutes.",
    [["chin-tuck-wall", 60], ["neck-press-four-ways", 60], ["wall-slide", 75], ["band-pull-apart", 75], ["thoracic-extension-bench", 90]]],
  ["after-zone-2", "After Zone 2", "Easy holds for the legs and hips once the heart rate is down.",
    [["calf-wall", 0], ["kneeling-hip-flexor", 0], ["supine-hamstring", 0], ["figure-4", 0], ["standing-quad", 0], ["forward-fold", 0]]],
  ["desk-break", "Desk break", "Five minutes between jobs. No kit, no floor.",
    [["neck-side-tilt", 0], ["seated-twist", 0], ["doorway-chest", 0], ["wrist-flexor", 0], ["overhead-reach", 0]]],
  ["wind-down", "Wind-down", "Slow floor work before bed.",
    [["childs-pose", 0], ["knee-rock", 0], ["lying-spinal-twist", 0], ["happy-baby", 0], ["belly-breathing", 0]]],
  ["athlean-x-daily-5", "Athlean-X Daily 5 Exercises 31/05/26", "Five minutes on the floor, no kit. Five slow reps each side (the deep squat is both legs together). Source: https://youtube.com/watch?v=qBpNeNljzM8 (ATHLEAN-X, 31/05/26).",
    [["hip-rotations", 0], ["ql-stretch", 0], ["squat-reach", 0], ["deep-squat-hamstring", 0], ["hip-flexor-shift", 0]]]
];
const stId = (slugName) => "st-" + slugName;
const srId = (slugName) => "sr-" + slugName;
function seedStretches() { return STRETCH_SEED.map(([s, name, area, secs, each, needs, cue]) => ({ id: stId(s), name, area, secs, each: !!each, needs: needs.slice(), cue, custom: false })); }
function seedStretchRoutines() {
  return STRETCH_ROUTINE_SEED.map(([s, name, notes, items]) => ({ id: srId(s), name, notes, custom: false, items: items.map(([m, secs]) => ({ st: stId(m), secs: secs || null })) }));
}
/* No-kit desk routine plus the posture primer are on for everyone to start with. */
function defaultMyStretching() { const o = {}; o[srId("posture-primer")] = true; o[srId("desk-break")] = true; return o; }
const SEED_ID = /^(st|sr|eq|md)-/;
const STARTER_RT = /^prog-/;

/* Fill in anything a loaded/imported profile is missing for the libraries. Old profiles keep everything they had. */
function libMigrate(j, legacy) {
  const oldKit = Array.isArray(j.kit) ? j.kit.slice() : [];
  const haveK = new Set(oldKit.map((k) => k.id));
  j.kit = oldKit;
  /* a kit item you already have under the same name (e.g. "Mat") is kept instead of adding a duplicate starter */
  const alias = {}, nm = (s) => String(s || "").trim().toLowerCase();
  seedKit().forEach((k) => {
    if (haveK.has(k.id)) {
      const cur = oldKit.find((o) => o.id === k.id);
      if (cur && cur.custom === false) { cur.name = k.name; cur.notes = k.notes; cur.cat = k.cat; cur.kind = k.cat; }
      return;
    }
    const twin = oldKit.find((o) => !SEED_ID.test(o.id) && nm(o.name) === nm(k.name));
    if (twin) { alias[k.id] = twin.id; if (!twin.cat) twin.cat = k.cat; } else j.kit.push(k);
  });
  j.kit.forEach((k) => { if (k.custom === undefined) k.custom = !SEED_ID.test(k.id); if (!Array.isArray(k.exIds)) k.exIds = []; if (!k.cat) k.cat = (k.kind && EQ_CATS.indexOf(k.kind) >= 0) ? k.kind : "Conditioning"; });
  if (!Array.isArray(j.stretches)) j.stretches = [];
  if (!Array.isArray(j.stretchRoutines)) j.stretchRoutines = [];
  if (!Array.isArray(j.stretchLog)) j.stretchLog = [];
  if (!Array.isArray(j.breathLog)) j.breathLog = [];
  if (!Array.isArray(j.sits)) j.sits = [];
  if (!Array.isArray(j.meditateLog)) j.meditateLog = [];
  if (!Array.isArray(j.sleepLog)) j.sleepLog = [];
  const haveS = new Set(j.stretches.map((x) => x.id)); seedStretches().forEach((x) => { if (!haveS.has(x.id)) j.stretches.push(x); });
  const haveSit = new Set((j.sits || []).map((x) => x.id)); seedSits().forEach((x) => { if (!haveSit.has(x.id)) j.sits.push(x); });
  const haveR = new Set(j.stretchRoutines.map((x) => x.id)); seedStretchRoutines().forEach((x) => { if (!haveR.has(x.id)) j.stretchRoutines.push(x); });
  if (!j.my || typeof j.my !== "object") j.my = {};
  ["workouts", "equipment", "stretching", "sits", "exercises"].forEach((k) => { if (!j.my[k] || typeof j.my[k] !== "object") j.my[k] = {}; });
  if (!j.my.stock || typeof j.my.stock !== "object") j.my.stock = {};
  if (!Object.keys(j.my.sits).length) j.my.sits = defaultMySits();
  progExercisesInto(j);
  const before = new Set((j.exercises || []).filter((e) => Array.isArray(e.needs)).map((e) => e.id));
  tagExercises(j);
  if (Object.keys(alias).length) {
    const fix = (arr) => Array.from(new Set((arr || []).map((n) => alias[n] || n)));
    j.exercises.forEach((e) => { if (Array.isArray(e.needs)) e.needs = fix(e.needs); });
    j.stretches.forEach((s) => { if (Array.isArray(s.needs)) s.needs = fix(s.needs); });
  }
  /* v1.3.4: refresh stock exercise kit tags to the expanded library, keep any custom links. Skip v1.1.x (legacy) so old rope/mat links stay as they were. */
  if (!legacy && (j.settings.libV || 0) < 3) retagStockNeeds(j);
  if (legacy) {
    /* A profile from v1.1.x: keep every routine visible and fold the old kit links into the new tags. */
    oldKit.filter((k) => !SEED_ID.test(k.id)).forEach((k) => {
      (k.exIds || []).forEach((id) => {
        const e = j.exercises.find((x) => x.id === id); if (!e || before.has(e.id)) return;
        if (!e.needs.includes(k.id)) e.needs.push(k.id);
        const gen = /rope/i.test(k.name) ? "eq-rope" : /\bmat\b/i.test(k.name) ? "eq-mat" : null;
        if (gen) e.needs = e.needs.filter((n) => n !== gen);
      });
    });
    j.templates.forEach((t) => { j.my.workouts[t.id] = t.id !== "prog-primer"; });
    oldKit.forEach((k) => { j.my.equipment[k.id] = true; });
    /* kit you have already used in workouts or routines stays switched on, so nothing disappears after the update */
    const used = new Set();
    const note = (id) => { const e = j.exercises.find((x) => x.id === id); if (e) (e.needs || []).forEach((n) => used.add(n)); };
    j.workouts.forEach((w) => (w.exercises || []).forEach((we) => note(we.exId)));
    j.templates.forEach((t) => (t.exercises || []).forEach((we) => note(we.exId)));
    used.forEach((id) => { if (j.my.equipment[id] === undefined) j.my.equipment[id] = true; });
    j.my.stretching = Object.assign(defaultMyStretching(), j.my.stretching);
  } else if (!Object.keys(j.my.stretching).length) {
    j.my.stretching = defaultMyStretching();
  }
}

/* Exercises you already use stay in My Exercises: logged, in any routine, in a workout in progress, or your own. Runs once, when a profile first loads from before the Exercise Library (libV 6). */
function exInUse(j) {
  const s = new Set(), add = (we) => { if (we && we.exId) s.add(we.exId); };
  (j.workouts || []).forEach((w) => (w.exercises || []).forEach(add));
  (j.templates || []).forEach((tp) => (tp.exercises || []).forEach(add));
  if (j.active && j.active.exercises) j.active.exercises.forEach(add);
  (j.exercises || []).forEach((e) => { if (e.custom || !EX_SEED_ID.test(String(e.id))) s.add(e.id); });
  return s;
}
function exMigrate(j, oldV) {
  if (!j.my || typeof j.my !== "object") j.my = {};
  if (!j.my.exercises || typeof j.my.exercises !== "object") j.my.exercises = {};
  (j.exercises || []).forEach((e) => { if (!e.cat && !e.custom && EX_SEED_ID.test(String(e.id))) e.cat = EXLIB_CAT[e.id] || exAutoCat(e); });
  if (oldV < 6) exInUse(j).forEach((id) => { if (j.my.exercises[id] === undefined) j.my.exercises[id] = true; });
}

/* ---------------- My lists: switches, kit rules, filters ---------------- */
function myOn(kind, id) {
  const m = (db.my && db.my[kind]) || {};
  if (m[id] !== undefined) return !!m[id];
  if (kind === "equipment") return id === EQ_BODY;
  if (kind === "exercises") return !EX_SEED_ID.test(String(id));
  if (kind === "workouts") return !STARTER_RT.test(String(id));
  return !SEED_ID.test(String(id));
}
const onlyKit = () => feat("onlyMyKit") !== false;
/* A combined unit covers the single items it contains, so a Smith half cage with cables also counts as a Smith machine, a cable station, a lat pulldown, a low row, a pull-up bar and a squat rack. */
const EQ_COVERS = { "eq-smith-cage": ["eq-smith", "eq-cable", "eq-latpulldown", "eq-lowrow", "eq-pullup", "eq-squatrack"], "eq-reverse-hyper": ["eq-ghd"] };
const eqAvail = (id) => id === EQ_BODY || myOn("equipment", id) || Object.keys(EQ_COVERS).some((p) => EQ_COVERS[p].includes(id) && myOn("equipment", p));
const canDo = (needs) => (needs || []).every(eqAvail);
const eqById = (id) => (db.kit || []).find((k) => k.id === id);
const eqName = (id) => (eqById(id) || { name: id }).name;
const missingKit = (needs) => (needs || []).filter((id) => !eqAvail(id) && eqById(id));
const needsEq = (needs, eq) => !eq || (eq === EQ_BODY ? !(needs || []).length : (needs || []).includes(eq));
function kitBadges(needs, onlyMissing) {
  const list = onlyMissing ? missingKit(needs) : (needs || []).filter((id) => eqById(id));
  return list.map((id) => '<span class="kit-tag' + (eqAvail(id) ? "" : " miss") + '">' + esc(eqName(id)) + "</span>").join("");
}
function routineNeeds(tp) {
  const s = new Set();
  (tp.exercises || []).forEach((we) => { (exOf(we.exId).needs || []).forEach((n) => s.add(n)); });
  return Array.from(s);
}
function routineParts(tp) { return Array.from(new Set((tp.exercises || []).map((we) => exOf(we.exId).part).filter(Boolean))); }
function keepScroll(fn) { const y = window.scrollY; fn(); window.scrollTo(0, y); }
const fState = {};
function F(scope) { return fState[scope] || (fState[scope] = { q: "", part: "All", eq: "" }); }
function segBar(key, items, cur) {
  return '<div class="seg">' + items.map(([v, l]) => '<button class="' + (cur === v ? "on" : "") + '" data-act="seg" data-k="' + key + '" data-v="' + v + '">' + l + "</button>").join("") + "</div>";
}
function eqSelect(scope, cur) {
  return '<select class="f fsel" data-in="fEq" data-s="' + scope + '" aria-label="Equipment filter"><option value="">Any equipment</option>' +
    (db.kit || []).slice().sort((a, b) => a.name.localeCompare(b.name)).map((k) => '<option value="' + k.id + '"' + (cur === k.id ? " selected" : "") + ">" + esc(k.name) + "</option>").join("") + "</select>";
}
const onlyChip = () => '<button class="chip' + (onlyKit() ? " on" : "") + '" data-act="featToggle" data-k="onlyMyKit">Only what I can do</button>';
/* Search + body-part/area chips + equipment filter + the "only what I can do" switch. */
function filtBar(scope, parts, o) {
  o = o || {}; const f = F(scope);
  let h = '<div class="fbar"><input class="f" type="search" data-in="fq" data-s="' + scope + '" placeholder="Search" value="' + esc(f.q) + '">';
  if (parts) h += '<div class="chips">' + ["All"].concat(parts).map((p) => '<button class="chip' + (f.part === p ? " on" : "") + '" data-act="fPart" data-s="' + scope + '" data-v="' + p + '">' + p + "</button>").join("") + "</div>";
  if (!o.noKit) h += '<div class="row">' + eqSelect(scope, f.eq) + onlyChip() + "</div>";
  return h + "</div>";
}

/* ---------------- Equipment ---------------- */
function kitUseCount(id) { return db.exercises.filter((e) => (e.needs || []).includes(id)).length + (db.stretches || []).filter((e) => (e.needs || []).includes(id)).length; }
function eqRows(scope) {
  const f = F("eq"), q = (f.q || "").trim().toLowerCase(), cat = (f.part && f.part !== "All") ? f.part : "";
  const list = (db.kit || []).filter((k) => (!q || k.name.toLowerCase().includes(q) || (k.notes || "").toLowerCase().includes(q) || (k.cat || "").toLowerCase().includes(q) || stockMatchesQ(k, q)) && (!cat || k.cat === cat) && (scope === "lib" || eqAvail(k.id)))
    .sort((a, b) => (a.id === EQ_BODY ? -1 : b.id === EQ_BODY ? 1 : a.name.localeCompare(b.name)));
  if (!list.length) return '<div class="empty">' + (scope === "my" ? "Nothing here yet. Open the Equipment Library and switch on the kit you have." : "No match.") + "</div>";
  return list.map((k) => {
    const n = kitUseCount(k.id), on = eqAvail(k.id), spec = eqStockSpec(k.id);
    const open = !!(spec && ((ui.eqOpen && ui.eqOpen[k.id]) || (q && stockMatchesQ(k, q))));
    const sub = stockSummary(k.id);
    let row = '<div class="list-item lrow' + (spec ? " eq-parent" : "") + '">';
    if (spec) {
      row += '<button class="eq-open" data-act="eqOpen" data-id="' + k.id + '" aria-expanded="' + open + '"><span class="eq-chev" aria-hidden="true">›</span><span class="grow"><b>' + esc(k.name) + '</b><br><span class="muted">' +
        (k.cat && k.id !== EQ_BODY ? esc(k.cat) + " · " : "") + esc(sub) + (n ? " · " + n + " exercise" + (n === 1 ? "" : "s") + " use it" : "") + (k.notes ? " · " + esc(k.notes) : "") + "</span></span></button>";
    } else {
      row += '<span class="grow"><b>' + esc(k.name) + '</b><br><span class="muted">' + (k.cat && k.id !== EQ_BODY ? esc(k.cat) + " · " : "") + (n ? n + " exercise" + (n === 1 ? "" : "s") + " and stretches use it" : "Not used yet") + (k.notes ? " · " + esc(k.notes) : "") + "</span></span>";
    }
    row += (k.id === EQ_BODY ? '<span class="tag">Always on</span>' : '<button class="btn sm" data-act="kitEdit" data-id="' + k.id + '">Edit</button><button class="swbtn" data-act="myToggle" data-k="equipment" data-id="' + k.id + '" aria-label="Show ' + esc(k.name) + ' in My Equipment" aria-pressed="' + on + '">' + sw(on) + "</button>") + "</div>";
    if (open && spec) row += eqStockRows(k, spec);
    return row;
  }).join("");
}
function eqStockRows(k, spec) {
  if (spec.type === "range") {
    const c = stockOnCount(k.id);
    return '<div class="eq-sub" data-parent="' + k.id + '">' +
      '<label class="muted eq-rlab">Min<input class="f" inputmode="decimal" data-in="eqRange" data-id="' + k.id + '" data-k="min" value="' + (c.min != null ? fN(c.min) : "") + '" placeholder="2.5"></label>' +
      '<label class="muted eq-rlab">Max<input class="f" inputmode="decimal" data-in="eqRange" data-id="' + k.id + '" data-k="max" value="' + (c.max != null ? fN(c.max) : "") + '" placeholder="24"></label>' +
      unitBtn(k.id, "range", c.unit, ' data-range="1"', spec) +
      '<button class="swbtn" data-act="eqRangeOn" data-id="' + k.id + '" aria-label="Use this adjustable range" aria-pressed="' + c.rangeOn + '">' + sw(c.rangeOn) + "</button></div>";
  }
  const draft = (ui.eqAdd && ui.eqAdd[k.id]) || { kg: "", unit: spec.unit };
  if (!draft.unit) draft.unit = spec.unit;
  let h = stockList(k.id).map((r) => {
    const lab = stockRowLabel(spec, r);
    return '<div class="eq-sub" data-parent="' + k.id + '"><span class="grow"><b>' + esc(lab) + "</b>" + (r.notes ? '<br><span class="muted">' + esc(r.notes) + "</span>" : "") + "</span>" +
      unitBtn(k.id, r.sid, r.unit, r.custom ? ' data-custom="1"' : "", spec) +
      (r.custom ? '<button class="btn sm" data-act="eqStockDel" data-id="' + k.id + '" data-sid="' + esc(r.sid) + '">Remove</button>' : "") +
      '<button class="swbtn" data-act="eqStockOn" data-id="' + k.id + '" data-sid="' + esc(r.sid) + '"' + (r.custom ? ' data-custom="1"' : "") + ' aria-label="Have ' + esc(lab) + '" aria-pressed="' + r.on + '">' + sw(r.on) + "</button></div>";
  }).join("");
  const ph = spec.addPlaceholder || "Add a weight, kg";
  const mode = spec.type === "list" ? "text" : "decimal";
  h += '<div class="eq-sub eq-add"><input class="f grow" inputmode="' + mode + '" data-in="eqAddKg" data-id="' + k.id + '" value="' + esc(draft.kg || "") + '" placeholder="' + esc(ph) + '">' +
    '<button class="btn sm eq-unit" data-act="eqAddUnit" data-id="' + k.id + '">' + unitLabel(draft.unit) + "</button>" +
    '<button class="btn sm" data-act="eqAddSave" data-id="' + k.id + '">+ Add</button></div>';
  return h;
}
function vEquipment() {
  const seg = ui.eqSeg || "my", f = F("eq");
  let h = segBar("eqSeg", [["my", "My Equipment"], ["lib", "Equipment Library"]], seg);
  if (ui.kitEdit) h += sKitEdit();
  else {
    h += '<div class="row" style="margin-bottom:8px"><input class="f grow" type="search" data-in="fq" data-s="eq" placeholder="Search equipment" value="' + esc(f.q) + '"><button class="btn" data-act="kitNew">+ Add</button></div>';
    h += '<div class="chips">' + ["All"].concat(EQ_CATS).map((p) => '<button class="chip' + ((f.part || "All") === p ? " on" : "") + '" data-act="fPart" data-s="eq" data-v="' + p + '">' + p + "</button>").join("") + "</div>";
  }
  h += '<div class="card" style="padding:0" id="fl-eq">' + eqRows(seg) + "</div>";
  h += '<div class="muted" style="margin:8px 4px">' + (seg === "my" ? "My Equipment is what you have or use. “Only what I can do” hides exercises, routines and stretches that need anything not switched on here." : "The Library holds every item, A–Z, tagged by category. Switch an item on to show it in My Equipment. Tap a parent such as Dumbbells, Kettlebells, Olympic plates, Bumper plates, Resistance band or Tricep / cable ropes to list each weight, size or length, each with its own switch and a quantity (pair, single or double). You can add a custom size. You can add your own kit with + Add. New items start off, except Bodyweight.") + "</div>";
  return h;
}

/* ---------------- Workout libraries ---------------- */
function materialiseStarter(id) {
  ensureProgExercises();
  const tp = programmeRoutines().find((t) => t.id === id);
  if (tp && !db.templates.some((t) => t.id === id)) update((d) => { d.templates.push(tp); });
}
function libRoutines() {
  const have = new Set(db.templates.map((t) => t.id));
  return db.templates.concat(programmeRoutines().filter((t) => !have.has(t.id)).map((t) => Object.assign(t, { _virtual: true })));
}
function routineMatches(tp, f) {
  const q = f.q.trim().toLowerCase();
  if (q && !(tp.name.toLowerCase().includes(q) || (tp.exercises || []).some((we) => exOf(we.exId).name.toLowerCase().includes(q)))) return false;
  if (f.part !== "All" && !routineParts(tp).includes(f.part)) return false;
  if (f.eq && !(f.eq === EQ_BODY ? !routineNeeds(tp).length : routineNeeds(tp).includes(f.eq))) return false;
  return true;
}
function routineCard(tp, mode) {
  const needs = routineNeeds(tp), miss = missingKit(needs), on = myOn("workouts", tp.id), exs = tp.exercises || [];
  let h = '<div class="card"><div class="row"><div class="grow"><div class="h3" style="margin:0">' + esc(tp.name) + (tp._virtual || STARTER_RT.test(tp.id) ? ' <span class="tag">Starter</span>' : "") + '</div>' +
    '<div class="muted">' + exs.length + " exercises · " + routineParts(tp).join(", ") + "</div></div>" +
    (mode === "lib" ? '<button class="swbtn" data-act="myToggle" data-k="workouts" data-id="' + tp.id + '" aria-label="Show ' + esc(tp.name) + ' in My Workouts" aria-pressed="' + on + '">' + sw(on) + "</button>" : "") + "</div>";
  if (miss.length) h += '<div class="row" style="margin-top:6px"><span class="muted">Needs:</span>' + kitBadges(miss, true) + "</div>";
  if (tp.notes) h += '<div class="muted" style="margin-top:4px">' + esc(tp.notes) + "</div>";
  h += '<details style="margin:6px 0"><summary class="muted">Exercises</summary>' + exs.map((we) => { const ex = exOf(we.exId); const work = we.sets.filter((s) => s.type !== "W"), wu = we.sets.length - work.length; const fs = work[0] || we.sets[0]; const g = we.lo ? we.lo + "–" + we.hi + " reps" : fs ? tgtTxt(fs, ex.type) : ""; return '<div class="muted" style="margin-top:3px">' + (wu ? wu + "W + " : "") + work.length + " × " + esc(ex.name) + (g ? " · " + esc(g) : "") + "</div>"; }).join("") + "</details>";
  if (mode === "my") {
    h += '<div class="row"><button class="btn pri grow" data-act="startTpl" data-id="' + tp.id + '">▶ Start</button><button class="btn sm" data-act="editTpl" data-id="' + tp.id + '">Edit</button><button class="btn sm" data-act="dupTpl" data-id="' + tp.id + '">Copy</button>' +
      '<button class="btn sm" data-act="myToggle" data-k="workouts" data-id="' + tp.id + '">Hide</button></div>';
  } else if (!tp._virtual) {
    h += '<div class="row"><button class="btn sm grow" data-act="editTpl" data-id="' + tp.id + '">Edit</button><button class="btn sm grow" data-act="dupTpl" data-id="' + tp.id + '">Copy</button>' +
      '<button class="btn sm' + (armed("deltpl" + tp.id) ? " armed" : "") + '" data-act="delTpl" data-id="' + tp.id + '">' + (armed("deltpl" + tp.id) ? "Delete?" : "🗑") + "</button></div>";
  }
  return h + "</div>";
}
function myRoutineList() {
  const f = F("wm"), all = libRoutines().filter((t) => myOn("workouts", t.id) && !t._virtual);
  const shown = all.filter((t) => routineMatches(t, f) && (!onlyKit() || canDo(routineNeeds(t))));
  const hidden = all.filter((t) => routineMatches(t, f)).length - shown.length;
  let h = "";
  if (!all.length) return '<div class="card empty">Nothing in My Workouts yet.<br>Open the Workout Library and switch on the routines you use, or build your own.</div>';
  folderOrder(shown).forEach(([fo, list]) => { if (list.length) { h += sectionLabel("📁 " + esc(fo || "No folder")); list.forEach((tp) => { h += routineCard(tp, "my"); }); } });
  if (!shown.length) h += '<div class="card empty">No match.</div>';
  if (hidden > 0) h += '<div class="muted" style="margin:8px 4px">' + hidden + " routine" + (hidden === 1 ? " is" : "s are") + " hidden because " + (hidden === 1 ? "it needs" : "they need") + " kit that is not switched on in My Equipment. Switch off “Only what I can do” to see " + (hidden === 1 ? "it" : "them") + ".</div>";
  return h;
}
function folderOrder(list) {
  const m = new Map(); list.forEach((t) => { const k = t.folder || ""; if (!m.has(k)) m.set(k, []); m.get(k).push(t); });
  return Array.from(m.entries()).sort((a, b) => (a[0] === "" ? 1 : b[0] === "" ? -1 : a[0].localeCompare(b[0])));
}
function libRoutineList() {
  const f = F("wl"), list = libRoutines().filter((t) => routineMatches(t, f));
  let h = "";
  folderOrder(list).forEach(([fo, l]) => { h += sectionLabel("📁 " + esc(fo || "No folder")); l.forEach((tp) => { h += routineCard(tp, "lib"); }); });
  return h || '<div class="card empty">No match.</div>';
}
function vRoutines() {
  const seg = ui.rtSeg || "my";
  let h = segBar("rtSeg", [["my", "My Workouts"], ["lib", "Workout Library"]], seg);
  h += '<div class="row" style="margin-bottom:10px"><button class="btn pri big grow" data-act="newRoutine">+ New routine</button></div>';
  h += filtBar(seg === "my" ? "wm" : "wl", PARTS.filter((p) => p !== "Other"));
  h += '<div id="fl-' + (seg === "my" ? "wm" : "wl") + '">' + (seg === "my" ? myRoutineList() : libRoutineList()) + "</div>";
  if (seg === "lib") h += '<button class="btn block" data-act="loadProg">↻ Reset starter routines to the plan</button><div class="muted" style="margin-top:6px">The starter routines (Push, Legs, Zone 2 + stability, Pull, SkiErg 4×4, Shoulders + Arms, Long Zone 2 and MOT Full Body 1–3) are in the Library, switched off. Switch one on to use it. Resetting restores their sets, rep ranges, rest and cues; your own routines are untouched. The posture primer now lives under Stretch.</div>';
  else h += '<div class="muted" style="margin:8px 4px">My Workouts shows only the routines you switch on in the Workout Library.</div>';
  return h;
}

/* ---------------- Exercise lists with kit filter ---------------- */
const exCat = (e) => e.cat || (e.custom || !EX_SEED_ID.test(String(e.id)) ? "Custom" : exAutoCat(e));
const myExCount = () => db.exercises.filter((e) => myOn("exercises", e.id)).length;
function exList(q, part, eq, noKit, scope) {
  const ql = q.trim().toLowerCase(), only = onlyKit() && !noKit;
  return db.exercises.filter((e) => (part === "All" || e.part === part) && (!ql || e.name.toLowerCase().includes(ql)) && needsEq(e.needs, eq) && (!only || canDo(e.needs)) && (scope !== "my" || myOn("exercises", e.id))).sort((a, b) => a.name.localeCompare(b.name));
}
/* Exercises tab: My Exercises / Exercise Library, built like Equipment. */
function exTabList(scope, noKit) {
  const f = F("ex"), q = (f.q || "").trim().toLowerCase(), cat = (f.part && f.part !== "All") ? f.part : "", mu = f.mu || "", only = onlyKit() && !noKit;
  return db.exercises.filter((e) => (scope === "lib" || myOn("exercises", e.id)) && (!cat || exCat(e) === cat) && (!mu || e.part === mu) &&
    (!q || e.name.toLowerCase().includes(q) || exCat(e).toLowerCase().includes(q) || String(e.part).toLowerCase().includes(q)) && needsEq(e.needs, f.eq) && (!only || canDo(e.needs)))
    .sort((a, b) => a.name.localeCompare(b.name));
}
function exTabRows(scope) {
  const list = exTabList(scope), hidden = exTabList(scope, true).length - list.length, cnt = useCounts();
  let h;
  if (!list.length) {
    h = '<div class="empty">' + (scope === "my" ? (myExCount() ? "No match in My Exercises." : "Nothing here yet. Open the Exercise Library and switch on the exercises you do.") : (hidden > 0 ? "Nothing here with the kit you have switched on." : "No match. Tap “+ Add” to add your own.")) + "</div>";
  } else {
    h = list.map((e) => {
      const on = myOn("exercises", e.id), ready = (e.needs || []).length && canDo(e.needs), n = cnt[e.id];
      return '<div class="list-item lrow"><button class="eq-open" data-act="exDetail" data-id="' + e.id + '"><span class="grow"><b>' + esc(e.name) + '</b><br><span class="muted">' + esc(exCat(e)) + (exCat(e) === e.part ? "" : " · " + e.part) + (e.type !== "weight" ? " · " + TYPES[e.type] : "") + (ready ? " · kit ready" : "") + "</span>" +
        ((e.needs || []).length ? '<span class="kit-row">' + kitBadges(e.needs) + "</span>" : "") + "</span>" + (n ? '<span class="tag">' + n + "×</span>" : "") + "</button>" +
        '<button class="swbtn" data-act="myToggle" data-k="exercises" data-id="' + e.id + '" aria-label="Show ' + esc(e.name) + ' in My Exercises" aria-pressed="' + on + '">' + sw(on) + "</button></div>";
    }).join("");
  }
  if (hidden > 0) h += '<div class="muted" style="padding:10px 12px">' + hidden + " more need kit that is not switched on in My Equipment.</div>";
  return h;
}
function vExercises() {
  const seg = ui.exSeg || "my", f = F("ex");
  let h = segBar("exSeg", [["my", "My Exercises"], ["lib", "Exercise Library"]], seg);
  h += '<div class="row" style="margin-bottom:8px"><input class="f grow" type="search" data-in="fq" data-s="ex" placeholder="Search exercises" value="' + esc(f.q) + '"><button class="btn" data-act="newExOpen">+ Add</button></div>';
  h += '<div class="chips" style="margin-bottom:8px">' + ["All"].concat(EX_CATS, ["Custom"]).map((p) => '<button class="chip' + ((f.part || "All") === p ? " on" : "") + '" data-act="fPart" data-s="ex" data-v="' + p + '">' + p + "</button>").join("") + "</div>";
  h += '<div class="row" style="margin-bottom:10px"><select class="f fsel" data-in="fMu" aria-label="Muscle group filter"><option value="">Any muscle</option>' + PARTS.map((p) => '<option value="' + p + '"' + (f.mu === p ? " selected" : "") + ">" + p + "</option>").join("") + "</select>" + eqSelect("ex", f.eq) + "</div>";
  h += '<div class="row" style="margin-bottom:10px">' + onlyChip() + "</div>";
  if (ui.newEx) h += newExForm(ui.newEx, "tab");
  h += '<div class="card" style="padding:0" id="fl-ex">' + exTabRows(seg) + "</div>";
  const on = myExCount(), all = db.exercises.length;
  h += '<div class="muted" style="margin:8px 4px">' + (seg === "my"
    ? "My Exercises is what you do. The Exercise Library holds every exercise; “Only what I can do” hides any that need kit not switched on in My Equipment. Logged and routine exercises stay here."
    : "The Library lists every exercise (" + all + " in this version, " + on + " in My Exercises) by category, muscle group and the kit it needs. Switch one on to put it in My Exercises. New exercises arrive with each update; yours are never removed. Add your own with + Add.") + "</div>";
  return h;
}
function exNeedsEditor(ex) {
  return '<div class="card"><div class="h3">Kit needed</div><div class="muted" style="margin-bottom:6px">Tap to mark what this exercise needs. Nothing selected means bodyweight.</div><div class="chips">' +
    (db.kit || []).filter((k) => k.id !== EQ_BODY).sort((a, b) => a.name.localeCompare(b.name)).map((k) => '<button class="chip' + ((ex.needs || []).includes(k.id) ? " on" : "") + '" data-act="exNeed" data-id="' + k.id + '">' + esc(k.name) + "</button>").join("") + "</div></div>";
}

/* ---------------- Stretch ---------------- */
const stOf = (id) => (db.stretches || []).find((s) => s.id === id) || { id, name: "(removed move)", area: "Full body", secs: 30, each: false, needs: [], cue: "" };
function stSecs(it) { const m = stOf(it.st); const s = it.secs || m.secs; return s * (m.each ? 2 : 1); }
const srSecs = (r) => r.items.reduce((a, it) => a + stSecs(it), 0);
const srNeeds = (r) => Array.from(new Set(r.items.flatMap((it) => stOf(it.st).needs || [])));
const srAreas = (r) => Array.from(new Set(r.items.map((it) => stOf(it.st).area)));
const fmtMin = (s) => (s < 90 ? s + " s" : Math.round(s / 60) + " min");
function srSteps(r) {
  const steps = [];
  r.items.forEach((it) => { const m = stOf(it.st), s = it.secs || m.secs;
    if (m.each) { steps.push({ id: m.id, name: m.name, side: "Left side", secs: s, cue: m.cue }); steps.push({ id: m.id, name: m.name, side: "Right side", secs: s, cue: m.cue }); }
    else steps.push({ id: m.id, name: m.name, side: "", secs: s, cue: m.cue }); });
  return steps;
}
function stMoveMatches(m, f) {
  const q = f.q.trim().toLowerCase();
  return (!q || m.name.toLowerCase().includes(q)) && (f.part === "All" || m.area === f.part) && needsEq(m.needs, f.eq);
}
function stRoutineMatches(r, f) {
  const q = f.q.trim().toLowerCase();
  return (!q || r.name.toLowerCase().includes(q) || r.items.some((it) => stOf(it.st).name.toLowerCase().includes(q))) && (f.part === "All" || srAreas(r).includes(f.part)) && (!f.eq || (f.eq === EQ_BODY ? !srNeeds(r).length : srNeeds(r).includes(f.eq)));
}
function stRoutineCard(r, mode) {
  const on = myOn("stretching", r.id), miss = missingKit(srNeeds(r));
  let h = '<div class="card"><div class="row"><div class="grow"><div class="h3" style="margin:0">' + esc(r.name) + (r.custom === false ? ' <span class="tag">Starter</span>' : "") + '</div><div class="muted">' + r.items.length + " moves · about " + fmtMin(srSecs(r)) + " · " + srAreas(r).join(", ") + "</div></div>" +
    (mode === "lib" ? '<button class="swbtn" data-act="myToggle" data-k="stretching" data-id="' + r.id + '" aria-label="Show ' + esc(r.name) + ' in My Stretching" aria-pressed="' + on + '">' + sw(on) + "</button>" : "") + "</div>";
  if (miss.length) h += '<div class="row" style="margin-top:6px"><span class="muted">Needs:</span>' + kitBadges(miss, true) + "</div>";
  if (r.notes) h += '<div class="muted" style="margin-top:4px">' + esc(r.notes) + "</div>";
  h += '<details style="margin:6px 0"><summary class="muted">Moves</summary>' + r.items.map((it) => { const m = stOf(it.st); return '<div class="muted" style="margin-top:3px">' + esc(m.name) + " · " + (it.secs || m.secs) + " s" + (m.each ? " each side" : "") + "</div>"; }).join("") + "</details>";
  h += '<div class="row">' + (mode === "my" ? '<button class="btn pri grow" data-act="srStart" data-id="' + r.id + '">▶ Start</button>' : "") +
    (r.custom !== false ? '<button class="btn sm" data-act="srEdit" data-id="' + r.id + '">Edit</button>' : "") + (mode === "my" ? '<button class="btn sm" data-act="myToggle" data-k="stretching" data-id="' + r.id + '">Hide</button>' : "") +
    (mode === "lib" && r.custom === false ? '<button class="btn sm grow" data-act="srCopy" data-id="' + r.id + '">Copy to edit</button>' : "") +
    (mode === "lib" && r.custom !== false ? '<button class="btn sm' + (armed("delsr" + r.id) ? " armed" : "") + '" data-act="srDel" data-id="' + r.id + '">' + (armed("delsr" + r.id) ? "Delete?" : "🗑") + "</button>" : "") + "</div></div>";
  return h;
}
function stMoveRow(m, mode) {
  const on = myOn("stretching", m.id);
  return '<div class="list-item lrow"><button class="grow rowbtn" data-act="stDetail" data-id="' + m.id + '"><b>' + esc(m.name) + '</b><br><span class="muted">' + m.area + " · " + m.secs + " s" + (m.each ? " each side" : "") + (m.custom ? " · custom" : "") + "</span>" + ((m.needs || []).length ? '<span class="kit-row">' + kitBadges(m.needs) + "</span>" : "") + "</button>" +
    (mode === "lib" ? '<button class="swbtn" data-act="myToggle" data-k="stretching" data-id="' + m.id + '" aria-label="Show ' + esc(m.name) + ' in My Stretching" aria-pressed="' + on + '">' + sw(on) + "</button>" : "") + "</div>";
}
function stMyList() {
  const f = F("sm"), rs = db.stretchRoutines.filter((r) => myOn("stretching", r.id)), ms = db.stretches.filter((m) => myOn("stretching", m.id));
  const rShow = rs.filter((r) => stRoutineMatches(r, f) && (!onlyKit() || canDo(srNeeds(r))));
  const mShow = ms.filter((m) => stMoveMatches(m, f) && (!onlyKit() || canDo(m.needs)));
  const hid = rs.filter((r) => stRoutineMatches(r, f)).length - rShow.length + ms.filter((m) => stMoveMatches(m, f)).length - mShow.length;
  let h = sectionLabel("Routines");
  h += rShow.length ? rShow.map((r) => stRoutineCard(r, "my")).join("") : '<div class="card empty">' + (rs.length ? "No match." : "No routines switched on. Open the Stretching Library to add some.") + "</div>";
  h += sectionLabel("Moves");
  h += mShow.length ? '<div class="card" style="padding:0">' + mShow.map((m) => stMoveRow(m, "my")).join("") + "</div>" : '<div class="card empty">' + (ms.length ? "No match." : "No single moves switched on. Open the Stretching Library to add some.") + "</div>";
  if (hid > 0) h += '<div class="muted" style="margin:8px 4px">' + hid + " item" + (hid === 1 ? " needs" : "s need") + " kit that is not switched on in My Equipment.</div>";
  return h;
}
function stLibList() {
  const f = F("sl"), kind = ui.slKind || "routines";
  if (kind === "routines") { const l = db.stretchRoutines.filter((r) => stRoutineMatches(r, f)); return l.length ? l.map((r) => stRoutineCard(r, "lib")).join("") : '<div class="card empty">No match.</div>'; }
  const l = db.stretches.filter((m) => stMoveMatches(m, f)).sort((a, b) => a.area === b.area ? a.name.localeCompare(b.name) : STRETCH_AREAS.indexOf(a.area) - STRETCH_AREAS.indexOf(b.area));
  return l.length ? '<div class="card" style="padding:0">' + l.map((m) => stMoveRow(m, "lib")).join("") + "</div>" : '<div class="card empty">No match.</div>';
}
function stWeek() {
  const s = monday(Date.now()), l = (db.stretchLog || []).filter((x) => x.t >= s);
  return l.length + " session" + (l.length === 1 ? "" : "s") + " this week · " + Math.round(l.reduce((a, x) => a + (x.secs || 0), 0) / 60) + " min";
}
function vStretch() {
  const seg = ui.stSeg || "my";
  let h = segBar("stSeg", [["my", "My Stretching"], ["lib", "Stretching Library"]], seg);
  if (ui.newSt) h += newStForm(ui.newSt);
  if (seg === "my") {
    h += '<div class="muted" style="margin:0 4px 8px">' + stWeek() + "</div>" + filtBar("sm", STRETCH_AREAS) + '<div id="fl-sm">' + stMyList() + "</div>";
    h += '<div class="muted" style="margin:8px 4px">My Stretching shows only what you switch on in the Stretching Library.</div>';
  } else {
    h += segBar("slKind", [["routines", "Routines"], ["moves", "Moves"]], ui.slKind || "routines").replace('class="seg"', 'class="seg small"');
    h += '<div class="row" style="margin-bottom:10px"><button class="btn pri grow" data-act="srNew">+ New routine</button><button class="btn grow" data-act="stNewOpen">+ New move</button></div>';
    h += filtBar("sl", STRETCH_AREAS) + '<div id="fl-sl">' + stLibList() + "</div>";
  }
  return h;
}
function newStForm(m) {
  return '<div class="card"><div class="h3">New move</div><input class="f" data-in="newSt" data-k="name" placeholder="Name, e.g. Pigeon pose" value="' + esc(m.name) + '">' +
    '<div class="chips" style="margin-top:8px">' + STRETCH_AREAS.map((a) => '<button class="chip' + (m.area === a ? " on" : "") + '" data-act="newStArea" data-v="' + a + '">' + a + "</button>").join("") + "</div>" +
    '<div class="row" style="margin-top:8px"><label class="muted grow">Seconds<input class="f" inputmode="numeric" data-in="newSt" data-k="secs" value="' + esc(m.secs) + '"></label><button class="chip' + (m.each ? " on" : "") + '" data-act="newStEach">Each side</button></div>' +
    '<input class="f" style="margin-top:8px" data-in="newSt" data-k="cue" placeholder="How to do it (your own words)" value="' + esc(m.cue) + '">' +
    '<div class="row" style="margin-top:8px"><button class="btn pri grow" data-act="stNewSave">Create</button><button class="btn" data-act="stNewCancel">Cancel</button></div></div>';
}
function sStDetail() {
  const m = stOf(ui.stId);
  return '<div class="sheet-head"><button class="btn sm" data-act="sheetClose">✕</button><h2>' + esc(m.name) + "</h2></div>" +
    '<div class="muted" style="margin-bottom:8px">' + m.area + " · " + m.secs + " s" + (m.each ? " each side" : "") + (m.custom ? " · custom" : "") + "</div>" +
    exDemoHtml(m) +
    ((m.needs || []).length ? '<div class="row" style="margin-bottom:10px">' + kitBadges(m.needs) + "</div>" : '<div class="muted" style="margin-bottom:10px">No kit needed.</div>') +
    '<div class="card"><div>' + esc(m.cue || "No notes yet.") + "</div></div>" +
    '<button class="btn pri big block" data-act="stStart" data-id="' + m.id + '">▶ Start timer</button>' +
    '<div class="row"><span class="grow">Show in My Stretching</span><button class="swbtn" data-act="myToggle" data-k="stretching" data-id="' + m.id + '" aria-pressed="' + myOn("stretching", m.id) + '">' + sw(myOn("stretching", m.id)) + "</button></div>" +
    (m.custom ? '<button class="btn block bad' + (armed("delst") ? " armed" : "") + '" data-act="stDel" data-id="' + m.id + '">' + (armed("delst") ? "Tap again to delete this move" : "Delete custom move") + "</button>" : "");
}
function sSrBuilder() {
  const b = ui.sb, q = (b.q || "").toLowerCase();
  let h = '<div class="sheet-head"><button class="btn sm" data-act="sbClose">✕</button><h2>' + (b.isNew ? "New stretching routine" : "Edit routine") + '</h2><button class="btn sm pri" data-act="sbSave">Save</button></div>' +
    '<input class="f" style="font-size:20px;font-weight:900" data-in="sb" data-k="name" placeholder="Routine name, e.g. Evening reset" value="' + esc(b.name) + '">' +
    '<input class="f" style="margin-top:8px" data-in="sb" data-k="notes" placeholder="Notes (optional)" value="' + esc(b.notes) + '"><div style="height:10px"></div>';
  h += '<div class="muted" style="font-weight:800">Moves in this routine</div>';
  if (!b.items.length) h += '<div class="muted" style="margin:6px 0">None yet. Add some below.</div>';
  b.items.forEach((it, i) => { const m = stOf(it.st);
    h += '<div class="card" style="padding:10px"><div class="row"><b class="grow">' + esc(m.name) + '</b><input class="f" style="width:72px;min-height:40px;text-align:center" inputmode="numeric" data-in="sbsecs" data-e="' + i + '" value="' + (it.secs || m.secs) + '" aria-label="Seconds"><span class="muted">s' + (m.each ? " ×2" : "") + '</span>' +
      (i > 0 ? '<button class="btn sm" data-act="sbUp" data-e="' + i + '">↑</button>' : "") + '<button class="btn sm" data-act="sbRm" data-e="' + i + '">✕</button></div></div>'; });
  h += '<div class="muted" style="font-weight:800;margin-top:12px">Add moves</div><input class="f" type="search" data-in="sbq" placeholder="Search moves" value="' + esc(b.q || "") + '" style="margin:6px 0">';
  h += '<div class="card" style="padding:0" id="sbList">' + sbRows(q) + "</div>";
  return h;
}
function sbRows(q) { return db.stretches.filter((m) => !q || m.name.toLowerCase().includes(q) || m.area.toLowerCase().includes(q)).sort((a, b) => a.name.localeCompare(b.name)).map((m) => '<button class="list-item" data-act="sbAdd" data-id="' + m.id + '"><span class="grow"><b>' + esc(m.name) + '</b><br><span class="muted">' + m.area + " · " + m.secs + " s" + (m.each ? " each side" : "") + '</span></span><span class="tag">+ Add</span></button>').join(""); }
function sSrRun() {
  const r = ui.sr, st = r.steps[r.i];
  if (r.done) return '<div class="sheet-head"><button class="btn sm" data-act="srClose">✕</button><h2>' + esc(r.name) + '</h2></div><div class="card" style="text-align:center"><div class="h3">Done</div><div class="muted">' + r.steps.length + " step" + (r.steps.length === 1 ? "" : "s") + " · " + fmtMin(Math.round(r.elapsed)) + " logged.</div></div><button class=\"btn pri big block\" data-act=\"srClose\">Close</button>";
  const nxt = r.steps[r.i + 1];
  const clockTxt = clock(Math.ceil(r.left));
  const demo = liveDemoHtml(st, { compact: true, stretch: true, clock: clockTxt });
  const clockHtml = '<div class="srclock" id="srClock">' + clockTxt + "</div>";
  return '<div class="sheet-head"><button class="btn sm" data-act="srClose">✕</button><h2>' + esc(r.name) + '</h2></div>' +
    '<div class="muted" style="text-align:center">Step ' + (r.i + 1) + " of " + r.steps.length + '</div>' +
    (demo || clockHtml) +
    '<div class="srbar"><div id="srFill"></div></div>' +
    '<div class="card" style="text-align:center"><div class="h3">' + esc(st.name) + (st.side ? " · " + st.side : "") + '</div><div>' + esc(st.cue || "") + "</div></div>" +
    '<div class="row"><button class="btn grow" data-act="srPrev"' + (r.i ? "" : " disabled") + '>‹ Back</button><button class="btn pri grow" data-act="srPause">' + (r.paused ? "Resume" : "Pause") + '</button><button class="btn grow" data-act="srNext">Skip ›</button></div>' +
    '<div class="muted" style="text-align:center;margin-top:10px">' + (nxt ? "Next: " + esc(nxt.name) + (nxt.side ? " · " + nxt.side : "") : "Last one") + "</div>";
}
function srBegin(name, steps) {
  if (!steps.length) return;
  ui.sr = { name, steps, i: 0, left: steps[0].secs, end: Date.now() + steps[0].secs * 1000, paused: false, t0: Date.now(), elapsed: 0, done: false };
  resetDemoPause();
  ui.sheet = "srun"; render();
}
function srGo(i) {
  const r = ui.sr; if (!r) return;
  if (i >= r.steps.length) { srFinish(); return; }
  r.i = Math.max(0, i); r.left = r.steps[r.i].secs; r.end = Date.now() + r.left * 1000; r.paused = false;
  resetDemoPause();
  renderSheet();
}
function srFinish() {
  const r = ui.sr; if (!r) return;
  r.done = true; r.elapsed = (Date.now() - r.t0) / 1000;
  update((d) => { d.stretchLog = d.stretchLog || []; d.stretchLog.push({ id: uid(), t: Date.now(), name: r.name, secs: Math.round(r.elapsed) }); });
  alarm(); renderSheet();
}
function paintStretch() {
  const r = ui.sr; if (!r || r.done || ui.sheet !== "srun") return;
  if (!r.paused) { r.left = (r.end - Date.now()) / 1000; if (r.left <= 0) { alarm(); srGo(r.i + 1); return; } }
  const c = $("#srClock"), fl = $("#srFill");
  if (c) c.textContent = clock(Math.ceil(Math.max(0, r.left)));
  if (fl) fl.style.width = Math.min(100, 100 - (r.left / r.steps[r.i].secs) * 100) + "%";
}

/* ---------------- Breathe ---------------- */
/* phase: [label, seconds, circle size 0-1] */
const BREATH = {
  box: { name: "Box 4-4-4-4", blurb: "Steady and calming: in, hold, out, hold, four seconds each.", ph: [["Breathe in", 4, 1], ["Hold", 4, 1], ["Breathe out", 4, 0.42], ["Hold", 4, 0.42]] },
  s478: { name: "4-7-8", blurb: "A slow wind-down: in for 4, hold for 7, out for 8.", ph: [["Breathe in", 4, 1], ["Hold", 7, 1], ["Breathe out", 8, 0.42]] },
  sigh: { name: "Physiological sigh", blurb: "Two short breaths in through the nose, then one long breath out. A quick way to settle.", ph: [["Breathe in", 2, 0.75], ["A little more", 1, 1], ["Long breath out", 6, 0.42]] },
  coherent: { name: "Coherent 5.5", blurb: "Smooth breathing at about five and a half breaths a minute: 5.5 seconds in, 5.5 out.", ph: [["Breathe in", 5.5, 1], ["Breathe out", 5.5, 0.42]] }
};
const BREATH_MINS = [1, 3, 5, 10];
/* Which phase is showing, given milliseconds since the start. */
function brAt(patId, ms) {
  const ph = BREATH[patId].ph, cycle = ph.reduce((a, p) => a + p[1], 0) * 1000;
  let t = ms % cycle;
  for (let i = 0; i < ph.length; i++) { const d = ph[i][1] * 1000; if (t < d) return { i, label: ph[i][0], secs: ph[i][1], to: ph[i][2], left: (d - t) / 1000 }; t -= d; }
  return { i: 0, label: ph[0][0], secs: ph[0][1], to: ph[0][2], left: ph[0][1] };
}
function brWeek() {
  const s = monday(Date.now()), l = (db.breathLog || []).filter((x) => x.t >= s);
  return l.length + " session" + (l.length === 1 ? "" : "s") + " this week · " + Math.round(l.reduce((a, x) => a + (x.secs || 0), 0) / 60) + " min";
}
function vBreathe() {
  const b = ui.br || (ui.br = { pat: "box", mins: 3, running: false, lastPh: -1 }), P = BREATH[b.pat];
  let h = "";
  if (!b.running) {
    h += '<div class="muted" style="margin:0 4px 8px">' + brWeek() + "</div>";
    h += '<div class="card"><div class="h3">Pattern</div><div class="chips">' + Object.keys(BREATH).map((k) => '<button class="chip' + (b.pat === k ? " on" : "") + '" data-act="brPat" data-v="' + k + '">' + BREATH[k].name + "</button>").join("") + '</div><div class="muted" style="margin-top:8px">' + esc(P.blurb) + "</div></div>";
    h += '<div class="card"><div class="h3">Length</div><div class="chips">' + BREATH_MINS.map((m) => '<button class="chip' + (b.mins === m ? " on" : "") + '" data-act="brMins" data-v="' + m + '">' + m + " min</button>").join("") + "</div></div>";
  }
  h += '<div class="brwrap"><div class="brring"><div class="brcircle" id="brC" style="transform:scale(.42)"></div><div class="brtext"><div id="brL">' + (b.running ? "" : "Ready") + '</div><div id="brS" class="muted"></div></div></div></div>';
  if (b.running) h += '<div class="muted" style="text-align:center" id="brT"></div><button class="btn bad big block" data-act="brStop">Stop</button>';
  else h += '<button class="btn pri big block" data-act="brStart">▶ Start ' + b.mins + " min · " + P.name + "</button>";
  return h;
}
function brFinish(completed) {
  const b = ui.br; if (!b || !b.running) return;
  const secs = Math.round((Date.now() - b.start) / 1000); b.running = false; b.lastPh = -1;
  if (secs >= 20) update((d) => { d.breathLog = d.breathLog || []; d.breathLog.push({ id: uid(), t: Date.now(), pat: b.pat, secs }); });
  if (completed) { alarm(); toast("Done: " + fmtMin(secs) + " of " + BREATH[b.pat].name); }
  if (ui.sec === "breathe") render();
}
function paintBreathe() {
  const b = ui.br; if (!b || !b.running || ui.sec !== "breathe") return;
  const el = Date.now() - b.start, total = b.mins * 60000;
  if (el >= total) { brFinish(true); return; }
  const at = brAt(b.pat, el), c = $("#brC");
  if (!c) return;
  if (at.i !== b.lastPh) {
    b.lastPh = at.i;
    c.style.transition = "transform " + at.secs + "s ease-in-out"; c.getBoundingClientRect();
    c.style.transform = "scale(" + at.to + ")";
  }
  $("#brL").textContent = at.label; $("#brS").textContent = Math.ceil(at.left);
  $("#brT").textContent = clock(Math.ceil((total - el) / 1000)) + " left";
}

/* ---------------- Meditate ----------------
   A quiet timer and a small Sit Library, in the same Library / My list pattern.
   Cues are original to this app. No programmes or copy from other meditation apps. */
const SIT_SEED = [
  ["quiet-sit", "Quiet sit", "None", "Sit still and notice the breath, thoughts and sounds as they come and go. When the mind wanders, bring it back without fuss."],
  ["days-line", "Sit with the day's line", "Line", "Read the day's Stoic line once, then sit with it. If your attention drifts, return to the line, then to the breath."],
  ["body-scan", "Body scan", "Body", "Sit or lie still. Move your attention slowly from the feet to the head, noticing each area without trying to change it."],
  ["counting-breath", "Counting the breath", "Breath", "Count each breath out, from one to ten, then start again. If you lose the count, go back to one."],
  ["evening-wind-down", "Evening wind-down", "Evening", "A slower sit at the end of the day. Let the breath out a little longer than the breath in, and let the day's effort settle."]
];
function seedSits() { return SIT_SEED.map(([s, name, kind, cue]) => ({ id: "md-" + s, name, kind, cue, custom: false })); }
function defaultMySits() { return { "md-quiet-sit": true, "md-days-line": true }; }
const sitOf = (id) => (db.sits || []).find((x) => x.id === id) || { id, name: "(removed sit)", kind: "", cue: "" };
const SIT_MINS = [3, 5, 10, 15, 20];
function mdWeek() {
  const s = monday(Date.now()), l = (db.meditateLog || []).filter((x) => x.t >= s);
  return l.length + " sit" + (l.length === 1 ? "" : "s") + " this week · " + Math.round(l.reduce((a, x) => a + (x.secs || 0), 0) / 60) + " min";
}
function sitRows(scope) {
  const q = (F("md").q || "").trim().toLowerCase();
  const list = (db.sits || []).filter((s) => (!q || s.name.toLowerCase().includes(q) || (s.cue || "").toLowerCase().includes(q)) && (scope === "lib" || myOn("sits", s.id)))
    .sort((a, b) => a.name.localeCompare(b.name));
  if (!list.length) return '<div class="empty">' + (scope === "my" ? "Nothing in My Sits yet. Open the Sit Library and switch on the sits you want, then start one." : "No match.") + "</div>";
  return list.map((s) => {
    const on = myOn("sits", s.id);
    return '<div class="list-item lrow"><span class="grow"><b>' + esc(s.name) + '</b><br><span class="muted">' + esc(s.cue) + "</span></span>" +
      (scope === "lib" ? '<button class="swbtn" data-act="myToggle" data-k="sits" data-id="' + s.id + '" aria-label="Show ' + esc(s.name) + ' in My Sits" aria-pressed="' + on + '">' + sw(on) + "</button>"
        : '<button class="btn sm" data-act="mdPick" data-id="' + s.id + '">Choose</button>') + "</div>";
  }).join("");
}
function vMeditate() {
  const md = ui.md || (ui.md = { sit: "md-quiet-sit", mins: 5, running: false });
  const sit = sitOf(md.sit);
  if (md.running) {
    return '<div class="brwrap"><div class="brring"><div class="brcircle md-still" id="mdC"></div><div class="brtext"><div id="mdL">Sit</div><div id="mdS" class="muted"></div></div></div></div>' +
      '<div class="muted" style="text-align:center" id="mdT"></div>' +
      '<div class="muted" style="text-align:center;margin:6px 4px 10px">' + esc(sit.name) + "</div>" +
      '<button class="btn bad big block" data-act="mdStop">Stop</button>';
  }
  const seg = ui.mdSeg || "my";
  let h = segBar("mdSeg", [["my", "My Sits"], ["lib", "Sit Library"]], seg);
  h += '<div class="muted" style="margin:0 4px 8px">' + mdWeek() + "</div>";
  if (seg === "lib") {
    h += '<div class="row" style="margin-bottom:8px"><input class="f grow" type="search" data-in="fq" data-s="md" placeholder="Search sits" value="' + esc(F("md").q) + '"></div>';
    h += '<div class="card" style="padding:0" id="fl-md">' + sitRows("lib") + "</div>";
    h += '<div class="muted" style="margin:8px 4px">The Library holds every sit. Switch one on to show it in My Sits. A first set is here so you have something to start with; the wording can be adjusted later.</div>';
    return h;
  }
  const mine = (db.sits || []).filter((s) => myOn("sits", s.id));
  if (!mine.length) return h + '<div class="card empty">Nothing in My Sits yet.<br>Open the Sit Library and switch on the sits you want.</div>';
  if (!myOn("sits", md.sit) && mine[0]) md.sit = mine[0].id;
  const chosen = sitOf(md.sit);
  h += '<div class="card"><div class="h3">Sit</div><div class="chips">' + mine.map((s) => '<button class="chip' + (md.sit === s.id ? " on" : "") + '" data-act="mdPick" data-id="' + s.id + '">' + esc(s.name) + "</button>").join("") + "</div>" +
    '<div class="muted" style="margin-top:8px">' + esc(chosen.cue) + "</div></div>";
  if (md.sit === "md-days-line") {
    const q = quoteFor(dayIndex());
    if (q) h += '<div class="card quote"><blockquote>“' + niceQ(q.t) + '”</blockquote><div class="q-by">' + esc(q.a) + '</div><div class="q-src">' + esc(q.s) + "</div></div>";
  }
  h += '<div class="card"><div class="h3">Length</div><div class="chips">' + SIT_MINS.map((m) => '<button class="chip' + (md.mins === m ? " on" : "") + '" data-act="mdMins" data-v="' + m + '">' + m + " min</button>").join("") + "</div></div>";
  h += '<button class="btn pri big block" data-act="mdStart">▶ Start ' + md.mins + " min · " + esc(chosen.name) + "</button>";
  const s = monday(Date.now()), week = (db.meditateLog || []).filter((x) => x.t >= s).slice().reverse();
  if (week.length) {
    h += '<div class="card"><div class="h3">This week</div>' + week.map((x) => '<div class="row" style="min-height:34px"><b style="width:74px">' + fmtD(x.t) + '</b><span class="grow">' + esc(sitOf(x.sitId).name) + '</span><span class="muted">' + fmtMin(x.secs) + "</span></div>").join("") + "</div>";
  }
  return h;
}
function mdFinish(completed) {
  const md = ui.md; if (!md || !md.running) return;
  const secs = Math.round((Date.now() - md.start) / 1000); md.running = false;
  if (secs >= 20) update((d) => { d.meditateLog = d.meditateLog || []; d.meditateLog.push({ id: uid(), t: Date.now(), sitId: md.sit, secs }); });
  if (completed) { alarm(); toast("Done: " + fmtMin(secs) + " · " + sitOf(md.sit).name); }
  if (ui.sec === "meditate") render();
}
function paintMeditate() {
  const md = ui.md; if (!md || !md.running || ui.sec !== "meditate") return;
  const el = Date.now() - md.start, total = md.mins * 60000;
  if (el >= total) { mdFinish(true); return; }
  const left = Math.ceil((total - el) / 1000);
  const L = $("#mdL"), S = $("#mdS"), T = $("#mdT");
  if (L) L.textContent = "Sit";
  if (S) S.textContent = clock(left);
  if (T) T.textContent = clock(left) + " left";
}
function stopMeditateQuiet() { if (ui.md && ui.md.running) mdFinish(false); }

/* ---------------- Sleep ----------------
   A morning log: bedtime, wake time, how rested you felt, an optional note.
   Duration is worked out for you. Feeds the Me weekly snapshot and Stats. */
const RESTED = [[1, "Very poor"], [2, "Poor"], [3, "OK"], [4, "Good"], [5, "Great"]];
const restLabel = (n) => (RESTED.find((x) => x[0] === n) || [0, ""])[1];
function sleepMins(bed, wake) {
  const p = (s) => { const m = String(s || "").match(/^(\d{1,2}):(\d{2})$/); return m ? (+m[1]) * 60 + (+m[2]) : null; };
  const a = p(bed), b = p(wake); if (a == null || b == null) return null;
  let w = b; if (w <= a) w += 24 * 60; return w - a;
}
function fmtSleep(mins) {
  if (mins == null) return "—";
  const h = Math.floor(mins / 60), m = Math.round(mins % 60);
  return h ? h + " h" + (m ? " " + m + " m" : "") : m + " m";
}
function sleepByDate(iso) { return (db.sleepLog || []).find((x) => x.date === iso); }
function slpForm() { return ui.slp || (ui.slp = slpDefaults()); }
function slpDefaults() {
  const today = isoDay(Date.now()), cur = sleepByDate(today);
  if (cur) return { id: cur.id, date: cur.date, bed: cur.bed, wake: cur.wake, rest: cur.rest, notes: cur.notes || "" };
  return { id: null, date: today, bed: "", wake: "", rest: 0, notes: "" };
}
function slpWeekEntries(at) {
  const start = monday(at || Date.now()), end = start + 7 * 864e5;
  return (db.sleepLog || []).filter((x) => { const t = dayT(x.date); return t >= start && t < end; });
}
function slpWeekSummary() {
  const l = slpWeekEntries();
  if (!l.length) return null;
  const avg = Math.round(l.reduce((a, x) => a + (x.mins || 0), 0) / l.length);
  const rest = l.filter((x) => x.rest); const rAvg = rest.length ? (rest.reduce((a, x) => a + x.rest, 0) / rest.length) : null;
  return { n: l.length, avg, rAvg };
}
function vSleep() {
  const f = slpForm(), dur = sleepMins(f.bed, f.wake), editing = !!f.id;
  let h = '<div class="card"><div class="h3">' + (editing ? "Edit last night" : "How did you sleep?") + "</div>" +
    '<div class="muted" style="margin-bottom:8px">A morning log: bedtime, wake time and how rested you felt. Nothing is sent anywhere.</div>' +
    '<label class="muted">Morning of<input class="f" type="date" data-in="slpf" data-k="date" value="' + esc(f.date || "") + '"></label>' +
    '<div class="grid2" style="margin-top:8px"><label class="muted">Bedtime<input class="f" type="time" data-in="slpf" data-k="bed" value="' + esc(f.bed || "") + '"></label>' +
    '<label class="muted">Wake time<input class="f" type="time" data-in="slpf" data-k="wake" value="' + esc(f.wake || "") + '"></label></div>' +
    (dur != null ? '<div class="muted" style="margin-top:8px">Duration <b>' + fmtSleep(dur) + "</b></div>" : '<div class="muted" style="margin-top:8px">Add both times to see the duration.</div>') +
    '<div class="muted" style="margin-top:10px;font-weight:800">How rested</div><div class="chips">' + RESTED.map(([n, l]) => '<button class="chip' + (f.rest === n ? " on" : "") + '" data-act="slpRest" data-v="' + n + '">' + l + "</button>").join("") + "</div>" +
    '<label class="muted" style="display:block;margin-top:8px">Notes (optional)<input class="f" data-in="slpf" data-k="notes" value="' + esc(f.notes || "") + '" placeholder="A short note, if you want one"></label>' +
    '<div class="row" style="margin-top:10px"><button class="btn pri grow" data-act="slpSave">' + (editing ? "Save changes" : "Save night") + "</button>" +
    (editing ? '<button class="btn' + (armed("delslp" + f.id) ? " armed" : "") + '" data-act="slpDel">' + (armed("delslp" + f.id) ? "Delete?" : "🗑") + "</button>" : "") +
    (editing ? '<button class="btn" data-act="slpNew">New</button>' : "") + "</div></div>";
  const wk = slpWeekSummary();
  h += '<div class="card"><div class="h3">This week</div>' + (wk
    ? '<div class="grid2"><div class="stat"><b>' + fmtSleep(wk.avg) + '</b><span class="muted">Average duration (' + wk.n + " night" + (wk.n === 1 ? "" : "s") + ")</span></div>" +
      '<div class="stat"><b>' + (wk.rAvg != null ? (Math.round(wk.rAvg * 10) / 10) + " / 5" : "—") + '</b><span class="muted">Average restedness</span></div></div>'
    : '<div class="muted">No nights logged this week yet.</div>') + "</div>";
  const all = (db.sleepLog || []).slice().sort((a, b) => b.date.localeCompare(a.date) || (b.wake || "").localeCompare(a.wake || ""));
  if (all.length) {
    h += '<div class="card"><div class="h3">Recent nights</div>' + all.slice(0, 14).map((x) =>
      '<button class="list-item" data-act="slpOpen" data-id="' + x.id + '"><span class="grow"><b>' + fmtD(dayT(x.date)) + '</b><br><span class="muted">' + esc(x.bed || "—") + " – " + esc(x.wake || "—") + (x.rest ? " · " + restLabel(x.rest) : "") + (x.notes ? " · " + esc(x.notes) : "") + '</span></span><span class="tag">' + fmtSleep(x.mins) + "</span></button>").join("") + "</div>";
  }
  return h;
}
function slpSave() {
  const f = slpForm(), dur = sleepMins(f.bed, f.wake);
  if (!f.date) { toast("Add the morning date"); return; }
  if (dur == null) { toast("Add a bedtime and a wake time"); return; }
  if (dur < 30 || dur > 20 * 60) { toast("That duration looks off. Check the times."); return; }
  update((d) => {
    d.sleepLog = d.sleepLog || [];
    const rec = { id: f.id || uid(), date: f.date, bed: f.bed, wake: f.wake, mins: dur, rest: f.rest || 0, notes: (f.notes || "").trim() };
    const i = d.sleepLog.findIndex((x) => x.id === rec.id || x.date === rec.date);
    if (i >= 0) { rec.id = d.sleepLog[i].id; d.sleepLog[i] = rec; } else d.sleepLog.push(rec);
    ui.slp = { id: rec.id, date: rec.date, bed: rec.bed, wake: rec.wake, rest: rec.rest, notes: rec.notes };
  });
  toast("Sleep logged: " + fmtSleep(dur)); render();
}

/* ---------------- Me: weekly snapshot ---------------- */
function weeklySnapshot() {
  const p = db.profile || {}, bw = (db.body || []).filter((e) => e.weight != null).sort((a, b) => a.date.localeCompare(b.date)), lw = bw[bw.length - 1];
  const now = lw ? lw.weight : p.weight, goal = p.goalWeight;
  const wkStart = monday(Date.now()), wk = weekStats(wkStart), tgt = db.settings.z2target || 210, useT = feat("zone2Target");
  const bp = bpSorted(), cut = isoDay(Date.now() - 7 * 864e5), w7 = bp.filter((b) => b.date >= cut);
  const av = (k) => Math.round(w7.reduce((a, b) => a + (b[k] || 0), 0) / w7.length);
  let wDelta = null;
  if (lw) { const old = bw.filter((e) => dayT(e.date) <= dayT(lw.date) - 6 * 864e5); if (old.length) wDelta = r2(lw.weight - old[old.length - 1].weight); }
  const start = bw.length ? bw[0].weight : p.weight;
  let h = '<div class="card snap"><div class="row"><div class="h3 grow" style="margin:0">This week</div><span class="muted">from ' + fmtD(wkStart) + "</span></div>";
  h += '<div class="snap-row"><span class="snap-l">Weight</span><span class="snap-v">' + (now != null ? "<b>" + fN(now) + " kg</b>" : "<b>—</b>") + "</span></div>";
  h += '<div class="muted snap-s">' + (now == null ? "Add your weight in Profile or under Body." : (goal != null ? "Goal " + fN(goal) + " kg · " + (now > goal ? fN(r2(now - goal)) + " kg to go" : now < goal ? "below goal by " + fN(r2(goal - now)) + " kg" : "at goal") : "Add a goal weight in Profile to see how far you have to go.") + (wDelta != null ? " · " + (wDelta > 0 ? "+" : "") + fN(wDelta) + " kg over the last week" : "")) + "</div>";
  if (now != null && goal != null && start != null && start > goal) h += '<div class="srbar"><div style="width:' + Math.max(0, Math.min(100, Math.round(((start - now) / (start - goal)) * 100))) + '%"></div></div>';
  h += '<div class="snap-row"><span class="snap-l">Blood pressure</span><span class="snap-v">' + (w7.length ? "<b>" + av("sys") + "/" + av("dia") + "</b>" : "<b>—</b>") + "</span></div>";
  h += '<div class="muted snap-s">' + (w7.length ? "Average of " + w7.length + " reading" + (w7.length === 1 ? "" : "s") + " in the last 7 days" : "No readings in the last 7 days. Add one under Stats › BP.") + "</div>";
  h += '<div class="snap-row"><span class="snap-l">Zone 2 minutes</span><span class="snap-v"><b>' + wk.z2 + "</b>" + (useT ? ' <small>/ ' + tgt + "</small>" : "") + "</span></div>";
  if (useT) h += '<div class="srbar"><div style="width:' + Math.max(0, Math.min(100, Math.round((wk.z2 / tgt) * 100))) + '%"></div></div>';
  else h += '<div class="muted snap-s">This week so far</div>';
  if (feat("sleepSnapshot") !== false) {
    const last = (db.sleepLog || []).slice().sort((a, b) => b.date.localeCompare(a.date))[0];
    const sum = slpWeekSummary();
    h += '<div class="snap-row"><span class="snap-l">Sleep</span><span class="snap-v">' + (last ? "<b>" + fmtSleep(last.mins) + "</b>" : "<b>—</b>") + "</span></div>";
    h += '<div class="muted snap-s">' + (last ? "Last night · " + fmtD(dayT(last.date)) + (last.rest ? " · " + restLabel(last.rest) : "") + (sum && sum.n > 1 ? " · this week avg " + fmtSleep(sum.avg) : "") : "No nights logged yet. Add one under Sleep.") + "</div>";
  }
  return h + nutritionSnapRows() + "</div>";
}

/* ---------------- Settings: My lists ---------------- */
function vMyLists() {
  const w = libRoutines().filter((t) => myOn("workouts", t.id) && !t._virtual).length, e = (db.kit || []).filter((k) => eqAvail(k.id)).length, s = db.stretchRoutines.filter((r) => myOn("stretching", r.id)).length + db.stretches.filter((m) => myOn("stretching", m.id)).length, m = (db.sits || []).filter((x) => myOn("sits", x.id)).length;
  return '<div class="card"><div class="h3">My lists</div><div class="muted" style="margin-bottom:6px">Each profile picks what it uses from the libraries. Switches live on each item, inside the section.</div>' +
    '<button class="btn block left" data-act="openMy" data-v="workouts"><span class="grow">My Workouts</span><span class="muted">' + w + ' on ›</span></button>' +
    '<button class="btn block left" data-act="openMy" data-v="equipment"><span class="grow">My Equipment</span><span class="muted">' + e + ' on ›</span></button>' +
    '<button class="btn block left" data-act="openMy" data-v="stretching"><span class="grow">My Stretching</span><span class="muted">' + s + ' on ›</span></button>' +
    '<button class="btn block left" data-act="openMy" data-v="sits"><span class="grow">My Sits</span><span class="muted">' + m + ' on ›</span></button>' +
    '<button class="btn block' + (armed("resetmy") ? " armed" : "") + '" data-act="resetMy">' + (armed("resetmy") ? "Tap again to reset the lists" : "Reset my lists to the starter defaults") + "</button>" +
    '<div class="muted" style="margin-top:6px">Reset switches off the starter items and keeps everything you made yourself. Nothing is deleted.</div></div>';
}

/* ---------------- actions and inputs for the libraries ---------------- */
const A4 = {
  seg: (el) => { ui[el.dataset.k] = el.dataset.v; ui.arm = null; render(); window.scrollTo(0, 0); },
  fPart: (el) => { F(el.dataset.s).part = el.dataset.v; keepScroll(render); },
  myToggle: (el) => {
    const k = el.dataset.k, id = el.dataset.id;
    if (k === "equipment" && id === EQ_BODY) return;
    const on = !myOn(k, id);
    if (k === "workouts" && on && !db.templates.some((t) => t.id === id)) materialiseStarter(id);
    update((d) => {
      d.my = d.my || {}; d.my[k] = d.my[k] || {}; d.my[k][id] = on;
      if (k === "workouts" && on) { const tp = d.templates.find((x) => x.id === id); d.my.exercises = d.my.exercises || {}; if (tp) (tp.exercises || []).forEach((we) => { if (we.exId && d.my.exercises[we.exId] === undefined) d.my.exercises[we.exId] = true; }); }
    });
    if (ui.sheet === "stdetail" || ui.sheet === "exDetail") renderSheet(); else keepScroll(render);
  },
  openMy: (el) => {
    const v = el.dataset.v; ui.setPage = null; ui.arm = null;
    if (v === "workouts") { ui.sec = "workout"; ui.tab = "routines"; ui.rtSeg = "my"; }
    else if (v === "equipment") { ui.sec = "workout"; ui.tab = "equipment"; ui.eqSeg = "my"; }
    else if (v === "sits") { ui.sec = "meditate"; ui.mdSeg = "my"; }
    else { ui.sec = "stretch"; ui.stSeg = "my"; }
    render(); window.scrollTo(0, 0);
  },
  resetMy: () => twoTap("resetmy", () => {
    update((d) => {
      const stock = (d.my && d.my.stock && typeof d.my.stock === "object") ? d.my.stock : {};
      Object.keys(stock).forEach((id) => {
        const b = stock[id];
        if (!b || typeof b !== "object") return;
        if (b.items && typeof b.items === "object") Object.keys(b.items).forEach((sid) => { if (b.items[sid]) b.items[sid].on = false; });
        if (b.range && typeof b.range === "object") b.range.on = false;
        if (Array.isArray(b.custom)) b.custom.forEach((c) => { if (c) c.on = true; });
      });
      d.my = { workouts: {}, equipment: {}, stretching: defaultMyStretching(), sits: defaultMySits(), stock, exercises: {} };
      exInUse(d).forEach((id) => { d.my.exercises[id] = true; });   // logged, routine and your own exercises stay
      /* things you made or imported yourself stay switched on; only the starter items go back to defaults */
      d.templates.forEach((t) => { if (!/^prog-/.test(t.id)) d.my.workouts[t.id] = true; });
      d.kit.forEach((k) => { if (!/^eq-/.test(k.id)) d.my.equipment[k.id] = true; });
      Object.keys(stock).forEach((id) => {
        const b = stock[id];
        if (b && Array.isArray(b.custom) && b.custom.some((c) => c && c.on)) d.my.equipment[id] = true;
      });
      d.stretches.concat(d.stretchRoutines).forEach((x) => { if (!SEED_ID.test(x.id)) d.my.stretching[x.id] = true; });
      (d.sits || []).forEach((x) => { if (!SEED_ID.test(x.id)) d.my.sits[x.id] = true; });
    });
    toast("My lists reset to the starter defaults"); render();
  }),
  exNeed: (el) => {
    const id = el.dataset.id;
    update((d) => { const e = d.exercises.find((x) => x.id === ui.exId); if (!e) return; e.needs = e.needs || []; const i = e.needs.indexOf(id); if (i >= 0) e.needs.splice(i, 1); else e.needs.push(id); });
    renderSheet();
  },
  /* stretch */
  stDetail: (el) => { ui.stId = el.dataset.id; ui.sheet = "stdetail"; resetDemoPause(); render(); $("#sheetInner").scrollTop = 0; },
  stStart: (el) => { const m = stOf(el.dataset.id); srBegin(m.name, srSteps({ items: [{ st: m.id, secs: null }] })); },
  srStart: (el) => { const r = db.stretchRoutines.find((x) => x.id === el.dataset.id); if (r) srBegin(r.name, srSteps(r)); },
  srPause: () => { const r = ui.sr; if (!r) return; if (r.paused) { r.end = Date.now() + r.left * 1000; r.paused = false; } else { r.left = (r.end - Date.now()) / 1000; r.paused = true; } renderSheet(); },
  srNext: () => srGo(ui.sr.i + 1),
  srPrev: () => srGo(ui.sr.i - 1),
  srClose: () => { closeDemoFs(true); ui.sr = null; ui.sheet = null; $("#sheet").hidden = true; render(); },
  stNewOpen: () => { ui.newSt = { name: "", area: "Full body", secs: 30, each: false, cue: "" }; render(); },
  newStArea: (el) => { if (ui.newSt) ui.newSt.area = el.dataset.v; render(); },
  newStEach: () => { if (ui.newSt) ui.newSt.each = !ui.newSt.each; render(); },
  stNewCancel: () => { ui.newSt = null; render(); },
  stNewSave: () => {
    const m = ui.newSt; if (!m || !String(m.name).trim()) { toast("Give the move a name"); return; }
    const mv = { id: uid(), name: String(m.name).trim(), area: m.area, secs: Math.max(5, Math.round(num(m.secs) || 30)), each: !!m.each, needs: [], cue: String(m.cue || "").trim(), custom: true };
    update((d) => { d.stretches.push(mv); d.my.stretching[mv.id] = true; });
    ui.newSt = null; toast("Move added to the library and My Stretching"); render();
  },
  stDel: (el) => twoTap("delst", () => { const id = el.dataset.id; update((d) => { d.stretches = d.stretches.filter((x) => x.id !== id); d.stretchRoutines.forEach((r) => { r.items = r.items.filter((it) => it.st !== id); }); }); closeSheet(); render(); }),
  srNew: () => { ui.sb = { id: uid(), isNew: true, name: "", notes: "", items: [], q: "" }; ui.sheet = "sbuilder"; render(); },
  srEdit: (el) => { const r = db.stretchRoutines.find((x) => x.id === el.dataset.id); if (r) { ui.sb = Object.assign(clone(r), { isNew: false, q: "" }); ui.sheet = "sbuilder"; render(); } },
  srCopy: (el) => { const r = db.stretchRoutines.find((x) => x.id === el.dataset.id); if (!r) return; const c = clone(r); c.id = uid(); c.name = r.name + " (copy)"; c.custom = true; update((d) => { d.stretchRoutines.push(c); d.my.stretching[c.id] = true; }); toast("Copied: it is in My Stretching, ready to edit"); render(); },
  srDel: (el) => twoTap("delsr" + el.dataset.id, () => { update((d) => { d.stretchRoutines = d.stretchRoutines.filter((x) => x.id !== el.dataset.id); }); render(); }),
  sbClose: () => { ui.sb = null; closeSheet(); render(); },
  sbAdd: (el) => { ui.sb.items.push({ st: el.dataset.id, secs: null }); renderSheet(); },
  sbRm: (el) => { ui.sb.items.splice(I(el, "e"), 1); renderSheet(); },
  sbUp: (el) => { const i = I(el, "e"), it = ui.sb.items; it.splice(i - 1, 0, it.splice(i, 1)[0]); renderSheet(); },
  sbSave: () => {
    const b = ui.sb; if (!b) return;
    if (!String(b.name).trim()) { toast("Give the routine a name"); return; }
    if (!b.items.length) { toast("Add at least one move"); return; }
    const r = { id: b.id, name: String(b.name).trim(), notes: String(b.notes || "").trim(), custom: true, items: b.items.map((it) => ({ st: it.st, secs: it.secs || null })) };
    update((d) => { const i = d.stretchRoutines.findIndex((x) => x.id === r.id); if (i >= 0) d.stretchRoutines[i] = r; else { d.stretchRoutines.push(r); d.my.stretching[r.id] = true; } });
    ui.sb = null; toast('Saved "' + r.name + '"'); closeSheet(); render();
  },
  /* breathe */
  brPat: (el) => { ui.br.pat = el.dataset.v; render(); },
  brMins: (el) => { ui.br.mins = I(el, "v"); render(); },
  brStart: () => { Object.assign(ui.br, { running: true, start: Date.now(), lastPh: -1 }); render(); paintBreathe(); },
  brStop: () => { brFinish(false); },
  /* meditate */
  mdPick: (el) => { ui.md = ui.md || { sit: "md-quiet-sit", mins: 5, running: false }; ui.md.sit = el.dataset.id; ui.mdSeg = "my"; render(); },
  mdMins: (el) => { ui.md = ui.md || { sit: "md-quiet-sit", mins: 5, running: false }; ui.md.mins = I(el, "v"); render(); },
  mdStart: () => { ui.md = ui.md || { sit: "md-quiet-sit", mins: 5 }; Object.assign(ui.md, { running: true, start: Date.now() }); syncWakeLock(); render(); paintMeditate(); },
  mdStop: () => { mdFinish(false); },
  /* sleep */
  slpRest: (el) => { slpForm().rest = I(el, "v"); keepScroll(render); },
  slpSave: () => slpSave(),
  slpNew: () => { ui.slp = { id: null, date: isoDay(Date.now()), bed: "", wake: "", rest: 0, notes: "" }; render(); window.scrollTo(0, 0); },
  slpOpen: (el) => { const x = (db.sleepLog || []).find((r) => r.id === el.dataset.id); if (x) { ui.slp = { id: x.id, date: x.date, bed: x.bed, wake: x.wake, rest: x.rest || 0, notes: x.notes || "" }; render(); window.scrollTo(0, 0); } },
  slpDel: () => {
    const f = slpForm(); if (!f.id) return;
    twoTap("delslp" + f.id, () => { update((d) => { d.sleepLog = (d.sleepLog || []).filter((x) => x.id !== f.id); }); ui.slp = slpDefaults(); toast("Night removed"); render(); });
  }
};
const IN4 = {
  fq: (el) => {
    const s = el.dataset.s, box = document.getElementById("fl-" + s); F(s).q = el.value;
    if (s === "eq") { if (box) box.innerHTML = eqRows(ui.eqSeg || "my"); return; }
    if (s === "ex") { if (box) box.innerHTML = exTabRows(ui.exSeg || "my"); return; }
    if (s === "md") { if (box) box.innerHTML = sitRows("lib"); return; }
    const fn = { wm: myRoutineList, wl: libRoutineList, sm: stMyList, sl: stLibList }[s]; if (box && fn) box.innerHTML = fn();
  },
  fEq: (el) => { F(el.dataset.s).eq = el.value; render(); },
  newSt: (el) => { if (ui.newSt) ui.newSt[el.dataset.k] = el.value; },
  sb: (el) => { if (ui.sb) ui.sb[el.dataset.k] = el.value; },
  sbsecs: (el) => { if (ui.sb) { const v = num(el.value); ui.sb.items[I(el, "e")].secs = v != null && v >= 5 ? Math.round(v) : null; } },
  sbq: (el) => { if (ui.sb) { ui.sb.q = el.value; const b = $("#sbList"); if (b) b.innerHTML = sbRows(el.value.toLowerCase()); } },
  slpf: (el) => { const f = slpForm(); f[el.dataset.k] = el.value; if (el.dataset.k === "bed" || el.dataset.k === "wake" || el.dataset.k === "date") keepScroll(render); }
};

function stopBreatheQuiet() { if (ui.br && ui.br.running) brFinish(false); }
function stopQuietTimers() { stopBreatheQuiet(); stopMeditateQuiet(); }
IN4.fMu = (el) => { F("ex").mu = el.value; render(); };
IN4.pickEq = (el) => { if (ui.pick) { ui.pick.eq = el.value; renderSheet(); } };

/* ---------------- UI state (not saved) ---------------- */
const ui = {
  sec: "home", stTab: "overview",
  tab: "workout",
  sheet: null,        // null | "picker" | "builder" | "exDetail"
  pick: null,         // picker state {q, part, sel[], target: "active"|"builder", mk}
  rb: null,           // routine being built {id, name, folder, notes, exercises[]}
  exId: null, metric: "",
  exSeg: "my", newEx: null,
  histSeg: "workouts", openW: null, summary: null,
  bodyIn: { date: isoDay(Date.now()) }, bodyMetric: "weight",
  arm: null,          // key of a button waiting for its second "are you sure" tap
  paste: "",
  rest: null,         // {end, total} rest timer
  picking: true,
  currentUnlocked: false,
  unlockId: null,
  adding: false,
  setPage: null,
  picker: {},
  secForm: {},
  eqSeg: "my", rtSeg: "my", stSeg: "my", slKind: "routines", br: null, sr: null, sb: null, newSt: null, stId: null, eqOpen: {}, eqAdd: {},
  liveDemoHidden: false,
  demoFsOpen: false,
  demoFsVid: null
};
ui.rest = null;

/* ---------------- workout maths (ported from the Page) ---------------- */
function fieldsFor(type) { return type === "cardio" ? [["km", "km"], ["min", "min"]] : type === "duration" ? [["w", "+kg"], ["sec", "sec"]] : [["w", "kg"], ["r", "reps"]]; }
function getF(s, k) { if (!s) return null; if (k === "min") return s.sec == null ? null : r2(s.sec / 60); return s[k] == null ? null : s[k]; }
function setF(s, k, v) {
  if (k === "min") s.sec = v == null ? null : Math.round(v * 60);
  else if (k === "r" || k === "sec") s[k] = v == null ? null : Math.round(v);
  else s[k] = v;
}
const hasData = (s, type) => (type === "cardio" ? s.km != null || s.sec != null : type === "duration" ? s.sec != null : s.r != null);
function setTxt(s, type) {
  if (!s) return "";
  if (type === "cardio") { const a = []; if (s.km != null) a.push(fN(s.km) + " km"); if (s.sec != null) a.push(clock(s.sec)); return a.join(" · "); }
  if (type === "duration") return (s.w ? "+" + fN(s.w) + " kg · " : "") + (s.sec != null ? s.sec + "s" : "");
  return (s.w != null ? fN(s.w) + " kg" : "BW") + " × " + (s.r != null ? s.r : "?") + (s.rpe != null ? " @" + fN(s.rpe) : "");
}
/* Set labels: warm-ups "W", drop "D", failure "F", working sets numbered 1,2,3... */
function setLabels(sets) { let n = 0; return sets.map((s) => (s.type === "W" ? "W" : (n++, s.type === "D" ? "D" : s.type === "F" ? "F" : String(n)))); }
const newSet = () => ({ id: uid(), type: "N", w: null, r: null, km: null, sec: null, rpe: null, done: false });
const NEXT_TYPE = { N: "W", W: "D", D: "F", F: "N" };
function sessStats(sets, type) {
  const o = { maxW: 0, e1: 0, setVol: 0, vol: 0, reps: 0, km: 0, sec: 0, best: null };
  sets.filter((s) => s.type !== "W").forEach((s) => {
    const w = s.w || 0, r = s.r || 0;
    if (type === "weight") { if (w > o.maxW) o.maxW = w; const e = e1rm(w, r); if (e > o.e1) { o.e1 = e; o.best = s; } if (w * r > o.setVol) o.setVol = w * r; o.vol += w * r; if (r > o.reps) o.reps = r; }
    else { if ((s.km || 0) > o.km) o.km = s.km || 0; if ((s.sec || 0) > o.sec) o.sec = s.sec || 0; if (w > o.maxW) o.maxW = w; o.vol += type === "cardio" ? s.km || 0 : s.sec || 0; }
  });
  return o;
}
const exOf = (id) => db.exercises.find((e) => e.id === id) || { id, name: "(deleted exercise)", part: "Other", type: "weight", custom: false };
const sortedW = () => db.workouts.slice().sort((a, b) => b.start - a.start);
/* Sets from the most recent finished workout that had this exercise. */
function lastSession(id) {
  for (const w of sortedW()) { const sets = []; w.exercises.forEach((we) => { if (we.exId === id) sets.push(...we.sets); }); if (sets.length) return sets; }
  return null;
}
/* Every session for an exercise, oldest first. */
function exSessions(id) {
  const out = [];
  sortedW().reverse().forEach((w) => { const sets = []; w.exercises.forEach((we) => { if (we.exId === id) sets.push(...we.sets); }); if (sets.length) out.push({ w, sets }); });
  return out;
}
const wVolume = (w) => { let v = 0; w.exercises.forEach((we) => { if (exOf(we.exId).type === "weight") we.sets.forEach((s) => { if (s.type !== "W") v += (s.w || 0) * (s.r || 0); }); }); return v; };
const workSets = (w) => w.exercises.reduce((n, we) => n + we.sets.filter((s) => s.type !== "W").length, 0);
/* Best all-time est. 1RM for an exercise (finished workouts only). */
function bestE1(id) { let b = 0; db.workouts.forEach((w) => w.exercises.forEach((we) => { if (we.exId === id) we.sets.forEach((s) => { if (s.type !== "W") b = Math.max(b, e1rm(s.w || 0, s.r || 0)); }); })); return b; }
/* Weekly streak: consecutive weeks (Mon-Sun) with at least one workout, counting back from this week. */
function weekStreak() {
  const wk = (t) => { const d = new Date(t); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return d.getTime(); };
  const set = new Set(db.workouts.map((w) => wk(w.start)));
  let cur = wk(Date.now()), n = 0;
  if (!set.has(cur)) cur = wk(cur - 3 * 864e5); // this week not trained yet: count from last week
  while (set.has(cur)) { n++; cur = wk(cur - 3 * 864e5); }
  return n;
}

/* ---------------- toast, sound, vibration, wake lock ---------------- */
let toastT = null;
function toast(m) { const el = $("#toast"); el.textContent = m; el.hidden = false; clearTimeout(toastT); toastT = setTimeout(() => (el.hidden = true), 2600); }
let AC = null;
/* iOS only plays sound after a tap has "unlocked" audio, so we do that on first touch. */
function unlockAudio() { try { if (!AC && window.AudioContext) AC = new AudioContext(); if (AC && AC.state === "suspended") AC.resume(); } catch (e) { /* no audio */ } }
function alarm() {
  try {
    if (db.settings.sound && AC) {
      const t0 = AC.currentTime;
      [0, 0.25, 0.5].forEach((d, i) => { const o = AC.createOscillator(), g = AC.createGain(); o.frequency.value = i === 2 ? 1320 : 880; g.gain.setValueAtTime(0.0001, t0 + d); g.gain.exponentialRampToValueAtTime(0.5, t0 + d + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t0 + d + 0.2); o.connect(g); g.connect(AC.destination); o.start(t0 + d); o.stop(t0 + d + 0.22); });
    }
    if (db.settings.vibrate && navigator.vibrate) navigator.vibrate([300, 120, 300, 120, 500]);
  } catch (e) { /* ignore */ }
}
let wakeLock = null;
/* Keep the screen on during a workout (where the browser supports it). */
async function syncWakeLock() {
  try {
    const want = ((db.active && db.settings.awake) || (ui.md && ui.md.running) || (ui.br && ui.br.running)) && document.visibilityState === "visible";
    if (want && !wakeLock && navigator.wakeLock) { wakeLock = await navigator.wakeLock.request("screen"); wakeLock.addEventListener("release", () => (wakeLock = null)); }
    if (!want && wakeLock) { wakeLock.release(); wakeLock = null; }
  } catch (e) { wakeLock = null; }
}

/* ---------------- rest timer ---------------- */
function startRest(sec) { ui.rest = { end: Date.now() + sec * 1000, total: sec }; localStorage.setItem(restKey(), JSON.stringify(ui.rest)); paintTimers(); }
function stopRest() {
  const was = !!ui.rest;
  ui.rest = null; localStorage.removeItem(restKey()); paintTimers();
  if (was && ui.sec === "workout" && db && db.active && !ui.sheet) render();
}
/* Called twice a second: updates only the clocks, not the whole page.
   During a workout the rest bar is always on screen: counting down, or
   showing the next rest with a Start button. */
function paintTimers() {
  const bar = $("#restBar"), skip = $("#restBar .rb-skip");
  if (ui.rest && ui.rest.end - Date.now() <= 0) { stopRest(); alarm(); toast("Rest over: next set!"); return; }
  if (ui.sec !== "workout" || !db.settings.setupDone) { bar.hidden = true; document.body.classList.remove("resting"); }
  else if (ui.rest) {
    const left = (ui.rest.end - Date.now()) / 1000;
    if (left <= 0) { stopRest(); alarm(); toast("Rest over: next set!"); return; }
    bar.hidden = false; bar.classList.remove("idle"); document.body.classList.add("resting");
    $("#restClock").textContent = clock(Math.ceil(left));
    $("#restFill").style.width = Math.min(100, 100 - (left / ui.rest.total) * 100) + "%";
    skip.textContent = "Skip";
  } else if (db.active) {
    bar.hidden = false; bar.classList.add("idle"); document.body.classList.add("resting");
    $("#restClock").innerHTML = '<span class="rb-lab">Rest</span>' + clock(ui.nextRest || db.settings.rest);
    $("#restFill").style.width = "0%"; skip.textContent = "Start";
  } else { bar.hidden = true; document.body.classList.remove("resting"); }
  $("#topRight").textContent = db.active ? clock((Date.now() - db.active.start) / 1000) : "";
  paintRestDemo();
}

/* ---------------- workout actions ---------------- */
function startWorkout(src, tplId) {
  const h = new Date().getHours();
  const w = { id: uid(), name: src ? src.name : h < 12 ? "Morning Workout" : h < 17 ? "Afternoon Workout" : "Evening Workout",
    start: Date.now(), end: 0, notes: "", templateId: tplId || null,
    exercises: src ? src.exercises.map((we) => ({ exId: we.exId, ss: we.ss || null, rest: we.rest || null, notes: we.notes || null, lo: we.lo || null, hi: we.hi || null, kind: we.kind || null,
      // planned/previous values become placeholders ("ph"); the boxes start empty
      sets: we.sets.map((s) => ({ ...newSet(), type: s.type || "N", ph: { w: s.w, r: s.r, km: s.km, sec: s.sec } })) })) : [] };
  update((d) => { d.active = w; });
  stopRest(); ui.summary = null; ui.sec = "workout"; ui.tab = "workout"; closeSheet();
  if (!src) { ui.pick = { q: "", part: "All", sel: [], target: "active", mk: null }; ui.sheet = "picker"; }
  syncWakeLock(); render();
}
function finishWorkout() {
  const a = db.active; if (!a) return;
  const exs = a.exercises.map((we) => ({ ...we, sets: we.sets.filter((s) => s.done).map((s) => { const o = { ...s }; delete o.ph; return o; }) })).filter((we) => we.sets.length);
  if (!exs.length) { toast("Tick at least one set first, or cancel the workout."); return; }
  hrToActive();
  const w = { id: a.id, name: a.name || "Workout", start: a.start, end: Date.now(), notes: a.notes || "", templateId: a.templateId, exercises: exs };
  ["hrAvg", "hrMax", "z2min", "readiness", "readyNote", "deload"].forEach((k) => { if (a[k] != null && a[k] !== "") w[k] = a[k]; });
  // personal records: compare this session with every earlier one
  const pbs = [];
  Array.from(new Set(exs.map((we) => we.exId))).forEach((id) => {
    const ex = exOf(id), prev = exSessions(id); if (!prev.length) return;
    const b = prev.map((p) => sessStats(p.sets, ex.type));
    const mx = (k) => Math.max(...b.map((x) => x[k]));
    const st = sessStats(exs.filter((we) => we.exId === id).flatMap((we) => we.sets), ex.type);
    if (ex.type === "weight") {
      if (st.maxW > mx("maxW")) pbs.push(ex.name + ": heaviest " + fN(st.maxW) + " kg");
      if (st.e1 > mx("e1") + 0.01) pbs.push(ex.name + ": est. 1RM " + fN(Math.round(st.e1 * 10) / 10) + " kg");
      if (st.vol > mx("vol")) pbs.push(ex.name + ": volume " + fK(st.vol) + " kg");
    } else { if (st.km > mx("km")) pbs.push(ex.name + ": distance " + fN(st.km) + " km"); if (st.sec > mx("sec")) pbs.push(ex.name + ": time " + clock(st.sec)); }
  });
  w.pbs = pbs;
  update((d) => { d.workouts.push(w); d.active = null; });
  stopRest(); ui.summary = w; ui.openW = w.id; ui.sec = "workout"; ui.tab = "history"; ui.histSeg = "workouts";
  syncWakeLock(); render(); window.scrollTo(0, 0);
}
const tplFrom = (w) => ({ id: uid(), name: w.name, folder: null, notes: null, exercises: w.exercises.map((we) => ({ exId: we.exId, ss: we.ss || null, rest: we.rest || null, notes: we.notes || null, lo: we.lo || null, hi: we.hi || null, kind: we.kind || null, sets: we.sets.map((s) => ({ id: uid(), type: s.type || "N", w: s.w, r: s.r, km: s.km, sec: s.sec, rpe: null })) })) });
const editActive = (fn) => update((d) => { if (d.active) fn(d.active); });
/* Previous set to show for set j: same position among warm-ups or working sets last time. */
function prevFor(we, j) {
  const prev = lastSession(we.exId); if (!prev) return null;
  const isW = we.sets[j].type === "W";
  const idx = we.sets.slice(0, j).filter((x) => (x.type === "W") === isW).length;
  return prev.filter((x) => (x.type === "W") === isW)[idx] || null;
}
/* Placeholder values: last time first, otherwise the routine's planned values. */
const phFor = (we, j) => prevFor(we, j) || we.sets[j].ph || null;
/* Tick a set: fills blanks from previous/planned values, then starts the rest timer
   (in a superset, only after the last exercise of the group). */
function tick(ei, si) {
  const a = db.active; if (!a) return;
  const we = a.exercises[ei], s = we.sets[si], ex = exOf(we.exId);
  const beforeMove = currentWorkoutMove();
  if (s.done) { editActive((x) => { x.exercises[ei].sets[si].done = false; }); render(); return; }
  const ph = phFor(we, si), c = clone(s);
  if (ph) fieldsFor(ex.type).forEach(([k]) => { if (getF(c, k) == null && getF(ph, k) != null) setF(c, k, getF(ph, k)); });
  if (!hasData(c, ex.type)) { toast(ex.type === "weight" ? "Enter reps first" : "Enter a value first"); return; }
  c.done = true;
  editActive((x) => { x.exercises[ei].sets[si] = c; });
  const grp = we.ss ? a.exercises.map((x, k) => ({ x, k })).filter((o) => o.x.ss === we.ss) : [];
  ui.nextRest = we.rest || db.settings.rest;
  // cardio only rests when its routine says so (e.g. SkiErg easy minutes)
  if ((grp.length < 2 || grp[grp.length - 1].k === ei) && (ex.type !== "cardio" || we.rest)) startRest(ui.nextRest);
  if (db.settings.vibrate && navigator.vibrate) navigator.vibrate(30);
  const afterMove = currentWorkoutMove();
  if (!beforeMove || !afterMove || beforeMove.id !== afterMove.id) resetDemoPause();
  render();
}

/* ---------------- routines ---------------- */
function openBuilder(src) {
  ui.rb = src ? { id: src.id, name: src.name, folder: src.folder || "", notes: src.notes || "", exercises: clone(src.exercises) } : { id: null, name: "", folder: "", notes: "", exercises: [] };
  ui.sheet = "builder"; render(); $("#sheetInner").scrollTop = 0;
}
function saveRb() {
  const r = ui.rb; if (!r) return;
  const name = r.name.trim(); if (!name) { toast("Give the routine a name"); return; }
  if (!r.exercises.length) { toast("Add at least one exercise"); return; }
  const cnt = {}; r.exercises.forEach((we) => { if (we.ss) cnt[we.ss] = (cnt[we.ss] || 0) + 1; });
  const tp = { id: r.id || uid(), name, folder: r.folder.trim() || null, notes: r.notes.trim() || null,
    exercises: r.exercises.map((we) => ({ exId: we.exId, ss: we.ss && cnt[we.ss] > 1 ? we.ss : null, rest: we.rest || null, notes: (we.notes || "").trim() || null, lo: we.lo || null, hi: we.hi || null, kind: we.kind || null, sets: we.sets.map((s) => ({ id: s.id, type: s.type || "N", w: s.w, r: s.r, km: s.km, sec: s.sec, rpe: null })) })) };
  update((d) => { const i = d.templates.findIndex((x) => x.id === tp.id); if (i >= 0) d.templates[i] = tp; else d.templates.push(tp); });
  ui.rb = null; toast('Saved "' + name + '"'); closeSheet(); render();
}
/* Routines grouped by folder, in the order they were made (so the plan reads Mon → Sun). */
function folderGroups() {
  const m = new Map();
  db.templates.forEach((tp) => { const f = tp.folder || ""; if (!m.has(f)) m.set(f, []); m.get(f).push(tp); });
  return Array.from(m.entries()).sort((a, b) => (a[0] === "" ? 1 : b[0] === "" ? -1 : 0));
}
function tgtTxt(s, type) {
  if (type === "cardio") { const a = []; if (s.km != null) a.push(fN(s.km) + " km"); if (s.sec != null) a.push(fN(r2(s.sec / 60)) + " min"); return a.join(" · "); }
  if (type === "duration") return (s.sec != null ? s.sec + "s" : "") + (s.w ? " +" + fN(s.w) + " kg" : "");
  return (s.w != null ? fN(s.w) + " kg" : "") + (s.r != null ? (s.w != null ? " × " : "") + s.r + " reps" : "");
}
function closeSheet() { closeDemoFs(true); pauseExDemo(); ui.sheet = null; ui.pick = null; ui.exId = null; ui.sr = null; ui.sb = null; ui.stId = null; $("#sheet").hidden = true; }

/* ---------------- import / export ---------------- */
const buildJSON = () => JSON.stringify({ ...db, exportedAt: new Date().toISOString(), note: "MOT Arete backup (jkm-gymlog format). start/end are epoch milliseconds. Weights kg, distance km, durations seconds. Set type N normal, W warm-up, D drop, F failure. e1RM uses Epley." }, null, 1);
function csvCell(v) { const s = v == null ? "" : String(v); return /[",\n\r]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; }
/* Strong-style CSV of every set */
function buildCSV() {
  const rows = [["Date", "Workout Name", "Duration", "Exercise Name", "Set Order", "Weight", "Reps", "RPE", "Notes", "Distance", "Seconds", "Workout Notes", "Set Type"]];
  sortedW().reverse().forEach((w) => {
    const d = fmtD(w.start) + " " + fmtT(w.start), dur = fmtDur((w.end || w.start) - w.start);
    w.exercises.forEach((we) => { const ex = exOf(we.exId), L = setLabels(we.sets); we.sets.forEach((s, j) => rows.push([d, w.name, dur, ex.name, L[j] === "D" || L[j] === "F" ? String(we.sets.slice(0, j + 1).filter((x) => x.type !== "W").length) : L[j], fN(s.w), s.r, fN(s.rpe), we.notes || "", fN(s.km), s.sec, w.notes || "", s.type === "W" ? "Warm-up" : s.type === "D" ? "Drop" : s.type === "F" ? "Failure" : "Normal"])); });
  });
  return rows.map((r) => r.map(csvCell).join(",")).join("\r\n");
}
function buildBodyCSV() {
  const rows = [["Date", ...BM.map((b) => b[1] + " (" + b[2] + ")"), "Notes"]];
  db.body.slice().sort((a, b) => a.date.localeCompare(b.date)).forEach((e) => rows.push([fmtD(dayT(e.date)), ...BM.map((b) => fN(e[b[0]])), e.notes || ""]));
  return rows.map((r) => r.map(csvCell).join(",")).join("\r\n");
}
/* Share sheet on iPhone (Save to Files, AirDrop, Mail...), else a normal download. */
async function shareFile(name, text, mime) {
  try {
    const file = new File([text], name, { type: mime });
    if (navigator.canShare && navigator.canShare({ files: [file] })) { await navigator.share({ files: [file], title: name }); return; }
  } catch (e) { if (e && e.name === "AbortError") return; }
  try { const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([text], { type: mime })); a.download = name; document.body.appendChild(a); a.click(); setTimeout(() => a.remove(), 1500); } catch (e) { toast("Download blocked: use Copy instead"); }
}
async function copyText(text) { try { await navigator.clipboard.writeText(text); toast("Copied to clipboard"); } catch (e) { toast("Copy blocked: use Export file instead"); } }
/* Accepts a MOT Arete / MOT Gym / Gym Log Page export (format "jkm-gymlog"). */
function keepProfileIdentity() {
  const p = (db && db.profile) || {}, out = {};
  ["name", "dob", "firstName", "lastName", "phone", "email"].forEach((k) => { if (p[k]) out[k] = p[k]; });
  if (p.pin) out.pin = p.pin;
  return out;
}
function applyProfileIdentity(keep) {
  if (!keep || !(keep.name || keep.dob || keep.pin)) return;
  db.profile = Object.assign(defaultProfile(), db.profile || {}, keep);
  if (keep.name) db.settings.displayName = keep.name;
}
function restore(text, mode) {
  let j;
  try { j = JSON.parse(text); } catch (e) { toast("That isn't valid JSON"); return false; }
  if (!j || !Array.isArray(j.workouts)) { toast("Not a MOT Arete / MOT Gym backup"); return false; }
  const keep = keepProfileIdentity();
  if (mode === "replace") { db = migrate(j); db.settings.setupDone = true; applyProfileIdentity(keep); save(); }
  else update((d) => {
    const mergeIn = (a, b) => { const m = new Map(a.map((x) => [x.id, x])); (b || []).forEach((x) => m.set(x.id, x)); return Array.from(m.values()); };
    d.exercises = mergeIn(d.exercises, j.exercises); d.workouts = mergeIn(d.workouts, j.workouts); d.templates = mergeIn(d.templates, j.templates); d.body = mergeIn(d.body, j.body); d.bp = mergeIn(d.bp || [], j.bp); d.kit = mergeIn(d.kit || [], j.kit);
    d.stretches = mergeIn(d.stretches || [], j.stretches); d.stretchRoutines = mergeIn(d.stretchRoutines || [], j.stretchRoutines);
    d.stretchLog = mergeIn(d.stretchLog || [], j.stretchLog); d.breathLog = mergeIn(d.breathLog || [], j.breathLog);
    d.sits = mergeIn(d.sits || [], j.sits); d.meditateLog = mergeIn(d.meditateLog || [], j.meditateLog); d.sleepLog = mergeIn(d.sleepLog || [], j.sleepLog);
    d.my = d.my || { workouts: {}, equipment: {}, stretching: {}, sits: {} };
    ["workouts", "equipment", "stretching", "sits", "exercises"].forEach((k) => { d.my[k] = Object.assign(d.my[k] || {}, (j.my || {})[k] || {}); });
    if (j.my && j.my.stock && typeof j.my.stock === "object") {
      d.my.stock = d.my.stock || {};
      Object.keys(j.my.stock).forEach((pid) => {
        const src = j.my.stock[pid] || {}, dst = d.my.stock[pid] || (d.my.stock[pid] = { items: {}, custom: [], range: {} });
        dst.items = Object.assign(dst.items || {}, src.items || {});
        dst.custom = mergeIn(dst.custom || [], src.custom || []);
        if (src.range) dst.range = Object.assign(dst.range || {}, src.range);
      });
    }
    nutMerge(d, j);
    tagExercises(d); (d.kit || []).forEach((k) => { if (k.custom === undefined) k.custom = !SEED_ID.test(k.id); });
    /* what the imported file uses lands in My Exercises (a switch you already set, on or off, is left alone) */
    d.my.exercises = d.my.exercises || {};
    d.exercises.forEach((e) => { if (!e.cat && !e.custom && EX_SEED_ID.test(String(e.id))) e.cat = EXLIB_CAT[e.id] || exAutoCat(e); });
    exInUse(d).forEach((id) => { if (d.my.exercises[id] === undefined) d.my.exercises[id] = true; });
    if (j.settings) Object.assign(d.settings, j.settings);
    d.settings.libV = Math.max(d.settings.libV || 0, 6);
    d.settings.setupDone = true;
    if (j.units) d.units = Object.assign(d.units || {}, j.units);
    if (!d.active && j.active) d.active = j.active;
    applyProfileIdentity(keep);
  });
  ui.paste = "";
  toast((mode === "replace" ? "Restored: " : "Merged: ") + db.workouts.length + " workouts, " + db.templates.length + " routines" + ((db.bp || []).length ? ", " + db.bp.length + " BP readings" : ""));
  render(); return true;
}

/* ---------------- SVG line chart ----------------
   series: [{pts:[{t,v}], color, label, thin}]; opts.ref = horizontal dashed lines.
   Shows 4 grid lines, start/middle/end dates, the latest value, and (one series) the best point. */
function chart(series, unit, opts) {
  opts = opts || {};
  series = series.filter((s) => s.pts.length);
  const all = series.flatMap((s) => s.pts);
  if (!all.length) return '<div class="muted" style="padding:16px 0">Nothing logged yet.</div>';
  if (all.length < 2) return '<div class="muted" style="padding:16px 0">One entry so far: ' + fN(all[0].v) + " " + unit + ". Log another to see a trend.</div>";
  const W = 340, H = 190, L = 34, R = 40, T = 12, B = 24;
  const vs = all.map((p) => p.v).concat(opts.ref || []);
  let lo = Math.min(...vs), hi = Math.max(...vs); const padV = (hi - lo) * 0.08 || 1; lo -= padV; hi += padV;
  const ts = all.map((p) => p.t), t0 = Math.min(...ts), t1 = Math.max(...ts) === t0 ? t0 + 1 : Math.max(...ts);
  const x = (t) => L + ((t - t0) / (t1 - t0)) * (W - L - R), y = (v) => T + (1 - (v - lo) / (hi - lo)) * (H - T - B);
  let g = "";
  for (let i = 0; i <= 3; i++) { const v = lo + ((hi - lo) * i) / 3; g += '<line x1="' + L + '" y1="' + y(v).toFixed(1) + '" x2="' + (W - R) + '" y2="' + y(v).toFixed(1) + '" stroke="#262b33"/><text x="2" y="' + (y(v) + 3).toFixed(1) + '">' + Math.round(v) + "</text>"; }
  (opts.ref || []).forEach((v) => { g += '<line x1="' + L + '" y1="' + y(v).toFixed(1) + '" x2="' + (W - R) + '" y2="' + y(v).toFixed(1) + '" stroke="#fbbf24" stroke-dasharray="4 4" stroke-width="1"/>'; });
  [t0, (t0 + t1) / 2, t1].forEach((t, i) => { g += '<text x="' + x(t).toFixed(1) + '" y="' + (H - 6) + '" text-anchor="' + ["start", "middle", "end"][i] + '">' + fmtD(t) + "</text>"; });
  series.forEach((s) => {
    const pts = s.pts.slice().sort((a, b) => a.t - b.t);
    g += '<polyline points="' + pts.map((p) => x(p.t).toFixed(1) + "," + y(p.v).toFixed(1)).join(" ") + '" fill="none" stroke="' + s.color + '" stroke-width="' + (s.thin ? 1.5 : 2.5) + '" stroke-linejoin="round" stroke-linecap="round"/>';
    if (pts.length <= 60 && !s.thin) g += pts.map((p) => '<circle cx="' + x(p.t).toFixed(1) + '" cy="' + y(p.v).toFixed(1) + '" r="2.6" fill="' + s.color + '"/>').join("");
    const last = pts[pts.length - 1];
    g += '<text x="' + (W - R + 4) + '" y="' + (y(last.v) + 3).toFixed(1) + '" style="fill:' + s.color + ';font-weight:800;font-size:11px">' + fN(last.v) + "</text>";
  });
  if (series.length === 1) { const best = series[0].pts.reduce((b, p) => (p.v > b.v ? p : b)); g += '<circle cx="' + x(best.t).toFixed(1) + '" cy="' + y(best.v).toFixed(1) + '" r="6" fill="none" stroke="#a8793a" stroke-width="2"/>'; }
  return '<svg class="chart" viewBox="0 0 ' + W + " " + H + '">' + g + "</svg>";
}

/* =====================================================================
   STARTER TEMPLATES — optional Strength week + MOT Full Body routines.
   Fixed ids, so loading again updates them instead of making duplicates.
   Set spec: "W" = warm-up, "N" = working set. lo/hi = target rep range
   used by the next-session suggestion. kind: "yates" | "posture" | "cardio".
   These are generic exercise templates, not anyone's personal log.
   ===================================================================== */
const PROG_EX = [ // extra exercises the starter templates use that aren't in the base library
  ["Cross-Trainer (Zone 2)", "Cardio", "cardio"], ["SkiErg", "Cardio", "cardio"],
  ["Chin Tuck (Wall)", "Other", "weight"], ["Neck Isometrics (4 ways)", "Other", "duration"], ["Wall Slide", "Shoulders", "weight"],
  ["Band Pull-Apart", "Shoulders", "weight"], ["Thoracic Extension (Bench)", "Back", "weight"], ["Y-T-W Raise (Dumbbell)", "Shoulders", "weight"],
  ["Smith Low-Incline Press", "Chest", "weight"], ["Cable Fly", "Chest", "weight"], ["Goblet Squat (Kettlebell)", "Legs", "weight"], ["Landmine Squat", "Legs", "weight"],
  ["Half Hex-Bar Deadlift", "Legs", "weight"], ["Slider Leg Curl", "Legs", "weight"], ["Farmer's Carry (Dumbbell)", "Other", "duration"],
  ["Chest-Supported Row (Dumbbell)", "Back", "weight"], ["Neutral-Grip Lat Pulldown (Cable)", "Back", "weight"], ["Single-Arm Lateral Raise (Cable)", "Shoulders", "weight"],
  ["Rear-Delt Raise (Incline, Dumbbell)", "Shoulders", "weight"], ["Rope Hammer Curl (Cable)", "Arms", "weight"],
  ["Wide-Grip Lat Pulldown (Cable)", "Back", "weight"], ["Trap-Bar Deadlift", "Legs", "weight"], ["Kneeling Landmine Press", "Shoulders", "weight"],
  ["Smith Flat Bench Press", "Chest", "weight"], ["TRX Inverted Row", "Back", "weight"], ["Smith Shoulder Press", "Shoulders", "weight"],
  ["Rope Biceps Curl (Cable)", "Arms", "weight"], ["Landmine Thruster", "Legs", "weight"], ["Trap-Bar Pendlay Row", "Back", "weight"],
  ["Landmine RDL", "Legs", "weight"], ["Smith Incline Press", "Chest", "weight"]
];
const pid = (name) => "p-" + slug(name);         // id for a programme exercise
const lib = (name) => "x-" + slug(name);         // id for a base-library exercise
const CUE_NECK = "Neutral head and neck. ";
/* Builds one routine exercise. sets: e.g. "WWN" = 2 warm-ups + 1 working set. */
function px(exId, sets, o) {
  o = o || {};
  return { exId, ss: o.ss || null, rest: o.rest || null, notes: o.cue || null, lo: o.lo || null, hi: o.hi || null, kind: o.kind || "yates",
    sets: sets.split("").map((c) => ({ id: uid(), type: c, w: null, r: c === "W" ? null : o.r !== undefined ? o.r : o.lo || null, km: null, sec: o.sec != null ? o.sec : null, rpe: null })) };
}
const z2Lo = () => (db && db.settings && num(db.settings.z2lo)) || 115;
const z2Hi = () => (db && db.settings && num(db.settings.z2hi)) || 128;
const z2Cue = () => "Zone 2: " + z2Lo() + "–" + z2Hi() + " bpm. Talk test: full sentences.";
const Z2 = (min) => px(pid("Cross-Trainer (Zone 2)"), "N", { kind: "cardio", sec: min * 60, r: null, cue: z2Cue() });
const PRIMER = () => [
  px(pid("Chin Tuck (Wall)"), "N", { kind: "posture", r: 10, rest: 45, cue: "3 s hold. Head glides back, eyes level, no nodding." }),
  px(pid("Neck Isometrics (4 ways)"), "N", { kind: "posture", sec: 5, r: null, rest: 45, cue: "Front, back, L, R. Light effort." }),
  px(pid("Wall Slide"), "N", { kind: "posture", r: 10, rest: 45, cue: "Back, head and arms on the wall. Pain-free range only." }),
  px(pid("Band Pull-Apart"), "N", { kind: "posture", r: 15, rest: 45, cue: "Light band. Straight arms, squeeze blades, shoulders down." }),
  px(pid("Thoracic Extension (Bench)"), "N", { kind: "posture", r: 5, rest: 45, cue: "3 positions × 5 breaths over the bench end, hands support the head." })
];
function programmeRoutines() {
  const F = "Strength week", M = "MOT programme";
  const yR = (lo, hi, rest, cue) => ({ lo, hi, rest, cue, kind: "yates" });
  return [
    { id: "prog-push", name: "Mon · Push", folder: F, notes: "Z2 25 min, posture primer, then Yates sets: 1 all-out working set, tempo 2-1-3/4. Presses stop 1–2 reps short.",
      exercises: [Z2(25), ...PRIMER(),
        px(pid("Smith Low-Incline Press"), "WWN", yR(6, 10, 180, CUE_NECK + "15–30° bench, blades pinned, head on the bench. Stop 1–2 short.")),
        px(pid("Cable Fly"), "WN", yR(8, 12, 120, "High-to-low or mid. To failure.")),
        px(lib("Triceps Rope Pushdown (Cable)"), "WN", yR(8, 12, 120, "To failure.")),
        px(lib("Face Pull (Cable)"), "NN", { lo: 15, hi: 20, rest: 60, kind: "posture", cue: "70 cm rope. Pull to the eyes, rotate out, elbows high. 2–3 short." })] },
    { id: "prog-legs", name: "Tue · Legs", folder: F, notes: "Z2 25 min, primer, then legs.",
      exercises: [Z2(25), ...PRIMER(),
        px(pid("Goblet Squat (Kettlebell)"), "WWN", yR(8, 12, 180, "Kettlebell or landmine squat. Stop 1–2 short.")),
        px(pid("Half Hex-Bar Deadlift"), "WWN", yR(6, 8, 180, CUE_NECK + "Hips back, no shrug at the top. Stop 1–2 short.")),
        px(lib("Hip Thrust (Barbell)"), "WN", yR(8, 12, 120, "Bench under the shoulder blades, chin tucked. To failure.")),
        px(pid("Slider Leg Curl"), "N", yR(8, 15, 120, "To failure."))] },
    { id: "prog-z2stab", name: "Wed · Zone 2 + stability", folder: F, notes: "Long easy Zone 2, then the posture block.",
      exercises: [Z2(50), ...PRIMER(),
        px(pid("Y-T-W Raise (Dumbbell)"), "N", { kind: "posture", r: 8, rest: 60, cue: "2–3 kg, chest on incline bench. 8 each letter. Feel it mid-back, not neck." }),
        px(pid("Farmer's Carry (Dumbbell)"), "NN", { kind: "posture", sec: 35, r: null, rest: 90, cue: "30–40 s. Shoulders down and back." })] },
    { id: "prog-pull", name: "Thu · Pull", folder: F, notes: "Z2 25 min, primer, then pull. Keep the neck neutral.",
      exercises: [Z2(25), ...PRIMER(),
        px(pid("Chest-Supported Row (Dumbbell)"), "WWN", yR(8, 10, 180, "FID bench 30–45°. Chest stays on the pad; neck doesn't poke forward. To failure.")),
        px(pid("Neutral-Grip Lat Pulldown (Cable)"), "WN", yR(8, 10, 150, "V handle to the upper chest. Front only, never behind the neck.")),
        px(lib("Face Pull (Cable)"), "NN", { lo: 15, hi: 20, rest: 60, kind: "posture", cue: "Pull to the eyes, rotate out. 2–3 short." }),
        px(lib("Dead Hang"), "NN", { kind: "posture", sec: 25, r: null, rest: 60, cue: "20–30 s, active shoulders. Skip if neck or arm symptoms." })] },
    { id: "prog-ski", name: "Fri · SkiErg 4×4", folder: F, notes: "10 min Z2 warm-up, 4 × 4 min hard / 4 min easy, 5 min cool-down. The 4×4 can also be done on the cross-trainer.",
      exercises: [Z2(10), px(pid("SkiErg"), "NNNN", { kind: "cardio", sec: 240, r: null, rest: 240, cue: "4 min hard, then 4 min easy (rest timer). Hinge from hips, eyes forward, neck neutral." }),
        px(pid("Cross-Trainer (Zone 2)"), "N", { kind: "cardio", sec: 300, r: null, cue: "5 min cool-down." })] },
    { id: "prog-sharms", name: "Sat · Shoulders + Arms", folder: F, notes: "Z2 25 min, primer, then shoulders and arms.",
      exercises: [Z2(25), ...PRIMER(),
        px(pid("Single-Arm Lateral Raise (Cable)"), "WN", yR(10, 15, 90, "To failure.")),
        px(pid("Rear-Delt Raise (Incline, Dumbbell)"), "WN", yR(12, 15, 120, "Chest on incline bench. Lead with elbows, no shrug.")),
        px(lib("EZ Bar Curl"), "WN", yR(6, 10, 120, "Strict, no swing. In a deficit, cap the load.")),
        px(pid("Rope Hammer Curl (Cable)"), "N", yR(10, 12, 90, "To failure."))] },
    { id: "prog-z2long", name: "Sun · Long Zone 2", folder: F, notes: "Cross-trainer 45–60 min. Rest from weights. Add the posture block if you like.",
      exercises: [Z2(50)] },
    // MOT programme: kept for reference; pairs are supersets; 3 sets each; reps/loads were never set
    { id: "prog-mot1", name: "MOT Full Body 1", folder: M, notes: "Coach-plan full-body session. Pairs are supersets.",
      exercises: (() => { const a = uid(), b = uid(); return [
        px(pid("Wide-Grip Lat Pulldown (Cable)"), "NNN", { ss: a, lo: 8, hi: 12, rest: 90, cue: "Chest tall, elbows lead." }), px(lib("Push Up"), "NNN", { ss: a, r: null, rest: 90, cue: "As many as possible." }),
        px(pid("Trap-Bar Deadlift"), "NNN", { ss: b, lo: 6, hi: 10, rest: 120, cue: CUE_NECK }), px(pid("Kneeling Landmine Press"), "NNN", { ss: b, lo: 8, hi: 12, rest: 120, cue: "Light, pain-free range." })]; })() },
    { id: "prog-mot2", name: "MOT Full Body 2", folder: M, notes: "Coach-plan full-body session. Pairs are supersets.",
      exercises: (() => { const a = uid(), b = uid(), c = uid(); return [
        px(pid("Landmine Squat"), "NNN", { ss: a, lo: 8, hi: 12, rest: 120 }), px(pid("Smith Flat Bench Press"), "NNN", { ss: a, lo: 6, hi: 10, rest: 120, cue: "Control the lowering." }),
        px(pid("TRX Inverted Row"), "NNN", { ss: b, lo: 8, hi: 12, rest: 90 }), px(pid("Smith Shoulder Press"), "NNN", { ss: b, lo: 8, hi: 12, rest: 90, cue: "Control the path; stop if it doesn't feel right." }),
        px(lib("Overhead Triceps Extension (Cable)"), "NNN", { ss: c, lo: 10, hi: 15, rest: 60, cue: "Rope." }), px(pid("Rope Biceps Curl (Cable)"), "NNN", { ss: c, lo: 10, hi: 15, rest: 60 })]; })() },
    { id: "prog-mot3", name: "MOT Full Body 3", folder: M, notes: "Coach-plan full-body session. Pairs are supersets. A chest-supported row can replace the Pendlay row.",
      exercises: (() => { const a = uid(), b = uid(), c = uid(); return [
        px(pid("Landmine Thruster"), "NNN", { ss: a, lo: 8, hi: 12, rest: 120 }), px(pid("Trap-Bar Pendlay Row"), "NNN", { ss: a, lo: 8, hi: 12, rest: 120, cue: "Or swap for a chest-supported row." }),
        px(pid("Landmine RDL"), "NNN", { ss: b, lo: 8, hi: 12, rest: 120, cue: CUE_NECK }), px(pid("Smith Incline Press"), "NNN", { ss: b, lo: 6, hi: 10, rest: 120 }),
        px(lib("Close Grip Lat Pulldown (Cable)"), "NNN", { ss: c, lo: 8, hi: 12, rest: 90 }), px(lib("Push Up"), "NNN", { ss: c, r: null, rest: 90, cue: "As many as possible." })]; })() }
  ];
}
/* Adds the programme exercises and routines (replacing earlier copies of the same ids). */
/* Starter exercises (kit-tagged). Plain object version so loading and defaults can both use it. */
function progExercisesInto(d) {
  const have = new Set(d.exercises.map((e) => e.id));
  PROG_EX.forEach(([name, part, type]) => { if (!have.has(pid(name))) { const e = { id: pid(name), name, part, type, custom: false, starter: true }; e.needs = autoNeeds(e); e.cat = exAutoCat(e); d.exercises.push(e); } });
}
function ensureProgExercises() { update((d) => { progExercisesInto(d); }); }
function loadProgramme() {
  ensureProgExercises();
  update((d) => {
    programmeRoutines().forEach((tp) => { const i = d.templates.findIndex((x) => x.id === tp.id); if (i >= 0) d.templates[i] = tp; else d.templates.push(tp); });
    d.settings.progLoaded = true;
  });
}

/* =====================================================================
   NEXT-SESSION SUGGESTION — double progression (Step 3)
   Hit the top of the rep range on the last working set → add the smallest
   jump (2.5 kg bars/machines/cables, 2 kg dumbbells/kettlebells) and aim
   for the bottom of the range. Inside the range → same weight, +1 rep.
   Missed the bottom by 3+ reps → drop about 5%. Otherwise hold.
   ===================================================================== */
const incFor = (name) => (/dumbbell|kettlebell/i.test(name) ? 2 : 2.5);
const roundTo = (v, step) => Math.round(v / step) * step;
function suggestion(we) {
  const ex = exOf(we.exId); if (ex.type !== "weight") return null;
  const prev = lastSession(we.exId); if (!prev) return null;
  const work = prev.filter((s) => s.type !== "W" && s.w && s.r); if (!work.length) return null;
  const top = work.reduce((b, s) => (e1rm(s.w, s.r) > e1rm(b.w, b.r) ? s : b), work[0]);
  const lo = we.lo || 8, hi = we.hi || 12, inc = incFor(ex.name);
  if (top.r >= hi) return { w: r2(top.w + inc), r: lo, why: "hit " + top.r + " (top of " + lo + "–" + hi + ") at " + fN(top.w) + " kg → add " + inc + " kg" };
  if (top.r < lo - 2) return { w: r2(Math.max(0, roundTo(top.w * 0.95, inc))), r: lo, why: "only " + top.r + " reps (aim " + lo + "–" + hi + ") → drop ~5%" };
  if (top.r < lo) return { w: top.w, r: lo, why: top.r + " reps, under " + lo + " → hold the weight" };
  return { w: top.w, r: top.r + 1, why: top.r + " reps in " + lo + "–" + hi + " → same weight, one more rep" };
}

/* =====================================================================
   PLATES & WARM-UPS (Step 4) — kg, UK plates, per side
   ===================================================================== */
const PLATES = [25, 20, 15, 10, 5, 2.5, 1.25];
function plateSplit(total, bar) {
  let side = (total - bar) / 2; if (side < 0) return null;
  const out = []; PLATES.forEach((p) => { while (side >= p - 1e-9) { out.push(p); side = r2(side - p); } });
  return { plates: out, left: r2(side * 2) };
}
/* Yates warm-up: ~50% then ~75% of the working weight, then the working set. */
function warmups(work, inc) { return [{ pct: 50, w: roundTo(work * 0.5, inc), r: 10 }, { pct: 75, w: roundTo(work * 0.75, inc), r: 8 }]; }

/* =====================================================================
   HEART RATE — Polar H10 over Web Bluetooth (Step 5)
   Works in Chrome/Edge on Mac, Android and Windows. iPhone Safari has no
   Web Bluetooth, so the app shows manual average-HR entry instead.
   ===================================================================== */
const hr = { dev: null, bpm: null, samples: [], z2sec: 0, lastT: 0, talkT: 0 };
const hasBT = () => !!(navigator.bluetooth && navigator.bluetooth.requestDevice);
async function connectHR() {
  if (!hasBT()) { toast("This browser has no Bluetooth (iPhone Safari). Enter average HR by hand."); return; }
  try {
    const dev = await navigator.bluetooth.requestDevice({ filters: [{ services: ["heart_rate"] }] });
    const srv = await dev.gatt.connect();
    const ch = await (await srv.getPrimaryService("heart_rate")).getCharacteristic("heart_rate_measurement");
    ch.addEventListener("characteristicvaluechanged", (e) => {
      const v = e.target.value, flags = v.getUint8(0), bpm = flags & 1 ? v.getUint16(1, true) : v.getUint8(1); // HR Measurement spec
      const now = Date.now();
      if (hr.lastT && bpm >= z2Lo() && bpm <= z2Hi()) hr.z2sec += Math.min(5, (now - hr.lastT) / 1000);
      hr.lastT = now; hr.bpm = bpm; hr.samples.push(bpm);
      if (now - hr.talkT > 10 * 60000 && bpm >= z2Lo()) { hr.talkT = now; toast("Talk test: can you still speak in full sentences?"); }
      paintHR();
    });
    await ch.startNotifications();
    dev.addEventListener("gattserverdisconnected", () => { hr.dev = null; hr.bpm = null; paintHR(); toast("Heart-rate strap disconnected"); });
    hr.dev = dev; hr.talkT = Date.now(); toast("Connected: " + (dev.name || "heart-rate strap")); render();
  } catch (e) { if (e && e.name !== "NotFoundError") toast("Could not connect: " + (e.message || e)); }
}
/* Saves the strap's numbers onto the active workout. */
function hrToActive() {
  if (!db.active || !hr.samples.length) return;
  const avg = Math.round(hr.samples.reduce((a, b) => a + b, 0) / hr.samples.length);
  db.active.hrAvg = avg; db.active.hrMax = Math.max(...hr.samples); db.active.z2min = Math.round(hr.z2sec / 60); save();
}
function paintHR() {
  const el = $("#hrLive"); if (!el) return;
  const b = hr.bpm, zone = b == null ? "" : b < z2Lo() ? "below Zone 2" : b > z2Hi() ? "ABOVE Zone 2: ease off" : "in Zone 2 ✓";
  el.innerHTML = b == null ? "Waiting for heart rate…" : '<b style="font-size:34px">' + b + '</b> bpm · <span style="color:' + (b > z2Hi() ? "var(--bad)" : b >= z2Lo() ? "var(--ok)" : "var(--muted)") + '">' + zone + "</span><br><span class=muted>Zone 2 so far: " + Math.round(hr.z2sec / 60) + " min · avg " + (hr.samples.length ? Math.round(hr.samples.reduce((a, c) => a + c, 0) / hr.samples.length) : "—") + "</span>";
  const pct = b == null ? 0 : Math.max(0, Math.min(100, ((b - 90) / (160 - 90)) * 100));
  const mk = $("#hrMark"); if (mk) mk.style.left = pct + "%";
}

/* =====================================================================
   BLOOD PRESSURE
   db.bp = [{id, date "YYYY-MM-DD", time "HH:MM", sys, dia, pulse, notes, irregular}]
   CSV import accepts a simple date,time,systolic,diastolic,pulse export
   or an Omron Connect report (Date, Systolic (mmHg), Diastolic (mmHg), ...).
   ===================================================================== */
function parseCSV(text) {
  const rows = []; let row = [], cell = "", q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) { if (c === '"') { if (text[i + 1] === '"') { cell += '"'; i++; } else q = false; } else cell += c; }
    else if (c === '"') q = true; else if (c === ",") { row.push(cell); cell = ""; }
    else if (c === "\n" || c === "\r") { if (c === "\r" && text[i + 1] === "\n") i++; row.push(cell); rows.push(row); row = []; cell = ""; }
    else cell += c;
  }
  if (cell || row.length) { row.push(cell); rows.push(row); }
  return rows.filter((r) => r.some((x) => x.trim() !== ""));
}
const MON3 = { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12 };
function toIso(s) {
  s = (s || "").trim(); let m;
  if ((m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/))) return m[1] + "-" + pad(+m[2]) + "-" + pad(+m[3]);
  if ((m = s.match(/^(\d{1,2})\s+([A-Za-z]{3})[a-z]*\s+(\d{4})/)) && MON3[m[2].toLowerCase()]) return m[3] + "-" + pad(MON3[m[2].toLowerCase()]) + "-" + pad(+m[1]);
  if ((m = s.match(/^(\d{1,2})[\/.-](\d{1,2})[\/.-](\d{2,4})/))) return (m[3].length === 2 ? "20" + m[3] : m[3]) + "-" + pad(+m[2]) + "-" + pad(+m[1]); // UK dd/mm/yyyy
  return null;
}
function importBP(text) {
  const rows = parseCSV(text); if (rows.length < 2) { toast("No rows found in that CSV"); return; }
  const H = rows[0].map((h) => h.trim().toLowerCase());
  const col = (re) => H.findIndex((h) => re.test(h));
  const cD = col(/^date/), cT = col(/^time/), cS = col(/^systolic/), cDi = col(/^diastolic/), cP = col(/^pulse/), cI = col(/irregular/), cN = col(/^notes/);
  if (cD < 0 || cS < 0 || cDi < 0) { toast("Not a blood-pressure CSV (need Date, Systolic, Diastolic columns)"); return; }
  const key = (b) => b.date + " " + b.time + " " + b.sys + "/" + b.dia;
  const seen = new Set((db.bp || []).map(key)); let added = 0, skipped = 0;
  update((d) => {
    d.bp = d.bp || [];
    rows.slice(1).forEach((r) => {
      const date = toIso(r[cD]), sys = num(r[cS] || ""), dia = num(r[cDi] || "");
      if (!date || sys == null || dia == null) { skipped++; return; }
      const b = { id: uid(), date, time: cT >= 0 ? (r[cT] || "").trim().slice(0, 5) : "", sys, dia, pulse: cP >= 0 ? num(r[cP] || "") : null,
        irregular: cI >= 0 && /yes|true|detected|1/i.test(r[cI] || ""), notes: cN >= 0 && r[cN] && r[cN].trim() !== "-" ? r[cN].trim() : "" };
      if (seen.has(key(b))) { skipped++; return; } seen.add(key(b)); d.bp.push(b); added++;
    });
  });
  toast("Blood pressure: " + added + " readings added" + (skipped ? ", " + skipped + " skipped (duplicates/blank)" : "")); render();
}

/* =====================================================================
   WEEKLY REVIEW (Step 7) and DELOAD (Step 9)
   ===================================================================== */
const monday = (t) => { const d = new Date(t); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return d.getTime(); };
/* Zone 2 minutes for one workout: strap/manual figure if saved, else time logged on "Zone 2" cardio. */
function z2Minutes(w) {
  if (w.z2min != null) return w.z2min;
  let s = 0; w.exercises.forEach((we) => { if (/zone 2/i.test(exOf(we.exId).name)) we.sets.forEach((x) => { s += x.sec || 0; }); });
  return Math.round(s / 60);
}
function weekStats(start) {
  const end = start + 7 * 864e5, ws = db.workouts.filter((w) => w.start >= start && w.start < end);
  let yates = 0, other = 0;
  ws.forEach((w) => w.exercises.forEach((we) => { const ex = exOf(we.exId); if (ex.type !== "weight") return; const n = we.sets.filter((s) => s.type !== "W").length; if (we.kind === "posture") other += n; else yates += n; }));
  return { ws, sessions: ws.length, z2: ws.reduce((a, w) => a + z2Minutes(w), 0), yates, other, vol: ws.reduce((a, w) => a + wVolume(w), 0), pbs: ws.flatMap((w) => w.pbs || []) };
}
/* Deload: every Nth week of the block (default 6th) is a deload week. */
function deloadInfo() {
  const s = db.settings, start = s.blockStart ? monday(dayT(s.blockStart)) : null; if (!start) return null;
  const every = s.deloadEvery || 6, wk = Math.floor((monday(Date.now()) - start) / (7 * 864e5)) + 1; if (wk < 1) return null;
  const inCycle = ((wk - 1) % every) + 1;
  return { week: wk, inCycle, every, isDeload: inCycle === every, nextIn: every - inCycle };
}

/* =====================================================================
   VIEWS — each returns an HTML string
   ===================================================================== */
const armed = (key) => ui.arm === key;
const sw = (on) => '<span class="sw' + (on ? " on" : "") + '"></span>';
const sectionLabel = (t) => '<div class="muted" style="font-weight:900;margin:14px 4px 6px;text-transform:uppercase;letter-spacing:.06em">' + t + "</div>";

/* ---------- Workout tab ---------- */
function deloadBanner() {
  const dl = deloadInfo(); if (!dl) return "";
  if (dl.isDeload) return '<div class="card" style="border-color:var(--warn)"><div class="h3">🧘 Deload week (week ' + dl.week + ")</div><div>Half the sets, nothing to failure, same exercises. Every " + dl.every + "th week, per the plan.</div></div>";
  if (dl.nextIn === 1) return '<div class="card"><div class="muted">Heads-up: next week is a deload week (half the sets, no failure).</div></div>';
  return "";
}
function vWorkout() {
  const a = db.active;
  if (!a) {
    const last = sortedW()[0], wk = weekStats(monday(Date.now())), dl = deloadInfo();
    let h = deloadBanner();
    if (db.settings.displayName) h += '<div class="muted" style="margin:0 4px 8px">Hi, ' + esc(db.settings.displayName) + "</div>";
    h += '<div class="card"><div class="h3">Quick start</div>' +
      '<button class="btn pri big block" data-act="startEmpty">Start an empty workout</button>' +
      (last ? '<button class="btn block left" data-act="repeatLast">↻ Repeat last: ' + esc(last.name) + " (" + fmtD(last.start) + ")</button>" : "") + "</div>";
    const mine = libRoutines().filter((t) => myOn("workouts", t.id) && !t._virtual && (!onlyKit() || canDo(routineNeeds(t))));
    h += '<div class="card"><div class="row"><div class="h3 grow" style="margin:0">My Workouts</div><button class="btn sm" data-act="newRoutine">+ New</button><button class="btn sm" data-act="openMy" data-v="workouts">All ›</button></div>';
    if (!mine.length) h += '<div class="muted" style="margin-top:8px">Nothing switched on yet. Pick routines from the Workout Library, or build your own.</div><button class="btn block" data-act="openMy" data-v="workouts">Open My Workouts</button>';
    const groups = folderOrder(mine), showF = groups.some((g) => g[0] !== "");
    groups.forEach(([f, list]) => {
      if (showF) h += '<div class="muted" style="font-weight:800;margin:12px 2px 0">' + esc(f || "No folder") + "</div>";
      list.forEach((tp) => { h += '<button class="btn block left" data-act="startTpl" data-id="' + tp.id + '"><span class="grow">' + esc(tp.name) + '</span><span class="muted">' + tp.exercises.length + " ex</span></button>"; });
    });
    h += "</div>";
    h += '<div class="card"><div class="row"><div class="h3 grow" style="margin:0">This week</div><button class="btn sm" data-act="goWeek">Full review ›</button></div><div class="grid2" style="margin-top:10px">' +
      '<div class="stat"><b>' + wk.sessions + '</b><span class="muted">Sessions</span></div>' +
      '<div class="stat"><b>' + wk.z2 + ' <small style="font-size:13px">/ ' + (db.settings.z2target || 210) + '</small></b><span class="muted">Zone 2 minutes</span></div>' +
      '<div class="stat"><b>' + wk.yates + ' <small style="font-size:13px">/ ~14</small></b><span class="muted">Working sets</span></div>' +
      '<div class="stat"><b>' + weekStreak() + '</b><span class="muted">Week streak' + (dl ? " · block wk " + dl.week : "") + "</span></div></div></div>";
    return h;
  }
  /* ----- active workout ----- */
  const letters = {}; let n = 0;
  a.exercises.forEach((we) => { if (we.ss && !(we.ss in letters) && a.exercises.filter((x) => x.ss === we.ss).length > 1) letters[we.ss] = String.fromCharCode(65 + n++); });
  const dl = deloadInfo();
  let h = '<div class="card"><div class="row"><input class="f grow" style="font-size:20px;font-weight:900" data-in="wname" value="' + esc(a.name) + '" aria-label="Workout name">' +
    '<button class="btn ok big" data-act="finish">Finish</button></div>' +
    '<div class="muted" style="margin-top:6px">Started ' + fmtT(a.start) + " · " + fmtD(a.start) + " · tap ✓ to log a set · tap Previous to copy it · unticked sets are dropped on Finish</div>" +
    (dl && dl.isDeload ? '<div style="margin-top:6px;color:var(--warn);font-weight:800">Deload week: half the sets, no failure.</div>' : "") +
    '<input class="f" style="margin-top:8px;font-size:15px;min-height:44px" data-in="wnotes" placeholder="Workout notes (optional)" value="' + esc(a.notes) + '"></div>';
  h += readinessHRCard(a);
  if (!ui.rest) h += liveDemoHtml(currentWorkoutMove(), { compact: true });
  a.exercises.forEach((we, i) => { h += exerciseCard(we, i, a, letters); });
  h += '<button class="btn pri big block" data-act="addEx">+ Add exercises</button>' +
    '<button class="btn bad block' + (armed("cancelw") ? " armed" : "") + '" data-act="cancelW">' + (armed("cancelw") ? "Tap again to discard this workout" : "Cancel workout") + "</button>";
  return h;
}
/* Readiness note + heart rate (live strap or manual) for the active workout. */
function readinessHRCard(a) {
  const cardio = a.exercises.some((we) => exOf(we.exId).type === "cardio");
  const rd = a.readiness != null ? a.readiness : "";
  let h = '<details class="card"' + (cardio ? " open" : "") + '><summary>❤️ Heart rate & readiness' + (a.hrAvg ? ' <span class="tag" style="margin-left:8px">avg ' + a.hrAvg + "</span>" : "") + "</summary>";
  h += '<div class="muted" style="margin:6px 0">Zone 2 = ' + z2Lo() + "–" + z2Hi() + " bpm. Talk test decides: you should still speak in full sentences (heart rate alone can mislead).</div>";
  if (hasBT()) {
    h += hr.dev ? '<div id="hrLive" style="margin:8px 0"></div><div style="position:relative;height:14px;border-radius:9px;background:linear-gradient(90deg,#c9c2b0 0%,#c9c2b0 ' + ((z2Lo() - 90) / 70 * 100) + "%,#22c55e " + ((z2Lo() - 90) / 70 * 100) + "%,#22c55e " + ((z2Hi() - 90) / 70 * 100) + "%,#f87171 " + ((z2Hi() - 90) / 70 * 100) + '%)"><span id="hrMark" style="position:absolute;top:-4px;width:6px;height:22px;border-radius:3px;background:#fff;left:0"></span></div><div class="row muted" style="justify-content:space-between;font-size:11px"><span>90</span><span>' + z2Lo() + "–" + z2Hi() + "</span><span>160</span></div>"
      : '<button class="btn pri block" data-act="hrConnect">Connect Polar H10</button>';
  } else h += '<div class="muted" style="margin:6px 0">Live strap needs Bluetooth in the browser, which iPhone Safari doesn\'t have. Read your average from the Polar/Watch and type it here.</div>';
  h += '<div class="grid2" style="margin-top:8px"><label class="muted">Average HR (bpm)<input class="f" inputmode="numeric" data-in="wfield" data-k="hrAvg" value="' + fN(a.hrAvg) + '"></label>' +
    '<label class="muted">Zone 2 minutes<input class="f" inputmode="numeric" data-in="wfield" data-k="z2min" value="' + fN(a.z2min) + '"></label>' +
    '<label class="muted">Readiness (0–100)<input class="f" inputmode="numeric" data-in="wfield" data-k="readiness" value="' + rd + '"></label>' +
    '<label class="muted">Readiness note<input class="f" data-in="wtext" data-k="readyNote" value="' + esc(a.readyNote || "") + '" placeholder="e.g. slept 5 h"></label></div>' +
    (rd !== "" && rd < 70 ? '<div style="margin-top:6px;color:var(--warn)">Readiness under 70: keep it easy today (stop further from failure, or Zone 2 only).</div>' : "") + "</details>";
  return h;
}
function exerciseCard(we, i, a, letters) {
  const ex = exOf(we.exId), F = fieldsFor(ex.type), L = setLabels(we.sets), rpe = db.settings.rpe && ex.type === "weight";
  const letter = we.ss ? letters[we.ss] : null, best = ex.type === "weight" ? bestE1(we.exId) : 0, sug = suggestion(we);
  const wSug = ownedWeightSuggestions(ex), wListId = wSug.length ? "eqW-" + i : "";
  let h = '<div class="card' + (letter ? " ss" : "") + '" style="padding:12px 10px">' +
    '<div class="row"><button class="ex-name" data-act="exDetail" data-id="' + we.exId + '">' + esc(ex.name) + "</button>" +
    (letter ? '<span class="tag ss">Superset ' + letter + "</span>" : "") + (we.kind === "posture" ? '<span class="tag">posture</span>' : "") + kitTags(we.exId) + "</div>";
  if (we.notes) h += '<div class="muted" style="margin:2px 0 6px">📝 ' + esc(we.notes) + "</div>";
  if (we.lo && ex.type === "weight") h += '<div class="muted" style="margin-bottom:4px">Target ' + we.lo + "–" + we.hi + " reps</div>";
  if (sug && !we.sets.some((s) => s.done && s.type !== "W")) h += '<div class="row" style="background:rgba(31,58,110,.08);border:1px solid rgba(31,58,110,.35);border-radius:12px;padding:8px 10px;margin:4px 0 8px"><div class="grow"><b>💡 Next: ' + fN(sug.w) + " kg × " + sug.r + '</b><br><span class="muted">' + esc(sug.why) + '</span></div><button class="btn sm pri" data-act="useSug" data-e="' + i + '">Use</button></div>';
  h += '<div class="sets-head' + (rpe ? " rpe" : "") + '"><div>Set</div><div>Previous</div>' + F.map((f) => "<div>" + f[1] + "</div>").join("") + (rpe ? "<div>RPE</div>" : "") + "<div>✓</div></div>";
  we.sets.forEach((s, j) => {
    const ps = prevFor(we, j), ph = ps || s.ph || null;
    const isPR = s.done && ex.type === "weight" && s.type !== "W" && best > 0 && e1rm(s.w || 0, s.r || 0) > best + 0.01;
    const prevTxt = ps ? setTxt(ps, ex.type) : s.ph && (s.ph.w != null || s.ph.r != null || s.ph.sec != null || s.ph.km != null) ? "plan: " + tgtTxt(s.ph, ex.type) : "—";
    h += '<div class="set-row' + (rpe ? " rpe" : "") + (s.done ? " done" : "") + '">' +
      '<button class="stype ' + s.type + '" data-act="stype" data-e="' + i + '" data-s="' + j + '" aria-label="Set type (tap to change)">' + L[j] + "</button>" +
      '<button class="prev tap" data-act="usePrev" data-e="' + i + '" data-s="' + j + '" aria-label="Copy previous into this set">' + esc(prevTxt) + (isPR ? '<span class="pr-mini">🏆 PR</span>' : "") + "</button>" +
      F.map((f) => '<input inputmode="decimal" enterkeyhint="next" data-in="set" data-e="' + i + '" data-s="' + j + '" data-k="' + f[0] + '"' + (f[0] === "w" && wListId ? ' list="' + wListId + '"' : "") + ' value="' + fN(getF(s, f[0])) + '" placeholder="' + (ph ? fN(getF(ph, f[0])) : "") + '">').join("") +
      (rpe ? '<input inputmode="decimal" data-in="set" data-e="' + i + '" data-s="' + j + '" data-k="rpe" value="' + fN(s.rpe) + '">' : "") +
      '<button class="tick" data-act="tick" data-e="' + i + '" data-s="' + j + '" aria-label="Log set">✓</button></div>';
  });
  if (wListId) h += '<datalist id="' + wListId + '">' + wSug.map((w) => '<option value="' + fN(w) + '">').join("") + "</datalist>";
  const linked = we.ss && a.exercises[i + 1] && a.exercises[i + 1].ss === we.ss;
  h += '<div class="row" style="margin-top:4px"><button class="btn sm grow" data-act="addSet" data-e="' + i + '">+ Set</button>' +
    '<button class="btn sm" data-act="fillAll" data-e="' + i + '" title="Fill every empty set from last time / plan">⤓ Fill</button>' +
    (ex.type === "weight" ? '<button class="btn sm" data-act="tools" data-e="' + i + '" title="Plates and warm-ups">🧮</button>' : "") +
    '<button class="btn sm" data-act="exRest" data-e="' + i + '" title="Rest time for this exercise">⏱ ' + clock(we.rest || db.settings.rest) + "</button>" +
    '<button class="btn sm" data-act="more" data-e="' + i + '" aria-label="More">⋯</button></div>';
  if (ui.more === i) h += '<div class="row" style="margin-top:6px"><button class="btn sm" data-act="rmSet" data-e="' + i + '">− Last set</button>' +
    (i < a.exercises.length - 1 ? '<button class="btn sm" data-act="ssLink" data-e="' + i + '">' + (linked ? "Unlink superset" : "Superset with next") + "</button>" : "") +
    (i > 0 ? '<button class="btn sm" data-act="exUp" data-e="' + i + '">Move up</button>' : "") +
    '<button class="btn sm bad' + (armed("rmex" + i) ? " armed" : "") + '" data-act="rmEx" data-e="' + i + '">' + (armed("rmex" + i) ? "Tap to remove" : "Remove exercise") + "</button></div>";
  return h + "</div>";
}

/* ---------- Routines tab ---------- */

/* ---------- History tab ---------- */
function vHistory() {
  let h = "";
  const s = ui.summary;
  if (s) {
    h += '<div class="card' + (s.pbs && s.pbs.length ? " pr-banner" : "") + '"><div class="h3">' + (s.pbs && s.pbs.length ? "🏆 Workout done — new records!" : "✅ Workout done") + "</div>" +
      '<div class="muted">' + esc(s.name) + " · " + fmtDur(s.end - s.start) + " · " + workSets(s) + " sets · " + fK(wVolume(s)) + " kg" + (s.hrAvg ? " · avg HR " + s.hrAvg : "") + "</div>" +
      (s.pbs || []).map((p) => '<div style="font-weight:800;margin-top:6px">⭐ ' + esc(p) + "</div>").join("") +
      '<div class="row" style="margin-top:10px"><button class="btn sm" data-act="saveTplFrom" data-id="' + s.id + '">Save as routine</button><button class="btn sm" data-act="dismissSummary">Close</button></div></div>';
  }
  const all = sortedW();
  if (!all.length) return h + '<div class="card empty">No workouts yet. Finish one and it shows here with its sets, volume and records.</div>';
  let month = "";
  all.forEach((w) => {
    const d = new Date(w.start), m = MONTHS[d.getMonth()] + " " + d.getFullYear();
    if (m !== month) { month = m; const c = all.filter((x) => { const y = new Date(x.start); return y.getMonth() === d.getMonth() && y.getFullYear() === d.getFullYear(); }).length; h += sectionLabel(m + " · " + c); }
    const open = ui.openW === w.id;
    h += '<div class="card"><button class="row" style="width:100%;background:none;border:0;padding:0;text-align:left" data-act="openW" data-id="' + w.id + '">' +
      '<div class="grow"><div style="font-weight:900;font-size:17px">' + esc(w.name) + '</div><div class="muted">' + fmtD(w.start) + " " + fmtT(w.start) + " · " + fmtDur(w.end - w.start) + " · " + fK(wVolume(w)) + " kg" + (w.hrAvg ? " · ❤️ " + w.hrAvg : "") + (z2Minutes(w) ? " · Z2 " + z2Minutes(w) + " min" : "") + "</div></div>" +
      (w.pbs && w.pbs.length ? '<span class="tag pr">🏆 ' + w.pbs.length + "</span>" : "") + '<span class="muted">' + (open ? "▲" : "▼") + "</span></button>";
    if (!open) h += '<div class="muted" style="margin-top:6px">' + w.exercises.map((we) => we.sets.filter((x) => x.type !== "W").length + " × " + esc(exOf(we.exId).name)).join("<br>") + "</div>";
    else {
      w.exercises.forEach((we) => {
        const ex = exOf(we.exId), L = setLabels(we.sets);
        h += '<div style="margin-top:10px"><div style="font-weight:800;color:var(--acc)">' + esc(ex.name) + "</div>" +
          we.sets.map((s, j) => '<div style="font-size:14px">' + L[j] + ": " + esc(setTxt(s, ex.type)) + (ex.type === "weight" && s.w && s.r ? ' <span class="muted">(e1RM ' + fN(Math.round(e1rm(s.w, s.r) * 10) / 10) + ")</span>" : "") + "</div>").join("") + "</div>";
      });
      if (w.readiness != null) h += '<div class="muted" style="margin-top:8px">Readiness ' + w.readiness + (w.readyNote ? " · " + esc(w.readyNote) : "") + "</div>";
      if (w.notes) h += '<div class="muted" style="margin-top:8px">Notes: ' + esc(w.notes) + "</div>";
      (w.pbs || []).forEach((p) => { h += '<div style="margin-top:4px;font-weight:700">⭐ ' + esc(p) + "</div>"; });
      h += '<div class="row" style="margin-top:10px"><button class="btn sm" data-act="repeatW" data-id="' + w.id + '">↻ Repeat</button><button class="btn sm" data-act="saveTplFrom" data-id="' + w.id + '">Save as routine</button>' +
        '<button class="btn sm' + (armed("delw" + w.id) ? " armed" : "") + '" data-act="delW" data-id="' + w.id + '">' + (armed("delw" + w.id) ? "Delete?" : "🗑") + "</button></div>";
    }
    h += "</div>";
  });
  return h;
}
/* Weekly review: Mon–Sun, with ◀ ▶ to step through weeks. */
function vWeek() {
  const start = monday(Date.now()) - (ui.weekOff || 0) * 7 * 864e5, st = weekStats(start), prev = weekStats(start - 7 * 864e5);
  const diff = (a, b, u) => { const d = a - b; return '<span class="muted"> ' + (d === 0 ? "= last wk" : (d > 0 ? "▲ " : "▼ ") + fK(Math.abs(d)) + (u || "") + " vs last wk") + "</span>"; };
  const end = start + 6 * 864e5, dl = deloadInfo();
  let h = '<div class="row" style="margin-bottom:10px"><button class="btn sm" data-act="weekNav" data-v="1">◀</button><div class="grow" style="text-align:center;font-weight:900">' + fmtD(start) + " – " + fmtD(end) + (ui.weekOff ? "" : " (this week)") + '</div><button class="btn sm" data-act="weekNav" data-v="-1"' + (ui.weekOff ? "" : " disabled") + ">▶</button></div>";
  h += '<div class="card"><div class="grid2">' +
    '<div class="stat"><b>' + st.sessions + '</b><span class="muted">Sessions (plan 7)</span>' + diff(st.sessions, prev.sessions) + "</div>" +
    '<div class="stat"><b>' + st.z2 + ' min</b><span class="muted">Zone 2 (target ' + (db.settings.z2target || 210) + ')</span>' + diff(st.z2, prev.z2, " min") + "</div>" +
    '<div class="stat"><b>' + st.yates + '</b><span class="muted">Working sets (plan ~14)</span>' + diff(st.yates, prev.yates) + "</div>" +
    '<div class="stat"><b>' + st.other + '</b><span class="muted">Posture sets</span></div>' +
    '<div class="stat"><b>' + fK(st.vol) + ' kg</b><span class="muted">Volume</span>' + diff(Math.round(st.vol), Math.round(prev.vol), " kg") + "</div>" +
    '<div class="stat"><b>' + st.pbs.length + '</b><span class="muted">PBs</span></div></div>' +
    (dl ? '<div class="muted" style="margin-top:8px">Block week ' + dl.week + " · " + (dl.isDeload ? "deload week" : "deload in " + dl.nextIn + " wk") + "</div>" : "") + "</div>";
  // Zone 2 minutes per day bar chart
  const days = ["M", "T", "W", "T", "F", "S", "S"], per = days.map((_, i) => st.ws.filter((w) => monday(w.start) === start && new Date(w.start).getDay() === (i + 1) % 7).reduce((a, w) => a + z2Minutes(w), 0));
  const mx = Math.max(60, ...per);
  h += '<div class="card"><div class="h3">Zone 2 by day</div><div style="display:flex;gap:6px;align-items:flex-end;height:120px">' + per.map((v, i) => '<div style="flex:1;text-align:center"><div class="muted" style="font-size:11px">' + (v || "") + '</div><div style="height:' + Math.round((v / mx) * 90) + 'px;background:var(--acc);border-radius:6px 6px 2px 2px;min-height:2px"></div><div class="muted" style="font-size:12px;margin-top:4px">' + days[i] + "</div></div>").join("") + "</div></div>";
  if (st.pbs.length) h += '<div class="card"><div class="h3">🏆 PBs this week</div>' + st.pbs.map((p) => "<div>⭐ " + esc(p) + "</div>").join("") + "</div>";
  h += '<div class="card"><div class="h3">Sessions</div>' + (st.ws.length ? st.ws.slice().sort((a, b) => a.start - b.start).map((w) => '<div class="row" style="min-height:34px"><b style="width:74px">' + fmtD(w.start) + '</b><span class="grow">' + esc(w.name) + '</span><span class="muted">' + fmtDur(w.end - w.start) + "</span></div>").join("") : '<div class="muted">No sessions logged this week.</div>') + "</div>";
  return h;
}
function vBody() {
  const bi = ui.bodyIn;
  let h = '<div class="card"><div class="h3">Log measurements</div><input class="f" type="date" data-in="body" data-k="date" value="' + esc(bi.date || "") + '"><div class="grid2" style="margin-top:8px">' +
    BM.map((b) => '<label class="muted">' + b[1] + " (" + b[2] + ')<input class="f" inputmode="decimal" data-in="body" data-k="' + b[0] + '" value="' + esc(bi[b[0]] || "") + '"></label>').join("") + "</div>" +
    '<input class="f" style="margin-top:8px" data-in="body" data-k="notes" placeholder="Notes" value="' + esc(bi.notes || "") + '"><button class="btn pri block" data-act="saveBody">Save entry</button></div>';
  const m = BM.find((b) => b[0] === ui.bodyMetric) || BM[0];
  const pts = db.body.filter((e) => e[m[0]] != null).sort((a, b) => a.date.localeCompare(b.date)).map((e) => ({ t: dayT(e.date), v: e[m[0]] }));
  h += '<div class="card"><div class="chips">' + BM.map((b) => '<button class="chip' + (b[0] === m[0] ? " on" : "") + '" data-act="bodyMetric" data-v="' + b[0] + '">' + b[1] + "</button>").join("") + "</div>" + chart([{ pts, color: "#1f3a6e" }], m[2]) + "</div>";
  db.body.slice().sort((a, b) => b.date.localeCompare(a.date)).forEach((e) => {
    h += '<div class="card"><div class="row"><b class="grow">' + fmtD(dayT(e.date)) + '</b><button class="btn sm' + (armed("delb" + e.id) ? " armed" : "") + '" data-act="delBody" data-id="' + e.id + '">' + (armed("delb" + e.id) ? "Delete?" : "🗑") + "</button></div>" +
      '<div class="muted">' + BM.filter((b) => e[b[0]] != null).map((b) => b[1] + " " + fN(e[b[0]]) + " " + b[2]).join(" · ") + (e.notes ? "<br>" + esc(e.notes) : "") + "</div></div>";
  });
  return h;
}
/* Blood pressure (Omron) */
function vBP() {
  const bi = ui.bpIn || (ui.bpIn = { date: isoDay(Date.now()), time: fmtT(Date.now()) });
  const list = (db.bp || []).slice().sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time));
  let h = '<div class="card"><div class="h3">Add a reading</div><div class="grid2"><input class="f" type="date" data-in="bp" data-k="date" value="' + esc(bi.date) + '"><input class="f" type="time" data-in="bp" data-k="time" value="' + esc(bi.time) + '">' +
    '<label class="muted">Systolic<input class="f" inputmode="numeric" data-in="bp" data-k="sys" value="' + esc(bi.sys || "") + '"></label><label class="muted">Diastolic<input class="f" inputmode="numeric" data-in="bp" data-k="dia" value="' + esc(bi.dia || "") + '"></label>' +
    '<label class="muted">Pulse<input class="f" inputmode="numeric" data-in="bp" data-k="pulse" value="' + esc(bi.pulse || "") + '"></label><label class="muted">Note<input class="f" data-in="bp" data-k="notes" value="' + esc(bi.notes || "") + '"></label></div>' +
    '<button class="btn pri block" data-act="saveBP">Save reading</button><button class="btn block" data-act="importBP">⬇ Import BP CSV…</button></div>';
  if (list.length) {
    const last = list[list.length - 1], cut = isoDay(Date.now() - 7 * 864e5), wk = list.filter((b) => b.date >= cut);
    const avg = (arr, k) => (arr.length ? Math.round(arr.reduce((a, b) => a + (b[k] || 0), 0) / arr.filter((b) => b[k] != null).length) : "—");
    const days = ui.bpDays || 90, from = isoDay(Date.now() - days * 864e5), sel = days === 9999 ? list : list.filter((b) => b.date >= from);
    const T = (b) => new Date(b.date + "T" + (b.time || "12:00")).getTime();
    h += '<div class="card"><div class="grid2"><div class="stat"><b>' + last.sys + "/" + last.dia + '</b><span class="muted">Latest · ' + fmtD(T(last)) + (last.pulse ? " · pulse " + last.pulse : "") + "</span></div>" +
      '<div class="stat"><b>' + (wk.length ? avg(wk, "sys") + "/" + avg(wk, "dia") : "—") + '</b><span class="muted">7-day average (' + wk.length + ")</span></div></div>" +
      '<div class="chips" style="margin-top:10px">' + [[30, "30 d"], [90, "90 d"], [365, "1 yr"], [9999, "All"]].map(([d, l]) => '<button class="chip' + (days === d ? " on" : "") + '" data-act="bpDays" data-v="' + d + '">' + l + "</button>").join("") + "</div>" +
      chart([{ pts: sel.map((b) => ({ t: T(b), v: b.sys })), color: "#f87171", label: "Sys" }, { pts: sel.map((b) => ({ t: T(b), v: b.dia })), color: "#60a5fa", label: "Dia" }, { pts: sel.filter((b) => b.pulse).map((b) => ({ t: T(b), v: b.pulse })), color: "#9aa3af", label: "Pulse", thin: true }], "mmHg", { ref: [135, 85] }) +
      '<div class="muted">Red systolic, blue diastolic, grey pulse. Dashed lines: NHS home-reading threshold 135/85.</div></div>';
    h += sectionLabel("Readings · " + list.length);
    h += '<div class="card" style="padding:4px 12px">' + list.slice().reverse().slice(0, ui.bpAll ? 9999 : 30).map((b) => '<div class="row" style="min-height:44px;border-bottom:1px solid var(--line)"><span style="width:110px" class="muted">' + fmtD(T(b)) + " " + esc(b.time) + '</span><b class="grow">' + b.sys + "/" + b.dia + (b.pulse ? ' <span class="muted">· ' + b.pulse + " bpm</span>" : "") + (b.irregular ? ' <span class="tag">IHB</span>' : "") + "</b>" +
      '<button class="btn sm' + (armed("delbp" + b.id) ? " armed" : "") + '" data-act="delBP" data-id="' + b.id + '">' + (armed("delbp" + b.id) ? "Delete?" : "✕") + "</button></div>").join("") + "</div>" +
      (list.length > 30 && !ui.bpAll ? '<button class="btn block" data-act="bpAll">Show all ' + list.length + "</button>" : "");
  } else h += '<div class="card empty">No readings yet. Add one, or import a blood-pressure CSV (including an Omron Connect report).</div>';
  return h;
}

/* ---------- Exercises tab ---------- */
function useCounts() { const c = {}; db.workouts.forEach((w) => w.exercises.forEach((we) => { c[we.exId] = (c[we.exId] || 0) + 1; })); return c; }
function newExForm(mk, scope) {
  return '<div class="card"><div class="h3">New exercise</div><input class="f" data-in="mk" data-scope="' + scope + '" data-k="name" placeholder="Name, e.g. Incline Smith Press" value="' + esc(mk.name) + '">' +
    '<div class="chips" style="margin-top:8px">' + PARTS.map((p) => '<button class="chip' + (mk.part === p ? " on" : "") + '" data-act="mkPart" data-scope="' + scope + '" data-v="' + p + '">' + p + "</button>").join("") + "</div>" +
    '<div class="chips" style="margin-top:8px">' + Object.keys(TYPES).map((k) => '<button class="chip' + (mk.type === k ? " on" : "") + '" data-act="mkType" data-scope="' + scope + '" data-v="' + k + '">' + TYPES[k] + "</button>").join("") + "</div>" +
    '<select class="f" style="margin-top:8px" data-in="mk" data-scope="' + scope + '" data-k="cat" aria-label="Category"><option value="">Category: Custom</option>' + EX_CATS.map((c) => '<option value="' + c + '"' + (mk.cat === c ? " selected" : "") + ">" + c + "</option>").join("") + "</select>" +
    '<div class="row" style="margin-top:8px"><button class="btn pri grow" data-act="mkSave" data-scope="' + scope + '">Create</button><button class="btn" data-act="mkCancel" data-scope="' + scope + '">Cancel</button></div></div>';
}

/* ---------- Settings tab ---------- */
/* ---------- sheets ---------- */
function pickScope(p) { if (!p.scope) p.scope = (p.target === "kit" || !myExCount()) ? "lib" : "my"; return p.scope; }
function sPicker() {
  const p = ui.pick, sc = pickScope(p), list = exList(p.q, p.part, p.eq, p.target === "kit", sc);
  let h = '<div class="sheet-head"><button class="btn sm" data-act="pickClose">✕</button><h2>Add exercises</h2><button class="btn sm" data-act="pickNew">+ New</button></div>' +
    (p.target !== "kit" ? '<div class="seg small"><button class="' + (sc === "my" ? "on" : "") + '" data-act="pickScope" data-v="my">My Exercises</button><button class="' + (sc === "lib" ? "on" : "") + '" data-act="pickScope" data-v="lib">Exercise Library</button></div>' : "") +
    '<input class="f" type="search" data-in="pickQ" placeholder="Search" value="' + esc(p.q) + '">' +
    '<div class="chips" style="margin:8px 0">' + ["All"].concat(PARTS).map((x) => '<button class="chip' + (p.part === x ? " on" : "") + '" data-act="pickPart" data-v="' + x + '">' + x + "</button>").join("") + "</div>";
  if (p.target !== "kit") h += '<div class="row" style="margin-bottom:8px"><select class="f fsel" data-in="pickEq" aria-label="Equipment filter"><option value="">Any equipment</option>' +
    (db.kit || []).slice().sort((a, b) => a.name.localeCompare(b.name)).map((k) => '<option value="' + k.id + '"' + (p.eq === k.id ? " selected" : "") + ">" + esc(k.name) + "</option>").join("") + "</select>" + onlyChip() + "</div>";
  if (p.mk) h += newExForm(p.mk, "pick");
  h += '<div class="card" style="padding:0" id="pickList">' + pickRows(list, useCounts()) + "</div>";
  h += '<div class="sheet-foot"><button class="btn pri grow" data-act="pickAdd"' + (p.sel.length ? "" : " disabled") + ">Add " + (p.sel.length || "") + "</button>" +
    (p.sel.length > 1 && p.target !== "kit" ? '<button class="btn grow" data-act="pickAddSS">Add as superset</button>' : "") + "</div>";
  return h;
}
function pickRows(list, cnt) {
  const p = ui.pick;
  if (!list.length) return '<div class="empty">' + (p.scope === "my" ? "Nothing in My Exercises matches. Try the Exercise Library, or tap “+ New”." : "No match. Tap “+ New” to create it.") + "</div>";
  return list.map((e) => { const i = p.sel.indexOf(e.id); return '<button class="list-item' + (i >= 0 ? " sel" : "") + '" data-act="pickToggle" data-id="' + e.id + '"><span class="chk">' + (i >= 0 ? i + 1 : "") + '</span><span class="grow"><b>' + esc(e.name) + '</b><br><span class="muted">' + e.part + (e.custom ? " · custom" : "") + "</span>" + ((e.needs || []).length ? '<span class="kit-row">' + kitBadges(e.needs) + "</span>" : "") + "</span>" + (cnt[e.id] ? '<span class="tag">' + cnt[e.id] + "×</span>" : "") + "</button>"; }).join("");
}
function sBuilder() {
  const r = ui.rb, letters = {}; let n = 0;
  r.exercises.forEach((we) => { if (we.ss && !(we.ss in letters) && r.exercises.filter((x) => x.ss === we.ss).length > 1) letters[we.ss] = String.fromCharCode(65 + n++); });
  const folders = Array.from(new Set(db.templates.map((t) => t.folder).filter(Boolean)));
  let h = '<div class="sheet-head"><button class="btn sm" data-act="rbClose">✕</button><h2>' + (r.id ? "Edit routine" : "New routine") + '</h2><button class="btn sm pri" data-act="rbSave">Save</button></div>' +
    '<input class="f" style="font-size:20px;font-weight:900" data-in="rb" data-k="name" placeholder="Routine name, e.g. Push A" value="' + esc(r.name) + '">' +
    '<input class="f" style="margin-top:8px" list="folderList" data-in="rb" data-k="folder" placeholder="Folder (optional)" value="' + esc(r.folder) + '">' +
    '<datalist id="folderList">' + folders.map((f) => '<option value="' + esc(f) + '">').join("") + "</datalist>" +
    '<input class="f" style="margin-top:8px" data-in="rb" data-k="notes" placeholder="Notes (optional)" value="' + esc(r.notes) + '"><div style="height:12px"></div>';
  r.exercises.forEach((we, i) => {
    const ex = exOf(we.exId), F = fieldsFor(ex.type), L = setLabels(we.sets), letter = we.ss ? letters[we.ss] : null, cols = "44px 1fr 1fr 52px";
    h += '<div class="card' + (letter ? " ss" : "") + '" style="padding:12px 10px"><div class="row"><div class="ex-name" style="color:var(--acc)">' + esc(ex.name) + "</div>" + (letter ? '<span class="tag ss">Superset ' + letter + "</span>" : "") +
      '<button class="btn sm" data-act="rbRest" data-e="' + i + '">⏱ ' + (we.rest ? clock(we.rest) : "default") + "</button></div>" +
      '<input class="f" style="min-height:42px;font-size:15px;margin:4px 0 8px" data-in="rbex" data-e="' + i + '" data-k="notes" placeholder="Cue, e.g. seat 4, slow negatives" value="' + esc(we.notes || "") + '">' +
      (ex.type === "weight" ? '<div class="row" style="margin-bottom:6px"><span class="muted">Rep range for suggestions</span><input class="f" style="width:64px;min-height:40px;text-align:center" inputmode="numeric" data-in="rbex" data-e="' + i + '" data-k="lo" value="' + (we.lo || "") + '" placeholder="8"><span class="muted">to</span><input class="f" style="width:64px;min-height:40px;text-align:center" inputmode="numeric" data-in="rbex" data-e="' + i + '" data-k="hi" value="' + (we.hi || "") + '" placeholder="12">' +
        '<button class="chip' + (we.kind === "posture" ? " on" : "") + '" data-act="rbKind" data-e="' + i + '">Posture</button></div>' : "") +
      '<div class="sets-head" style="grid-template-columns:' + cols + '"><div>Set</div>' + F.map((f) => "<div>Target " + f[1] + "</div>").join("") + "<div></div></div>";
    we.sets.forEach((s, j) => {
      h += '<div class="set-row" style="grid-template-columns:' + cols + '"><button class="stype ' + s.type + '" data-act="rbStype" data-e="' + i + '" data-s="' + j + '" aria-label="Set type">' + L[j] + "</button>" +
        F.map((f) => '<input inputmode="decimal" data-in="rbset" data-e="' + i + '" data-s="' + j + '" data-k="' + f[0] + '" value="' + fN(getF(s, f[0])) + '">').join("") +
        '<button class="tick" data-act="rbRmSet" data-e="' + i + '" data-s="' + j + '" aria-label="Remove set">✕</button></div>';
    });
    const linked = we.ss && r.exercises[i + 1] && r.exercises[i + 1].ss === we.ss;
    h += '<div class="row"><button class="btn sm grow" data-act="rbAddSet" data-e="' + i + '">+ Set</button>' +
      (i < r.exercises.length - 1 ? '<button class="btn sm" data-act="rbSS" data-e="' + i + '">' + (linked ? "Unlink" : "Superset ↓") + "</button>" : "") +
      (i > 0 ? '<button class="btn sm" data-act="rbUp" data-e="' + i + '">↑</button>' : "") +
      (i < r.exercises.length - 1 ? '<button class="btn sm" data-act="rbDown" data-e="' + i + '">↓</button>' : "") +
      '<button class="btn sm" data-act="rbRmEx" data-e="' + i + '">✕</button></div></div>';
  });
  h += '<button class="btn pri big block" data-act="rbAddEx">+ Add exercises</button><div class="muted" style="margin-top:8px">Tap a set number to switch between working (1,2,3), warm-up (W), drop (D) and failure (F). Targets show as grey hints when you start the routine.</div>';
  return h;
}
/* Plate & warm-up calculator for one exercise of the active workout. */
function sTools() {
  const t = ui.tools, ex = exOf(t.exId), inc = incFor(ex.name), bar = db.settings.bar != null ? db.settings.bar : 20;
  const w = num(t.w || "") || 0, split = plateSplit(w, bar), wu = w ? warmups(w, inc) : [];
  const plateHtml = (ps) => ps.map((p) => '<span style="display:inline-grid;place-items:center;min-width:' + (22 + p) + "px;height:" + (34 + p * 1.6) + 'px;margin:2px;border-radius:6px;border:1px solid rgba(27,34,51,.25);background:' + ({ 25: "#ef4444", 20: "#3b82f6", 15: "#eab308", 10: "#22c55e", 5: "#f2f4f7", 2.5: "#64748b", 1.25: "#94a3b8" }[p]) + ';color:#0d0f12;font-weight:900;font-size:12px">' + p + "</span>").join("");
  let h = '<div class="sheet-head"><button class="btn sm" data-act="sheetClose">✕</button><h2>🧮 ' + esc(ex.name) + "</h2></div>" +
    '<label class="muted">Working weight (kg)</label><input class="f" style="font-size:28px;font-weight:900;text-align:center" inputmode="decimal" data-in="toolsW" value="' + esc(t.w || "") + '">' +
    '<div class="muted" style="margin-top:10px">Bar / start weight</div><div class="chips">' + [[20, "Olympic 20"], [15, "15"], [10, "EZ 10"], [0, "None (DB/machine)"]].map(([v, l]) => '<button class="chip' + (bar === v ? " on" : "") + '" data-act="setBar" data-v="' + v + '">' + l + "</button>").join("") + "</div>";
  h += '<div class="card" style="margin-top:12px" id="toolsOut"><div class="h3">Plates per side</div>' + (!w ? '<div class="muted">Enter a weight.</div>' : !split ? '<div class="muted">Less than the bar.</div>' : (split.plates.length ? '<div style="display:flex;align-items:center;flex-wrap:wrap">' + plateHtml(split.plates) + "</div><div style=\"margin-top:6px;font-weight:800\">" + split.plates.join(" + ") + " kg each side</div>" : "<div>Just the bar.</div>") + (split.left ? '<div class="muted">' + split.left + " kg can't be made with UK plates (25, 20, 15, 10, 5, 2.5, 1.25).</div>" : "")) + "</div>";
  h += '<div class="card"><div class="h3">Warm-up (Yates: ~50%, ~75%, then work)</div>' + (w ? wu.map((x) => { const sp = plateSplit(x.w, bar); return '<div class="row" style="min-height:40px"><b style="width:60px">' + x.pct + '%</b><span class="grow"><b>' + fN(x.w) + " kg</b> × " + x.r + '</span><span class="muted">' + (bar && sp ? (sp.plates.length ? sp.plates.join("+") + "/side" : "bar") : "") + "</span></div>"; }).join("") + '<div class="row" style="min-height:40px"><b style="width:60px">Work</b><span class="grow"><b>' + fN(w) + " kg</b> × target</span></div>" +
    '<div class="muted">Skip the first warm-up on your second and later exercises. Schedule says 8–12 easy reps; shown as 10 then 8.</div><button class="btn pri block" data-act="addWarmups">Put these warm-ups in the workout</button>' : '<div class="muted">Enter a working weight.</div>') + "</div>";
  return h;
}
function sExDetail() {
  const ex = exOf(ui.exId), ss = exSessions(ex.id), stats = ss.map((x) => ({ t: x.w.start, s: sessStats(x.sets, ex.type) }));
  const best = (k) => stats.reduce((b, x) => (x.s[k] > b.v ? { v: x.s[k], t: x.t } : b), { v: 0, t: 0 });
  const tiles = ex.type === "weight"
    ? [["Est. 1RM", best("e1").v ? fN(Math.round(best("e1").v * 10) / 10) + " kg" : "—", best("e1").t], ["Heaviest", best("maxW").v ? fN(best("maxW").v) + " kg" : "—", best("maxW").t], ["Best set volume", best("setVol").v ? fK(best("setVol").v) + " kg" : "—", best("setVol").t], ["Best session volume", best("vol").v ? fK(best("vol").v) + " kg" : "—", best("vol").t], ["Most reps", best("reps").v ? String(best("reps").v) : "—", best("reps").t], ["Sessions", String(ss.length), 0]]
    : ex.type === "cardio" ? [["Longest distance", best("km").v ? fN(best("km").v) + " km" : "—", best("km").t], ["Longest time", best("sec").v ? clock(best("sec").v) : "—", best("sec").t], ["Sessions", String(ss.length), 0]]
      : [["Longest hold", best("sec").v ? best("sec").v + "s" : "—", best("sec").t], ["Most added", best("maxW").v ? fN(best("maxW").v) + " kg" : "—", best("maxW").t], ["Sessions", String(ss.length), 0]];
  const opts = ex.type === "weight" ? [["e1", "Est. 1RM", "kg"], ["maxW", "Heaviest", "kg"], ["vol", "Volume", "kg"], ["reps", "Reps", ""]] : ex.type === "cardio" ? [["km", "Distance", "km"], ["sec", "Time", "s"]] : [["sec", "Hold", "s"], ["maxW", "Added kg", "kg"]];
  const m = opts.find((o) => o[0] === ui.metric) || opts[0];
  const pts = stats.filter((x) => x.s[m[0]] > 0).map((x) => ({ t: x.t, v: m[0] === "e1" ? Math.round(x.s.e1 * 10) / 10 : m[0] === "sec" && ex.type === "cardio" ? Math.round(x.s.sec / 6) / 10 : x.s[m[0]] }));
  let trend = "";
  if (pts.length >= 2) { const a = pts[0].v, b = pts[pts.length - 1].v, d = r2(b - a); trend = '<div class="muted" style="margin-top:4px">' + (d >= 0 ? "▲ +" : "▼ ") + fN(d) + " " + (m[0] === "sec" && ex.type === "cardio" ? "min" : m[2]) + " since " + fmtD(pts[0].t) + " · ○ = best</div>"; }
  let h = '<div class="sheet-head"><button class="btn sm" data-act="sheetClose">✕</button><h2>' + esc(ex.name) + "</h2></div>" +
    '<div class="muted" style="margin-bottom:10px">' + esc(exCat(ex)) + " · " + ex.part + " · " + TYPES[ex.type] + (ex.custom ? " · custom" : "") + "</div>" +
    exDemoHtml(ex) +
    '<div class="card"><div class="row"><span class="grow"><b>In My Exercises</b><br><span class="muted">Switch off to hide it from My Exercises. Your history stays.</span></span><button class="swbtn" data-act="myToggle" data-k="exercises" data-id="' + ex.id + '" aria-label="Show ' + esc(ex.name) + ' in My Exercises" aria-pressed="' + myOn("exercises", ex.id) + '">' + sw(myOn("exercises", ex.id)) + "</button></div></div>" +
    (kitFor(ex.id).length ? '<div class="row" style="margin-bottom:10px">' + kitTags(ex.id) + "</div>" : "") +
    '<div class="grid2">' + tiles.map((x) => '<div class="stat"><b>' + x[1] + '</b><span class="muted">' + x[0] + (x[2] ? " · " + fmtD(x[2]) : "") + "</span></div>").join("") + "</div>" +
    '<div class="card" style="margin-top:12px"><div class="chips">' + opts.map((o) => '<button class="chip' + (o[0] === m[0] ? " on" : "") + '" data-act="metric" data-v="' + o[0] + '">' + o[1] + "</button>").join("") + "</div>" +
    chart([{ pts, color: "#1f3a6e" }], m[2]) + trend + "</div>";
  if (ex.type === "weight" && ss.length) {
    const rm = {}; ss.forEach((x) => x.sets.forEach((s) => { if (s.type !== "W" && s.r && s.w && s.r <= 15 && (!rm[s.r] || s.w > rm[s.r].w)) rm[s.r] = { w: s.w, t: x.w.start }; }));
    const ks = Object.keys(rm).map(Number).sort((a, b) => a - b);
    if (ks.length) h += '<div class="card"><div class="h3">Rep records</div>' + ks.map((k) => '<div class="row" style="min-height:30px"><b style="width:60px">' + k + ' RM</b><span class="grow">' + fN(rm[k].w) + ' kg</span><span class="muted">' + fmtD(rm[k].t) + "</span></div>").join("") + "</div>";
  }
  h += exNeedsEditor(ex);
  h += '<div class="card"><div class="h3">History</div>' + (ss.length ? ss.slice().reverse().slice(0, 30).map((x) => '<div style="margin-bottom:8px"><b>' + fmtD(x.w.start) + '</b> <span class="muted">' + esc(x.w.name) + '</span><div class="muted" style="font-size:14px">' + x.sets.map((s) => esc(setTxt(s, ex.type))).join(" · ") + "</div></div>").join("") : '<div class="muted">Not logged yet.</div>') + "</div>";
  if (ex.custom) h += '<button class="btn block bad' + (armed("delex") ? " armed" : "") + '" data-act="delEx">' + (armed("delex") ? "Tap again to delete this exercise" : "Delete custom exercise") + "</button>";
  return h;
}
function currentWorkoutMove() {
  const a = db && db.active;
  if (!a) return null;
  for (let i = 0; i < a.exercises.length; i++) {
    if (a.exercises[i].sets.some((s) => !s.done)) return exOf(a.exercises[i].exId);
  }
  return a.exercises.length ? exOf(a.exercises[a.exercises.length - 1].exId) : null;
}
function nextWorkoutMove() {
  return currentWorkoutMove();
}
const DEMO_PAUSE_BADGE = '<span class="ex-demo-paused" hidden aria-hidden="true"><span class="ex-demo-paused-badge"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5.5v13l11-6.5z"/></svg></span></span>';
const DEMO_EXPAND_ICON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 4H4v5M15 4h5v5M9 20H4v-5M15 20h5v-5"/></svg>';
const demoUserPaused = Object.create(null);
function demoClipKey(v) {
  return (v && (v.getAttribute("src") || v.currentSrc || v.src)) || "";
}
function isDemoUserPaused(v) {
  return !!(v && v.id && demoUserPaused[v.id] && demoUserPaused[v.id] === demoClipKey(v));
}
function setDemoUserPaused(v, on) {
  if (!v || !v.id) return;
  if (on) demoUserPaused[v.id] = demoClipKey(v);
  else delete demoUserPaused[v.id];
}
function resetDemoPause() {
  Object.keys(demoUserPaused).forEach((k) => { delete demoUserPaused[k]; });
}
function demoHost(v) {
  if (!v) return null;
  return v.closest(".ex-demo-wrap") || v.closest("#demoFs");
}
function markDemoPausedUi(v, paused) {
  const host = demoHost(v);
  if (!host) return;
  host.classList.toggle("is-paused", !!paused);
  const badge = host.querySelector(".ex-demo-paused");
  if (badge) badge.hidden = !paused;
  const hit = host.querySelector("[data-act='exDemoToggle']");
  if (hit) hit.setAttribute("aria-label", paused ? "Play the demo clip" : "Pause the demo clip");
}
function demoVideoHtml(id, src, name, wrapClass) {
  return '<div class="ex-demo-wrap' + (wrapClass ? " " + wrapClass : "") + '">' +
    '<button type="button" class="ex-demo-hit" data-act="exDemoToggle" data-vid="' + id + '" aria-label="Pause or play the demo clip">' +
      '<video id="' + id + '" class="ex-demo" src="' + esc(src) + '" autoplay muted loop playsinline webkit-playsinline="true" preload="auto" disablepictureinpicture aria-label="Silent looping demo of ' + esc(name) + '"></video>' +
      DEMO_PAUSE_BADGE +
    "</button>" +
    '<button type="button" class="ex-demo-expand" data-act="exDemoExpand" data-vid="' + id + '" aria-label="Expand demo video">' + DEMO_EXPAND_ICON + "</button>" +
    '<div class="ex-demo-fallback" hidden>This demo clip could not be loaded.</div></div>';
}
function liveDemoHtml(move, opts) {
  if (!move) return "";
  const info = exDemoInfo(move.id);
  if (!info) return "";
  const hidden = !!ui.liveDemoHidden;
  const upNext = !!(opts && opts.upNext);
  const stretch = !!(opts && opts.stretch);
  if (stretch && hidden) {
    return '<div class="srclock" id="srClock">' + esc((opts && opts.clock) || "") + "</div>" +
      '<div class="sr-demo-show"><button type="button" class="btn sm live-demo-hide" data-act="liveDemoToggle">Show demo</button></div>';
  }
  if (stretch) {
    return '<div class="card live-demo-card stretch-demo">' +
      '<div class="stretch-demo-side">' +
        '<div class="stretch-demo-controls">' +
          '<div class="stretch-demo-lab">Demo</div>' +
          demoCoachPickerHtml("stack") +
          '<button type="button" class="btn sm live-demo-hide stretch-demo-hide" data-act="liveDemoToggle">Hide demo</button>' +
          demoFallbackNote(info) +
        "</div>" +
        '<div class="stretch-clock-box"><div class="srclock" id="srClock">' + esc((opts && opts.clock) || "") + "</div></div>" +
      "</div>" +
      '<div class="stretch-demo-video">' + demoVideoHtml("liveDemo", info.src, move.name, "live-demo-wrap") + "</div>" +
    "</div>";
  }
  if (hidden) {
    return '<div class="card live-demo-card is-hidden' + (upNext ? " up-next-demo" : "") + '">' +
      '<div class="live-demo-head"><div class="live-demo-label">' + (upNext ? "Up next" : "Demo") + "</div>" +
      '<button type="button" class="btn sm live-demo-hide" data-act="liveDemoToggle">Show demo</button></div></div>';
  }
  return '<div class="card live-demo-card two-col' + (upNext ? " up-next-demo" : "") + '">' +
    '<div class="stretch-demo-side">' +
      '<div class="stretch-demo-controls">' +
        '<div class="stretch-demo-lab">' + (upNext ? "Up next" : "Demo") + "</div>" +
        '<div class="live-demo-move">' + esc(move.name) + "</div>" +
        demoCoachPickerHtml("stack") +
        '<button type="button" class="btn sm live-demo-hide stretch-demo-hide" data-act="liveDemoToggle">Hide demo</button>' +
        demoFallbackNote(info) +
      "</div>" +
    "</div>" +
    '<div class="stretch-demo-video">' + demoVideoHtml(upNext ? "restDemoVid" : "liveDemo", info.src, move.name, "live-demo-wrap") + "</div>" +
  "</div>";
}
function exDemoHtml(ex) {
  const info = exDemoInfo(ex.id);
  if (!info) return "";
  return '<div class="card ex-demo-card"><div class="h3">Demo</div>' +
    demoCoachPickerHtml(true) +
    demoVideoHtml("exDemo", info.src, ex.name, "") +
    demoFallbackNote(info) +
    '<div class="muted ex-demo-note">Silent looping clip. Tap to pause or play.</div></div>';
}
function pauseExDemo() {
  document.querySelectorAll("video.ex-demo, video.demo-fs-video").forEach((v) => { try { v.pause(); } catch (e) { /* ignore */ } });
}
function armDemoVideo(v) {
  if (!v) return;
  v.muted = true;
  v.defaultMuted = true;
  v.playsInline = true;
  v.loop = true;
  v.autoplay = true;
  v.preload = "auto";
  v.setAttribute("muted", "");
  v.setAttribute("playsinline", "");
  v.setAttribute("webkit-playsinline", "true");
  v.setAttribute("loop", "");
  v.setAttribute("autoplay", "");
  v.setAttribute("preload", "auto");
}
function tryPlayDemo(v) {
  if (!v || v.hidden) return;
  armDemoVideo(v);
  if (ui.demoFsOpen && v.id === ui.demoFsVid) {
    try { v.pause(); } catch (e) { /* ignore */ }
    markDemoPausedUi(v, false);
    return;
  }
  if (isDemoUserPaused(v)) {
    try { v.pause(); } catch (e) { /* ignore */ }
    markDemoPausedUi(v, true);
    return;
  }
  const p = v.play();
  if (p && p.then) {
    p.then(() => { markDemoPausedUi(v, false); }).catch(() => { markDemoPausedUi(v, true); });
  } else {
    markDemoPausedUi(v, !!v.paused);
  }
}
function startOneDemo(v) {
  if (!v || v.hidden) return;
  armDemoVideo(v);
  const wrap = v.closest(".ex-demo-wrap");
  const fb = wrap && wrap.querySelector(".ex-demo-fallback");
  const fail = () => {
    if (wrap) wrap.classList.add("is-fallback");
    if (fb) fb.hidden = false;
    v.hidden = true;
    markDemoPausedUi(v, false);
  };
  v.onerror = fail;
  v.onloadeddata = () => { if (!isDemoUserPaused(v)) tryPlayDemo(v); };
  v.oncanplay = () => { if (!isDemoUserPaused(v)) tryPlayDemo(v); };
  v.onplay = () => { markDemoPausedUi(v, false); };
  v.onpause = () => {
    if (v.id === "demoFsVid") {
      if (!ui.demoFsOpen) { markDemoPausedUi(v, false); return; }
      if (!v.ended) markDemoPausedUi(v, true);
      return;
    }
    if (ui.demoFsOpen && v.id === ui.demoFsVid) { markDemoPausedUi(v, false); return; }
    if (!v.ended) markDemoPausedUi(v, true);
  };
  tryPlayDemo(v);
}
function startExDemo() {
  document.querySelectorAll("video.ex-demo").forEach(startOneDemo);
}
function captureDemoVideos() {
  return Array.from(document.querySelectorAll("video.ex-demo")).map((v) => ({
    id: v.id, src: v.getAttribute("src") || "", time: v.currentTime || 0, paused: isDemoUserPaused(v)
  }));
}
function restoreDemoVideos(prev) {
  const bag = {};
  (prev || []).forEach((x) => { if (x.id) bag[x.id] = x; });
  document.querySelectorAll("video.ex-demo").forEach((v) => {
    const old = bag[v.id];
    const src = v.getAttribute("src") || "";
    if (old && old.src && old.src !== src) setDemoUserPaused(v, false);
    if (old && old.src && old.src === src && old.time) {
      try { v.currentTime = old.time; } catch (e) { /* ignore */ }
    }
    if (old && old.paused && old.src === src) setDemoUserPaused(v, true);
    if (ui.demoFsOpen && ui.demoFsVid === v.id) {
      try { v.pause(); } catch (e) { /* ignore */ }
      markDemoPausedUi(v, false);
    } else if (isDemoUserPaused(v)) {
      try { v.pause(); } catch (e) { /* ignore */ }
      markDemoPausedUi(v, true);
    } else startOneDemo(v);
  });
  refreshDemoFs();
}
let restDemoKey = "";
function paintRestDemo() {
  const el = document.getElementById("restDemo");
  if (!el) return;
  const show = !!(ui.rest && ui.sec === "workout" && db && db.active && db.settings && db.settings.setupDone);
  const move = show ? nextWorkoutMove() : null;
  const info = move ? exDemoInfo(move.id) : null;
  if (!info) {
    if (!el.hidden) { pauseNamedDemo("restDemoVid"); el.hidden = true; el.innerHTML = ""; restDemoKey = ""; }
    document.body.classList.remove("rest-demo", "rest-demo-hidden");
    refreshDemoFs();
    return;
  }
  const hidden = !!ui.liveDemoHidden;
  const key = [move.id, info.src, demoCoach(), hidden ? "1" : "0"].join("|");
  document.body.classList.add("rest-demo");
  document.body.classList.toggle("rest-demo-hidden", hidden);
  el.hidden = false;
  if (key === restDemoKey && el.innerHTML) {
    if (ui.demoFsOpen && ui.demoFsVid === "restDemoVid") {
      const inline = document.getElementById("restDemoVid");
      if (inline) try { inline.pause(); } catch (e) { /* ignore */ }
    }
    return;
  }
  if (key !== restDemoKey) resetDemoPause();
  restDemoKey = key;
  el.innerHTML = liveDemoHtml(move, { compact: true, upNext: true });
  if (!hidden) startOneDemo(document.getElementById("restDemoVid"));
  refreshDemoFs();
}
function pauseNamedDemo(id) {
  const v = document.getElementById(id);
  if (!v) return;
  try { v.pause(); } catch (e) { /* ignore */ }
}
function toggleDemoPlayback(id) {
  const v = document.getElementById(id);
  if (!v || v.hidden) return;
  if (v.paused) {
    setDemoUserPaused(v, false);
    if (id === "demoFsVid") {
      const inline = ui.demoFsVid && document.getElementById(ui.demoFsVid);
      if (inline) setDemoUserPaused(inline, false);
    }
    startOneDemo(v);
  } else {
    setDemoUserPaused(v, true);
    if (id === "demoFsVid") {
      const inline = ui.demoFsVid && document.getElementById(ui.demoFsVid);
      if (inline) setDemoUserPaused(inline, true);
    }
    try { v.pause(); } catch (e) { /* ignore */ }
    markDemoPausedUi(v, true);
  }
}
function openDemoFs(vid) {
  const src = document.getElementById(vid);
  const box = document.getElementById("demoFs");
  const fs = document.getElementById("demoFsVid");
  if (!src || src.hidden || !box || !fs) return;
  ui.demoFsOpen = true;
  ui.demoFsVid = vid;
  const clip = src.getAttribute("src") || "";
  const paused = isDemoUserPaused(src);
  const time = src.currentTime || 0;
  fs.setAttribute("src", clip);
  armDemoVideo(fs);
  fs.muted = true;
  fs.defaultMuted = true;
  try { fs.currentTime = time; } catch (e) { /* ignore */ }
  box.hidden = false;
  document.body.classList.add("demo-fs-on");
  try { src.pause(); } catch (e) { /* ignore */ }
  markDemoPausedUi(src, false);
  if (paused) {
    setDemoUserPaused(fs, true);
    try { fs.pause(); } catch (e) { /* ignore */ }
    markDemoPausedUi(fs, true);
  } else {
    setDemoUserPaused(fs, false);
    startOneDemo(fs);
    const applyTime = () => { try { if (time) fs.currentTime = time; } catch (e) { /* ignore */ } };
    fs.addEventListener("loadeddata", applyTime, { once: true });
  }
}
function closeDemoFs(silent) {
  const box = document.getElementById("demoFs");
  const fs = document.getElementById("demoFsVid");
  if (!ui.demoFsOpen && (!box || box.hidden)) return;
  const vid = ui.demoFsVid;
  const src = vid ? document.getElementById(vid) : null;
  const paused = !!(fs && isDemoUserPaused(fs));
  const time = fs ? (fs.currentTime || 0) : 0;
  ui.demoFsOpen = false;
  ui.demoFsVid = null;
  document.body.classList.remove("demo-fs-on");
  if (box) box.hidden = true;
  if (fs) {
    try { fs.pause(); } catch (e) { /* ignore */ }
    setDemoUserPaused(fs, false);
    markDemoPausedUi(fs, false);
  }
  if (silent || !src) return;
  try { if (time) src.currentTime = time; } catch (e) { /* ignore */ }
  if (paused) {
    setDemoUserPaused(src, true);
    try { src.pause(); } catch (e) { /* ignore */ }
    markDemoPausedUi(src, true);
  } else {
    setDemoUserPaused(src, false);
    startOneDemo(src);
  }
}
function refreshDemoFs() {
  if (!ui.demoFsOpen) return;
  let src = ui.demoFsVid ? document.getElementById(ui.demoFsVid) : null;
  if (!src || src.hidden) {
    src = document.getElementById("liveDemo") || document.getElementById("restDemoVid") || document.getElementById("exDemo");
    if (src && !src.hidden) ui.demoFsVid = src.id;
  }
  const fs = document.getElementById("demoFsVid");
  if (!src || src.hidden || !fs) { closeDemoFs(true); return; }
  const clip = src.getAttribute("src") || "";
  try { src.pause(); } catch (e) { /* ignore */ }
  if ((fs.getAttribute("src") || "") !== clip) {
    setDemoUserPaused(fs, false);
    fs.setAttribute("src", clip);
    startOneDemo(fs);
  }
}


/* =====================================================================
   FIRST-RUN SETUP and KIT LIST
   ===================================================================== */
function kitFor(exId) { return ((exOf(exId).needs) || []).map((id) => eqById(id)).filter((k) => k && k.id !== EQ_BODY); }
function kitTags(exId) { return kitFor(exId).map((k) => '<span class="kit-tag">' + esc(k.name) + "</span>").join(""); }

function sKitEdit() {
  const k = ui.kitEdit, exists = (db.kit || []).some((x) => x.id === k.id), isCustom = !exists || (db.kit.find((x) => x.id === k.id) || {}).custom !== false;
  const names = (k.exIds || []).map((id) => { const ex = exOf(id); return '<div class="row" style="margin-top:4px"><span class="grow">' + esc(ex.name) + '</span><button class="btn sm" data-act="kitUnlink" data-id="' + id + '">Remove</button></div>'; }).join("");
  return '<div class="card" style="margin-top:12px;border-color:var(--acc)"><div class="h3">' + (exists ? "Edit equipment" : "New equipment") + "</div>" +
    '<label class="muted">Name<input class="f" data-in="kitf" data-k="name" value="' + esc(k.name || "") + '" placeholder="e.g. Landmine attachment"></label>' +
    '<label class="muted" style="display:block;margin-top:8px">Category<select class="f" data-in="kitf" data-k="cat">' + EQ_CATS.map((c) => '<option value="' + esc(c) + '"' + ((k.cat || "Conditioning") === c ? " selected" : "") + ">" + esc(c) + "</option>").join("") + "</select></label>" +
    '<label class="muted" style="display:block;margin-top:8px">Notes<input class="f" data-in="kitf" data-k="notes" value="' + esc(k.notes || "") + '" placeholder="What you use it for"></label>' +
    '<div class="muted" style="margin-top:10px;font-weight:800">Exercises that need it</div>' + (names || '<div class="muted">None yet.</div>') +
    '<button class="btn block" data-act="kitPickEx">+ Link exercises</button>' +
    '<div class="row" style="margin-top:8px"><button class="btn pri grow" data-act="kitSave">Save</button><button class="btn grow" data-act="kitCancel">Cancel</button>' +
    (exists && isCustom ? '<button class="btn bad' + (armed("delkit" + k.id) ? " armed" : "") + '" data-act="kitDel" data-id="' + k.id + '">' + (armed("delkit" + k.id) ? "Delete?" : "🗑") + "</button>" : "") + "</div></div>";
}


/* =====================================================================
   MOT ARETE SHELL: home screen, sections, Stats, daily Stoic line
   ---------------------------------------------------------------------
   ui.sec = "home" | "workout" | "stats" | "settings" | "breathe" | "meditate" | "sleep"
   The Workout section keeps its own tab bar (ui.tab). Every section lives
   in SECTIONS, so a new section is one more entry plus one view function.
   ===================================================================== */
const ICONS = {
  workout: '<path d="M2 12h20M5 8v8M8 6v12M16 6v12M19 8v8"/>',
  stats: '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>',
  breathe: '<path d="M3 9c3 0 3-3 6-3s3 3 6 3 3-3 6-3M3 15c3 0 3-3 6-3s3 3 6 3 3-3 6-3"/>',
  meditate: '<circle cx="12" cy="6" r="2.4"/><path d="M12 9v4M6 20c0-4 2.5-6 6-6s6 2 6 6M4 20h16"/>',
  sleep: '<path d="M20 14.5A8.5 8.5 0 1 1 9.5 4 6.8 6.8 0 0 0 20 14.5z"/>',
  me: '<path d="M12 12a4 4 0 1 0-4-4 4 4 0 0 0 4 4z"/><path d="M4 20a8 8 0 0 1 16 0"/>',
  stretch: '<circle cx="12" cy="4.5" r="2"/><path d="M12 7v6M4.5 9.5 12 8l7.5 1.5M9 21l3-8 3 8"/>',
  equipment: '<path d="M9 8a3 3 0 0 1 6 0"/><circle cx="12" cy="15" r="6"/>',
  nutrition: '<path d="M12 8c-2.4-2.2-7-1.2-7 3.8 0 4.6 3 8.2 5.2 8.2 1 0 1.2-.4 1.8-.4s.8.4 1.8.4c2.2 0 5.2-3.6 5.2-8.2 0-5-4.6-6-7-3.8z"/><path d="M12 8c0-2 1-3.4 3-4"/>',
  settings: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>'
};
const icon = (k, cls) => '<svg class="' + (cls || "ti") + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + ICONS[k] + "</svg>";
const SECTIONS = [
  { id: "workout", name: "Workout", blurb: "Routines, sets, rest timer, history and records", live: true },
  { id: "stretch", name: "Stretch", blurb: "Guided routines and a library of moves", live: true },
  { id: "me", name: "Me", blurb: "Profile and stats", live: true },
  { id: "breathe", name: "Breathe", blurb: "A simple timer with a few patterns", live: true },
  { id: "nutrition", name: "Nutrition", blurb: "Food, water, supplements and alcohol", live: true },
  { id: "meditate", name: "Meditate", blurb: "A quiet timer and a few sits", live: true },
  { id: "sleep", name: "Sleep", blurb: "A simple morning log", live: true }
];
const secOf = (id) => SECTIONS.find((s) => s.id === id);

/* laurel-and-A brand mark, drawn the same way as the app icon */
function markSVG(px) {
  let g = "";
  [-1, 1].forEach((side) => {
    for (let i = 0; i < 11; i++) {
      const phi = ((10 + i * 13.2) * Math.PI) / 180, r = 33, x = 50 + side * r * Math.sin(phi), y = 51.5 + r * Math.cos(phi);
      const tx = side * Math.cos(phi), ty = -Math.sin(phi), base = Math.atan2(ty, tx);
      [1, -1].forEach((sg) => {
        const cx = x + -ty * sg * 2.4 + tx * 2.2, cy = y + tx * sg * 2.4 + ty * 2.2, ang = ((base + sg * 0.62) * 180) / Math.PI;
        g += '<ellipse cx="' + cx.toFixed(1) + '" cy="' + cy.toFixed(1) + '" rx="4.6" ry="1.9" transform="rotate(' + ang.toFixed(1) + " " + cx.toFixed(1) + " " + cy.toFixed(1) + ')"/>';
      });
    }
  });
  return '<svg class="mark" width="' + px + '" height="' + px + '" viewBox="0 0 100 100" aria-hidden="true"><g fill="var(--bronze)">' + g + '</g><text x="50" y="62" text-anchor="middle" class="mark-a">A</text></svg>';
}

/* ---------- Daily Stoic line: one quote per calendar day, same all day ---------- */
const dayIndex = (t) => { const d = new Date(t == null ? Date.now() : t); return Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 864e5); };
function quoteFor(di) { const L = (typeof STOIC_QUOTES !== "undefined" ? STOIC_QUOTES : []); if (!L.length) return null; return L[((di % L.length) + L.length) % L.length]; }
const niceQ = (t) => esc(t).replace(/&quot;([^&]*?)&quot;/g, "‘$1’");

function vSoon(id) {
  const x = secOf(id);
  return '<div class="card soon-card">' + icon(id, "soon-i") + '<div class="h3" style="margin-top:8px">' + x.name + '</div><div class="soon-tag">Coming soon</div>' +
    '<div class="muted" style="margin:10px 0 6px;text-align:left">What it will do</div><ul class="plan">' + x.plan.map((p) => "<li>" + esc(p) + "</li>").join("") + "</ul>" +
    '<div class="muted" style="margin-top:10px">Nothing is stored for this section yet. When it arrives it will appear in Stats automatically.</div></div>' +
    '<button class="btn block" data-act="home">Back to home</button>';
}

/* ---------- Stats ---------- */
const weeksBack = (n) => Array.from({ length: n }, (_, k) => { const start = monday(Date.now()) - (n - 1 - k) * 7 * 864e5; return { start, st: weekStats(start) }; });
/* simple SVG bar chart: vals[], labels[] */
function barChart(vals, labels, o) {
  o = o || {};
  const W = 340, H = 150, L = 6, R = 6, T = 16, B = 22, n = vals.length, mx = Math.max(o.min || 1, ...vals, o.ref || 0), bw = (W - L - R) / n;
  let g = "";
  if (o.ref) { const yy = H - B - (o.ref / mx) * (H - T - B); g += '<line x1="' + L + '" y1="' + yy.toFixed(1) + '" x2="' + (W - R) + '" y2="' + yy.toFixed(1) + '" stroke="var(--bronze)" stroke-dasharray="4 4"/>'; }
  vals.forEach((v, i) => {
    const hh = (v / mx) * (H - T - B), x = L + i * bw + bw * 0.14, y = H - B - hh;
    g += '<rect x="' + x.toFixed(1) + '" y="' + y.toFixed(1) + '" width="' + (bw * 0.72).toFixed(1) + '" height="' + Math.max(hh, 1.5).toFixed(1) + '" rx="3" fill="' + (v ? "var(--acc)" : "var(--line)") + '"/>';
    if (v) g += '<text x="' + (x + bw * 0.36).toFixed(1) + '" y="' + (y - 3).toFixed(1) + '" text-anchor="middle" style="font-size:9px">' + (o.fmt ? o.fmt(v) : fN(v)) + "</text>";
    if (i % 3 === 2 || i === n - 1) g += '<text x="' + (x + bw * 0.36).toFixed(1) + '" y="' + (H - 6) + '" text-anchor="middle">' + labels[i] + "</text>";
  });
  return '<svg class="chart" viewBox="0 0 ' + W + " " + H + '">' + g + "</svg>";
}
const short = (v) => (v >= 10000 ? Math.round(v / 1000) + "k" : v >= 1000 ? (v / 1000).toFixed(1) + "k" : String(Math.round(v)));
const lastN = (a, n) => a.slice(Math.max(0, a.length - n));
function bpSorted() { return (db.bp || []).slice().sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time)); }
/* One entry per section: this is how Stats combines data from every section. */
function statCards() {
  const out = [], wk = weeksBack(8), cur = wk[wk.length - 1].st;
  const vol28 = wk.slice(-4).reduce((a, w) => a + w.st.vol, 0), ses28 = wk.slice(-4).reduce((a, w) => a + w.st.sessions, 0), ses8 = wk.reduce((a, w) => a + w.st.sessions, 0);
  out.push('<div class="card"><div class="row"><div class="h3 grow" style="margin:0">' + icon("workout", "ti sm") + ' Workout</div><button class="btn sm" data-act="go" data-v="workout">Open ›</button></div><div class="grid2" style="margin-top:10px">' +
    '<div class="stat"><b>' + cur.sessions + '</b><span class="muted">Sessions this week</span></div>' +
    '<div class="stat"><b>' + (ses8 / 8).toFixed(1) + '</b><span class="muted">Sessions a week (8 wk avg)</span></div>' +
    '<div class="stat"><b>' + fK(cur.vol) + ' kg</b><span class="muted">Volume this week</span></div>' +
    '<div class="stat"><b>' + fK(vol28) + ' kg</b><span class="muted">Volume, last 4 weeks (' + ses28 + " sessions)</span></div></div>" +
    '<div class="muted" style="margin-top:8px">' + db.workouts.length + " workouts logged · " + weekStreak() + " week streak</div></div>");
  const bp = bpSorted(), cut = isoDay(Date.now() - 7 * 864e5), w7 = bp.filter((b) => b.date >= cut);
  const av = (arr, k) => (arr.length ? Math.round(arr.reduce((a, b) => a + (b[k] || 0), 0) / arr.length) : "—");
  const lb = bp[bp.length - 1];
  out.push('<div class="card"><div class="row"><div class="h3 grow" style="margin:0">' + icon("stats", "ti sm") + ' Blood pressure</div><button class="btn sm" data-act="stTab" data-v="bp">Open ›</button></div>' +
    (lb ? '<div class="grid2" style="margin-top:10px"><div class="stat"><b>' + lb.sys + "/" + lb.dia + '</b><span class="muted">Latest · ' + fmtD(dayT(lb.date)) + '</span></div><div class="stat"><b>' + (w7.length ? av(w7, "sys") + "/" + av(w7, "dia") : "—") + '</b><span class="muted">7-day average (' + w7.length + ")</span></div></div>" +
      '<div class="muted" style="margin-top:8px">' + bp.length + " readings on this device</div>" : '<div class="muted" style="margin-top:8px">No readings yet. Add or import them under BP.</div>') + "</div>");
  const bw = (db.body || []).filter((e) => e.weight != null).sort((a, b) => a.date.localeCompare(b.date)), lw = bw[bw.length - 1];
  out.push('<div class="card"><div class="row"><div class="h3 grow" style="margin:0">' + icon("stats", "ti sm") + ' Body</div><button class="btn sm" data-act="stTab" data-v="body">Open ›</button></div>' +
    (lw ? '<div class="stat" style="margin-top:10px"><b>' + fN(lw.weight) + ' kg</b><span class="muted">Latest weight · ' + fmtD(dayT(lw.date)) + (bw.length > 1 ? " · " + (lw.weight - bw[0].weight >= 0 ? "+" : "") + fN(r2(lw.weight - bw[0].weight)) + " kg since first entry" : "") + "</span></div>" : '<div class="muted" style="margin-top:8px">No measurements yet.</div>') + "</div>");
  const mdW = monday(Date.now()), mdL = (db.meditateLog || []).filter((x) => x.t >= mdW);
  out.push('<div class="card"><div class="row"><div class="h3 grow" style="margin:0">' + icon("meditate", "ti sm") + ' Meditate</div><button class="btn sm" data-act="go" data-v="meditate">Open ›</button></div>' +
    '<div class="grid2" style="margin-top:10px"><div class="stat"><b>' + mdL.length + '</b><span class="muted">Sits this week</span></div>' +
    '<div class="stat"><b>' + Math.round(mdL.reduce((a, x) => a + (x.secs || 0), 0) / 60) + ' min</b><span class="muted">Minutes this week</span></div></div></div>');
  const slp = slpWeekSummary(), lastS = (db.sleepLog || []).slice().sort((a, b) => b.date.localeCompare(a.date))[0];
  out.push('<div class="card"><div class="row"><div class="h3 grow" style="margin:0">' + icon("sleep", "ti sm") + ' Sleep</div><button class="btn sm" data-act="go" data-v="sleep">Open ›</button></div>' +
    (lastS ? '<div class="grid2" style="margin-top:10px"><div class="stat"><b>' + fmtSleep(lastS.mins) + '</b><span class="muted">Last night' + (lastS.rest ? " · " + restLabel(lastS.rest) : "") + '</span></div>' +
      '<div class="stat"><b>' + (slp ? fmtSleep(slp.avg) : "—") + '</b><span class="muted">Average this week' + (slp ? " (" + slp.n + ")" : "") + "</span></div></div>" : '<div class="muted" style="margin-top:8px">No nights logged yet.</div>') + "</div>");
  return out;
}
function vStatsOverview() {
  const wk = weeksBack(12), lab = wk.map((w) => fmtD(w.start).slice(0, 5));
  let h = statCards().join("");
  h += '<div class="card"><div class="h3">Workout volume per week (kg)</div>' + barChart(wk.map((w) => Math.round(w.st.vol)), lab, { fmt: short }) + '<div class="muted">Last 12 weeks, Monday to Sunday. Warm-up sets are not counted.</div></div>';
  h += '<div class="card"><div class="h3">Workout frequency (sessions per week)</div>' + barChart(wk.map((w) => w.st.sessions), lab, { min: 4 }) + '<div class="muted">Last 12 weeks.</div></div>';
  if (feat("zone2Target")) h += '<div class="card"><div class="h3">Zone 2 minutes per week</div>' + barChart(wk.map((w) => w.st.z2), lab, { ref: db.settings.z2target || 210, min: 30 }) + '<div class="muted">Dashed line: weekly target (' + (db.settings.z2target || 210) + " min), set under Zone 2.</div></div>";
  else h += '<div class="card"><div class="h3">Zone 2 minutes per week</div>' + barChart(wk.map((w) => w.st.z2), lab, { min: 30 }) + '<div class="muted">Last 12 weeks.</div></div>';
  return h;
}
function vZone2() {
  const s = db.settings, wk = weeksBack(12), cur = wk[wk.length - 1].st, tgt = s.z2target || 210;
  let h = '<div class="card"><div class="h3">Zone 2 settings</div><div class="grid2"><label class="muted">Heart rate from (bpm)<input class="f" inputmode="numeric" data-in="setting" data-k="z2lo" value="' + (s.z2lo || 115) + '"></label>' +
    '<label class="muted">Heart rate to (bpm)<input class="f" inputmode="numeric" data-in="setting" data-k="z2hi" value="' + (s.z2hi || 128) + '"></label></div>' +
    (feat("zone2Target") ? '<label class="muted" style="display:block;margin-top:8px">Weekly target (minutes)<input class="f" inputmode="numeric" data-in="setting" data-k="z2target" value="' + tgt + '"></label>' : "") +
    '<div class="muted" style="margin-top:6px">Default range 115–128 bpm, which you can change. The talk test still decides Zone 2: you should be able to speak in full sentences. A Bluetooth heart-rate strap, if your browser supports it, shows live Zone 2 on the Workout screen.</div></div>';
  const hint = z2Hint();
  if (hint) h += '<div class="card"><div class="h3">Hint from your profile</div><div class="muted">Based on ' + esc(hint.method) + ", a typical range is <b>" + hint.lo + "–" + hint.hi + " bpm</b>.</div><button class=\"btn sm block\" data-act=\"useZ2Hint\" style=\"margin-top:8px\">Use this range</button></div>";
  h += '<div class="card"><div class="grid2"><div class="stat"><b>' + cur.z2 + (feat("zone2Target") ? ' <small style="font-size:13px">/ ' + tgt + "</small>" : "") + '</b><span class="muted">Zone 2 minutes this week</span></div>' +
    '<div class="stat"><b>' + s.z2lo + "–" + s.z2hi + '</b><span class="muted">Zone 2 range (bpm)</span></div></div></div>';
  h += '<div class="card"><div class="h3">Zone 2 minutes per week</div>' + barChart(wk.map((w) => w.st.z2), wk.map((w) => fmtD(w.start).slice(0, 5)), { ref: feat("zone2Target") ? tgt : 0, min: 30 }) + '<div class="muted">Last 12 weeks. Minutes come from a heart-rate session or from time logged on a Zone 2 exercise.</div></div>';
  return h;
}
function vStats() {
  const segs = [["overview", "Overview"], ["week", "Week"], ["body", "Body"], ["bp", "BP"], ["z2", "Zone 2"]];
  let h = '<div class="seg small">' + segs.map(([k, l]) => '<button class="' + (ui.stTab === k ? "on" : "") + '" data-act="stTab" data-v="' + k + '">' + l + "</button>").join("") + "</div>";
  return h + ({ overview: vStatsOverview, week: vWeek, body: vBody, bp: vBP, z2: vZone2 }[ui.stTab] || vStatsOverview)();
}

/* ---------- Settings (whole app) and Workout options ---------- */
function vWorkoutOpts() {
  const s = db.settings;
  let h = "";
  h += '<div class="card"><div class="h3">Rest timer default</div><div class="chips">' + [45, 60, 90, 120, 150, 180, 240].map((v) => '<button class="chip' + (s.rest === v ? " on" : "") + '" data-act="setRest" data-v="' + v + '">' + clock(v) + "</button>").join("") + "</div>" +
    '<div class="muted" style="margin-top:6px">A typical plan uses 2–3 min around hard Yates sets and 45–60 s for posture work. Starter templates already set these per exercise (⏱ button).</div></div>';
  h += '<div class="card" style="padding:4px 14px">' +
    [["sound", "Beep when rest ends"], ["vibrate", "Vibrate (Android only)"], ["awake", "Keep screen on during a workout"], ["rpe", "Show RPE column"]]
      .map(([k, l]) => '<button class="toggle" style="width:100%;background:none;border-left:0;border-right:0;border-top:0;padding:0;text-align:left" data-act="toggle" data-k="' + k + '"><span class="grow">' + l + "</span>" + sw(s[k]) + "</button>").join("") + "</div>";
  const dl = deloadInfo();
  h += '<div class="card"><div class="h3">Deload reminder</div><div class="grid2"><label class="muted">Block started<input class="f" type="date" data-in="setting" data-k="blockStart" value="' + esc(s.blockStart || "") + '"></label>' +
    '<label class="muted">Deload every (weeks)<input class="f" inputmode="numeric" data-in="setting" data-k="deloadEvery" value="' + (s.deloadEvery || 6) + '"></label></div>' +
    '<div class="muted" style="margin-top:6px">' + (dl ? "Now in block week " + dl.week + (dl.isDeload ? ": deload week." : ". Next deload in " + dl.nextIn + " week" + (dl.nextIn === 1 ? "" : "s") + ".") : "Set a start date to get reminders.") + "</div>" +
    '<button class="btn sm block" data-act="newBlock">Start a new block from this Monday</button></div>';
  return h;
}

/* =====================================================================
   RENDER
   ===================================================================== */
const TITLES = { workout: "Workout", routines: "Routines", history: "History", exercises: "Exercises", equipment: "Equipment", options: "Options" };
/* True when a Welcome / My Details text field is focused. Replacing #view
   in that moment closes the iOS keyboard and drops QuickType text. */
function isStableEdit(el) {
  if (!el || !el.getAttribute) return false;
  const inn = el.getAttribute("data-in"), k = el.getAttribute("data-k") || "";
  if (inn === "picker" && /^(first|last|pin|code)$/.test(k)) return true;
  if (inn === "prof" && /^(firstName|lastName|phone|email|name)$/.test(k)) return true;
  return false;
}
function render() {
  const picking = !!(ui.picking || !meta.currentId || !ui.currentUnlocked);
  // Keep the same input node only while we would redraw the form being edited.
  // After Create / Open / leaving My Details, always rebuild the next screen.
  if (isStableEdit(document.activeElement)) {
    const onPicker = document.body.classList.contains("picker-mode");
    const onDetails = !onPicker && ui.sec === "settings" && ui.setPage === "details";
    if ((picking && onPicker) || (!picking && onDetails)) return;
  }
  document.body.classList.toggle("setup-mode", picking);
  document.body.classList.toggle("picker-mode", picking);
  if (picking) {
    $("#title").textContent = (meta.profiles && meta.profiles.length && !ui.adding) ? "Profiles" : "MOT Arete";
    if (!db) db = defaults();
    $("#view").innerHTML = vPicker();
    renderSheet();
    return;
  }
  const sec = ui.sec === "stats" ? "me" : ui.sec, inWorkout = sec === "workout";
  document.body.classList.toggle("at-home", sec === "home");
  document.body.classList.toggle("nobar", !inWorkout);
  document.body.dataset.sec = sec;
  let title, v;
  if (sec === "home") { title = "MOT Arete"; v = vHome; }
  else if (inWorkout) { title = db.active && ui.tab === "workout" ? "Workout in progress" : TITLES[ui.tab]; v = { workout: vWorkout, routines: vRoutines, history: vHistory, exercises: vExercises, equipment: vEquipment, options: vWorkoutOpts }[ui.tab] || vWorkout; }
  else if (sec === "stretch") { title = "Stretch"; v = vStretch; }
  else if (sec === "breathe") { title = "Breathe"; v = vBreathe; }
  else if (sec === "meditate") { title = "Meditate"; v = vMeditate; }
  else if (sec === "sleep") { title = "Sleep"; v = vSleep; }
  else if (sec === "nutrition") { title = "Nutrition"; v = vNutrition; }
  else if (sec === "me") { title = "Me"; v = vMe; }
  else if (sec === "install") { title = "Add to Home Screen"; v = vInstall; }
  else if (sec === "backup") { title = "Back up"; v = vBackupHelp; }
  else if (sec === "settings") {
    title = { details: "My Details", account: "Account", features: "Features" }[ui.setPage] || "Settings";
    v = vSettings;
  }
  else { title = (secOf(sec) || { name: "MOT Arete" }).name; v = () => vSoon(sec); }
  $("#title").textContent = title;
  document.querySelectorAll("#tabs button").forEach((b) => { b.classList.toggle("on", b.dataset.tab === ui.tab); b.classList.toggle("live", b.dataset.tab === "workout" && !!db.active); });
  const prevDemos = captureDemoVideos();
  $("#view").innerHTML = v();
  if (sec === "settings") showPersist();
  renderSheet(); paintTimers(); paintHR();
  restoreDemoVideos(prevDemos);
}
function renderSheet() {
  const el = $("#sheet");
  if (!ui.sheet) { pauseNamedDemo("exDemo"); pauseNamedDemo("liveDemo"); el.hidden = true; refreshDemoFs(); return; }
  const inner = $("#sheetInner"), top = inner.scrollTop;
  const prevDemos = captureDemoVideos();
  inner.innerHTML = ui.sheet === "picker" ? sPicker() : ui.sheet === "builder" ? sBuilder() : ui.sheet === "tools" ? sTools() : ui.sheet === "srun" ? sSrRun() : ui.sheet === "stdetail" ? sStDetail() : ui.sheet === "sbuilder" ? sSrBuilder() : sExDetail();
  el.hidden = false; inner.scrollTop = top;
  restoreDemoVideos(prevDemos);
}
async function showPersist() {
  const el = $("#persistInfo"); if (!el || !navigator.storage || !navigator.storage.persisted) return;
  const p = await navigator.storage.persisted();
  el.textContent = p ? "✅ Storage is marked persistent (the phone won't clear it to save space)." : "Storage not marked persistent yet: installing to the Home Screen helps. Keep exporting backups.";
}
/* "Are you sure?" pattern: first tap arms the button for 4 s, second tap runs it. */
function twoTap(key, fn) {
  if (ui.arm !== key) { ui.arm = key; ui.sheet ? renderSheet() : render(); setTimeout(() => { if (ui.arm === key) { ui.arm = null; ui.sheet ? renderSheet() : render(); } }, 4000); return false; }
  ui.arm = null; fn(); return true;
}

/* =====================================================================
   CLICK ACTIONS (data-act="name")
   ===================================================================== */
const I = (el, k) => parseInt(el.dataset[k], 10);
const REST_OPTS = [0, 45, 60, 90, 120, 150, 180, 240, 300];
/* Starting a new workout while one is open needs a second tap. */
function guardedStart(src, tplId) {
  if (db.active && ui.arm !== "replaceW") { ui.arm = "replaceW"; toast("A workout is in progress: tap again to replace it"); setTimeout(() => { if (ui.arm === "replaceW") ui.arm = null; }, 4000); return; }
  ui.arm = null; hr.samples = []; hr.z2sec = 0; startWorkout(src, tplId);
}
/* Fill one set's empty boxes from last time (or the plan). */
function fillSet(x, i, j) {
  const we = x.exercises[i], ph = phFor(db.active.exercises[i], j), ex = exOf(we.exId); if (!ph) return false;
  const s = we.sets[j]; fieldsFor(ex.type).forEach(([k]) => { if (getF(s, k) == null && getF(ph, k) != null) setF(s, k, getF(ph, k)); }); return true;
}
const A = {
  /* workout */
  startEmpty: () => guardedStart(null, null),
  repeatLast: () => guardedStart(sortedW()[0], null),
  startTpl: (el) => { const tp = db.templates.find((x) => x.id === el.dataset.id); if (tp) guardedStart(tp, tp.id); },
  repeatW: (el) => { const w = db.workouts.find((x) => x.id === el.dataset.id); if (w) guardedStart(w, null); },
  finish: () => twoTap("finish", () => finishWorkout()) || toast("Tap Finish again to save the workout"),
  cancelW: () => twoTap("cancelw", () => { update((d) => { d.active = null; }); stopRest(); syncWakeLock(); render(); }),
  addEx: () => { ui.pick = { q: "", part: "All", sel: [], target: "active", mk: null }; ui.sheet = "picker"; render(); },
  tick: (el) => tick(I(el, "e"), I(el, "s")),
  stype: (el) => { editActive((x) => { const s = x.exercises[I(el, "e")].sets[I(el, "s")]; s.type = NEXT_TYPE[s.type] || "N"; }); render(); },
  usePrev: (el) => { const i = I(el, "e"), j = I(el, "s"), ph = phFor(db.active.exercises[i], j); if (!ph) return; const ex = exOf(db.active.exercises[i].exId); editActive((x) => { const s = x.exercises[i].sets[j]; fieldsFor(ex.type).forEach(([k]) => { if (getF(ph, k) != null) setF(s, k, getF(ph, k)); }); }); render(); },
  fillAll: (el) => { const i = I(el, "e"); let n = 0; editActive((x) => x.exercises[i].sets.forEach((s, j) => { if (!s.done && fillSet(x, i, j)) n++; })); toast(n ? "Filled " + n + " sets: check, then tick ✓" : "Nothing to fill from yet"); render(); },
  useSug: (el) => { const i = I(el, "e"), sg = suggestion(db.active.exercises[i]); if (!sg) return; editActive((x) => x.exercises[i].sets.forEach((s) => { if (!s.done && s.type !== "W") { s.w = sg.w; s.r = sg.r; } })); toast("Working sets set to " + fN(sg.w) + " kg × " + sg.r); render(); },
  addSet: (el) => { editActive((x) => { const ss = x.exercises[I(el, "e")].sets; const last = ss[ss.length - 1]; const n = newSet(); if (last) { n.type = last.type === "W" ? "N" : last.type; n.w = last.w; n.r = last.r; n.km = last.km; n.sec = last.sec; n.ph = last.ph; } ss.push(n); }); render(); },
  more: (el) => { const i = I(el, "e"); ui.more = ui.more === i ? null : i; render(); },
  rmSet: (el) => { editActive((x) => { const ss = x.exercises[I(el, "e")].sets; for (let k = ss.length - 1; k >= 0; k--) if (!ss[k].done) { ss.splice(k, 1); break; } }); render(); },
  ssLink: (el) => { const i = I(el, "e"); editActive((x) => { const E = x.exercises; if (E[i].ss && E[i + 1].ss === E[i].ss) E[i + 1].ss = null; else { const g = E[i].ss || uid(); E[i].ss = g; E[i + 1].ss = g; } }); render(); },
  exUp: (el) => { const i = I(el, "e"); editActive((x) => { const E = x.exercises; E.splice(i - 1, 0, E.splice(i, 1)[0]); }); ui.more = null; render(); },
  rmEx: (el) => { const i = I(el, "e"); twoTap("rmex" + i, () => { editActive((x) => { x.exercises.splice(i, 1); }); ui.more = null; render(); }); },
  exRest: (el) => { const i = I(el, "e"), cur = db.active.exercises[i].rest || 0; const nx = REST_OPTS[(REST_OPTS.indexOf(cur) + 1) % REST_OPTS.length]; editActive((x) => { x.exercises[i].rest = nx || null; }); toast("Rest for this exercise: " + (nx ? clock(nx) : "default (" + clock(db.settings.rest) + ")")); render(); },
  restAdj: (el) => { const d = I(el, "v"); if (!ui.rest) { ui.nextRest = Math.max(15, (ui.nextRest || db.settings.rest) + d); paintTimers(); return; } ui.rest.end += d * 1000; ui.rest.total = Math.max(5, ui.rest.total + d); localStorage.setItem(restKey(), JSON.stringify(ui.rest)); paintTimers(); },
  restSkip: () => { if (ui.rest) stopRest(); else startRest(ui.nextRest || db.settings.rest); },
  hrConnect: () => connectHR(),
  tools: (el) => { const i = I(el, "e"), we = db.active.exercises[i], ws = we.sets.find((s) => s.type !== "W") || we.sets[0], sg = suggestion(we); const w = (ws && (ws.w || (ws.ph && ws.ph.w))) || (sg && sg.w) || (prevFor(we, we.sets.indexOf(ws)) || {}).w || ""; ui.tools = { e: i, exId: we.exId, w: w ? String(w) : "" }; ui.sheet = "tools"; render(); $("#sheetInner").scrollTop = 0; },
  setBar: (el) => { update((d) => { d.settings.bar = I(el, "v"); }); renderSheet(); },
  addWarmups: () => {
    const t = ui.tools, w = num(t.w || ""); if (!w) return; const ex = exOf(t.exId), wu = warmups(w, incFor(ex.name));
    editActive((x) => { const we = x.exercises[t.e]; we.sets = we.sets.filter((s) => s.type !== "W" || s.done); wu.slice().reverse().forEach((u) => we.sets.unshift({ ...newSet(), type: "W", w: u.w, r: u.r })); we.sets.forEach((s) => { if (s.type !== "W" && !s.done && s.w == null) s.w = w; }); });
    toast("Warm-ups added: " + wu.map((u) => fN(u.w)).join(", ") + " kg"); closeSheet(); render();
  },
  /* exercise picker */
  pickClose: () => { const t = ui.pick && ui.pick.target; ui.pick = null; ui.sheet = t === "builder" ? "builder" : null; render(); },
  pickNew: () => { ui.pick.mk = { name: ui.pick.q, part: ui.pick.part !== "All" ? ui.pick.part : "Other", type: "weight" }; renderSheet(); },
  pickPart: (el) => { ui.pick.part = el.dataset.v; renderSheet(); },
  pickScope: (el) => { ui.pick.scope = el.dataset.v; renderSheet(); },
  pickToggle: (el) => { const s = ui.pick.sel, i = s.indexOf(el.dataset.id); if (i >= 0) s.splice(i, 1); else s.push(el.dataset.id); renderSheet(); },
  pickAdd: () => pickCommit(false),
  pickAddSS: () => pickCommit(true),
  /* new exercise form (scope "pick" = inside picker, "tab" = Exercises tab) */
  mkPart: (el) => { mkObj(el).part = el.dataset.v; el.dataset.scope === "pick" ? renderSheet() : render(); },
  mkType: (el) => { mkObj(el).type = el.dataset.v; el.dataset.scope === "pick" ? renderSheet() : render(); },
  mkCancel: (el) => { if (el.dataset.scope === "pick") { ui.pick.mk = null; renderSheet(); } else { ui.newEx = null; render(); } },
  mkSave: (el) => {
    const mk = mkObj(el), name = (mk.name || "").trim(); if (!name) { toast("Type a name first"); return; }
    if (db.exercises.some((e) => e.name.toLowerCase() === name.toLowerCase())) { toast("That exercise already exists"); return; }
    const ex = { id: "c-" + uid(), name, part: mk.part, type: mk.type, custom: true, needs: [] };
    if (mk.cat && EX_CATS.includes(mk.cat)) ex.cat = mk.cat;
    update((d) => { d.exercises.push(ex); d.my.exercises = d.my.exercises || {}; d.my.exercises[ex.id] = true; });
    if (el.dataset.scope === "pick") { ui.pick.mk = null; ui.pick.q = ""; ui.pick.sel.push(ex.id); renderSheet(); } else { ui.newEx = null; render(); }
    toast("Added " + name);
  },
  /* routines */
  newRoutine: () => openBuilder(null),
  loadProg: () => { loadProgramme(); toast("Starter routines reset to the plan (" + programmeRoutines().length + ")"); ui.tab = "routines"; ui.rtSeg = "lib"; render(); },
  editTpl: (el) => openBuilder(db.templates.find((x) => x.id === el.dataset.id)),
  dupTpl: (el) => { const tp = db.templates.find((x) => x.id === el.dataset.id); if (!tp) return; const c = clone(tp); c.id = uid(); c.name = tp.name + " (copy)"; c.exercises.forEach((we) => we.sets.forEach((s) => (s.id = uid()))); update((d) => { d.templates.push(c); }); toast("Copied"); render(); },
  delTpl: (el) => twoTap("deltpl" + el.dataset.id, () => { update((d) => { d.templates = d.templates.filter((x) => x.id !== el.dataset.id); }); render(); }),
  saveTplFrom: (el) => { const w = db.workouts.find((x) => x.id === el.dataset.id); if (!w) return; update((d) => { d.templates.push(tplFrom(w)); }); toast('Saved routine "' + w.name + '"'); },
  rbClose: () => { ui.rb = null; closeSheet(); render(); },
  rbSave: () => saveRb(),
  rbAddEx: () => { ui.pick = { q: "", part: "All", sel: [], target: "builder", mk: null }; ui.sheet = "picker"; render(); },
  rbStype: (el) => { const s = ui.rb.exercises[I(el, "e")].sets[I(el, "s")]; s.type = NEXT_TYPE[s.type] || "N"; renderSheet(); },
  rbRmSet: (el) => { ui.rb.exercises[I(el, "e")].sets.splice(I(el, "s"), 1); renderSheet(); },
  rbAddSet: (el) => { const ss = ui.rb.exercises[I(el, "e")].sets, last = ss[ss.length - 1], x = newSet(); if (last) { x.type = last.type === "W" ? "N" : last.type; x.w = last.w; x.r = last.r; x.km = last.km; x.sec = last.sec; } ss.push(x); renderSheet(); },
  rbSS: (el) => { const i = I(el, "e"), E = ui.rb.exercises; if (E[i].ss && E[i + 1].ss === E[i].ss) E[i + 1].ss = null; else { const g = E[i].ss || uid(); E[i].ss = g; E[i + 1].ss = g; } renderSheet(); },
  rbUp: (el) => { const i = I(el, "e"), E = ui.rb.exercises; E.splice(i - 1, 0, E.splice(i, 1)[0]); renderSheet(); },
  rbDown: (el) => { const i = I(el, "e"), E = ui.rb.exercises; E.splice(i + 1, 0, E.splice(i, 1)[0]); renderSheet(); },
  rbRmEx: (el) => { ui.rb.exercises.splice(I(el, "e"), 1); renderSheet(); },
  rbRest: (el) => { const we = ui.rb.exercises[I(el, "e")]; we.rest = REST_OPTS[(REST_OPTS.indexOf(we.rest || 0) + 1) % REST_OPTS.length] || null; renderSheet(); },
  rbKind: (el) => { const we = ui.rb.exercises[I(el, "e")]; we.kind = we.kind === "posture" ? "yates" : "posture"; renderSheet(); },
  /* history, week, body, BP */
    goWeek: () => { ui.sec = "me"; ui.stTab = "week"; ui.weekOff = 0; render(); window.scrollTo(0, 0); },
  go: (el) => { stopQuietTimers(); closeSheet(); ui.arm = null; ui.more = null; ui.sec = el.dataset.v === "stats" ? "me" : el.dataset.v; ui.setPage = null; render(); window.scrollTo(0, 0); },
  home: () => {
    if (ui.sec === "settings" && ui.setPage) { ui.setPage = null; ui.secForm = {}; render(); window.scrollTo(0, 0); return; }
    if (ui.picking && ui.currentUnlocked && meta.currentId) { ui.picking = false; ui.adding = false; ui.unlockId = null; ui.sec = "home"; render(); window.scrollTo(0, 0); return; }
    stopQuietTimers(); closeSheet(); ui.arm = null; ui.more = null; ui.sec = "home"; ui.setPage = null; render(); window.scrollTo(0, 0);
  },
  stTab: (el) => { ui.stTab = el.dataset.v; ui.arm = null; render(); },
  weekNav: (el) => { ui.weekOff = Math.max(0, (ui.weekOff || 0) + I(el, "v")); render(); },
  openW: (el) => { ui.openW = ui.openW === el.dataset.id ? null : el.dataset.id; render(); },
  dismissSummary: () => { ui.summary = null; render(); },
  delW: (el) => twoTap("delw" + el.dataset.id, () => { update((d) => { d.workouts = d.workouts.filter((x) => x.id !== el.dataset.id); }); if (ui.summary && ui.summary.id === el.dataset.id) ui.summary = null; render(); }),
  saveBody: () => {
    const bi = ui.bodyIn; if (!bi.date) { toast("Pick a date"); return; }
    const e = { id: uid(), date: bi.date }; let any = false;
    BM.forEach((b) => { const v = num(bi[b[0]] || ""); if (v != null) { e[b[0]] = v; any = true; } });
    if (bi.notes) e.notes = bi.notes;
    if (!any) { toast("Enter at least one measurement"); return; }
    update((d) => { d.body.push(e); }); ui.bodyIn = { date: isoDay(Date.now()) }; toast("Saved"); render();
  },
  bodyMetric: (el) => { ui.bodyMetric = el.dataset.v; render(); },
  delBody: (el) => twoTap("delb" + el.dataset.id, () => { update((d) => { d.body = d.body.filter((x) => x.id !== el.dataset.id); }); render(); }),
  saveBP: () => {
    const b = ui.bpIn, sys = num(b.sys || ""), dia = num(b.dia || "");
    if (!b.date || sys == null || dia == null) { toast("Enter date, systolic and diastolic"); return; }
    update((d) => { d.bp.push({ id: uid(), date: b.date, time: b.time || "", sys, dia, pulse: num(b.pulse || ""), irregular: false, notes: b.notes || "" }); });
    ui.bpIn = null; toast("Reading saved"); render();
  },
  importBP: () => { ui.fileMode = "bp"; $("#fileIn").accept = ".csv,text/csv,text/plain"; $("#fileIn").click(); },
  bpDays: (el) => { ui.bpDays = I(el, "v"); render(); },
  bpAll: () => { ui.bpAll = true; render(); },
  delBP: (el) => twoTap("delbp" + el.dataset.id, () => { update((d) => { d.bp = d.bp.filter((x) => x.id !== el.dataset.id); }); render(); }),
  /* exercises */
  newExOpen: () => { const f = F("ex"); ui.newEx = { name: f.q || "", part: f.mu || "Other", type: "weight", cat: EX_CATS.includes(f.part) ? f.part : "" }; render(); },
  exDetail: (el) => { ui.exId = el.dataset.id; ui.metric = ""; ui.sheet = "exDetail"; resetDemoPause(); render(); $("#sheetInner").scrollTop = 0; },
  metric: (el) => { ui.metric = el.dataset.v; renderSheet(); },
  exDemoToggle: (el) => {
    const id = (el && el.dataset && el.dataset.vid) || "exDemo";
    toggleDemoPlayback(id);
  },
  exDemoExpand: (el, e) => {
    if (e) { e.preventDefault(); e.stopPropagation(); }
    openDemoFs((el && el.dataset && el.dataset.vid) || "exDemo");
  },
  exDemoFsClose: (el, e) => {
    if (e) { e.preventDefault(); e.stopPropagation(); }
    closeDemoFs();
  },
  liveDemoToggle: () => {
    ui.liveDemoHidden = !ui.liveDemoHidden;
    restDemoKey = "";
    resetDemoPause();
    if (ui.demoFsOpen) closeDemoFs(true);
    if (ui.sheet === "srun") renderSheet();
    else render();
    paintRestDemo();
  },
  demoCoach: (el) => {
    const v = el.dataset.v === "karl" ? "karl" : "tina";
    update((d) => { d.settings.demoCoach = v; });
    restDemoKey = "";
    resetDemoPause();
    if (ui.sheet) renderSheet();
    else render();
    paintRestDemo();
  },
  sheetClose: () => { closeSheet(); render(); },
  delEx: () => twoTap("delex", () => { const id = ui.exId; update((d) => { d.exercises = d.exercises.filter((x) => x.id !== id); }); closeSheet(); render(); }),
  /* first-run setup */
  /* profile, security, features */
  createProfile: () => { createProfileFromForm(false); },
  importForNew: () => { createProfileFromForm(true); },
  addProfile: () => { ui.adding = true; ui.unlockId = null; ui.picker = { first: "", last: "", pin: "", stay: true }; render(); },
  pickUnlock: (el) => { ui.unlockId = el.dataset.id; ui.adding = false; ui.picker = Object.assign({}, ui.picker, { code: "", stay: true }); render(); },
  pickCancel: () => { ui.adding = false; ui.unlockId = null; if (ui.currentUnlocked && meta.currentId) { ui.picking = false; ui.sec = "home"; } render(); },
  pickerBack: () => { ui.picking = false; ui.adding = false; ui.unlockId = null; ui.sec = "home"; render(); },
  unlockGo: () => {
    const f = ui.picker || {};
    const entered = f.code || "";
    openProfile(ui.unlockId, entered, f.stay !== false);
  },
  switchProfile: () => { if (db && meta.currentId) save(); ui.picking = true; ui.adding = false; ui.unlockId = null; ui.setPage = null; render(); window.scrollTo(0, 0); },
  logOut: () => {
    if (db && meta.currentId) save();
    meta.currentId = null; meta.stayOnProfile = false; saveMeta();
    ui.picking = true; ui.currentUnlocked = false; ui.unlockId = null; ui.setPage = null; ui.sec = "home";
    db = defaults();
    render(); window.scrollTo(0, 0);
  },
  setPage: (el) => { ui.setPage = el.dataset.v; ui.secForm = {}; render(); window.scrollTo(0, 0); },
  featToggle: (el) => {
    const k = el.dataset.k;
    update((d) => {
      d.settings.features = d.settings.features || defaultFeatures();
      d.settings.features[k] = !feat(k);
      if (k === "stoic") d.settings.stoic = d.settings.features.stoic;
    });
    render();
  },
  dismissNudge: (el) => {
    const k = el.dataset.k;
    update((d) => {
      if (k === "install") d.settings.installNudgeDismissed = true;
      if (k === "backup") d.settings.backupNudgeDismissed = true;
    });
    render();
  },
  openInstall: () => { ui.sec = "install"; render(); window.scrollTo(0, 0); },
  openBackup: () => { ui.sec = "backup"; render(); window.scrollTo(0, 0); },
  useZ2Hint: () => {
    const hint = z2Hint(); if (!hint) return;
    update((d) => { d.settings.z2lo = hint.lo; d.settings.z2hi = hint.hi; });
    toast("Zone 2 range set to " + hint.lo + "–" + hint.hi + " bpm");
    render();
  },
  changeCode: () => {
    const f = ui.secForm || {};
    (async () => {
      const ok = await verifyProfileCode(db, f.current);
      if (!ok) return toast("The current PIN does not match");
      const a = only6(f.next), b = only6(f.next2);
      if (!a) return toast("Choose a new 6-digit PIN");
      if (a !== b) return toast("The new PIN and its confirmation do not match");
      const rec = await makePinRecord(a);
      update((d) => { d.profile = d.profile || defaultProfile(); d.profile.pin = rec; });
      ui.secForm = {};
      toast("PIN changed. The digits are not stored.");
      render();
    })();
  },
  resetCode: () => {
    const f = ui.secForm || {};
    (async () => {
      if (!meta.adminPin || !meta.adminPin.hash) return toast("Set the admin PIN first (below)");
      if (!db.profile || !db.profile.dob) return toast("Add a date of birth under Me › Profile first");
      const pin = only6(f.admin);
      if (!pin || !(await verifyHash(meta.adminPin, pin))) return toast("That device admin PIN does not match");
      update((d) => { d.profile = d.profile || defaultProfile(); d.profile.pin = null; });
      ui.secForm = {};
      toast("Code reset to this profile’s date of birth");
      render();
    })();
  },
  changeAdmin: () => {
    const f = ui.secForm || {};
    (async () => {
      const had = !!(meta.adminPin && meta.adminPin.hash);
      if (had) { const cur = only6(f.adminCur); if (!cur || !(await verifyHash(meta.adminPin, cur))) return toast("The current admin PIN does not match"); }
      const a = only6(f.adminNew), b = only6(f.adminNew2);
      if (!a) return toast("Choose a new 6-digit admin PIN");
      if (a !== b) return toast("The new admin PIN and its confirmation do not match");
      meta.adminPin = await makePinRecord(a);
      saveMeta();
      ui.secForm = {};
      toast("Admin PIN saved. The digits are not stored.");
      render();
    })();
  },
  emailResetStub: () => { requestEmailReset(); },

  /* kit */
  eqOpen: (el) => { const id = el.dataset.id; ui.eqOpen = ui.eqOpen || {}; ui.eqOpen[id] = !ui.eqOpen[id]; keepScroll(render); },
  eqStockOn: (el) => {
    const id = el.dataset.id, sid = el.dataset.sid, custom = el.dataset.custom === "1";
    update((d) => {
      const b = stockEnsure(d, id);
      if (custom) { const c = (b.custom || []).find((x) => x.id === sid); if (c) c.on = !c.on; if (c && c.on) d.my.equipment[id] = true; }
      else { const cur = b.items[sid] || { unit: (eqStockSpec(id) || {}).unit || "pair", on: false }; cur.on = !cur.on; b.items[sid] = cur; if (cur.on) d.my.equipment[id] = true; }
    });
    keepScroll(render);
  },
  eqStockUnit: (el) => {
    const id = el.dataset.id, sid = el.dataset.sid, custom = el.dataset.custom === "1", isRange = el.dataset.range === "1";
    update((d) => {
      const b = stockEnsure(d, id), spec = eqStockSpec(id) || {};
      if (isRange) { b.range.unit = cycleUnit(b.range.unit || spec.unit, stockUnits(spec, b.range.unit || spec.unit)); }
      else if (custom) { const c = (b.custom || []).find((x) => x.id === sid); if (c) c.unit = cycleUnit(c.unit || spec.unit, stockUnits(spec, c.unit)); }
      else { const cur = b.items[sid] || { unit: spec.unit || "pair", on: false }; cur.unit = cycleUnit(cur.unit || spec.unit, stockUnits(spec, cur.unit)); b.items[sid] = cur; }
    });
    keepScroll(render);
  },
  eqRangeOn: (el) => {
    const id = el.dataset.id, spec = eqStockSpec(id);
    update((d) => {
      const b = stockEnsure(d, id);
      if (b.range.min == null && spec) b.range.min = spec.min;
      if (b.range.max == null && spec) b.range.max = spec.max;
      if (!b.range.unit && spec) b.range.unit = spec.unit;
      b.range.on = !b.range.on;
      if (b.range.on) d.my.equipment[id] = true;
    });
    keepScroll(render);
  },
  eqAddUnit: (el) => {
    const id = el.dataset.id, spec = eqStockSpec(id) || {};
    ui.eqAdd = ui.eqAdd || {};
    const d = ui.eqAdd[id] || (ui.eqAdd[id] = { kg: "", unit: spec.unit || "pair" });
    d.unit = cycleUnit(d.unit || spec.unit, stockUnits(spec, d.unit));
    keepScroll(render);
  },
  eqAddSave: (el) => {
    const id = el.dataset.id, spec = eqStockSpec(id);
    if (!spec || spec.type === "range") return;
    const draft = (ui.eqAdd && ui.eqAdd[id]) || {};
    const unit = draft.unit || spec.unit;
    if (spec.type === "list") {
      const label = String(draft.kg || "").trim();
      if (!label) { toast("Type a name or size"); return; }
      update((d) => {
        const b = stockEnsure(d, id);
        d.my.equipment[id] = true;
        const exists = (b.custom || []).find((c) => String(c.label || "").toLowerCase() === label.toLowerCase());
        if (exists) { exists.on = true; exists.unit = unit; }
        else b.custom.push({ id: uid(), label, unit, on: true });
      });
    } else {
      const kg = num(draft.kg);
      if (kg == null || kg <= 0) { toast("Type a weight in kg"); return; }
      const key = kgKey(kg);
      update((d) => {
        const b = stockEnsure(d, id);
        d.my.equipment[id] = true;
        if ((spec.ladder || []).some((x) => kgKey(x) === key)) {
          b.items[key] = Object.assign(b.items[key] || {}, { on: true, unit });
        } else {
          const exists = (b.custom || []).find((c) => kgKey(c.kg) === key);
          if (exists) { exists.on = true; exists.unit = unit; }
          else b.custom.push({ id: uid(), kg, unit, on: true });
        }
      });
    }
    if (ui.eqAdd) ui.eqAdd[id] = { kg: "", unit };
    toast("Added"); keepScroll(render);
  },
  eqStockDel: (el) => {
    const id = el.dataset.id, sid = el.dataset.sid;
    update((d) => { const b = stockEnsure(d, id); b.custom = (b.custom || []).filter((c) => c.id !== sid); });
    keepScroll(render);
  },
  kitNew: () => { ui.kitEdit = { id: uid(), name: "", notes: "", kind: "Conditioning", cat: "Conditioning", exIds: [] }; render(); },
  kitEdit: (el) => { const k = (db.kit || []).find((x) => x.id === el.dataset.id); if (k) { ui.kitEdit = clone(k); ui.kitEdit.exIds = db.exercises.filter((e) => (e.needs || []).includes(k.id)).map((e) => e.id); render(); } },
  kitCancel: () => { ui.kitEdit = null; render(); },
  kitSave: () => {
    const k = ui.kitEdit; if (!k || !(k.name || "").trim()) { toast("Give the item a name"); return; }
    k.name = k.name.trim(); k.notes = (k.notes || "").trim(); k.exIds = k.exIds || []; k.cat = k.cat || k.kind || "Conditioning"; k.kind = k.cat;
    update((d) => {
      d.kit = d.kit || []; const i = d.kit.findIndex((x) => x.id === k.id);
      if (i >= 0) { k.custom = d.kit[i].custom; d.kit[i] = k; } else { k.custom = true; d.kit.push(k); d.my.equipment[k.id] = true; }
      d.exercises.forEach((e) => { e.needs = e.needs || []; const has = e.needs.includes(k.id), want = k.exIds.includes(e.id); if (want && !has) e.needs.push(k.id); if (!want && has) e.needs = e.needs.filter((n) => n !== k.id); });
    });
    ui.kitEdit = null; toast("Equipment saved"); render();
  },
  kitDel: (el) => twoTap("delkit" + el.dataset.id, () => { const id = el.dataset.id; update((d) => { d.kit = (d.kit || []).filter((x) => x.id !== id); d.exercises.forEach((e) => { e.needs = (e.needs || []).filter((n) => n !== id); }); (d.stretches || []).forEach((e) => { e.needs = (e.needs || []).filter((n) => n !== id); }); delete d.my.equipment[id]; }); ui.kitEdit = null; render(); }),
  kitUnlink: (el) => { if (!ui.kitEdit) return; ui.kitEdit.exIds = (ui.kitEdit.exIds || []).filter((id) => id !== el.dataset.id); render(); },
  kitPickEx: () => { ui.pick = { q: "", part: "All", sel: (ui.kitEdit && ui.kitEdit.exIds) ? ui.kitEdit.exIds.slice() : [], target: "kit", mk: { name: "", part: "Other", type: "weight" } }; ui.sheet = "picker"; render(); },
  /* settings */
  setRest: (el) => { update((d) => { d.settings.rest = I(el, "v"); }); render(); },
  toggle: (el) => { const k = el.dataset.k; update((d) => { d.settings[k] = !d.settings[k]; }); syncWakeLock(); render(); },
  newBlock: () => { update((d) => { d.settings.blockStart = isoDay(monday(Date.now())); }); toast("New block starts " + fmtD(monday(Date.now()))); render(); },
  exportJSON: async () => { await shareFile("MOT-Arete.backup." + fmtD(Date.now()) + ".json", buildJSON(), "application/json"); update((d) => { d.settings.lastBackup = Date.now(); }); render(); },
  copyJSON: () => copyText(buildJSON()),
  importFile: () => { ui.fileMode = "json"; $("#fileIn").accept = "application/json,.json,text/plain"; $("#fileIn").click(); },
  pasteMerge: () => restore(ui.paste, "merge"),
  pasteReplace: () => twoTap("pasterep", () => restore(ui.paste, "replace")),
  exportCSV: () => shareFile("MOT-Arete.workouts." + fmtD(Date.now()) + ".csv", buildCSV(), "text/csv"),
  exportBodyCSV: () => shareFile("MOT-Arete.body." + fmtD(Date.now()) + ".csv", buildBodyCSV(), "text/csv"),
  exportBPCSV: () => shareFile("MOT-Arete.bp." + fmtD(Date.now()) + ".csv", "date,time,systolic,diastolic,pulse,notes\r\n" + (db.bp || []).slice().sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time)).map((b) => [b.date, b.time, b.sys, b.dia, b.pulse, b.notes].map(csvCell).join(",")).join("\r\n"), "text/csv"),
  checkUpdate: async () => { try { const r = await navigator.serviceWorker.getRegistration(); if (r) { await r.update(); if (r.waiting) { showUpdateBanner(); toast("A new version is ready."); return; } } toast("You are on the latest version."); } catch (e) { toast("Offline: try again with signal"); } },
  wipe: () => twoTap("wipe", () => { wipeAllLocal().then(() => { toast("All data deleted"); render(); }); }),
};
Object.assign(A, A4);
const mkObj = (el) => (el.dataset.scope === "pick" ? ui.pick.mk : ui.newEx);
/* Add the ticked exercises from the picker to the workout or the routine being built. */
function pickCommit(asSS) {
  const p = ui.pick; if (!p.sel.length) return;
  const g = asSS && p.sel.length > 1 ? uid() : null;
  if (p.target === "kit") {
    if (ui.kitEdit) ui.kitEdit.exIds = Array.from(new Set((ui.kitEdit.exIds || []).concat(p.sel)));
    ui.pick = null; ui.sheet = null; render(); return;
  }
  update((d) => { d.my = d.my || {}; d.my.exercises = d.my.exercises || {}; p.sel.forEach((id) => { if (d.exercises.some((x) => x.id === id)) d.my.exercises[id] = true; }); });
  if (p.target === "builder") {
    p.sel.forEach((id) => { const ex = exOf(id), n = ex.type === "weight" ? 3 : 1, sets = []; for (let k = 0; k < n; k++) sets.push(newSet()); ui.rb.exercises.push({ exId: id, ss: g, rest: null, notes: null, lo: null, hi: null, kind: null, sets }); });
    ui.pick = null; ui.sheet = "builder"; render(); return;
  }
  editActive((a) => p.sel.forEach((id) => {
    const ex = exOf(id), prev = lastSession(id);
    // as many sets as last time (warm-ups kept as warm-ups), else 3 working sets
    const sets = prev ? prev.map((s) => ({ ...newSet(), type: s.type === "W" ? "W" : "N" })) : Array.from({ length: ex.type === "weight" ? 3 : 1 }, () => newSet());
    a.exercises.push({ exId: id, ss: g, rest: null, notes: null, sets });
  }));
  closeSheet(); render();
}

/* =====================================================================
   INPUT HANDLERS (data-in="name") — update state, no full re-render
   ===================================================================== */
const IN = {
  wname: (el) => editActive((a) => { a.name = el.value; }),
  wnotes: (el) => editActive((a) => { a.notes = el.value; }),
  wfield: (el) => editActive((a) => { const v = num(el.value); if (v == null) delete a[el.dataset.k]; else a[el.dataset.k] = Math.round(v); }),
  wtext: (el) => editActive((a) => { a[el.dataset.k] = el.value; }),
  set: (el) => { const v = num(el.value); editActive((a) => setF(a.exercises[I(el, "e")].sets[I(el, "s")], el.dataset.k, v)); },
  rb: (el) => { ui.rb[el.dataset.k] = el.value; },
  rbex: (el) => { const k = el.dataset.k, we = ui.rb.exercises[I(el, "e")]; we[k] = k === "lo" || k === "hi" ? (num(el.value) != null ? Math.round(num(el.value)) : null) : el.value; },
  rbset: (el) => { setF(ui.rb.exercises[I(el, "e")].sets[I(el, "s")], el.dataset.k, num(el.value)); },
  body: (el) => { ui.bodyIn[el.dataset.k] = el.value; },
  bp: (el) => { ui.bpIn[el.dataset.k] = el.value; },
  setting: (el) => { const k = el.dataset.k; update((d) => {
    if (k === "deloadEvery") d.settings[k] = Math.max(2, Math.round(num(el.value) || 6));
    else if (k === "z2lo" || k === "z2hi") d.settings[k] = Math.max(40, Math.round(num(el.value) || (k === "z2lo" ? 115 : 128)));
    else if (k === "z2target") d.settings[k] = Math.max(10, Math.round(num(el.value) || 210));
    else d.settings[k] = el.value;
  }); },
  toolsW: (el) => { ui.tools.w = el.value; const pos = el.selectionStart; renderSheet(); const n = document.querySelector('[data-in="toolsW"]'); if (n) { n.focus(); try { n.setSelectionRange(pos, pos); } catch (e) { /* ignore */ } } },
  pickQ: (el) => { ui.pick.q = el.value; $("#pickList").innerHTML = pickRows(exList(ui.pick.q, ui.pick.part, ui.pick.eq, ui.pick.target === "kit", pickScope(ui.pick)), useCounts()); },
  mk: (el) => { mkObj(el)[el.dataset.k] = el.value; },
  paste: (el) => { ui.paste = el.value; },
  setup: (el) => { ui.setup = ui.setup || {}; ui.setup[el.dataset.k] = el.dataset.k === "loadProg" ? el.checked : el.value; },
  kitf: (el) => { if (ui.kitEdit) ui.kitEdit[el.dataset.k] = el.value; },
  picker: (el) => {
    ui.picker = ui.picker || {};
    const k = el.dataset.k;
    if (k === "stay") ui.picker.stay = el.checked;
    else {
      if (el.classList.contains("dob-in")) maskDobField(el);
      if (el.classList.contains("pin-in")) maskPinField(el);
      ui.picker[k] = el.value;
    }
  },
  prof: (el) => {
    const k = el.dataset.k;
    if (k === "dob") maskDobField(el);
    const raw = el.value;
    update((d) => {
      d.profile = d.profile || defaultProfile();
      if (k === "dob") {
        const iso = parseDob(raw);
        if (iso) d.profile.dob = iso;
      } else if (["height", "weight", "goalWeight", "waist", "rhr"].includes(k)) d.profile[k] = num(raw);
      else d.profile[k] = raw;
      if (k === "name") d.settings.displayName = String(raw || "").trim();
    });
  },
  secForm: (el) => {
    ui.secForm = ui.secForm || {};
    if (el.classList.contains("dob-in")) maskDobField(el);
    if (el.classList.contains("pin-in")) maskPinField(el);
    ui.secForm[el.dataset.k] = el.value;
  },
  featNum: (el) => {
    const k = el.dataset.k, n = Math.max(1, Math.min(120, Math.round(num(el.value) || 5)));
    update((d) => { d.settings.features = d.settings.features || defaultFeatures(); d.settings.features[k] = n; });
  }
};

Object.assign(IN, IN4);

/* ==== NUTRITION BEGIN ==== */
/* =====================================================================
   NUTRITION (v1.3.0), plus the Medication list on Me › Profile.
   Everything is per profile and stays on this device. There is no food
   database: you type what you ate (or re-add a recent item).
   db.nutrition = { targets, supplements[], days{ "YYYY-MM-DD": {food[], water,
   caffeine, notes, supps{}} }, alcohol[], treats[] }   db.medication = []
   ===================================================================== */
const NUT_TIMINGS = ["Morning", "With breakfast", "With lunch", "With dinner", "Afternoon", "Evening", "Bedtime", "As needed"];
const NUT_MEALS = ["Breakfast", "Lunch", "Dinner", "Snack"];
const ALC_PRESETS = [
  { k: "pint", short: "Pint 4%", name: "Pint of beer (4%)", ml: 568, abv: 4 },
  { k: "bottle", short: "Bottle 5%", name: "Bottle of beer (5%)", ml: 330, abv: 5 },
  { k: "wine-s", short: "Wine 125 ml", name: "Wine, small (125 ml, 12%)", ml: 125, abv: 12 },
  { k: "wine-m", short: "Wine 175 ml", name: "Wine, medium (175 ml, 12%)", ml: 175, abv: 12 },
  { k: "wine-l", short: "Wine 250 ml", name: "Wine, large (250 ml, 12%)", ml: 250, abv: 12 },
  { k: "spirit", short: "Spirit 25 ml", name: "Spirit, single (25 ml, 40%)", ml: 25, abv: 40 }
];
const CAFF_PRESETS = [["Coffee", 80], ["Espresso", 65], ["Tea", 40], ["Energy drink", 80]];
const SUPP_QUICK = ["Creatine", "Vitamin D", "Omega-3", "Magnesium", "Multivitamin", "Protein shake"];
const ALC_GUIDE = 14, CAFF_GUIDE = 400;

function defaultNutrition() {
  return { targets: { kcal: null, protein: null, carbs: null, fat: null, fibre: null, water: null }, supplements: [], days: {}, alcohol: [], treats: [] };
}
function nutMigrate(j) {
  const n = (j.nutrition && typeof j.nutrition === "object" && !Array.isArray(j.nutrition)) ? j.nutrition : {};
  const d = Object.assign(defaultNutrition(), n);
  d.targets = Object.assign(defaultNutrition().targets, n.targets || {});
  ["supplements", "alcohol", "treats"].forEach((k) => { if (!Array.isArray(d[k])) d[k] = []; });
  if (!d.days || typeof d.days !== "object" || Array.isArray(d.days)) d.days = {};
  j.nutrition = d;
  if (!Array.isArray(j.medication)) j.medication = [];
}
function nutMerge(d, j) {
  nutMigrate(d);
  const jn = (j && j.nutrition) || {};
  const mergeIn = (a, b) => { const m = new Map((a || []).map((x) => [x.id, x])); (b || []).forEach((x) => { if (!m.has(x.id)) m.set(x.id, x); }); return Array.from(m.values()); };
  d.nutrition.supplements = mergeIn(d.nutrition.supplements, jn.supplements);
  d.nutrition.alcohol = mergeIn(d.nutrition.alcohol, jn.alcohol);
  d.nutrition.treats = mergeIn(d.nutrition.treats, jn.treats);
  Object.keys(jn.days || {}).forEach((k) => {
    const a = d.nutrition.days[k], b = jn.days[k];
    if (!a) { d.nutrition.days[k] = b; return; }
    a.food = mergeIn(a.food, b.food); a.supps = Object.assign({}, b.supps || {}, a.supps || {});
    a.water = Math.max(a.water || 0, b.water || 0); a.caffeine = Math.max(a.caffeine || 0, b.caffeine || 0);
    if (!a.notes) a.notes = b.notes || "";
  });
  Object.keys(jn.targets || {}).forEach((k) => { if (d.nutrition.targets[k] == null && jn.targets[k] != null) d.nutrition.targets[k] = jn.targets[k]; });
  d.medication = mergeIn(d.medication, j && j.medication);
}

/* ---------- small helpers ---------- */
const nToday = () => isoDay(Date.now());
const nDayId = () => ui.nDay || nToday();
const addDaysIso = (iso, n) => isoDay(dayT(iso) + n * 864e5);
const nR = (n) => Math.round(n || 0);
const nDayGet = (iso) => (db.nutrition.days || {})[iso] || null;
function nDayMk(iso) { const o = db.nutrition.days; return o[iso] || (o[iso] = { food: [], water: 0, caffeine: 0, notes: "", supps: {} }); }
function nDayLabel(iso) { const t = nToday(); return iso === t ? "Today" : iso === addDaysIso(t, -1) ? "Yesterday" : fmtD(dayT(iso)); }
function nTotals(iso) {
  const d = nDayGet(iso), t = { kcal: 0, p: 0, c: 0, f: 0, fi: 0 };
  ((d && d.food) || []).forEach((e) => { t.kcal += e.kcal || 0; t.p += e.p || 0; t.c += e.c || 0; t.f += e.f || 0; t.fi += e.fi || 0; });
  return t;
}
function nForm() { return ui.nf || (ui.nf = { meal: "Breakfast", adate: "", tdate: "", stime: "Morning" }); }
function nWeekDays() {
  const t0 = isoDay(monday(Date.now())), today = nToday(), out = [];
  for (let i = 0; i < 7; i++) { const iso = addDaysIso(t0, i); if (iso <= today) out.push(iso); }
  return out;
}
const nBar = (got, tgt) => '<div class="srbar"><div style="width:' + (tgt ? Math.max(0, Math.min(100, Math.round((got / tgt) * 100))) : 0) + '%"></div></div>';

/* ---------- targets: suggested from the profile, editable ---------- */
const NUT_ACT = { sedentary: 1.2, light: 1.375, moderate: 1.55, active: 1.725, very: 1.9 };
function nutSuggest() {
  const p = db.profile || {}, bw = (db.body || []).filter((e) => e.weight != null).sort((a, b) => a.date.localeCompare(b.date)), lw = bw[bw.length - 1];
  const W = lw ? lw.weight : p.weight;
  if (!W) return null;
  const age = ageYears(p.dob), H = p.height, full = age != null && !!H;
  const act = NUT_ACT[p.activity] || 1.4, goal = p.goal || "";
  const bmr = full ? 10 * W + 6.25 * H - 5 * age - 78 : 22 * W;
  const tdee = bmr * act, adj = goal === "fat-loss" ? 0.8 : goal === "strength" ? 1.05 : 1;
  const kcal = Math.round((tdee * adj) / 50) * 50;
  const refW = goal === "fat-loss" && p.goalWeight ? Math.min(p.goalWeight, W) : W;
  const gkg = goal === "strength" ? 1.8 : goal === "fat-loss" || goal === "longevity" ? 1.6 : 1.4;
  const protein = Math.round((refW * gkg) / 5) * 5;
  const fat = Math.round((kcal * (goal === "fat-loss" ? 0.25 : 0.3)) / 9);
  const carbs = Math.round(Math.max(0, (kcal - protein * 4 - fat * 9) / 4) / 5) * 5;
  const fibre = Math.max(25, Math.round((14 * kcal) / 1000));
  const water = Math.round(Math.max(2000, Math.min(3500, W * 30)) / 100) * 100;
  return { kcal, protein, carbs, fat, fibre, water, W, bmr: Math.round(bmr), tdee: Math.round(tdee), act, adj, refW, gkg, goal, full, age, H, actKnown: !!NUT_ACT[p.activity] };
}
function nutTargets() {
  const s = nutSuggest() || {}, t = db.nutrition.targets || {}, out = {};
  ["kcal", "protein", "carbs", "fat", "fibre", "water"].forEach((k) => { out[k] = t[k] != null ? t[k] : (s[k] != null ? s[k] : null); });
  return out;
}
function nutExplain(s) {
  if (!s) return '<div class="muted">Add your weight under Me › Profile and a suggestion appears here. You can also type your own targets below.</div>';
  const goalName = { "fat-loss": "fat loss", strength: "strength", longevity: "longevity" }[s.goal] || "no goal set";
  let h = '<ul class="nut-why">';
  h += "<li><b>Energy:</b> " + (s.full ? "resting need from the Mifflin-St Jeor equation (weight " + fN(s.W) + " kg, height " + fN(s.H) + " cm, age " + s.age + ", with a sex-neutral midpoint because the profile has no sex field) = " + s.bmr + " kcal" : "no height or date of birth yet, so resting need is a rough 22 kcal per kg = " + s.bmr + " kcal") +
    ", times " + s.act + (s.actKnown ? " for your activity level" : " (a light default, as no activity level is set)") + " = " + s.tdee + " kcal to maintain.</li>";
  h += "<li><b>Goal (" + goalName + "):</b> " + (s.adj < 1 ? "about 20% below maintenance" : s.adj > 1 ? "about 5% above maintenance" : "at maintenance") + " = <b>" + s.kcal + " kcal</b>, rounded to 50.</li>";
  h += "<li><b>Protein:</b> " + s.gkg + " g per kg of " + (s.refW !== s.W ? "your goal weight (" + fN(s.refW) + " kg)" : "your weight (" + fN(s.refW) + " kg)") + " = <b>" + s.protein + " g</b>.</li>";
  h += "<li><b>Fat:</b> " + (s.goal === "fat-loss" ? "25" : "30") + "% of calories = <b>" + s.fat + " g</b>. <b>Carbs:</b> whatever calories are left = <b>" + s.carbs + " g</b>.</li>";
  h += "<li><b>Fibre:</b> 14 g per 1,000 kcal, at least 25 g = <b>" + s.fibre + " g</b>. <b>Water:</b> 30 ml per kg, kept between 2,000 and 3,500 ml = <b>" + s.water + " ml</b>.</li></ul>";
  h += '<div class="muted">These are estimates for your own record keeping, not medical advice. Type your own number in any box below to override it.</div>';
  return h;
}

/* ---------- views ---------- */
function nDayNav() {
  const d = nDayId(), t = nToday();
  return '<div class="dnav"><button class="btn sm" data-act="nDay" data-v="-1" aria-label="Previous day">‹</button><div class="grow dnav-l"><b>' + nDayLabel(d) + '</b><div class="muted">' + fmtD(dayT(d)) + "</div></div>" +
    '<button class="btn sm" data-act="nDay" data-v="1" aria-label="Next day"' + (d >= t ? " disabled" : "") + ">›</button></div>";
}
function vNutrition() {
  const seg = ui.nSeg || "today";
  const tabs = [["today", "Today"], ["supps", "Supplements"], ["alcohol", "Alcohol"], ["treats", "Cheats &amp; Treats"], ["targets", "Targets"]];
  let h = '<div class="nsub">' + tabs.map(([v, l]) => '<button class="chip' + (seg === v ? " on" : "") + '" data-act="seg" data-k="nSeg" data-v="' + v + '">' + l + "</button>").join("") + "</div>";
  h += seg === "supps" ? vNutSupps() : seg === "alcohol" ? vNutAlcohol() : seg === "treats" ? vNutTreats() : seg === "targets" ? vNutTargets() : vNutToday();
  return h;
}
function nMacro(label, got, tgt, unit) {
  return '<div class="nm"><div class="nm-h"><b>' + label + "</b><span>" + nR(got) + (tgt ? " / " + nR(tgt) : "") + " " + unit + "</span></div>" + nBar(got, tgt) + "</div>";
}
function nRecent(q) {
  const days = Object.keys(db.nutrition.days || {}).sort().reverse(), seen = new Map();
  days.forEach((iso) => { ((db.nutrition.days[iso].food) || []).slice().reverse().forEach((e) => { const k = String(e.name || "").trim().toLowerCase(); if (k && !seen.has(k)) seen.set(k, e); }); });
  let l = Array.from(seen.entries()).map(([k, e]) => Object.assign({ key: k }, e));
  q = String(q || "").trim().toLowerCase();
  if (q) l = l.filter((e) => e.key.includes(q));
  return l.slice(0, q ? 12 : 6);
}
function nRecentRows() {
  const l = nRecent(ui.nq);
  if (!l.length) return '<div class="muted" style="padding:8px 2px">' + (ui.nq ? "No recent item matches. Type it in above." : "Nothing logged yet. Items you add appear here to add again with one tap.") + "</div>";
  return l.map((e) => '<button class="list-item" data-act="nRecentAdd" data-key="' + esc(e.key) + '"><span class="grow"><b>' + esc(e.name) + '</b><br><span class="muted">' + nR(e.kcal) + " kcal · P " + nR(e.p) + " · C " + nR(e.c) + " · F " + nR(e.f) + (e.fi ? " · Fibre " + nR(e.fi) : "") + '</span></span><span class="nplus">+</span></button>').join("");
}
function vNutToday() {
  const iso = nDayId(), d = nDayGet(iso) || { food: [], water: 0, caffeine: 0, notes: "", supps: {} }, T = nTotals(iso), tg = nutTargets(), f = nForm();
  let h = nDayNav();
  h += '<div class="card"><div class="row"><div class="grow"><div class="muted">Calories</div><div class="n-big"><b>' + nR(T.kcal).toLocaleString("en-GB") + "</b>" + (tg.kcal ? " <small>/ " + nR(tg.kcal).toLocaleString("en-GB") + " kcal</small>" : " <small>kcal</small>") + "</div></div>" +
    (tg.kcal ? '<div class="n-left">' + (T.kcal <= tg.kcal ? nR(tg.kcal - T.kcal).toLocaleString("en-GB") + " left" : nR(T.kcal - tg.kcal).toLocaleString("en-GB") + " over") + "</div>" : "") + "</div>" + nBar(T.kcal, tg.kcal);
  h += nMacro("Protein", T.p, tg.protein, "g") + nMacro("Carbs", T.c, tg.carbs, "g") + nMacro("Fat", T.f, tg.fat, "g") + nMacro("Fibre", T.fi, tg.fibre, "g");
  h += "</div>";
  /* water + caffeine */
  h += '<div class="card"><div class="row"><div class="h3 grow" style="margin:0">Water</div><span class="muted">' + nR(d.water) + (tg.water ? " / " + nR(tg.water) : "") + " ml</span></div>" + nBar(d.water || 0, tg.water) +
    '<div class="row" style="margin-top:8px"><button class="btn sm grow" data-act="nWater" data-v="250">+250 ml</button><button class="btn sm grow" data-act="nWater" data-v="500">+500 ml</button><button class="btn sm" data-act="nWater" data-v="-250" aria-label="Remove 250 ml">−</button></div></div>';
  h += '<div class="card"><div class="row"><div class="h3 grow" style="margin:0">Caffeine</div><span class="muted">' + nR(d.caffeine) + " / " + CAFF_GUIDE + ' mg</span></div>' + nBar(d.caffeine || 0, CAFF_GUIDE) +
    '<div class="row" style="margin-top:8px">' + CAFF_PRESETS.map(([n, mg]) => '<button class="btn sm grow" data-act="nCaff" data-v="' + mg + '">' + n + " +" + mg + "</button>").join("") + '<button class="btn sm" data-act="nCaff" data-v="clear" aria-label="Clear caffeine">Clear</button></div>' +
    '<div class="muted" style="margin-top:6px">Rough mg per cup. About 400 mg a day is the usual upper guide for adults.</div></div>';
  /* add food */
  h += '<div class="card"><div class="h3">Add food</div>' +
    '<input class="f" data-in="nf" data-k="name" value="' + esc(f.name || "") + '" placeholder="What did you eat?" aria-label="Food name" autocomplete="off">' +
    '<div class="ngrid">' + [["kcal", "kcal"], ["p", "Protein g"], ["c", "Carbs g"], ["f", "Fat g"], ["fi", "Fibre g"]].map(([k, ph]) => '<input class="f" inputmode="decimal" data-in="nf" data-k="' + k + '" value="' + esc(f[k] || "") + '" placeholder="' + ph + '" aria-label="' + ph + '">').join("") +
    '<select class="f" data-in="nf" data-k="meal" aria-label="Meal">' + NUT_MEALS.map((m) => '<option' + (f.meal === m ? " selected" : "") + ">" + m + "</option>").join("") + "</select></div>" +
    '<button class="btn pri block" data-act="nFoodAdd">Add to ' + nDayLabel(iso).toLowerCase() + "</button></div>";
  h += '<div class="card"><div class="h3">Recent items</div><input class="f" type="search" data-in="nq" value="' + esc(ui.nq || "") + '" placeholder="Search recent items" aria-label="Search recent items"><div id="nRecent" style="margin-top:6px">' + nRecentRows() + "</div></div>";
  /* log */
  h += '<div class="card"><div class="h3">Log</div>';
  if (!d.food.length) h += '<div class="muted">Nothing logged for this day yet.</div>';
  NUT_MEALS.forEach((m) => {
    const l = d.food.filter((e) => (e.meal || "Snack") === m);
    if (!l.length) return;
    h += '<div class="muted" style="font-weight:900;margin:8px 0 2px;text-transform:uppercase;letter-spacing:.06em">' + m + " · " + nR(l.reduce((a, e) => a + (e.kcal || 0), 0)) + " kcal</div>";
    l.forEach((e) => { h += '<div class="row nrow"><div class="grow"><b>' + esc(e.name) + '</b><div class="muted">' + nR(e.kcal) + " kcal · P " + nR(e.p) + " · C " + nR(e.c) + " · F " + nR(e.f) + (e.fi ? " · Fibre " + nR(e.fi) : "") + '</div></div><button class="btn sm bad' + (armed("nfd" + e.id) ? " armed" : "") + '" data-act="nFoodDel" data-id="' + e.id + '" aria-label="Delete">' + (armed("nfd" + e.id) ? "Delete?" : "×") + "</button></div>"; });
  });
  h += "</div>";
  const sp = db.nutrition.supplements, taken = sp.filter((s) => (d.supps || {})[s.id]).length;
  h += '<div class="card"><div class="row"><div class="grow"><b>Supplements</b><div class="muted">' + (sp.length ? taken + " of " + sp.length + " ticked for this day" : "None in My Supplements yet") + '</div></div><button class="btn sm" data-act="seg" data-k="nSeg" data-v="supps">Open ›</button></div></div>';
  h += '<div class="card"><div class="h3">Notes</div><textarea class="f ntext" data-in="nnote" placeholder="Anything worth remembering about today: appetite, hunger, how you felt" aria-label="Notes for this day">' + esc(d.notes || "") + "</textarea></div>";
  return h;
}
function timingSelect(val, attrs) {
  return '<select class="f" ' + attrs + '><option value="">Timing</option>' + NUT_TIMINGS.map((t) => '<option' + (val === t ? " selected" : "") + ">" + t + "</option>").join("") + "</select>";
}
function vNutSupps() {
  const iso = nDayId(), d = nDayGet(iso) || { supps: {} }, sp = db.nutrition.supplements.slice().sort((a, b) => NUT_TIMINGS.indexOf(a.timing) - NUT_TIMINGS.indexOf(b.timing)), f = nForm();
  const days = nWeekDays(), ticks = days.reduce((a, k) => a + sp.filter((s) => ((nDayGet(k) || {}).supps || {})[s.id]).length, 0), poss = days.length * sp.length;
  let h = nDayNav();
  h += '<div class="card"><div class="row"><div class="h3 grow" style="margin:0">My Supplements</div><span class="muted">' + sp.filter((s) => (d.supps || {})[s.id]).length + " of " + sp.length + "</span></div>";
  if (!sp.length) h += '<div class="muted" style="margin-top:6px">No supplements yet. Add yours below, or tap a suggestion.</div>';
  sp.forEach((s) => {
    const on = !!(d.supps || {})[s.id];
    h += '<button class="list-item' + (on ? " sel" : "") + '" data-act="nSuppTick" data-id="' + s.id + '" aria-pressed="' + on + '"><span class="chk">' + (on ? "✓" : "") + '</span><span class="grow"><b>' + esc(s.name) + '</b><br><span class="muted">' + esc([s.dose, s.timing].filter(Boolean).join(" · ") || "No dose or timing set") + "</span></span></button>";
  });
  if (sp.length) h += '<div class="muted" style="margin-top:8px">This week: ' + ticks + " of " + poss + " ticked so far.</div>";
  h += "</div>";
  h += '<div class="card"><div class="h3">Add a supplement</div><input class="f" data-in="nf" data-k="sname" value="' + esc(f.sname || "") + '" placeholder="Name" aria-label="Supplement name" autocomplete="off">' +
    '<div class="ngrid2"><input class="f" data-in="nf" data-k="sdose" value="' + esc(f.sdose || "") + '" placeholder="Dose, e.g. 5 g" aria-label="Dose" autocomplete="off">' + timingSelect(f.stime, 'data-in="nf" data-k="stime" aria-label="Timing"') + "</div>" +
    '<button class="btn pri block" data-act="nSuppAdd">Add supplement</button><div class="chips" style="margin-top:8px">' + SUPP_QUICK.map((n) => '<button class="chip" data-act="nSuppQuick" data-v="' + n + '">+ ' + n + "</button>").join("") + "</div></div>";
  if (sp.length) {
    h += '<div class="card"><div class="h3">Edit or remove</div>';
    db.nutrition.supplements.forEach((s) => {
      h += '<div class="nedit"><input class="f" data-in="supp" data-id="' + s.id + '" data-k="name" value="' + esc(s.name) + '" aria-label="Name"><div class="ngrid2"><input class="f" data-in="supp" data-id="' + s.id + '" data-k="dose" value="' + esc(s.dose || "") + '" placeholder="Dose" aria-label="Dose">' +
        timingSelect(s.timing, 'data-in="supp" data-id="' + s.id + '" data-k="timing" aria-label="Timing"') + '</div><button class="btn sm bad block' + (armed("sd" + s.id) ? " armed" : "") + '" data-act="nSuppDel" data-id="' + s.id + '">' + (armed("sd" + s.id) ? "Tap again to remove" : "Remove") + "</button></div>";
    });
    h += "</div>";
  }
  h += '<div class="muted" style="margin:0 4px 8px">Supplements only. Prescribed medication goes in Me › Profile.</div>';
  return h;
}
function alcUnits(ml, abv, qty) { return Math.round((ml * abv * (qty || 1)) / 100) / 10; }   // ml × abv% ÷ 1000, one decimal
function nutWeek() {
  const days = nWeekDays(), t0 = days[0], N = db.nutrition;
  const logged = days.filter((k) => nTotals(k).kcal > 0);
  const avg = (key) => (logged.length ? logged.reduce((a, k) => a + nTotals(k)[key], 0) / logged.length : null);
  const al = N.alcohol.filter((e) => e.date >= t0 && e.date <= days[days.length - 1]);
  const units = Math.round(al.reduce((a, e) => a + (e.units || 0), 0) * 10) / 10;
  const drinkDays = new Set(al.filter((e) => (e.units || 0) > 0).map((e) => e.date)).size;
  const tr = N.treats.filter((e) => e.date >= t0 && e.date <= days[days.length - 1]);
  return { days, logged: logged.length, kcal: avg("kcal"), protein: avg("p"), units, elapsed: days.length, afDays: days.length - drinkDays, al, tr, treatN: tr.length, treatKcal: tr.reduce((a, e) => a + (e.kcal || 0), 0) };
}
function vNutAlcohol() {
  const N = db.nutrition, W = nutWeek(), f = nForm(), date = f.adate || nToday();
  const left = Math.round((ALC_GUIDE - W.units) * 10) / 10;
  let h = '<div class="card"><div class="row"><div class="h3 grow" style="margin:0">This week</div><span class="muted">from ' + fmtD(dayT(W.days[0])) + "</span></div>" +
    '<div class="snap-row"><span class="snap-l">Units</span><span class="snap-v"><b>' + fN(W.units) + "</b> <small>/ " + ALC_GUIDE + " units</small></span></div>" + nBar(W.units, ALC_GUIDE) +
    '<div class="muted snap-s">' + (left >= 0 ? fN(left) + " units left under the UK guide of " + ALC_GUIDE + " a week." : "Over the UK guide by " + fN(-left) + " units.") + "</div>" +
    '<div class="snap-row"><span class="snap-l">Alcohol-free days</span><span class="snap-v"><b>' + W.afDays + "</b> <small>of " + W.elapsed + " so far</small></span></div>" +
    '<div class="muted snap-s">A day counts as alcohol-free when no drink is logged on it. The guide is to spread any drinking over three or more days, with several drink-free days.</div></div>';
  h += '<div class="card"><div class="h3">Add a drink</div><label class="muted" style="display:block">Date<input class="f" type="date" data-in="nf" data-k="adate" value="' + date + '" max="' + nToday() + '"></label><div class="chips" style="margin-top:8px;flex-wrap:wrap">' +
    ALC_PRESETS.map((p) => '<button class="chip" data-act="nAlcPreset" data-v="' + p.k + '">' + p.short + " · " + fN(alcUnits(p.ml, p.abv, 1)) + "u</button>").join("") + "</div>" +
    '<div class="h3" style="margin-top:12px;font-size:15px">Something else</div><input class="f" data-in="nf" data-k="aname" value="' + esc(f.aname || "") + '" placeholder="Drink (optional)" aria-label="Drink name" autocomplete="off">' +
    '<div class="ngrid3"><input class="f" inputmode="decimal" data-in="nf" data-k="aml" value="' + esc(f.aml || "") + '" placeholder="ml" aria-label="Volume in ml"><input class="f" inputmode="decimal" data-in="nf" data-k="aabv" value="' + esc(f.aabv || "") + '" placeholder="ABV %" aria-label="ABV percent"><input class="f" inputmode="numeric" data-in="nf" data-k="aqty" value="' + esc(f.aqty || "1") + '" placeholder="How many" aria-label="How many"></div>' +
    '<div class="muted" style="margin:4px 0 8px">Units = ml × ABV ÷ 1000 · <b id="alcPrev">' + alcPrevText() + '</b></div><button class="btn pri block" data-act="nAlcAdd">Add drink</button></div>';
  h += '<div class="card"><div class="h3">Drinks this week and last</div>';
  const cut = addDaysIso(W.days[0], -7), l = N.alcohol.filter((e) => e.date >= cut).sort((a, b) => (b.date + (b.t || 0)).localeCompare(a.date + (a.t || 0)));
  if (!l.length) h += '<div class="muted">No drinks logged. That is an alcohol-free stretch.</div>';
  l.forEach((e) => { h += '<div class="row nrow"><div class="grow"><b>' + esc(e.name || "Drink") + (e.qty > 1 ? " × " + e.qty : "") + '</b><div class="muted">' + fmtD(dayT(e.date)) + " · " + fN(e.units) + ' units</div></div><button class="btn sm bad' + (armed("ad" + e.id) ? " armed" : "") + '" data-act="nAlcDel" data-id="' + e.id + '" aria-label="Delete">' + (armed("ad" + e.id) ? "Delete?" : "×") + "</button></div>"; });
  return h + "</div>";
}
function alcPrevText() {
  const f = nForm(), ml = num(f.aml || ""), abv = num(f.aabv || ""), q = Math.max(1, Math.round(num(f.aqty || "1") || 1));
  return ml && abv ? fN(alcUnits(ml, abv, q)) + " units" : "enter ml and ABV";
}
function vNutTreats() {
  const N = db.nutrition, W = nutWeek(), f = nForm(), date = f.tdate || nToday();
  let h = '<div class="card"><div class="row"><div class="h3 grow" style="margin:0">This week</div><span class="muted">from ' + fmtD(dayT(W.days[0])) + "</span></div>" +
    '<div class="snap-row"><span class="snap-l">Cheats &amp; treats</span><span class="snap-v"><b>' + W.treatN + "</b> <small>" + (W.treatKcal ? "· about " + nR(W.treatKcal).toLocaleString("en-GB") + " kcal" : "logged") + "</small></span></div>" +
    '<div class="muted snap-s">' + (W.treatN ? "Logged without judgement. It all counts, so it is worth knowing." : "None logged this week.") + "</div></div>";
  const seen = new Map(); N.treats.slice().sort((a, b) => (b.date + (b.t || 0)).localeCompare(a.date + (a.t || 0))).forEach((e) => { const k = String(e.what || "").toLowerCase(); if (k && !seen.has(k)) seen.set(k, e); });
  const rec = Array.from(seen.values()).slice(0, 6);
  h += '<div class="card"><div class="h3">Add a cheat or treat</div><input class="f" data-in="nf" data-k="tname" value="' + esc(f.tname || "") + '" placeholder="What was it?" aria-label="What" autocomplete="off">' +
    '<div class="ngrid2"><input class="f" inputmode="numeric" data-in="nf" data-k="tkcal" value="' + esc(f.tkcal || "") + '" placeholder="Rough kcal" aria-label="Rough calories"><input class="f" type="date" data-in="nf" data-k="tdate" value="' + date + '" max="' + nToday() + '" aria-label="When"></div>' +
    '<button class="btn pri block" data-act="nTreatAdd">Add</button>' +
    (rec.length ? '<div class="muted" style="margin:8px 0 4px">Again:</div><div class="chips" style="flex-wrap:wrap">' + rec.map((e) => '<button class="chip" data-act="nTreatAgain" data-id="' + e.id + '">+ ' + esc(e.what) + (e.kcal ? " · " + nR(e.kcal) : "") + "</button>").join("") + "</div>" : "") + "</div>";
  const l = N.treats.slice().sort((a, b) => (b.date + (b.t || 0)).localeCompare(a.date + (a.t || 0))).slice(0, 30);
  h += '<div class="card"><div class="h3">Log</div>' + (l.length ? "" : '<div class="muted">Nothing logged yet.</div>');
  l.forEach((e) => { h += '<div class="row nrow"><div class="grow"><b>' + esc(e.what) + '</b><div class="muted">' + fmtD(dayT(e.date)) + (e.kcal ? " · about " + nR(e.kcal) + " kcal" : "") + '</div></div><button class="btn sm bad' + (armed("td" + e.id) ? " armed" : "") + '" data-act="nTreatDel" data-id="' + e.id + '" aria-label="Delete">' + (armed("td" + e.id) ? "Delete?" : "×") + "</button></div>"; });
  return h + "</div>";
}
function vNutTargets() {
  const s = nutSuggest(), t = db.nutrition.targets, eff = nutTargets();
  const rows = [["kcal", "Calories (kcal)"], ["protein", "Protein (g)"], ["carbs", "Carbs (g)"], ["fat", "Fat (g)"], ["fibre", "Fibre (g)"], ["water", "Water (ml)"]];
  let h = '<div class="card"><div class="h3">Daily targets</div><div class="muted">Suggested from your profile. Type a number to use your own; clear the box to go back to the suggestion.</div>';
  rows.forEach(([k, l]) => {
    h += '<label class="muted" style="display:block;margin-top:10px">' + l + '<input class="f" inputmode="decimal" data-in="ntarget" data-k="' + k + '" value="' + (t[k] != null ? fN(t[k]) : "") + '" placeholder="' + (s ? "Suggested " + s[k] : "Your own target") + '"></label>' +
      '<div class="reason">' + (t[k] != null ? "Using your own number" + (s ? " (suggested " + s[k] + ")" : "") : (s ? "Using the suggestion" : "No suggestion yet")) + (eff[k] != null ? " · currently " + fN(eff[k]) : "") + "</div>";
  });
  h += '<button class="btn block" style="margin-top:10px" data-act="nTargetsReset">Use all suggestions</button></div>';
  h += '<div class="card"><div class="h3">How the suggestion is worked out</div>' + nutExplain(s) + "</div>";
  return h;
}
/* rows added to the Me “This week” card (behind the Nutrition-in-snapshot switch) */
function nutritionSnapRows() {
  if (feat("nutritionSnapshot") === false) return "";
  const W = nutWeek(), tg = nutTargets();
  let h = '<div class="snap-row"><span class="snap-l">Calories</span><span class="snap-v">' + (W.kcal != null ? "<b>" + nR(W.kcal).toLocaleString("en-GB") + "</b> <small>avg/day" + (tg.kcal ? " · target " + nR(tg.kcal).toLocaleString("en-GB") : "") + "</small>" : "<b>—</b>") + "</span></div>";
  h += '<div class="muted snap-s">' + (W.logged ? "Average over " + W.logged + " day" + (W.logged === 1 ? "" : "s") + " with food logged this week." : "No food logged this week. Add some under Nutrition.") + "</div>";
  h += '<div class="snap-row"><span class="snap-l">Protein</span><span class="snap-v">' + (W.protein != null ? "<b>" + nR(W.protein) + "</b> <small>g avg/day" + (tg.protein ? " · target " + nR(tg.protein) : "") + "</small>" : "<b>—</b>") + "</span></div>";
  h += '<div class="snap-row"><span class="snap-l">Alcohol</span><span class="snap-v"><b>' + fN(W.units) + "</b> <small>/ " + ALC_GUIDE + " units</small></span></div>";
  h += '<div class="muted snap-s">' + W.afDays + " alcohol-free day" + (W.afDays === 1 ? "" : "s") + " of " + W.elapsed + " so far this week.</div>";
  return h;
}

/* ---------- Medication (Me › Profile): separate from supplements ---------- */
function vMedication() {
  const L = db.medication || [], m = ui.medNew || (ui.medNew = { name: "", dose: "", timing: "", reason: "" });
  let h = '<div class="card" id="medCard"><div class="h3">Medication</div><div class="muted">Your own list, kept on this device only and never shared. It is separate from supplements, which live under Nutrition.</div>';
  if (!L.length) h += '<div class="muted med-empty">No medication added. Add yours below if you want a list here.</div>';
  L.forEach((x) => {
    h += '<div class="nedit"><input class="f" data-in="med" data-id="' + x.id + '" data-k="name" value="' + esc(x.name) + '" placeholder="Name" aria-label="Medication name"><div class="ngrid2"><input class="f" data-in="med" data-id="' + x.id + '" data-k="dose" value="' + esc(x.dose || "") + '" placeholder="Dose" aria-label="Dose">' +
      timingSelect(x.timing, 'data-in="med" data-id="' + x.id + '" data-k="timing" aria-label="Timing"') + '</div><input class="f" style="margin-top:8px" data-in="med" data-id="' + x.id + '" data-k="reason" value="' + esc(x.reason || "") + '" placeholder="Reason (optional)" aria-label="Reason"><button class="btn sm bad block' + (armed("md" + x.id) ? " armed" : "") + '" data-act="medDel" data-id="' + x.id + '">' + (armed("md" + x.id) ? "Tap again to remove" : "Remove") + "</button></div>";
  });
  h += '<div class="nedit"><input class="f" data-in="medNew" data-k="name" value="' + esc(m.name) + '" placeholder="Name" aria-label="New medication name" autocomplete="off"><div class="ngrid2"><input class="f" data-in="medNew" data-k="dose" value="' + esc(m.dose) + '" placeholder="Dose" aria-label="New dose" autocomplete="off">' +
    timingSelect(m.timing, 'data-in="medNew" data-k="timing" aria-label="New timing"') + '</div><input class="f" style="margin-top:8px" data-in="medNew" data-k="reason" value="' + esc(m.reason) + '" placeholder="Reason (optional)" aria-label="New reason" autocomplete="off"><button class="btn pri block" style="margin-top:8px" data-act="medAdd">Add medication</button></div></div>';
  return h;
}

/* ---------- actions ---------- */
const A5 = {
  nDay: (el) => { const t = nToday(), n = addDaysIso(nDayId(), parseInt(el.dataset.v, 10)); ui.nDay = n >= t ? null : n; keepScroll(render); },
  nWater: (el) => { const v = parseInt(el.dataset.v, 10), iso = nDayId(); update((d) => { const x = nDayMk(iso); x.water = Math.max(0, (x.water || 0) + v); }); keepScroll(render); },
  nCaff: (el) => { const iso = nDayId(), v = el.dataset.v; update((d) => { const x = nDayMk(iso); x.caffeine = v === "clear" ? 0 : (x.caffeine || 0) + parseInt(v, 10); }); keepScroll(render); },
  nFoodAdd: () => {
    const f = nForm(), kcal = num(f.kcal || ""), name = String(f.name || "").trim();
    if (!name && kcal == null) { toast("Add a name or some calories"); return; }
    const e = { id: uid(), name: name || "Quick add", meal: f.meal || "Snack", kcal: kcal || 0, p: num(f.p || "") || 0, c: num(f.c || "") || 0, f: num(f.f || "") || 0, fi: num(f.fi || "") || 0, t: Date.now() };
    const iso = nDayId(); update((d) => { nDayMk(iso).food.push(e); });
    ["name", "kcal", "p", "c", "f", "fi"].forEach((k) => { f[k] = ""; });
    keepScroll(render);
  },
  nRecentAdd: (el) => {
    const r = nRecent("").concat(nRecent(ui.nq)).find((x) => x.key === el.dataset.key); if (!r) return;
    const e = { id: uid(), name: r.name, meal: r.meal || nForm().meal || "Snack", kcal: r.kcal || 0, p: r.p || 0, c: r.c || 0, f: r.f || 0, fi: r.fi || 0, t: Date.now() };
    const iso = nDayId(); update((d) => { nDayMk(iso).food.push(e); }); toast("Added " + r.name); keepScroll(render);
  },
  nFoodDel: (el) => twoTap("nfd" + el.dataset.id, () => { const iso = nDayId(); update((d) => { const x = nDayMk(iso); x.food = x.food.filter((e) => e.id !== el.dataset.id); }); render(); }),
  nSuppTick: (el) => { const iso = nDayId(), id = el.dataset.id; update((d) => { const x = nDayMk(iso); x.supps = x.supps || {}; if (x.supps[id]) delete x.supps[id]; else x.supps[id] = true; }); keepScroll(render); },
  nSuppAdd: () => {
    const f = nForm(), name = String(f.sname || "").trim(); if (!name) { toast("Add a name"); return; }
    update((d) => { d.nutrition.supplements.push({ id: uid(), name, dose: String(f.sdose || "").trim(), timing: f.stime || "" }); });
    f.sname = ""; f.sdose = ""; keepScroll(render);
  },
  nSuppQuick: (el) => { update((d) => { d.nutrition.supplements.push({ id: uid(), name: el.dataset.v, dose: "", timing: "Morning" }); }); keepScroll(render); },
  nSuppDel: (el) => twoTap("sd" + el.dataset.id, () => { update((d) => { d.nutrition.supplements = d.nutrition.supplements.filter((s) => s.id !== el.dataset.id); }); render(); }),
  nAlcPreset: (el) => {
    const p = ALC_PRESETS.find((x) => x.k === el.dataset.v); if (!p) return;
    const date = nForm().adate || nToday();
    update((d) => { d.nutrition.alcohol.push({ id: uid(), date, name: p.name, ml: p.ml, abv: p.abv, qty: 1, units: alcUnits(p.ml, p.abv, 1), t: Date.now() }); });
    toast("Added: " + fN(alcUnits(p.ml, p.abv, 1)) + " units"); keepScroll(render);
  },
  nAlcAdd: () => {
    const f = nForm(), ml = num(f.aml || ""), abv = num(f.aabv || ""), qty = Math.max(1, Math.round(num(f.aqty || "1") || 1));
    if (!ml || !abv) { toast("Add the volume in ml and the ABV %"); return; }
    const date = f.adate || nToday(), name = String(f.aname || "").trim() || (ml + " ml at " + abv + "%");
    update((d) => { d.nutrition.alcohol.push({ id: uid(), date, name, ml, abv, qty, units: alcUnits(ml, abv, qty), t: Date.now() }); });
    f.aname = ""; f.aml = ""; f.aabv = ""; f.aqty = "1"; keepScroll(render);
  },
  nAlcDel: (el) => twoTap("ad" + el.dataset.id, () => { update((d) => { d.nutrition.alcohol = d.nutrition.alcohol.filter((e) => e.id !== el.dataset.id); }); render(); }),
  nTreatAdd: () => {
    const f = nForm(), what = String(f.tname || "").trim(); if (!what) { toast("Say what it was"); return; }
    const date = f.tdate || nToday(), kcal = num(f.tkcal || "");
    update((d) => { d.nutrition.treats.push({ id: uid(), what, date, kcal: kcal || 0, t: Date.now() }); });
    f.tname = ""; f.tkcal = ""; keepScroll(render);
  },
  nTreatAgain: (el) => { const e = db.nutrition.treats.find((x) => x.id === el.dataset.id); if (!e) return; update((d) => { d.nutrition.treats.push({ id: uid(), what: e.what, date: nToday(), kcal: e.kcal || 0, t: Date.now() }); }); keepScroll(render); },
  nTreatDel: (el) => twoTap("td" + el.dataset.id, () => { update((d) => { d.nutrition.treats = d.nutrition.treats.filter((e) => e.id !== el.dataset.id); }); render(); }),
  nTargetsReset: () => { update((d) => { d.nutrition.targets = defaultNutrition().targets; }); toast("Using the suggested targets"); keepScroll(render); },
  medAdd: () => {
    const m = ui.medNew || {}, name = String(m.name || "").trim(); if (!name) { toast("Add the medication name"); return; }
    update((d) => { d.medication = d.medication || []; d.medication.push({ id: uid(), name, dose: String(m.dose || "").trim(), timing: m.timing || "", reason: String(m.reason || "").trim() }); });
    ui.medNew = { name: "", dose: "", timing: "", reason: "" }; keepScroll(render);
  },
  medDel: (el) => twoTap("md" + el.dataset.id, () => { update((d) => { d.medication = (d.medication || []).filter((x) => x.id !== el.dataset.id); }); render(); })
};
Object.assign(A, A5);
const IN5 = {
  nf: (el) => {
    const f = nForm(), k = el.dataset.k; f[k] = el.value;
    if (k === "aml" || k === "aabv" || k === "aqty") { const p = $("#alcPrev"); if (p) p.textContent = alcPrevText(); }
  },
  nq: (el) => { ui.nq = el.value; const b = $("#nRecent"); if (b) b.innerHTML = nRecentRows(); },
  nnote: (el) => { const iso = nDayId(); update((d) => { nDayMk(iso).notes = el.value; }); },
  supp: (el) => { update((d) => { const s = d.nutrition.supplements.find((x) => x.id === el.dataset.id); if (s) s[el.dataset.k] = el.value; }); },
  ntarget: (el) => { const k = el.dataset.k, v = num(el.value); update((d) => { d.nutrition.targets[k] = v == null ? null : Math.max(0, v); }); },
  med: (el) => { update((d) => { const x = (d.medication || []).find((m) => m.id === el.dataset.id); if (x) x[el.dataset.k] = el.value; }); },
  medNew: (el) => { ui.medNew = ui.medNew || { name: "", dose: "", timing: "", reason: "" }; ui.medNew[el.dataset.k] = el.value; }
};
Object.assign(IN, IN5);
const IN6 = {
  eqAddKg: (el) => { const id = el.dataset.id, spec = eqStockSpec(id) || {}; ui.eqAdd = ui.eqAdd || {}; const d = ui.eqAdd[id] || (ui.eqAdd[id] = { kg: "", unit: spec.unit || "pair" }); d.kg = el.value; },
  eqRange: (el) => { const id = el.dataset.id, k = el.dataset.k, v = num(el.value); update((d) => { const b = stockEnsure(d, id); if (v == null) delete b.range[k]; else b.range[k] = v; }); }
};
Object.assign(IN, IN6);
/* ==== NUTRITION END ==== */

/* =====================================================================
   START-UP
   ===================================================================== */
function wire() {
  document.addEventListener("click", (e) => {
    unlockAudio();
    const tabBtn = e.target.closest("#tabs button");
    if (tabBtn) { ui.sec = "workout"; ui.tab = tabBtn.dataset.tab; ui.arm = null; ui.more = null; closeSheet(); render(); window.scrollTo(0, 0); return; }
    bumpActive();
    const el = e.target.closest("[data-act]");
    if (el && el.getAttribute("type") === "submit" && (el.form || el.closest("form"))) return; // the form's submit event handles it
    if (el && A[el.dataset.act] && !el.disabled) {
      const r = A[el.dataset.act](el, e);
      if (r && r.then) r.catch((err) => { console.error(err); toast("Something went wrong"); });
    }
  });
  document.addEventListener("touchstart", unlockAudio, { passive: true, once: true });
  document.addEventListener("input", (e) => { const el = e.target.closest("[data-in]"); if (el && IN[el.dataset.in]) IN[el.dataset.in](el); });
  document.addEventListener("submit", (e) => {
    e.preventDefault();
    const act = e.target && e.target.getAttribute && e.target.getAttribute("data-submit");
    if (act && A[act]) {
      const r = A[act](e.target);
      if (r && r.then) r.catch((err) => { console.error(err); toast("Something went wrong"); });
    }
  });
  // Store the value only. Never re-render on change, blur or a keyboard /
  // visualViewport resize: replacing the input drops iOS QuickType text.
  document.addEventListener("change", (e) => {
    const el = (e.target.closest && e.target.closest("[data-in]")) || e.target;
    if (!el || !el.dataset) return;
    if (el.dataset.in && IN[el.dataset.in]) IN[el.dataset.in](el);
    if (el.dataset.in === "setup" && el.dataset.k === "loadProg") { ui.setup = ui.setup || {}; ui.setup.loadProg = el.checked; }
  });
  // select the whole value when tapping a number box, so typing replaces it
  document.addEventListener("focusin", (e) => { if (e.target.matches && e.target.matches(".set-row input")) setTimeout(() => e.target.select && e.target.select(), 0); });
  $("#fileIn").addEventListener("change", async (e) => {
    const f = e.target.files && e.target.files[0]; if (!f) return;
    const text = await f.text(); e.target.value = "";
    if (ui.fileMode === "bp" || /\.csv$/i.test(f.name)) { importBP(text); return; }
    if (!meta.currentId || !ui.currentUnlocked) { toast("Create or open a profile first, then import into it"); return; }
    restore(text, db.workouts.length || db.templates.length ? "merge" : "replace"); // merge is the safe default
  });
  document.addEventListener("visibilitychange", () => { syncWakeLock(); paintTimers(); });
  setInterval(paintTimers, 500);
  setInterval(() => { paintStretch(); paintBreathe(); paintMeditate(); }, 150);
}
function showUpdateBanner() {
  if (document.getElementById("updateBar")) return;
  const bar = document.createElement("button");
  bar.id = "updateBar";
  bar.type = "button";
  bar.textContent = "New version ready – tap to update";
  bar.addEventListener("click", async () => {
    try {
      const r = await navigator.serviceWorker.getRegistration();
      if (r && r.waiting) r.waiting.postMessage("SKIP_WAITING");
    } catch (e) { /* no worker */ }
  });
  document.body.appendChild(bar);
}
function watchForUpdate(reg) {
  if (!reg) return;
  if (reg.waiting && navigator.serviceWorker.controller) showUpdateBanner();
  reg.addEventListener("updatefound", () => {
    const w = reg.installing;
    if (!w) return;
    w.addEventListener("statechange", () => {
      if (w.state === "installed" && navigator.serviceWorker.controller) showUpdateBanner();
    });
  });
}
async function setupServiceWorker() {
  if (!("serviceWorker" in navigator)) return;
  let ignoreControllerChange = !navigator.serviceWorker.controller;
  if (!setupServiceWorker._wired) {
    setupServiceWorker._wired = true;
    navigator.serviceWorker.addEventListener("controllerchange", () => {
      if (ignoreControllerChange) { ignoreControllerChange = false; return; }
      if (setupServiceWorker._reloading) return;
      setupServiceWorker._reloading = true;
      location.reload();
    });
    document.addEventListener("visibilitychange", () => {
      if (document.visibilityState !== "visible") return;
      navigator.serviceWorker.getRegistration().then((r) => { if (r) r.update(); });
    });
  }
  try {
    try { await fetch("sw.js", { cache: "no-store" }); } catch (e) { /* offline */ }
    const reg = await navigator.serviceWorker.register("sw.js", { scope: "./" });
    watchForUpdate(reg);
    await reg.update();
    if (reg.waiting && !navigator.serviceWorker.controller) {
      reg.waiting.postMessage("SKIP_WAITING");
    } else if (reg.waiting) showUpdateBanner();
  } catch (e) { /* needs https */ }
}

function hideSplash() {
  document.body.classList.remove("splash-on");
  const el = document.getElementById("splash");
  if (!el || el.classList.contains("hide")) return;
  el.classList.add("hide");
  setTimeout(() => { el.classList.add("gone"); el.hidden = true; }, 450);
}
async function boot() {
  const t0 = Date.now();
  meta = await loadMeta();
  pendingLegacy = null;
  ui.picking = true;
  ui.currentUnlocked = false;
  if (!meta.profiles.length) {
    pendingLegacy = await readGymFrom(KEY, "motarete");
    if (pendingLegacy) pendingLegacy.settings.migratedFrom = pendingLegacy.settings.migratedFrom || KEY;
    if (!pendingLegacy) pendingLegacy = await loadLegacy();
    db = defaults();
    if (pendingLegacy && pendingLegacy.settings && pendingLegacy.settings.displayName) {
      ui.picker = Object.assign({ stay: true }, ui.picker || {}, { name: pendingLegacy.settings.displayName });
    }
  } else if (meta.stayOnProfile && meta.currentId) {
    const data = await loadProfileData(meta.currentId);
    if (data) {
      db = data;
      if (feat("sharedDevice")) {
        db = defaults();
        ui.picking = true;
        ui.currentUnlocked = false;
      } else {
        loadRest();
        ui.picking = false;
        ui.currentUnlocked = true;
        ui.sec = "home";
      }
    } else { db = defaults(); }
  } else {
    db = defaults();
    meta.currentId = null;
  }
  wire();
  const waitMs = Math.max(0, 1000 - (Date.now() - t0));
  const finish = () => {
    hideSplash();
    render();
    syncWakeLock();
    try { if (navigator.storage && navigator.storage.persist) navigator.storage.persist(); } catch (e) { /* ignore */ }
    setupServiceWorker();
  };
  setTimeout(finish, waitMs);
  setInterval(tickAutoLock, 5000);
  document.addEventListener("pointerdown", bumpActive, { passive: true });
  document.addEventListener("keydown", bumpActive);
}
boot();
