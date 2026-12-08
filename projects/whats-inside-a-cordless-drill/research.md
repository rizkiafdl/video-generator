# What's Inside a Cordless Drill — research

> Idea: "what's inside a cordless drill"
> Checked: 2026-12-08
> Written by /research. Format: .claude/skills/research/SKILL.md. Checked by `npm run validate`.
> Subject: a typical 18 V / "20V MAX" lithium-ion drill/driver with a brushless motor. No brand is shown in the video.

## Facts

| id | Fact | Sources | Status |
| --- | --- | --- | --- |
| F1 | Power goes from the motor through a gearbox to the chuck. The gearbox lowers the speed and raises the torque. | [Silicon Chip: Salvaging the good bits from cordless drills](http://www.siliconchip.com.au/Issue/2006/April/Salvaging+The+Good+Bits+From+Cordless+Drills+-+And+Putting+Them+To+Work); [Metmo: Planetary gears](https://www.metmo.co.uk/blogs/news/planetary-gears-explained-a-design-written-in-the-stars) | confirmed |
| F2 | The gearbox is planetary: a sun gear in the middle, planet gears around it, a ring gear with inward teeth, and a carrier that holds the planets. | [Wikipedia: Epicyclic gearing](https://en.wikipedia.org/wiki/Epicyclic_gearing); [Metmo](https://www.metmo.co.uk/blogs/news/planetary-gears-explained-a-design-written-in-the-stars); [Silicon Chip](http://www.siliconchip.com.au/Issue/2006/April/Salvaging+The+Good+Bits+From+Cordless+Drills+-+And+Putting+Them+To+Work) | confirmed |
| F3 | The motor turns the sun gear. | [Metmo](https://www.metmo.co.uk/blogs/news/planetary-gears-explained-a-design-written-in-the-stars); [Tools Guide: why drills use planetary gears](https://toolsguide.org/why-do-cordless-drills-use-planetary-gear-systems/) | confirmed |
| F4 | The carrier turns slower than the sun gear, so speed drops and torque rises. | [Metmo](https://www.metmo.co.uk/blogs/news/planetary-gears-explained-a-design-written-in-the-stars); [Wikipedia: Epicyclic gearing](https://en.wikipedia.org/wiki/Epicyclic_gearing) | confirmed |
| F5 | The numbered collar is a clutch. At the set torque it slips with a clicking sound, so screws are not overdriven or stripped. | [This Old House: How to use the clutch](https://www.thisoldhouse.com/tools/drill-driver-101-how-to-use-the-clutch); [ToolCraftHub: decoding your drill](https://www.toolcrafthub.com/decoding-your-cordless-drill-understanding-the-switches-numbers-and-symbols/); [Firgelli: Portable drill](https://www.firgelliauto.com/blogs/mechanisms/portable-drill); [Silicon Chip](http://www.siliconchip.com.au/Issue/2006/April/Salvaging+The+Good+Bits+From+Cordless+Drills+-+And+Putting+Them+To+Work) | confirmed |
| F6 | The speed switch: 1 = low speed, high torque; 2 = high speed. | [ToolCraftHub](https://www.toolcrafthub.com/decoding-your-cordless-drill-understanding-the-switches-numbers-and-symbols/); [This Old House: How to use the clutch](https://www.thisoldhouse.com/tools/drill-driver-101-how-to-use-the-clutch) | confirmed |
| F7 | The trigger is variable: the harder you squeeze, the faster the chuck turns. | [This Old House: How to use a variable-speed trigger](https://www.thisoldhouse.com/tools/drill-driver-101-how-to-use-a-variable-speed-trigger); [ToolCraftHub](https://www.toolcrafthub.com/decoding-your-cordless-drill-understanding-the-switches-numbers-and-symbols/) | confirmed |
| F8 | A brushless motor has no carbon brushes. An electronic controller switches the current through the coils, and the magnet rotor follows. | [Wikipedia: Brushless DC electric motor](https://en.wikipedia.org/wiki/Brushless_DC_electric_motor); [Makita: LXT brushless](https://makitatools.com/products/lxt) | confirmed |
| F9 | Brushless motors run cooler and more efficiently, with a longer life. | [Makita: LXT brushless](https://makitatools.com/products/lxt); [Wikipedia: Brushless DC electric motor](https://en.wikipedia.org/wiki/Brushless_DC_electric_motor) | confirmed |
| F10 | "20V MAX" is the maximum voltage with no load. The nominal voltage is 18 V. | [DeWalt: 20V MAX XR compact battery](https://dewalt.com/en-us/product/dcbp034/dewalt-20v-max-xr-compact-battery); [First Rate Tools: 18V vs 20V vs 21V](https://firstratetools.com/18v-vs-20v-vs-21v/) | confirmed |
| F11 | An 18 V / 20 V pack is five lithium-ion cells in series, 3.6 V each (nominal). | [First Rate Tools](https://firstratetools.com/18v-vs-20v-vs-21v/); [RenewSpark: battery rebuild guide](https://renewspark.com/blogs/news/dewalt-dcb205-20v-battery-rebuild-guide); [Battery University BU-303](https://batteryuniversity.com/article/bu-303-confusion-with-voltages) | confirmed |

## Hook candidates

1. "Your drill hides a tiny solar system." (F2)
2. "Your 20-volt drill is really an 18-volt drill." (F10)
3. "Your drill spins its motor fast, then slows it down on purpose." (F1, F4)

## Cut

- "A brushed motor's commutator reverses the current every half turn" — Wikipedia only; not needed for a brushless drill.
- "The ring gear connects to the chuck" (Tools Guide) — contradicts the other sources (ring fixed, carrier = output in a drill gearbox). Not used.
- Exact reduction ratios and motor rpm — vary by model; no reliable general number.
- Pages that could not be opened (HTTP 403 or no content): ToolGuyd, HowStuffWorks, USA Batteries, EC&M, ToolsTally, Do it Best. Nothing from them is used.

## Evidence

- F1 — Metmo: "the speed reduces, torque increases". Silicon Chip: drills use a "planetary gearbox".
- F2 — Metmo: "a central sun gear, an outer ring gear, and multiple planet gears". Silicon Chip: "usually two planetary gearsets back-to-back".
- F3 — Metmo: the sun gear is "usually the input". Tools Guide: "The motor's rotational power rotates the sun gear".
- F4 — Metmo: the carrier turns slower than the sun; "the speed reduces, torque increases".
- F5 — This Old House: power to the chuck "disengages with a clicking sound". Firgelli: the clutch "can slip at its set threshold". Silicon Chip: "an adjustable slipping clutch".
- F6 — ToolCraftHub: "Setting 1 (Low Speed/High Torque)"; "Setting 2 (High Speed/Low Torque)". This Old House: "more power but slower speed".
- F7 — This Old House: "The harder you squeeze, the faster the chuck rotates".
- F8 — Wikipedia: "an electronic controller to switch DC currents to the motor windings". Makita: brushless motors "eliminate carbon brushes and run contact-free".
- F9 — Makita: "run cooler and more efficiently for longer life".
- F10 — DeWalt: maximum initial voltage "measured without a workload" is 20 volts; nominal is 18.
- F11 — First Rate Tools: "five lithium-ion cells connected in series". RenewSpark: "18V (5 × 3.6V)". Battery University: "3.60V/cell".

## Notes

- The video shows ONE planetary stage for clarity. Silicon Chip says drills usually have two stages; the narration does not claim a number of stages.
- With the ring held still, the carrier turns (sun + ring teeth) / sun teeth times slower. The Planetary asset uses 12/18/48 teeth → 5×. This is a property of the model gearset, not a claim about any drill, and is not narrated.
- F10/F11 together explain the hook "20V is really 18V": 5 × 3.6 V = 18 V nominal.
